"use client";

import { useState } from "react";
import { BellRing, Mail, Megaphone, MessageCircle, MessageSquareText, Moon } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

type Prefs = {
  email: boolean;
  sms: boolean;
  push: boolean;
  whatsapp: boolean;
  announcements: boolean;
  quietStartMin: number | null;
  quietEndMin: number | null;
};

function hourLabel(h: number) {
  return new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: true, timeZone: "UTC" }).format(
    new Date(Date.UTC(2020, 0, 1, h)),
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200",
        checked ? "bg-brand" : "bg-foreground/15",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-[left] duration-200",
          checked ? "left-[18px]" : "left-0.5",
        )}
      />
    </button>
  );
}

export function NotificationPrefsForm({
  initial,
  whatsappAvailable = false,
}: {
  initial: Prefs;
  whatsappAvailable?: boolean;
}) {
  const t = useT();
  const [prefs, setPrefs] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const channels = [
    { key: "email" as const, label: t("engage.chEmail"), icon: Mail },
    { key: "sms" as const, label: t("engage.chSms"), icon: MessageSquareText },
    { key: "push" as const, label: t("engage.chPush"), icon: BellRing },
    ...(whatsappAvailable || initial.whatsapp
      ? [{ key: "whatsapp" as const, label: t("engage.chWhatsapp"), icon: MessageCircle }]
      : []),
    { key: "announcements" as const, label: t("engage.prefAnnouncements"), icon: Megaphone },
  ];
  const quietOn = prefs.quietStartMin != null && prefs.quietEndMin != null;

  async function save(next: Prefs) {
    setPrefs(next);
    setState("saving");
    const res = await fetch("/api/v1/me/notification-preferences", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(next),
    }).catch(() => null);
    setState(res?.ok ? "saved" : "error");
    if (res?.ok) window.setTimeout(() => setState("idle"), 1800);
  }

  return (
    <aside className="uv-panel flex flex-col gap-4 p-5 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-heading text-base font-semibold">{t("engage.prefsTitle")}</h2>
          <p className="mt-1 text-xs text-muted-foreground">{t("engage.prefsSupport")}</p>
        </div>
        <span
          aria-live="polite"
          className={cn(
            "shrink-0 text-xs font-medium transition-opacity",
            state === "saved" ? "text-emerald-600 opacity-100" : "opacity-0",
          )}
        >
          {t("engage.savedOk")}
        </span>
      </div>
      <ul className="flex flex-col divide-y divide-border/70">
        {channels.map(({ key, label, icon: Icon }) => (
          <li key={key} className="flex items-center gap-3 py-2.5">
            <span className="grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground">
              <Icon className="size-4" aria-hidden />
            </span>
            <span className="flex-1 text-sm">{label}</span>
            <Switch checked={prefs[key]} label={label} onChange={(v) => void save({ ...prefs, [key]: v })} />
          </li>
        ))}
      </ul>
      <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5">
        <div className="flex items-center gap-3">
          <span className="grid size-8 place-items-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
            <Moon className="size-4" aria-hidden />
          </span>
          <span className="flex-1 text-sm font-medium">{t("engage.quietHours")}</span>
          <Switch
            checked={quietOn}
            label={t("engage.quietHours")}
            onChange={(v) =>
              void save({
                ...prefs,
                quietStartMin: v ? 22 * 60 : null,
                quietEndMin: v ? 7 * 60 : null,
              })
            }
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{t("engage.quietHoursHint")}</p>
        {quietOn ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(["quietStartMin", "quietEndMin"] as const).map((field) => (
              <label key={field} className="flex flex-col gap-1 text-xs text-muted-foreground">
                {field === "quietStartMin" ? t("engage.quietFrom") : t("engage.quietTo")}
                <select
                  className="uv-input h-9 text-sm text-foreground"
                  value={Math.floor((prefs[field] ?? 0) / 60)}
                  onChange={(e) => void save({ ...prefs, [field]: Number(e.target.value) * 60 })}
                >
                  {Array.from({ length: 24 }, (_, h) => (
                    <option key={h} value={h}>
                      {hourLabel(h)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        ) : null}
      </div>
      {state === "error" ? <p className="text-xs text-destructive">{t("engage.saveFailed")}</p> : null}
    </aside>
  );
}
