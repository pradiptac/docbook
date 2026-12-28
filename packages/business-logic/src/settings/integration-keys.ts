import type { PrismaClient } from "@docbook/database";
import { decryptWebhookSecret } from "../webhooks/crypto";
import { listenForSettingChanges } from "./invalidation";

/**
 * The one place that decides which keys an outside service uses.
 *
 * Keys belong together, so each service is resolved as a GROUP:
 * 1. a complete set on the server (environment) wins;
 * 2. otherwise a complete set saved in Admin → Settings;
 * 3. otherwise the service is not set up.
 * A key from one place is never combined with a secret from the other.
 *
 * Many callers are synchronous, so the saved keys are held in memory. The web
 * server and the workers load them at start (`startIntegrationKeys`); a change
 * in Settings reloads them in every process through Redis, and a timer picks
 * it up without Redis. Until they are read the answer is "unknown", which
 * callers must treat as "not available", never as "use a sandbox".
 *
 * Values here are secrets: never log them or put them in a response.
 */

export type IntegrationName = "razorpay" | "email" | "twilio" | "dlt";
export type IntegrationSource = "server" | "settings" | "none" | "unknown";

type FieldDef = {
  key: string;
  env: string;
  label: string;
  /** Needed for a complete set on the server / in Settings. */
  server: boolean;
  settings: boolean;
};

const need = { server: true, settings: true };
const extra = { server: false, settings: false };

const GROUPS = {
  razorpay: {
    label: "Razorpay",
    fields: {
      keyId: {
        key: "payments.razorpay_key_id",
        env: "RAZORPAY_KEY_ID",
        label: "key id",
        ...need,
      },
      keySecret: {
        key: "payments.razorpay_key_secret",
        env: "RAZORPAY_KEY_SECRET",
        label: "key secret",
        ...need,
      },
      webhookSecret: {
        key: "payments.razorpay_webhook_secret",
        env: "RAZORPAY_WEBHOOK_SECRET",
        label: "webhook secret",
        ...need,
      },
    },
  },
  email: {
    label: "Resend email",
    fields: {
      apiKey: {
        key: "email.resend_api_key",
        env: "RESEND_API_KEY",
        label: "Resend API key",
        ...need,
      },
      // On the server the address has a default; saved keys need their own.
      from: {
        key: "email.from",
        env: "EMAIL_FROM",
        label: "From address",
        server: false,
        settings: true,
      },
    },
  },
  twilio: {
    label: "Twilio (SMS and WhatsApp)",
    fields: {
      accountSid: {
        key: "sms.twilio_account_sid",
        env: "TWILIO_ACCOUNT_SID",
        label: "account SID",
        ...need,
      },
      authToken: {
        key: "sms.twilio_auth_token",
        env: "TWILIO_AUTH_TOKEN",
        label: "auth token",
        ...need,
      },
      from: {
        key: "sms.twilio_from",
        env: "TWILIO_FROM",
        label: "sender number",
        ...need,
      },
      whatsappFrom: {
        key: "whatsapp.from",
        env: "TWILIO_WHATSAPP_FROM",
        label: "WhatsApp sender",
        ...extra,
      },
      channel: {
        key: "whatsapp.channel",
        env: "SMS_CHANNEL",
        label: "message channel",
        ...extra,
      },
    },
  },
  dlt: {
    label: "DLT operator",
    fields: {
      entityId: {
        key: "sms.dlt_entity_id",
        env: "DLT_ENTITY_ID",
        label: "entity id",
        ...need,
      },
      apiKey: {
        key: "sms.dlt_api_key",
        env: "DLT_API_KEY",
        label: "API key",
        ...need,
      },
    },
  },
} as const satisfies Record<
  IntegrationName,
  { label: string; fields: Record<string, FieldDef> }
>;

type FieldOf<N extends IntegrationName> = keyof (typeof GROUPS)[N]["fields"] &
  string;
export type IntegrationValues<N extends IntegrationName> = Partial<
  Record<FieldOf<N>, string>
>;
export type ResolvedIntegration<N extends IntegrationName> = {
  source: IntegrationSource;
  /** Empty unless source is "server" or "settings"; then the needed ones are all set. */
  values: IntegrationValues<N>;
};

type Saved = { values: Map<string, string>; unreadable: Set<string> };

/** Read along with the groups, but not part of any: it is not a key. */
const REPLY_TO_KEY = "email.reply_to";

const INTEGRATION_KEYS = new Set<string>([
  REPLY_TO_KEY,
  ...Object.values(GROUPS).flatMap((g) =>
    Object.values(g.fields as Record<string, FieldDef>).map((f) => f.key),
  ),
]);

const REFRESH_MS = 60_000;
const RETRY_MS = 2_000;

type State = {
  db: PrismaClient | null;
  saved: Saved | null;
  loadedAt: number;
  triedAt: number;
  /** Order of loads, so a slow older read never replaces a newer one. */
  seq: number;
  applied: number;
  pending: Promise<void> | null;
  timer: ReturnType<typeof setInterval> | null;
};

// On globalThis: Next.js bundles this module more than once in one process.
const holder = globalThis as unknown as { __docbookIntegrationKeys?: State };
const state: State = (holder.__docbookIntegrationKeys ??= {
  db: null,
  saved: null,
  loadedAt: 0,
  triedAt: 0,
  seq: 0,
  applied: 0,
  pending: null,
  timer: null,
});

function fieldsOf(name: IntegrationName): [string, FieldDef][] {
  return Object.entries(GROUPS[name].fields as Record<string, FieldDef>);
}

function envValue(name: string): string | null {
  return process.env[name]?.trim() || null;
}

async function readSaved(db: PrismaClient): Promise<Saved> {
  // One query, so a group is never read half before and half after a save.
  const rows = await db.systemSetting.findMany({
    where: { key: { in: [...INTEGRATION_KEYS] } },
  });
  const saved: Saved = { values: new Map(), unreadable: new Set() };
  for (const row of rows) {
    let raw: string | null = null;
    if (row.isSecret) {
      if (!row.secretValue) continue;
      try {
        raw = decryptWebhookSecret(row.secretValue);
      } catch {
        saved.unreadable.add(row.key);
        continue;
      }
    } else {
      raw = row.value;
    }
    const value = raw?.trim();
    if (value) saved.values.set(row.key, value);
  }
  return saved;
}

function resolve(
  name: IntegrationName,
  saved: Saved | null,
): ResolvedIntegration<IntegrationName> {
  const fields = fieldsOf(name);
  const pick = (read: (f: FieldDef) => string | null | undefined) =>
    Object.fromEntries(
      fields.flatMap(([k, f]) => (read(f) ? [[k, read(f)]] : [])),
    );

  if (fields.every(([, f]) => !f.server || envValue(f.env))) {
    return { source: "server", values: pick((f) => envValue(f.env)) };
  }
  if (!saved) return { source: "unknown", values: {} };
  if (
    fields.every(([, f]) => !f.settings || saved.values.has(f.key)) &&
    !savedBlocker(name)
  ) {
    return { source: "settings", values: pick((f) => saved.values.get(f.key)) };
  }
  return { source: "none", values: {} };
}

/** Something only the server can hold that the saved keys need. */
function savedBlocker(name: IntegrationName): string | null {
  // Without the operator's address there is nowhere to send templates.
  if (name === "dlt" && !envValue("DLT_BASE_URL"))
    return "the operator address (DLT_BASE_URL) is not set on the server";
  return null;
}

/** Read the saved keys again now. Keeps the last good ones when the database cannot be read. */
function reload(): Promise<void> {
  const db = state.db;
  if (!db) return Promise.resolve();
  const seq = ++state.seq;
  state.triedAt = Date.now();
  const run = readSaved(db)
    .then((saved) => {
      if (seq < state.applied) return;
      state.applied = seq;
      const unreadable = [...saved.unreadable].join(", ");
      if (unreadable && unreadable !== [...(state.saved?.unreadable ?? [])].join(", ")) {
        console.error(`[docbook:integrations] cannot decrypt ${unreadable}: is DOCBOOK_DATA_KEY the same in every process?`);
      }
      state.saved = saved;
      state.loadedAt = Date.now();
    })
    .catch(() => {
      console.error(
        "[docbook:integrations] saved keys could not be read; will try again",
      );
    })
    .finally(() => {
      if (state.pending === run) state.pending = null;
    });
  state.pending = run;
  return run;
}

/** A setting changed (null: maybe all). Reloads only for a key held here. */
export async function refreshIntegrationKeys(
  key?: string | null,
): Promise<void> {
  if (!state.db || (key && !INTEGRATION_KEYS.has(key))) return;
  state.loadedAt = 0;
  await reload();
}

const onSettingChange = (key: string | null) =>
  void refreshIntegrationKeys(key);

/** Call once when a web server or worker process starts, before it takes work. */
export async function startIntegrationKeys(db: PrismaClient): Promise<void> {
  state.db = db;
  listenForSettingChanges(onSettingChange);
  if (!state.timer) {
    state.timer = setInterval(() => void reload(), REFRESH_MS);
    state.timer.unref?.();
  }
  await reload();
}

/** Wait until the saved keys are known and fresh. Never throws. */
export async function ensureIntegrationKeys(): Promise<void> {
  if (
    !state.db ||
    (state.saved && Date.now() - state.loadedAt < REFRESH_MS * 2)
  )
    return;
  await (state.pending ?? reload());
}

export function integrationKeysStarted(): boolean {
  return state.db !== null;
}

/** The keys in use for a service, right now. Server side only. */
export function getIntegration<N extends IntegrationName>(
  name: N,
): ResolvedIntegration<N> {
  const now = Date.now();
  if (
    state.db &&
    !state.pending &&
    now - state.loadedAt > REFRESH_MS * 2 &&
    now - state.triedAt > RETRY_MS
  ) {
    void reload();
  }
  return resolve(name, state.saved) as ResolvedIntegration<N>;
}

/** A saved choice that is used whichever keys are in use. */
export function getSavedIntegrationSetting(
  key: typeof REPLY_TO_KEY,
): string | null {
  return state.saved?.values.get(key) ?? null;
}

/** Messages go by SMS or WhatsApp: the choice kept beside the Twilio keys in use. */
export function getMessageChannel(): "sms" | "whatsapp" {
  const twilio = getIntegration("twilio");
  const channel =
    twilio.source === "settings"
      ? twilio.values.channel
      : envValue("SMS_CHANNEL");
  return channel?.toLowerCase() === "whatsapp" ? "whatsapp" : "sms";
}

/** Token that signs Twilio's calls to us. A lone server token still works, as before. */
export function getTwilioAuthToken(): string | null {
  return (
    getIntegration("twilio").values.authToken ?? envValue("TWILIO_AUTH_TOKEN")
  );
}

export type IntegrationStatus = {
  name: IntegrationName;
  label: string;
  source: "server" | "settings" | "none";
  /** Setting keys that hold a saved value which is not used. */
  unusedKeys: string[];
  message: string;
};

/** What is in use and why, for Admin → Settings. Holds no key or secret. */
export async function getIntegrationStatus(
  db: PrismaClient,
  name: IntegrationName,
): Promise<IntegrationStatus> {
  const saved = await readSaved(db);
  const { source } = resolve(name, saved);
  const { label } = GROUPS[name];
  const fields = fieldsOf(name).map(([, f]) => f);
  const savedKeys = fields
    .filter((f) => saved.values.has(f.key) || saved.unreadable.has(f.key))
    .map((f) => f.key);

  if (source === "server") {
    return {
      name,
      label,
      source,
      unusedKeys: savedKeys,
      message: savedKeys.length
        ? `${label} uses the keys set on the server. The values saved here are not used.`
        : `${label} uses the keys set on the server.`,
    };
  }
  if (source === "settings") {
    return {
      name,
      label,
      source,
      unusedKeys: [],
      message: `${label} uses the keys saved here in Settings.`,
    };
  }
  const unreadable = fields
    .filter((f) => saved.unreadable.has(f.key))
    .map((f) => f.label);
  const missing = fields
    .filter(
      (f) =>
        f.settings && !saved.values.has(f.key) && !saved.unreadable.has(f.key),
    )
    .map((f) => f.label);
  const why = unreadable.length
    ? `The saved ${unreadable.join(", ")} could not be read. Enter it again and save.`
    : missing.length
      ? `Still needed here: ${missing.join(", ")}.`
      : `The keys saved here cannot be used yet: ${savedBlocker(name)}.`;
  return {
    name,
    label,
    source: "none",
    unusedKeys: savedKeys,
    message: `${label} is not set up. ${why}`,
  };
}

/** Test helper: forget the saved keys and the database, as in a new process. */
export function resetIntegrationKeysForTests(): void {
  if (state.timer) clearInterval(state.timer);
  Object.assign(state, {
    db: null,
    saved: null,
    loadedAt: 0,
    triedAt: 0,
    applied: state.seq + 1,
    pending: null,
    timer: null,
  });
  state.seq += 1;
}
