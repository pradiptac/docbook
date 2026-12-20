import { useState } from "react";
import { Text, View } from "react-native";
import { Stack, router } from "expo-router";
import type { WellnessReminders, WellnessSettings } from "@docbook/api-client";
import { Button, ChipRow, ErrorText, Label, Muted, Notice, Panel, ScrollScreen, StateView, ToggleRow } from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const EVERY = [30, 45, 60, 90, 120, 180, 240];
const MONTHS = [3, 6, 12, 24];
const TIMES = Array.from({ length: 48 }, (_, i) => i * 30);

function timeLabel(min: number, locale: string) {
  const d = new Date(Date.UTC(2026, 0, 1, Math.floor(min / 60), min % 60));
  return d.toLocaleTimeString(locale === "en" ? "en-IN" : `${locale}-IN`, { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
}

/** Patient: opt-in water, movement and checkup reminders with quiet hours. */
export default function WellnessScreen() {
  const t = useT();
  const { locale } = useLocale();
  const handle = useErrorHandler();
  const data = useLoad<WellnessReminders>(() => api.getWellnessReminders(), [], { fallback: t("labs.errGeneric") });
  const [draft, setDraft] = useState<WellnessSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const d = data.data;
  const s = draft ?? d?.settings ?? null;

  function set<K extends keyof WellnessSettings>(key: K, value: WellnessSettings[K]) {
    if (!s) return;
    setSaved(false);
    setDraft({ ...s, [key]: value });
  }

  async function save() {
    if (!s) return;
    setSaving(true);
    setError(null);
    try {
      const next = await api.saveWellnessReminders(s);
      data.setData(next);
      setDraft(null);
      setSaved(true);
    } catch (err) {
      setError(handle(err, t("labs.errGeneric")));
    } finally {
      setSaving(false);
    }
  }

  const every = EVERY.map((m) => ({ value: m, label: m < 60 || m % 60 ? t("labs.everyMin", { n: m }) : t("labs.everyHours", { n: m / 60 }) }));
  const times = TIMES.map((m) => ({ value: m, label: timeLabel(m, locale) }));
  const quietOn = s?.quietStartMin != null;

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: t("labs.wellTitle"), headerTitle: t("labs.wellTitle") }} />
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 22 }}>{t("labs.wellTitle")}</Text>
        <Muted>{t("labs.wellIntro")}</Muted>
      </View>
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d && !d.enabled ? <Notice tone="grey">{t("labs.errGeneric")}</Notice> : null}
        {s && d?.enabled ? (
          <>
            <Panel style={{ gap: 10 }}>
              <ToggleRow label={t("labs.wellWater")} hint={t("labs.wellWaterHint")} value={s.waterOn} onChange={(v) => set("waterOn", v)} />
              {s.waterOn ? (
                <View style={{ gap: 6 }}>
                  <Label>{t("labs.wellEvery")}</Label>
                  <ChipRow options={every} value={s.waterEveryMin} onChange={(v) => set("waterEveryMin", v)} />
                </View>
              ) : null}
            </Panel>
            <Panel style={{ gap: 10 }}>
              <ToggleRow label={t("labs.wellMove")} hint={t("labs.wellMoveHint")} value={s.moveOn} onChange={(v) => set("moveOn", v)} />
              {s.moveOn ? (
                <View style={{ gap: 6 }}>
                  <Label>{t("labs.wellEvery")}</Label>
                  <ChipRow options={every} value={s.moveEveryMin} onChange={(v) => set("moveEveryMin", v)} />
                </View>
              ) : null}
            </Panel>
            <Panel style={{ gap: 10 }}>
              <ToggleRow
                label={t("labs.wellCheckup")}
                hint={d.checkupDue ? t("labs.wellCheckupDue", { date: formatCalendarDate(d.checkupDue, { weekday: false }) }) : t("labs.wellCheckupNoVisit")}
                value={s.checkupOn}
                onChange={(v) => set("checkupOn", v)}
              />
              {s.checkupOn ? (
                <View style={{ gap: 6 }}>
                  <Label>{t("labs.wellCheckupEvery")}</Label>
                  <ChipRow
                    options={MONTHS.map((m) => ({ value: m, label: t("labs.months", { n: m }) }))}
                    value={s.checkupEveryMonths}
                    onChange={(v) => set("checkupEveryMonths", v)}
                  />
                </View>
              ) : null}
            </Panel>
            <Panel style={{ gap: 10 }}>
              <Text style={{ color: colors.ink, fontWeight: "700" }}>{t("labs.wellDay")}</Text>
              <Muted>{t("labs.wellDayHint")}</Muted>
              <Label>{t("labs.wellFrom")}</Label>
              <ChipRow options={times} value={s.dayStartMin} onChange={(v) => set("dayStartMin", v)} />
              <Label>{t("labs.wellTo")}</Label>
              <ChipRow options={times.filter((o) => o.value > s.dayStartMin)} value={s.dayEndMin} onChange={(v) => set("dayEndMin", v)} />
            </Panel>
            <Panel style={{ gap: 10 }}>
              <ToggleRow
                label={t("labs.wellQuiet")}
                hint={t("labs.wellQuietHint")}
                value={quietOn}
                onChange={(v) => {
                  setSaved(false);
                  setDraft({ ...s, quietStartMin: v ? 13 * 60 : null, quietEndMin: v ? 14 * 60 : null });
                }}
              />
              {quietOn ? (
                <>
                  <Label>{t("labs.wellFrom")}</Label>
                  <ChipRow options={times} value={s.quietStartMin} onChange={(v) => set("quietStartMin", v)} />
                  <Label>{t("labs.wellTo")}</Label>
                  <ChipRow options={times} value={s.quietEndMin} onChange={(v) => set("quietEndMin", v)} />
                </>
              ) : null}
            </Panel>
            <ErrorText>{error}</ErrorText>
            {saved ? <Notice>{t("labs.wellSaved")}</Notice> : null}
            <Button label={t("labs.wellSave")} onPress={() => void save()} loading={saving} disabled={!draft} />
            <Muted>{t("labs.wellPushNote")}</Muted>
            <Button variant="ghost" label={t("labs.wellPushLink")} onPress={() => router.push("/notification-settings")} />
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
