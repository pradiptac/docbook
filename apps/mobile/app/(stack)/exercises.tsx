import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  ExerciseItemView,
  ExerciseLogInput,
  MyExercisePlanView,
  MyExercisesView,
} from "@docbook/api-client";
import { IconTile, useContentLang } from "@/components/habits";
import { Tag, TagRow, WeekStrip } from "@/components/home-plans";
import {
  Button,
  Chip,
  ChipRow,
  ErrorText,
  Field,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { colors, hues, spacing, type } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const T = {
  en: {
    switchLang: "हिंदी में देखें",
    empty: "No exercise plan yet. Your doctor can set one at your visit.",
    from: (d: string) => `From ${d}`,
    day: (n: number, of: number) => `Day ${n} of ${of}`,
    weekDone: (d: number, t: number) => `${d} of ${t} days this week`,
    advice: "Your doctor's advice",
    today: "Today's exercises",
    how: "How to do it",
    hide: "Hide steps",
    done: "Done",
    markDone: "I did this",
    pain: "Pain after the exercises (0 = none, 10 = worst)",
    hurtQ: "Did any exercise hurt?",
    no: "No",
    note: "Anything to tell your doctor? (optional)",
    save: "Save",
    saved: "Saved",
    allDone: "All done for today. Well done.",
    startsOn: (d: string) => `This plan starts on ${d}.`,
    past: "Earlier plans",
    cert: "Your certificate",
    status: {
      active: "Active",
      finished: "Finished",
      done: "Completed",
      stopped: "Stopped",
    } as Record<string, string>,
    painHigh: "Your doctor has been told. If the pain is bad, stop and rest.",
  },
  hi: {
    switchLang: "View in English",
    empty: "अभी कोई व्यायाम योजना नहीं है। आपके डॉक्टर विज़िट पर बना सकते हैं।",
    from: (d: string) => `${d} से`,
    day: (n: number, of: number) => `दिन ${n} / ${of}`,
    weekDone: (d: number, t: number) => `इस हफ़्ते ${t} में से ${d} दिन`,
    advice: "डॉक्टर की सलाह",
    today: "आज के व्यायाम",
    how: "कैसे करें",
    hide: "चरण छिपाएँ",
    done: "हो गया",
    markDone: "मैंने किया",
    pain: "व्यायाम के बाद दर्द (0 = नहीं, 10 = सबसे ज़्यादा)",
    hurtQ: "क्या किसी व्यायाम से दर्द हुआ?",
    no: "नहीं",
    note: "डॉक्टर को कुछ बताना है? (वैकल्पिक)",
    save: "सेव करें",
    saved: "सेव हो गया",
    allDone: "आज के सब व्यायाम हो गए। बहुत बढ़िया।",
    startsOn: (d: string) => `यह योजना ${d} से शुरू होगी।`,
    past: "पिछली योजनाएँ",
    cert: "आपका प्रमाण पत्र",
    status: {
      active: "चालू",
      finished: "पूरी हुई",
      done: "पूरी हुई",
      stopped: "रोकी गई",
    } as Record<string, string>,
    painHigh: "आपके डॉक्टर को बता दिया गया है। दर्द ज़्यादा हो तो रुकें और आराम करें।",
  },
};
type Text_ = (typeof T)["en"];

/** Plan L4: home exercise plans from the doctor: tick each exercise, note pain, and see the week. */
export default function ExercisesScreen() {
  const initial = useContentLang();
  const [lang, setLang] = useState<"en" | "hi">(initial);
  const data = useLoad<MyExercisesView>(
    () => api.getMyExercises(lang),
    [lang],
    {
      fallback: "Could not load your exercises.",
      offlineKey: `exercises-${lang}`,
    },
  );
  const t = T[lang];
  const d = data.data;
  const replace = (p: MyExercisePlanView) =>
    data.setData((prev) =>
      prev
        ? { ...prev, active: prev.active.map((x) => (x.id === p.id ? p : x)) }
        : prev,
    );
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "My exercises", headerTitle: "My exercises" }}
      />
      <View style={{ flexDirection: "row" }}>
        <Chip
          label={t.switchLang}
          selected={false}
          onPress={() => setLang(lang === "hi" ? "en" : "hi")}
        />
      </View>
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
        empty={!!d && !d.active.length && !d.past.length}
        emptyText={t.empty}
      >
        {d ? (
          <>
            {d.active.map((p) => (
              <PlanCard
                key={p.id}
                plan={p}
                t={t}
                onChange={replace}
                onSaved={() => void data.reload({ silent: true })}
              />
            ))}
            {d.past.length ? (
              <Panel style={{ gap: spacing.sm }}>
                <SectionTitle>{t.past}</SectionTitle>
                {d.past.map((p) => (
                  <View
                    key={p.id}
                    style={{
                      flexDirection: "row",
                      gap: spacing.md,
                      alignItems: "flex-start",
                    }}
                  >
                    <IconTile
                      icon="calendar-outline"
                      hue="lavender"
                      size={36}
                    />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text
                        style={[
                          type.subhead,
                          { color: colors.ink, fontWeight: "600" },
                        ]}
                      >
                        {p.title}
                      </Text>
                      <Muted>{`${p.doctorName} · ${p.startsLabel} – ${p.endsLabel}`}</Muted>
                      <TagRow>
                        <Tag
                          label={t.status[p.status] ?? p.status}
                          hue={p.status === "stopped" ? "rose" : "mint"}
                        />
                        {p.started ? (
                          <Tag
                            label={`${p.progress.full + p.progress.partly} / ${p.progress.totalDays}`}
                            hue="sky"
                          />
                        ) : null}
                      </TagRow>
                      {p.certificate ? (
                        <Button
                          compact
                          variant="ghost"
                          label={t.cert}
                          onPress={() =>
                            router.push(`/plan-certificate?id=${p.id}`)
                          }
                        />
                      ) : null}
                    </View>
                  </View>
                ))}
              </Panel>
            ) : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function PlanCard({
  plan: p,
  t,
  onChange,
  onSaved,
}: {
  plan: MyExercisePlanView;
  t: Text_;
  onChange: (p: MyExercisePlanView) => void;
  onSaved: () => void;
}) {
  const handle = useErrorHandler();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState(p.today.note ?? "");
  const [noteSaved, setNoteSaved] = useState(false);
  const canLog = p.running && p.started;

  async function log(key: string, body: ExerciseLogInput) {
    setBusy(key);
    setError(null);
    try {
      const r = await api.logExerciseDay(p.id, body);
      onChange({ ...p, today: r.today });
      onSaved();
      return true;
    } catch (e) {
      setError(handle(e, "Could not save. Please try again."));
      return false;
    } finally {
      setBusy(null);
    }
  }

  const allDone =
    p.items.length > 0 && p.items.every((i) => p.today.done.includes(i.id));
  return (
    <>
      <Panel style={{ gap: spacing.md }}>
        <View
          style={{
            flexDirection: "row",
            gap: spacing.md,
            alignItems: "center",
          }}
        >
          <IconTile icon="barbell-outline" hue="teal" />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: colors.ink }]}>
              {p.title}
            </Text>
            <Muted>{`${t.from(p.doctorName)}${p.forName ? ` · ${p.forName}` : ""} · ${p.startsLabel} – ${p.endsLabel}`}</Muted>
          </View>
        </View>
        <TagRow>
          {p.started ? (
            <Tag label={t.day(p.dayNumber, p.progress.totalDays)} hue="sky" />
          ) : null}
          {p.started ? (
            <Tag
              label={t.weekDone(p.progress.week.done, p.progress.week.target)}
              hue="lavender"
            />
          ) : null}
        </TagRow>
        <WeekStrip days={p.week} />
        {!p.started ? (
          <Notice tone="grey" icon="calendar-outline">
            {t.startsOn(p.startsLabel)}
          </Notice>
        ) : null}
      </Panel>

      {p.note ? (
        <Panel style={{ backgroundColor: hues.lavender.soft, gap: 4 }}>
          <Text
            style={[
              type.subhead,
              { color: hues.lavender.ink, fontWeight: "600" },
            ]}
          >
            {t.advice}
          </Text>
          <Text style={[type.body, { color: colors.ink }]}>{p.note}</Text>
        </Panel>
      ) : null}

      <SectionTitle>{t.today}</SectionTitle>
      {p.items.map((it) => (
        <ExerciseItem
          key={it.id}
          item={it}
          t={t}
          done={p.today.done.includes(it.id)}
          busy={busy === it.id}
          disabled={!canLog}
          onToggle={() =>
            void log(it.id, {
              itemId: it.id,
              done: !p.today.done.includes(it.id),
            })
          }
        />
      ))}
      {allDone ? <Notice tone="mint">{t.allDone}</Notice> : null}

      {canLog ? (
        <Panel style={{ gap: spacing.md }}>
          <Text
            style={[type.subhead, { color: colors.ink, fontWeight: "600" }]}
          >
            {t.pain}
          </Text>
          <ChipRow
            wrap
            options={Array.from({ length: 11 }, (_, n) => ({
              value: n,
              label: String(n),
            }))}
            value={p.today.pain}
            onChange={(n) =>
              void log("pain", { pain: p.today.pain === n ? null : n })
            }
          />
          {(p.today.pain ?? 0) >= 7 ? (
            <Notice tone="amber">{t.painHigh}</Notice>
          ) : null}
          <Text
            style={[type.subhead, { color: colors.ink, fontWeight: "600" }]}
          >
            {t.hurtQ}
          </Text>
          <ChipRow
            wrap
            options={[
              { value: "", label: t.no },
              ...p.items.map((i) => ({ value: i.id, label: i.title })),
            ]}
            value={p.today.hurt ? (p.today.hurtItem ?? "") : ""}
            onChange={(v) =>
              void log(
                "hurt",
                v
                  ? { hurt: true, hurtItem: v }
                  : { hurt: false, hurtItem: null },
              )
            }
          />
          <Field
            value={note}
            onChangeText={(v) => {
              setNote(v);
              setNoteSaved(false);
            }}
            placeholder={t.note}
            accessibilityLabel={t.note}
            multiline
            maxLength={300}
          />
          <Button
            compact
            variant="ghost"
            label={noteSaved ? t.saved : t.save}
            loading={busy === "note"}
            disabled={noteSaved}
            onPress={async () => {
              if (await log("note", { note })) setNoteSaved(true);
            }}
          />
          <ErrorText>{error}</ErrorText>
        </Panel>
      ) : (
        <ErrorText>{error}</ErrorText>
      )}
    </>
  );
}

function ExerciseItem({
  item,
  t,
  done,
  busy,
  disabled,
  onToggle,
}: {
  item: ExerciseItemView;
  t: Text_;
  done: boolean;
  busy: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Panel
      style={{
        gap: spacing.sm,
        borderWidth: done ? 1 : 0,
        borderColor: hues.mint.ink,
      }}
    >
      <View
        style={{ flexDirection: "row", gap: spacing.md, alignItems: "center" }}
      >
        <IconTile
          icon={done ? "checkmark-circle" : "fitness-outline"}
          hue={done ? "mint" : "teal"}
          size={36}
        />
        <View style={{ flex: 1 }}>
          <Text
            style={[type.subhead, { color: colors.ink, fontWeight: "600" }]}
          >
            {item.title}
          </Text>
          <Muted>{item.dose}</Muted>
        </View>
      </View>
      {item.note ? (
        <Text style={[type.caption, { color: colors.muted }]}>{item.note}</Text>
      ) : null}
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
      >
        <Ionicons
          name={open ? "chevron-up" : "chevron-down"}
          size={14}
          color={colors.primary}
        />
        <Text
          style={{ color: colors.primary, fontWeight: "600", fontSize: 14 }}
        >
          {open ? t.hide : t.how}
        </Text>
      </Pressable>
      {open ? (
        <View style={{ gap: 6 }}>
          {item.steps.map((s, i) => (
            <View key={i} style={{ flexDirection: "row", gap: spacing.sm }}>
              <Text
                style={[
                  type.caption,
                  { color: hues.teal.ink, fontWeight: "700", width: 16 },
                ]}
              >
                {i + 1}
              </Text>
              <Text style={[type.body, { color: colors.ink, flex: 1 }]}>
                {s}
              </Text>
            </View>
          ))}
          {item.caution ? <Notice tone="amber">{item.caution}</Notice> : null}
        </View>
      ) : null}
      <Button
        compact
        variant={done ? "ghost" : "primary"}
        label={done ? `✓ ${t.done}` : t.markDone}
        loading={busy}
        disabled={disabled}
        onPress={onToggle}
      />
    </Panel>
  );
}
