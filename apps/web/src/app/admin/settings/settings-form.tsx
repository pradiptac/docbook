"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { Check, CircleAlert, CircleCheck, Plus, Server } from "lucide-react";
import type { IntegrationStatus, SettingFieldView } from "@docbook/business-logic";
import { cn } from "@/lib/utils";
import {
  BRANDING_ASSET_FIELD_KEYS,
  SETTINGS_FIELD_LABELS,
  SETTINGS_FIELD_HINTS,
  SETTINGS_FIELD_PLACEHOLDERS,
  SETTINGS_MULTILINE_KEYS,
  settingOptions,
} from "./settings-meta";

function SourceBadge({ source }: { source: SettingFieldView["source"] }) {
  const label =
    source === "database"
      ? "Saved here"
      : source === "environment"
        ? "Server"
        : "Not set";
  return (
    <span className="rounded border border-border px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
      {label}
    </span>
  );
}

/** Says which keys are really in use: the server's, the ones saved here, or none. */
function IntegrationNote({ status }: { status: IntegrationStatus }) {
  const { Icon, tone, label } =
    status.source === "settings"
      ? { Icon: CircleCheck, tone: "bg-hue-mint-soft text-hue-mint", label: "In use: Settings" }
      : status.source === "server"
        ? { Icon: Server, tone: "bg-hue-sky-soft text-hue-sky", label: "In use: Server" }
        : { Icon: CircleAlert, tone: "bg-hue-amber-soft text-hue-amber", label: "Not set up" };
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border p-3 text-sm" data-integration={status.name}>
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", tone)}>
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block font-medium">{label}</span>
        <span className="text-muted-foreground">{status.message}</span>
      </span>
    </div>
  );
}

/** Dropdown for list-based settings; keeps an unknown stored value selectable. */
function SettingSelect({
  value,
  options,
  envFallback,
  onChange,
}: {
  value: string;
  options: { value: string; label: string }[];
  envFallback?: string | null;
  onChange: (value: string) => void;
}) {
  const known = value === "" || options.some((o) => o.value === value);
  return (
    <select
      className="uv-input h-10"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">
        {envFallback ? `Not set here (server variable: ${envFallback})` : "Not set — use default"}
      </option>
      {!known ? <option value={value}>{value} (current)</option> : null}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** Several choices as chips. A saved one that left the list stays, so it can be taken off. */
function SettingChips({ value, choices, onChange }: { value: string; choices: string[]; onChange: (value: string) => void }) {
  const chosen = value.split("\n").map((v) => v.trim()).filter(Boolean);
  const all = [...chosen.filter((c) => !choices.includes(c)), ...choices];
  if (!all.length) return <p className="text-sm text-muted-foreground">Nothing to choose from yet.</p>;
  return (
    <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto">
      {all.map((c) => {
        const on = chosen.includes(c);
        return (
          <label
            key={c}
            className={cn(
              "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-sm has-focus-visible:ring-2 has-focus-visible:ring-ring max-md:min-h-11",
              on ? "border-transparent bg-hue-teal-soft font-medium text-hue-teal" : "border-border hover:bg-muted",
            )}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={on}
              onChange={() => onChange((on ? chosen.filter((x) => x !== c) : [...chosen, c]).join("\n"))}
            />
            {on ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5 text-muted-foreground" aria-hidden />}
            {c}
          </label>
        );
      })}
    </div>
  );
}

/** A label around one input, or a named group around several. */
function FieldBox({ id, group, children }: { id: string; group?: string; children: ReactNode }) {
  return group ? (
    <div id={id} role="group" aria-label={group} className="flex flex-col gap-1.5">
      {children}
    </div>
  ) : (
    <label id={id} className="flex flex-col gap-1.5">{children}</label>
  );
}

export function SettingsForm({
  category,
  initial,
  integrations: initialIntegrations = [],
  saveLabel,
  showTest,
  choices,
}: {
  category: string;
  initial: SettingFieldView[];
  integrations?: IntegrationStatus[];
  /** Button text; defaults to "Save <category>". */
  saveLabel?: string;
  showTest?: boolean;
  /** Settings where several can be chosen from a list, saved one a line. */
  choices?: Record<string, string[]>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fields, setFields] = useState(initial);
  const [integrations, setIntegrations] = useState(initialIntegrations);
  const [drafts, setDrafts] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const f of initial) {
      out[f.key] = f.isSecret ? "" : (f.value ?? "");
    }
    return out;
  });
  const [clearSecrets, setClearSecrets] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [testTo, setTestTo] = useState("");
  const [testMsg, setTestMsg] = useState<string | null>(null);

  async function save() {
    setError(null);
    setOk(null);
    const payload = {
      fields: fields
        .filter((f) => !BRANDING_ASSET_FIELD_KEYS.has(f.key))
        // The server's own value is only shown here: don't save a copy of it.
        .filter((f) => f.isSecret || f.source !== "environment" || drafts[f.key] !== (f.value ?? ""))
        .map((f) => {
          if (f.isSecret) {
            const secretValue = drafts[f.key]?.trim() || undefined;
            return {
              key: f.key,
              isSecret: true,
              clearSecret: Boolean(clearSecrets[f.key]),
              ...(secretValue ? { secretValue } : {}),
            };
          }
          return {
            key: f.key,
            isSecret: false,
            value: drafts[f.key] === "" ? null : drafts[f.key],
          };
        }),
    };

    if (payload.fields.length === 0) {
      setOk("Nothing to save.");
      return;
    }
    const res = await fetch(`/api/v1/admin/settings/${category}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await res.json().catch(() => null)) as {
      message?: string;
      fields?: SettingFieldView[];
      integrations?: IntegrationStatus[];
    } | null;
    if (!res.ok) {
      setError(body?.message ?? "Save failed.");
      return;
    }
    if (body?.fields) {
      setFields(body.fields);
      setIntegrations(body.integrations ?? []);
      setDrafts((prev) => {
        const next = { ...prev };
        for (const f of body.fields!) {
          if (f.isSecret) next[f.key] = "";
          else next[f.key] = f.value ?? "";
        }
        return next;
      });
      setClearSecrets({});
    }
    setOk("Saved.");
    startTransition(() => router.refresh());
  }

  async function runTest() {
    setTestMsg(null);
    setError(null);
    const res = await fetch(`/api/v1/admin/settings/${category}/test`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(testTo ? { to: testTo } : {}),
    });
    const body = (await res.json().catch(() => null)) as {
      ok?: boolean;
      latencyMs?: number;
      providerMessage?: string;
      message?: string;
    } | null;
    if (!body) {
      setError("Test failed.");
      return;
    }
    setTestMsg(
      `${body.ok ? "OK" : "Failed"} · ${body.latencyMs ?? "?"}ms · ${
        body.providerMessage ?? body.message ?? ""
      }`,
    );
  }

  const editableFields = fields.filter(
    (f) => !BRANDING_ASSET_FIELD_KEYS.has(f.key),
  );

  return (
    <div className="uv-panel flex flex-col gap-5 p-5 sm:p-6">
      {integrations.map((status) => (
        <IntegrationNote key={status.name} status={status} />
      ))}
      <div className="flex flex-col gap-4">
        {editableFields.map((f) => (
          <FieldBox key={f.key} id={`setting-${f.key}`} group={choices?.[f.key] ? (SETTINGS_FIELD_LABELS[f.key] ?? f.key) : undefined}>
            <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
              {SETTINGS_FIELD_LABELS[f.key] ?? f.key}
              <SourceBadge source={f.source} />
            </span>
            {f.unused ? <span className="text-xs text-hue-amber">{f.unused}</span> : null}
            {f.isSecret ? (
              <>
                <input
                  type="password"
                  autoComplete="new-password"
                  className="uv-input h-10"
                  placeholder={
                    f.secretPreview
                      ? `Stored: ${f.secretPreview} — leave blank to keep`
                      : "Enter secret"
                  }
                  value={drafts[f.key] ?? ""}
                  onChange={(e) =>
                    setDrafts((d) => ({ ...d, [f.key]: e.target.value }))
                  }
                />
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={Boolean(clearSecrets[f.key])}
                    onChange={(e) =>
                      setClearSecrets((c) => ({
                        ...c,
                        [f.key]: e.target.checked,
                      }))
                    }
                  />
                  Clear stored secret
                </label>
              </>
            ) : choices?.[f.key] ? (
              <SettingChips
                value={drafts[f.key] ?? ""}
                choices={choices[f.key]!}
                onChange={(value) =>
                  setDrafts((d) => ({ ...d, [f.key]: value }))
                }
              />
            ) : settingOptions(f.key) ? (
              <SettingSelect
                value={drafts[f.key] ?? ""}
                options={settingOptions(f.key)!}
                envFallback={f.envFallback}
                onChange={(value) =>
                  setDrafts((d) => ({ ...d, [f.key]: value }))
                }
              />
            ) : SETTINGS_MULTILINE_KEYS.has(f.key) ? (
              <textarea
                className={cn("uv-input min-h-28 py-2 leading-relaxed", ["seo.home_faq", "seo.extra_disallow", "seo.org_same_as"].includes(f.key) && "font-mono text-[13px]")}
                rows={f.key === "seo.home_faq" ? 10 : 4}
                placeholder={SETTINGS_FIELD_PLACEHOLDERS[f.key]}
                value={drafts[f.key] ?? ""}
                onChange={(e) =>
                  setDrafts((d) => ({ ...d, [f.key]: e.target.value }))
                }
              />
            ) : (
              <input
                className="uv-input h-10"
                placeholder={SETTINGS_FIELD_PLACEHOLDERS[f.key]}
                value={drafts[f.key] ?? ""}
                onChange={(e) =>
                  setDrafts((d) => ({ ...d, [f.key]: e.target.value }))
                }
              />
            )}
            {SETTINGS_FIELD_HINTS[f.key] ? (
              <span className="text-xs text-muted-foreground">{SETTINGS_FIELD_HINTS[f.key]}</span>
            ) : null}
            {f.envFallback ? (
              <span className="text-xs text-muted-foreground">
                Server variable: {f.envFallback}
              </span>
            ) : null}
          </FieldBox>
        ))}
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {ok ? <p className="text-sm text-success">{ok}</p> : null}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="uv-btn-primary h-10 px-4"
          disabled={pending}
          onClick={() => void save()}
        >
          {saveLabel ?? `Save ${category}`}
        </button>
      </div>

      {showTest ? (
        <div className="mt-2 flex flex-col gap-3 border-t border-border pt-4">
          <p className="text-sm font-medium">Test connection</p>
          {category === "email" ? (
            <input
              className="uv-input h-10 max-w-sm"
              type="email"
              placeholder="Optional recipient for live send"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
            />
          ) : null}
          <button
            type="button"
            className="uv-btn-secondary h-10 w-fit px-4"
            onClick={() => void runTest()}
          >
            Run test
          </button>
          {testMsg ? (
            <p className="text-sm text-muted-foreground">{testMsg}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
