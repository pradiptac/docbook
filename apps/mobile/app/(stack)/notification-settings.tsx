import { useState } from "react";
import type { NotificationPrefs } from "@docbook/api-client";
import { ChipRow, ErrorText, Label, Muted, Panel, ScrollScreen, StateView, ToggleRow } from "@/components/ui";
import { api } from "@/lib/api";
import { minuteLabel } from "@/lib/format";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const QUIET = [
  { value: "off", label: "Off" },
  { value: "22-7", label: `${minuteLabel(22 * 60)} – ${minuteLabel(7 * 60)}` },
  { value: "21-8", label: `${minuteLabel(21 * 60)} – ${minuteLabel(8 * 60)}` },
  { value: "23-6", label: `${minuteLabel(23 * 60)} – ${minuteLabel(6 * 60)}` },
  { value: "13-15", label: `${minuteLabel(13 * 60)} – ${minuteLabel(15 * 60)}` },
];

function quietKey(p: NotificationPrefs) {
  if (p.quietStartMin == null || p.quietEndMin == null) return "off";
  const key = `${p.quietStartMin / 60}-${p.quietEndMin / 60}`;
  return QUIET.some((q) => q.value === key) ? key : "custom";
}

export default function NotificationSettingsScreen() {
  const handle = useErrorHandler();
  const prefs = useLoad(() => api.getNotificationPrefs(), [], { fallback: "Could not load your settings." });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save(patch: Partial<NotificationPrefs>) {
    if (!prefs.data) return;
    const before = prefs.data;
    prefs.setData({ ...before, ...patch });
    setSaving(true);
    setError(null);
    try {
      prefs.setData(await api.updateNotificationPrefs(patch));
    } catch (err) {
      prefs.setData(before);
      setError(handle(err, "Could not save. Try again."));
    } finally {
      setSaving(false);
    }
  }

  const p = prefs.data;
  const qk = p ? quietKey(p) : "off";
  const quietOptions =
    qk === "custom" && p
      ? [...QUIET, { value: "custom", label: `${minuteLabel(p.quietStartMin ?? 0)} – ${minuteLabel(p.quietEndMin ?? 0)}` }]
      : QUIET;

  return (
    <ScrollScreen>
      <StateView loading={prefs.loading} error={prefs.error} onRetry={() => void prefs.reload()}>
        {p ? (
          <>
            <Muted>Visit updates always reach your Docbook inbox. Choose the other ways we reach you.</Muted>
            <Panel>
              <ToggleRow label="Push notifications" value={p.push} disabled={saving} onChange={(v) => void save({ push: v })} />
              <ToggleRow label="SMS" value={p.sms} disabled={saving} onChange={(v) => void save({ sms: v })} />
              <ToggleRow label="WhatsApp" value={p.whatsapp} disabled={saving} onChange={(v) => void save({ whatsapp: v })} />
              <ToggleRow label="Email" value={p.email} disabled={saving} onChange={(v) => void save({ email: v })} />
              <ToggleRow
                label="News from my doctors and clinics"
                hint="Health camps, timings and announcements"
                value={p.announcements}
                disabled={saving}
                onChange={(v) => void save({ announcements: v })}
              />
            </Panel>
            <Panel>
              <Label>Quiet hours (India time)</Label>
              <Muted>No SMS, push or WhatsApp during these hours. Email still arrives.</Muted>
              <ChipRow
                wrap
                options={quietOptions}
                value={qk}
                onChange={(k) => {
                  if (k === "custom") return;
                  if (k === "off") return void save({ quietStartMin: null, quietEndMin: null });
                  const [s, e] = k.split("-").map(Number);
                  void save({ quietStartMin: (s ?? 0) * 60, quietEndMin: (e ?? 0) * 60 });
                }}
              />
            </Panel>
            <ErrorText>{error}</ErrorText>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
