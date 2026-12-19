import type { PrismaClient } from "@docbook/database";
import { listUserDeviceTokens } from "../devices/service";
import { getPushProvider } from "../notifications/push-provider";
import { istMinuteOfDay } from "./dates";
import { sendWhatsAppTemplate, type WhatsAppTemplateKey } from "./whatsapp";

export type InboxKind =
  | "appointment"
  | "reminder"
  | "follow_up"
  | "review"
  | "running_late"
  | "health"
  | "message"
  | "announcement"
  | "recall"
  | "feedback"
  | "summary"
  | "inventory"
  | "vaccine"
  | "consult"
  | "question"
  | "article"
  | "lab"
  | "system";

export type InboxItemInput = {
  userId: string;
  kind: InboxKind;
  title: string;
  body?: string | null;
  href?: string | null;
};

export type NotificationChannel = "email" | "sms" | "push" | "whatsapp";

export type NotificationPrefs = {
  email: boolean;
  sms: boolean;
  push: boolean;
  whatsapp: boolean;
  /** News from clinics/doctors the patient has visited. */
  announcements: boolean;
  quietStartMin: number | null;
  quietEndMin: number | null;
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  email: true,
  sms: true,
  push: true,
  whatsapp: false,
  announcements: true,
  quietStartMin: null,
  quietEndMin: null,
};

/** Whether `minute` (IST minutes from midnight) falls in a quiet window that may wrap midnight. */
export function inQuietHours(
  prefs: Pick<NotificationPrefs, "quietStartMin" | "quietEndMin">,
  minute: number,
): boolean {
  const { quietStartMin: s, quietEndMin: e } = prefs;
  if (s == null || e == null || s === e) return false;
  return s < e ? minute >= s && minute < e : minute >= s || minute < e;
}

export async function getNotificationPrefs(
  db: PrismaClient,
  userId: string,
): Promise<NotificationPrefs> {
  const row = await db.notificationPreference.findUnique({ where: { userId } });
  if (!row) return { ...DEFAULT_NOTIFICATION_PREFS };
  return {
    email: row.email,
    sms: row.sms,
    push: row.push,
    whatsapp: row.whatsapp,
    announcements: row.announcements,
    quietStartMin: row.quietStartMin,
    quietEndMin: row.quietEndMin,
  };
}

function clampMinute(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Math.round(Number(v));
  if (!Number.isFinite(n)) return null;
  return Math.min(1439, Math.max(0, n));
}

export async function updateNotificationPrefs(
  db: PrismaClient,
  userId: string,
  patch: Partial<NotificationPrefs>,
): Promise<NotificationPrefs> {
  const data: Partial<NotificationPrefs> = {};
  for (const k of ["email", "sms", "push", "whatsapp", "announcements"] as const) {
    if (typeof patch[k] === "boolean") data[k] = patch[k];
  }
  if ("quietStartMin" in patch) data.quietStartMin = clampMinute(patch.quietStartMin);
  if ("quietEndMin" in patch) data.quietEndMin = clampMinute(patch.quietEndMin);
  await db.notificationPreference.upsert({
    where: { userId },
    create: { userId, ...DEFAULT_NOTIFICATION_PREFS, ...data },
    update: data,
  });
  return getNotificationPrefs(db, userId);
}

/**
 * Whether a channel may be used for this user right now. Email ignores quiet
 * hours; SMS, push and WhatsApp are skipped during them (the inbox still gets it).
 */
export async function channelEnabled(
  db: PrismaClient,
  userId: string,
  channel: NotificationChannel,
  now = new Date(),
): Promise<boolean> {
  const prefs = await getNotificationPrefs(db, userId).catch(
    () => DEFAULT_NOTIFICATION_PREFS,
  );
  if (!prefs[channel]) return false;
  if (channel === "email") return true;
  return !inQuietHours(prefs, istMinuteOfDay(now));
}

/** Add an inbox item. Never throws. */
export async function addInboxItem(
  db: PrismaClient,
  input: InboxItemInput,
): Promise<void> {
  await db.inAppNotification
    .create({
      data: {
        userId: input.userId,
        kind: input.kind,
        title: input.title.slice(0, 200),
        body: input.body?.slice(0, 1000) ?? null,
        href: input.href ?? null,
      },
    })
    .catch(() => undefined);
}

/**
 * Inbox item plus a push to the user's devices when push is allowed. Never throws.
 * Use for engagement nudges (follow-ups, running late, replies).
 */
export async function notifyUser(
  db: PrismaClient,
  input: InboxItemInput,
  options: {
    push?: boolean;
    inbox?: boolean;
    now?: Date;
    /** Also send this approved WhatsApp template if the user opted in. */
    whatsapp?: { template: WhatsAppTemplateKey; params: string[] };
  } = {},
): Promise<void> {
  if (options.inbox !== false) await addInboxItem(db, input);
  if (options.whatsapp) {
    try {
      if (await channelEnabled(db, input.userId, "whatsapp", options.now)) {
        await sendWhatsAppTemplate(db, { userId: input.userId, kind: input.kind, ...options.whatsapp });
      }
    } catch {
      /* best effort */
    }
  }
  if (options.push === false) return;
  try {
    if (!(await channelEnabled(db, input.userId, "push", options.now))) return;
    const devices = await listUserDeviceTokens(db, input.userId);
    if (devices.length === 0) return;
    await getPushProvider().send(
      devices.map((d) => ({
        to: d.token,
        title: input.title,
        body: input.body ?? "",
        data: { type: input.kind, href: input.href ?? "" },
      })),
    );
  } catch {
    /* best effort */
  }
}

export type InboxItemDto = {
  id: string;
  kind: string;
  title: string;
  body: string | null;
  href: string | null;
  read: boolean;
  createdAt: string;
};

export async function listInbox(
  db: PrismaClient,
  userId: string,
  options: { limit?: number; before?: string | null } = {},
): Promise<{ items: InboxItemDto[]; unread: number }> {
  const limit = Math.min(100, Math.max(1, options.limit ?? 30));
  const before = options.before ? new Date(options.before) : null;
  const [rows, unread] = await Promise.all([
    db.inAppNotification.findMany({
      where: {
        userId,
        ...(before && !Number.isNaN(before.getTime())
          ? { createdAt: { lt: before } }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    }),
    db.inAppNotification.count({ where: { userId, readAt: null } }),
  ]);
  return {
    unread,
    items: rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      title: r.title,
      body: r.body,
      href: r.href,
      read: r.readAt != null,
      createdAt: r.createdAt.toISOString(),
    })),
  };
}

export async function unreadInboxCount(db: PrismaClient, userId: string) {
  return db.inAppNotification.count({ where: { userId, readAt: null } });
}

/** Mark some (or, with no ids, all) of the user's items read. */
export async function markInboxRead(
  db: PrismaClient,
  userId: string,
  ids?: string[] | null,
): Promise<number> {
  const res = await db.inAppNotification.updateMany({
    where: {
      userId,
      readAt: null,
      ...(ids && ids.length ? { id: { in: ids.slice(0, 200) } } : {}),
    },
    data: { readAt: new Date() },
  });
  return res.count;
}
