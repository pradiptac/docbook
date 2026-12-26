import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, Stack } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  DietLogInput,
  MyDietPlanView,
  MyDietView,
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
import { colors, hues, spacing, type, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const T = {
  en: {
    switchLang: "हिंदी में देखें",
    empty: "No diet plan yet. Your doctor can set one at your visit.",
    from: (d: string) => `From ${d}`,
    day: (n: number, of: number) => `Day ${n} of ${of}`,
    advice: "Your doctor's advice",
    meals: "Today's meals",
    ate: "Ate this",
    eaten: "Eaten",
    plate: "What was on your main plate today?",
    plateHint:
      "Half vegetables, a quarter dal or protein, a quarter roti or rice.",
    balanced: "A balanced plate. Well done.",
    water: "Water",
    glasses: (n: number, of: number) => `${n} of ${of} glasses`,
    less: "One less glass",
    more: "One more glass",
    avoid: "Keep away from",
    enjoy: "Have more of",
    keptQ: "Did you keep away from these today?",
    yes: "Yes",
    notToday: "Not today",
    keptYes: "Well done. Keep it up.",
    keptNo: "That's okay. Tomorrow is a new day.",
    weight: "Weight in kg (optional)",
    weightHint: "Weigh at the same time each day, before breakfast.",
    note: "Anything to tell your doctor? (optional)",
    save: "Save",
    saved: "Saved",
    startsOn: (d: string) => `This plan starts on ${d}.`,
    past: "Earlier plans",
    cert: "Your certificate",
    status: {
      active: "Active",
      finished: "Finished",
      done: "Completed",
      stopped: "Stopped",
    } as Record<string, string>,
  },
  hi: {
    switchLang: "View in English",
    empty: "अभी कोई डाइट प्लान नहीं है। आपके डॉक्टर विज़िट पर बना सकते हैं।",
    from: (d: string) => `${d} से`,
    day: (n: number, of: number) => `दिन ${n} / ${of}`,
    advice: "डॉक्टर की सलाह",
    meals: "आज का खाना",
    ate: "खा लिया",
    eaten: "खाया",
    plate: "आज आपकी मुख्य थाली में क्या था?",
    plateHint: "आधी सब्ज़ी, चौथाई दाल या प्रोटीन, चौथाई रोटी या चावल।",
    balanced: "संतुलित थाली। बहुत बढ़िया।",
    water: "पानी",
    glasses: (n: number, of: number) => `${of} में से ${n} गिलास`,
    less: "एक गिलास कम",
    more: "एक गिलास और",
    avoid: "इनसे दूर रहें",
    enjoy: "ये ज़्यादा लें",
    keptQ: "क्या आज आप इनसे दूर रहे?",
    yes: "हाँ",
    notToday: "आज नहीं",
    keptYes: "बहुत बढ़िया। ऐसे ही चलते रहें।",
    keptNo: "कोई बात नहीं। कल नया दिन है।",
    weight: "वज़न किलो में (वैकल्पिक)",
    weightHint: "रोज़ एक ही समय पर, नाश्ते से पहले वज़न लें।",
    note: "डॉक्टर को कुछ बताना है? (वैकल्पिक)",
    save: "सेव करें",
    saved: "सेव हो गया",
    startsOn: (d: string) => `यह प्लान ${d} से शुरू होगा।`,
    past: "पिछली योजनाएँ",
    cert: "आपका प्रमाण पत्र",
    status: {
      active: "चालू",
      finished: "पूरा हुआ",
      done: "पूरा हुआ",
      stopped: "रोका गया",
    } as Record<string, string>,
  },
};
type Text_ = (typeof T)["en"];

const PLATE_HUE: Record<string, Hue> = {
  veg: "mint",
  protein: "peach",
  grain: "amber",
  curd: "sky",
  fruit: "rose",
};
const BALANCED = ["veg", "protein", "grain"];

/** Plan L4: diet plans from the doctor: today's meals, the plate check, water, foods to avoid and weight. */
export default function DietScreen() {
  const initial = useContentLang();
  const [lang, setLang] = useState<"en" | "hi">(initial);
  const data = useLoad<MyDietView>(() => api.getMyDiet(lang), [lang], {
    fallback: "Could not load your diet plan.",
    offlineKey: `diet-${lang}`,
  });
  const t = T[lang];
  const d = data.data;
  const replace = (p: MyDietPlanView) =>
    data.setData((prev) =>
      prev
        ? { ...prev, active: prev.active.map((x) => (x.id === p.id ? p : x)) }
        : prev,
    );
  return (
    <ScrollScreen>
      <Stack.Screen
        options={{ title: "My diet plan", headerTitle: "My diet plan" }}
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
                plate={d.plate}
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
                            label={`${p.progress.logged} / ${p.progress.totalDays}`}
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
  plate,
  t,
  onChange,
  onSaved,
}: {
  plan: MyDietPlanView;
  plate: MyDietView["plate"];
  t: Text_;
  onChange: (p: MyDietPlanView) => void;
  onSaved: () => void;
}) {
  const handle = useErrorHandler();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [weight, setWeight] = useState(
    p.today.weightKg != null ? String(p.today.weightKg) : "",
  );
  const [weightSaved, setWeightSaved] = useState(p.today.weightKg != null);
  const [note, setNote] = useState(p.today.note ?? "");
  const [noteSaved, setNoteSaved] = useState(false);
  const canLog = p.running && p.started;

  async function log(key: string, body: DietLogInput) {
    setBusy(key);
    setError(null);
    try {
      const r = await api.logDietDay(p.id, body);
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

  const today = p.today;
  const balanced = BALANCED.every((g) => today.plate.includes(g));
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
          <IconTile icon="nutrition-outline" hue="peach" />
          <View style={{ flex: 1 }}>
            <Text style={[type.headline, { color: colors.ink }]}>
              {p.title}
            </Text>
            <Muted>{`${t.from(p.doctorName)}${p.forName ? ` · ${p.forName}` : ""} · ${p.startsLabel} – ${p.endsLabel}`}</Muted>
          </View>
        </View>
        <TagRow>
          <Tag label={p.foodTypeLabel} hue="mint" />
          {p.started ? (
            <Tag label={t.day(p.dayNumber, p.progress.totalDays)} hue="sky" />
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

      <SectionTitle>{t.meals}</SectionTitle>
      <Panel style={{ gap: spacing.sm }}>
        {p.meals.map((m) => {
          const eaten = today.meals.includes(m.id);
          return (
            <View
              key={m.id}
              style={{
                flexDirection: "row",
                gap: spacing.md,
                alignItems: "center",
                paddingVertical: 4,
              }}
            >
              <View
                style={{
                  backgroundColor: hues.sky.soft,
                  borderRadius: 999,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                }}
              >
                <Text
                  style={[
                    type.caption,
                    { color: hues.sky.ink, fontWeight: "600" },
                  ]}
                >
                  {m.timeLabel}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[type.caption, { color: colors.muted }]}>
                  {m.slotLabel}
                </Text>
                <Text style={[type.body, { color: colors.ink }]}>{m.text}</Text>
              </View>
              <Pressable
                onPress={() => void log(m.id, { mealId: m.id, done: !eaten })}
                disabled={!canLog || busy === m.id}
                accessibilityRole="button"
                accessibilityLabel={`${eaten ? t.eaten : t.ate}: ${m.slotLabel}`}
                accessibilityState={{ selected: eaten, disabled: !canLog }}
                style={({ pressed }) => [
                  {
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    backgroundColor: eaten ? hues.mint.ink : colors.greySoft,
                    opacity: !canLog ? 0.5 : pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Ionicons
                  name="checkmark"
                  size={14}
                  color={eaten ? colors.panel : colors.ink}
                />
                <Text
                  style={{
                    color: eaten ? colors.panel : colors.ink,
                    fontWeight: "600",
                    fontSize: 13,
                  }}
                >
                  {eaten ? t.eaten : t.ate}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </Panel>

      {canLog ? (
        <>
          <Panel style={{ gap: spacing.sm }}>
            <Text
              style={[type.subhead, { color: colors.ink, fontWeight: "600" }]}
            >
              {t.plate}
            </Text>
            <Muted>{t.plateHint}</Muted>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {plate.map((g) => {
                const on = today.plate.includes(g.key);
                const h = hues[PLATE_HUE[g.key] ?? "teal"];
                return (
                  <Pressable
                    key={g.key}
                    onPress={() =>
                      void log("plate", {
                        plate: on
                          ? today.plate.filter((x) => x !== g.key)
                          : [...today.plate, g.key],
                      })
                    }
                    disabled={busy === "plate"}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={g.label}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      borderRadius: 999,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      backgroundColor: on ? h.soft : colors.greySoft,
                      borderWidth: 1,
                      borderColor: on ? h.ink : "transparent",
                    }}
                  >
                    {on ? (
                      <Ionicons name="checkmark" size={13} color={h.ink} />
                    ) : null}
                    <Text
                      style={{
                        color: on ? h.ink : colors.ink,
                        fontSize: 13,
                        fontWeight: "600",
                      }}
                    >
                      {g.label}
                    </Text>
                    <Text
                      style={{ color: on ? h.ink : colors.muted, fontSize: 12 }}
                    >{`· ${g.hint}`}</Text>
                  </Pressable>
                );
              })}
            </View>
            {balanced ? <Notice tone="mint">{t.balanced}</Notice> : null}
          </Panel>

          <Panel style={{ gap: spacing.sm }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.md,
              }}
            >
              <IconTile icon="water-outline" hue="sky" />
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    type.subhead,
                    { color: colors.ink, fontWeight: "600" },
                  ]}
                >
                  {t.water}
                </Text>
                <Muted>{t.glasses(today.water, p.waterGlasses)}</Muted>
              </View>
              <RoundButton
                icon="remove"
                label={t.less}
                disabled={today.water <= 0 || busy === "water"}
                onPress={() => void log("water", { water: today.water - 1 })}
              />
              <RoundButton
                icon="add"
                label={t.more}
                primary
                disabled={today.water >= 30 || busy === "water"}
                onPress={() => void log("water", { water: today.water + 1 })}
              />
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {Array.from(
                { length: Math.max(p.waterGlasses, today.water) },
                (_, i) => (
                  <Pressable
                    key={i}
                    onPress={() =>
                      void log("water", {
                        water: today.water === i + 1 ? i : i + 1,
                      })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Glass ${i + 1}`}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 8,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor:
                        i < today.water ? hues.sky.soft : "transparent",
                    }}
                  >
                    <Ionicons
                      name={i < today.water ? "water" : "water-outline"}
                      size={18}
                      color={i < today.water ? hues.sky.ink : colors.muted}
                    />
                  </Pressable>
                ),
              )}
            </View>
          </Panel>
        </>
      ) : null}

      {p.avoid.length || p.enjoy.length ? (
        <Panel style={{ gap: spacing.sm }}>
          {p.avoid.length ? (
            <>
              <Text
                style={[
                  type.subhead,
                  { color: hues.rose.ink, fontWeight: "600" },
                ]}
              >
                {t.avoid}
              </Text>
              <TagRow>
                {p.avoid.map((a) => (
                  <Tag key={a.key} label={a.label} hue="rose" />
                ))}
              </TagRow>
            </>
          ) : null}
          {p.enjoy.length ? (
            <>
              <Text
                style={[
                  type.subhead,
                  { color: hues.mint.ink, fontWeight: "600" },
                ]}
              >
                {t.enjoy}
              </Text>
              <TagRow>
                {p.enjoy.map((a) => (
                  <Tag key={a.key} label={a.label} hue="mint" />
                ))}
              </TagRow>
            </>
          ) : null}
          {canLog && p.avoid.length ? (
            <>
              <Text
                style={[
                  type.body,
                  { color: colors.ink, marginTop: spacing.sm },
                ]}
              >
                {t.keptQ}
              </Text>
              <ChipRow
                options={[
                  { value: "yes", label: t.yes },
                  { value: "no", label: t.notToday },
                ]}
                value={
                  today.avoided == null ? null : today.avoided ? "yes" : "no"
                }
                onChange={(v) => {
                  const next = v === "yes";
                  void log("avoided", {
                    avoided: today.avoided === next ? null : next,
                  });
                }}
              />
              {today.avoided != null ? (
                <Muted>{today.avoided ? t.keptYes : t.keptNo}</Muted>
              ) : null}
            </>
          ) : null}
        </Panel>
      ) : null}

      {canLog ? (
        <Panel style={{ gap: spacing.sm }}>
          <Text
            style={[type.subhead, { color: colors.ink, fontWeight: "600" }]}
          >
            {t.weight}
          </Text>
          <View
            style={{
              flexDirection: "row",
              gap: spacing.sm,
              alignItems: "center",
            }}
          >
            <View style={{ flex: 1 }}>
              <Field
                value={weight}
                onChangeText={(v) => {
                  setWeight(v.replace(/[^0-9.]/g, ""));
                  setWeightSaved(false);
                }}
                keyboardType="decimal-pad"
                accessibilityLabel={t.weight}
                placeholder="kg"
              />
            </View>
            <Button
              compact
              variant="ghost"
              label={weightSaved ? t.saved : t.save}
              loading={busy === "weight"}
              disabled={weightSaved}
              onPress={async () => {
                if (
                  await log("weight", {
                    weightKg: weight.trim() ? Number(weight) : null,
                  })
                )
                  setWeightSaved(true);
              }}
            />
          </View>
          <Muted>{t.weightHint}</Muted>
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

function RoundButton({
  icon,
  label,
  onPress,
  disabled,
  primary,
}: {
  icon: "add" | "remove";
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: primary ? colors.primary : colors.greySoft,
        opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
      })}
    >
      <Ionicons
        name={icon}
        size={20}
        color={primary ? colors.onPrimary : colors.ink}
      />
    </Pressable>
  );
}
