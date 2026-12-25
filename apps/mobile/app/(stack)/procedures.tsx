import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { Stack } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  MyProcedureView,
  MyProceduresView,
  ProcedureCheckinView,
  ProcedureRecoveryView,
} from "@docbook/api-client";
import { IconTile, useContentLang } from "@/components/habits";
import { PainStrip, STEP_KIND, Tag, painHue } from "@/components/procedures";
import {
  Button,
  ErrorText,
  Field,
  LinkButton,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { openSignedFile } from "@/lib/files";
import { openDocbookHref } from "@/lib/routes";
import { colors, hues, spacing, type, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const COPY = {
  en: {
    title: "My procedures",
    empty: "When your doctor plans a procedure for you, how to get ready and what to expect will appear here.",
    dayOf: (d: number, n: number) => `Day ${d} of ${n} after your procedure`,
    dayZero: "Today is the day of your procedure",
    after: "After your procedure",
    normal: "What is normal now",
    today: "How are you today?",
    pain: "Pain right now",
    painHint: "0 is no pain, 10 is the worst you can imagine",
    fever: "Fever (100.4°F / 38°C or more)?",
    feverShort: "Fever",
    yes: "Yes",
    no: "No",
    bleeding: "Bleeding",
    bleed: { none: "None", some: "A little", heavy: "A lot" } as Record<string, string>,
    swelling: "Swelling or redness",
    swell: { none: "None", same: "Same or less", worse: "Getting worse" } as Record<string, string>,
    note: "Anything else to tell your doctor? (optional)",
    photo: "Add a photo of the wound (optional)",
    photoPicked: "Photo added",
    save: "Save today's check-in",
    change: "Change today's answers",
    saved: "Thank you. Your check-in is saved.",
    painIs: (p: number) => `Pain ${p}/10`,
    callNow: "Please call the clinic now",
    callWhy: "Your answers show signs your doctor should know about today:",
    told: "Your doctor has been told.",
    call: "Call the clinic",
    noPhone: "Use the clinic's number from your visit or appointment message.",
    call112: "Call 112",
    emergency: "If it feels like an emergency, call 112.",
    days: "Your check-ins",
    review: (l: string, d: string) => `${l} due on ${d}`,
    book: "Book now",
    ended: "Daily check-ins have ended.",
    seePhoto: "See photo",
    doctor: "Doctor",
    for: "For",
    cost: "Expected cost",
    ready: (a: number, b: number) => `${a} of ${b} done`,
    next: "Next",
    steps: "Getting ready",
    info: "About this procedure",
    readIt: "I have read and understood",
    readOn: "You have read this",
    earlier: "Earlier",
    cancelled: "Cancelled",
    done: "Done",
    failed: "Could not save. Please try again.",
    photoFailed: "The check-in is saved, but the photo could not be added.",
  },
  hi: {
    title: "मेरी प्रक्रियाएँ",
    empty: "जब आपके डॉक्टर आपके लिए कोई प्रक्रिया तय करेंगे, तैयारी और क्या उम्मीद करें, यहाँ दिखेगा।",
    dayOf: (d: number, n: number) => `प्रक्रिया के बाद ${n} में से दिन ${d}`,
    dayZero: "आज आपकी प्रक्रिया का दिन है",
    after: "प्रक्रिया के बाद",
    normal: "अभी क्या सामान्य है",
    today: "आज आप कैसा महसूस कर रहे हैं?",
    pain: "अभी दर्द",
    painHint: "0 मतलब कोई दर्द नहीं, 10 मतलब सबसे ज़्यादा दर्द",
    fever: "बुख़ार (100.4°F / 38°C या ज़्यादा)?",
    feverShort: "बुख़ार",
    yes: "हाँ",
    no: "नहीं",
    bleeding: "ख़ून आना",
    bleed: { none: "बिल्कुल नहीं", some: "थोड़ा", heavy: "बहुत" } as Record<string, string>,
    swelling: "सूजन या लाली",
    swell: { none: "नहीं", same: "उतनी ही या कम", worse: "बढ़ रही है" } as Record<string, string>,
    note: "डॉक्टर को और कुछ बताना है? (वैकल्पिक)",
    photo: "घाव की फ़ोटो जोड़ें (वैकल्पिक)",
    photoPicked: "फ़ोटो जुड़ गई",
    save: "आज का हाल सेव करें",
    change: "आज के जवाब बदलें",
    saved: "धन्यवाद। आपका आज का हाल सेव हो गया।",
    painIs: (p: number) => `दर्द ${p}/10`,
    callNow: "कृपया अभी क्लिनिक को फ़ोन करें",
    callWhy: "आपके जवाबों में ऐसे लक्षण हैं जो डॉक्टर को आज पता होने चाहिए:",
    told: "आपके डॉक्टर को बता दिया गया है।",
    call: "क्लिनिक को फ़ोन करें",
    noPhone: "अपनी विज़िट या अपॉइंटमेंट संदेश में दिया क्लिनिक का नंबर इस्तेमाल करें।",
    call112: "112 पर फ़ोन करें",
    emergency: "अगर आपात स्थिति लगे तो 112 पर फ़ोन करें।",
    days: "आपके पिछले जवाब",
    review: (l: string, d: string) => `${l}: ${d}`,
    book: "अभी बुक करें",
    ended: "रोज़ का हाल बताने के दिन पूरे हो गए।",
    seePhoto: "फ़ोटो देखें",
    doctor: "डॉक्टर",
    for: "किसके लिए",
    cost: "अनुमानित ख़र्च",
    ready: (a: number, b: number) => `${b} में से ${a} पूरे`,
    next: "अगला",
    steps: "तैयारी",
    info: "इस प्रक्रिया के बारे में",
    readIt: "मैंने पढ़ लिया और समझ लिया",
    readOn: "आपने यह पढ़ लिया है",
    earlier: "पहले की",
    cancelled: "रद्द",
    done: "पूरी हुई",
    failed: "सेव नहीं हो सका। फिर से कोशिश करें।",
    photoFailed: "हाल सेव हो गया, पर फ़ोटो नहीं जुड़ पाई।",
  },
};
type Copy = (typeof COPY)["en"];

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T | null;
  options: { key: T; label: string; hue: Hue }[];
  onChange: (v: T) => void;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={[type.body, { color: colors.ink, fontWeight: "600" }]}>{label}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((o) => {
          const on = value === o.key;
          return (
            <Pressable
              key={o.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onChange(o.key)}
              style={{
                borderRadius: 999,
                borderWidth: 1,
                borderColor: on ? hues[o.hue].ink : colors.border,
                backgroundColor: on ? hues[o.hue].soft : colors.panel,
                paddingHorizontal: 16,
                paddingVertical: 9,
              }}
            >
              <Text style={[type.caption, { color: on ? hues[o.hue].ink : colors.ink, fontWeight: on ? "700" : "400" }]}>
                {o.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function InfoSheet({ p, c, onRead }: { p: MyProcedureView; c: Copy; onRead?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ backgroundColor: hues.lavender.soft, borderRadius: 12, padding: spacing.sm, gap: 8 }}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
      >
        <Ionicons name="document-text-outline" size={18} color={hues.lavender.ink} />
        <Text style={[type.body, { color: colors.ink, fontWeight: "600", flex: 1 }]}>{c.info}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.muted} />
      </Pressable>
      {open
        ? p.info.split(/\n{2,}/).map((para, i) => (
            <Text key={i} style={[type.body, { color: colors.ink, lineHeight: 22 }]}>
              {para}
            </Text>
          ))
        : null}
      {onRead ? (
        p.acknowledgedAt ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Ionicons name="checkmark-circle" size={16} color={hues.mint.ink} />
            <Text style={[type.caption, { color: hues.mint.ink, fontWeight: "600" }]}>{c.readOn}</Text>
          </View>
        ) : open ? (
          <Button label={c.readIt} variant="ghost" onPress={onRead} />
        ) : null
      ) : null}
    </View>
  );
}

/** Getting ready: the checklist, the next step and the information sheet. */
function PlanCard({ initial, c, onChanged }: { initial: MyProcedureView; c: Copy; onChanged: () => void }) {
  const handle = useErrorHandler();
  const [p, setP] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  async function tick(stepId: string, done: boolean) {
    setP((x) => ({
      ...x,
      steps: x.steps.map((s) => (s.id === stepId ? { ...s, done } : s)),
      doneCount: x.doneCount + (done ? 1 : -1),
    }));
    try {
      await api.checkProcedureStep(p.id, stepId, done);
    } catch (err) {
      setError(handle(err, c.failed));
      onChanged();
    }
  }

  async function read() {
    try {
      await api.acknowledgeProcedure(p.id);
      setP((x) => ({ ...x, acknowledgedAt: new Date().toISOString() }));
    } catch (err) {
      setError(handle(err, c.failed));
    }
  }

  return (
    <Panel style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
        <IconTile icon="calendar-outline" hue="peach" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{p.title}</Text>
          <Text style={[type.body, { color: colors.ink }]}>{p.whenLabel}</Text>
          {p.place ? <Muted>{p.place}</Muted> : null}
          <Muted>{`${c.doctor}: ${p.doctorName}${p.forName ? ` · ${c.for}: ${p.forName}` : ""}`}</Muted>
          {p.cost ? <Muted>{`${c.cost}: ${p.cost}`}</Muted> : null}
        </View>
        {p.steps.length ? (
          <Tag label={c.ready(p.doneCount, p.steps.length)} hue={p.doneCount === p.steps.length ? "mint" : "amber"} />
        ) : null}
      </View>
      {p.next ? (
        <View style={{ backgroundColor: hues.amber.soft, borderRadius: 12, padding: spacing.sm, flexDirection: "row", gap: 8 }}>
          <Ionicons name="alarm-outline" size={18} color={hues.amber.ink} />
          <Text style={[type.body, { color: colors.ink, flex: 1 }]}>
            <Text style={{ fontWeight: "700" }}>{`${c.next}${p.next.atLabel ? `, ${p.next.atLabel}` : ""}: `}</Text>
            {p.next.text}
          </Text>
        </View>
      ) : null}
      {p.steps.length ? (
        <>
          <Text style={[type.body, { color: colors.ink, fontWeight: "700" }]}>{c.steps}</Text>
          {p.steps.map((s) => {
            const k = STEP_KIND[s.kind] ?? STEP_KIND.other;
            return (
              <Pressable
                key={s.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: s.done }}
                onPress={() => void tick(s.id, !s.done)}
                style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", paddingVertical: 4 }}
              >
                <IconTile icon={k.icon} hue={k.hue} size={32} />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      type.body,
                      { color: s.done ? colors.muted : colors.ink, textDecorationLine: s.done ? "line-through" : "none" },
                    ]}
                  >
                    {s.text}
                  </Text>
                  {s.atLabel ? <Muted>{s.atLabel}</Muted> : null}
                </View>
                <Ionicons
                  name={s.done ? "checkmark-circle" : "ellipse-outline"}
                  size={24}
                  color={s.done ? hues.mint.ink : colors.border}
                />
              </Pressable>
            );
          })}
        </>
      ) : null}
      <InfoSheet p={p} c={c} onRead={() => void read()} />
      <Muted>{c.emergency}</Muted>
      <ErrorText>{error}</ErrorText>
    </Panel>
  );
}

/** Recovery at home: what is normal today, the daily check-in, warning signs and the follow-up. */
function RecoveryCard({ plan, c, lang }: { plan: MyProcedureView; c: Copy; lang: "en" | "hi" }) {
  const handle = useErrorHandler();
  const [rec, setRec] = useState<ProcedureRecoveryView>(plan.recovery!);
  const t = rec.today;
  const [editing, setEditing] = useState(!t);
  const [pain, setPain] = useState<number | null>(t?.pain ?? null);
  const [fever, setFever] = useState<"yes" | "no" | null>(t ? (t.fever ? "yes" : "no") : null);
  const [bleeding, setBleeding] = useState<"none" | "some" | "heavy" | null>((t?.bleeding as "none") ?? null);
  const [swelling, setSwelling] = useState<"none" | "same" | "worse" | null>((t?.swelling as "none") ?? null);
  const [note, setNote] = useState(t?.note ?? "");
  const [photo, setPhoto] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [phone, setPhone] = useState(plan.phone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const ready = pain != null && fever && bleeding && swelling;

  function put(ci: ProcedureCheckinView) {
    setRec((r) => ({
      ...r,
      today: ci,
      checkins: [...r.checkins.filter((x) => x.day !== ci.day), ci].sort((a, b) => a.day - b.day),
    }));
  }

  async function pick() {
    const res = await DocumentPicker.getDocumentAsync({
      type: ["image/jpeg", "image/png", "image/webp"],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0]);
  }

  async function save() {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.saveProcedureCheckin(
        plan.id,
        { pain: pain!, fever: fever === "yes", bleeding: bleeding!, swelling: swelling!, note },
        lang,
      );
      put(r.checkin);
      if (r.phone) setPhone(r.phone);
      if (photo) {
        try {
          const form = new FormData();
          form.append("file", {
            uri: photo.uri,
            name: photo.name,
            type: photo.mimeType ?? "image/jpeg",
          } as unknown as Blob);
          const pr = await api.uploadCheckinPhoto(plan.id, form, lang);
          put(pr.checkin);
        } catch (err) {
          setError(handle(err, c.photoFailed));
        }
        setPhoto(null);
      }
      setEditing(false);
      setJustSaved(true);
    } catch (err) {
      setError(handle(err, c.failed));
    } finally {
      setBusy(false);
    }
  }

  const today = rec.today;
  return (
    <Panel style={{ gap: spacing.md }}>
      <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
        <IconTile icon="heart-outline" hue="rose" />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{plan.title}</Text>
          <Text style={[type.body, { color: colors.ink }]}>
            {rec.active ? (rec.day === 0 ? c.dayZero : c.dayOf(rec.day, rec.days)) : c.after}
          </Text>
          <Muted>{`${c.doctor}: ${plan.doctorName}${plan.forName ? ` · ${plan.forName}` : ""}`}</Muted>
        </View>
      </View>

      {today?.warn && !editing ? (
        <View
          accessibilityRole="alert"
          style={{ backgroundColor: hues.rose.soft, borderRadius: 16, padding: spacing.md, gap: spacing.sm }}
        >
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <Ionicons name="call-outline" size={20} color={hues.rose.ink} />
            <Text style={[type.headline, { color: hues.rose.ink, flex: 1 }]}>{c.callNow}</Text>
          </View>
          <Text style={[type.body, { color: colors.ink }]}>{c.callWhy}</Text>
          {today.reasons.map((r) => (
            <Text key={r} style={[type.body, { color: colors.ink, fontWeight: "600" }]}>
              • {r}
            </Text>
          ))}
          <Text style={[type.body, { color: colors.ink }]}>{c.told}</Text>
          {phone ? (
            <Button
              label={`${c.call} · ${phone}`}
              onPress={() => void Linking.openURL(`tel:${phone.replace(/[^\d+]/g, "")}`)}
            />
          ) : (
            <Muted>{c.noPhone}</Muted>
          )}
          <Button label={c.call112} variant="ghost" onPress={() => void Linking.openURL("tel:112")} />
        </View>
      ) : null}

      {rec.expectToday ? (
        <Notice tone="sky" icon="information-circle-outline">
          {`${c.normal}: ${rec.expectToday}`}
        </Notice>
      ) : null}

      {rec.active ? (
        editing ? (
          <View style={{ gap: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: spacing.md }}>
            <Text style={[type.headline, { color: colors.ink }]}>{c.today}</Text>
            <View style={{ gap: 6 }}>
              <Text style={[type.body, { color: colors.ink, fontWeight: "600" }]}>{c.pain}</Text>
              <Muted>{c.painHint}</Muted>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {Array.from({ length: 11 }, (_, n) => {
                  const on = pain === n;
                  const h = hues[painHue(n)];
                  return (
                    <Pressable
                      key={n}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={c.painIs(n)}
                      onPress={() => setPain(n)}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 10,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: 1,
                        borderColor: on ? h.ink : colors.border,
                        backgroundColor: on ? h.soft : colors.panel,
                      }}
                    >
                      <Text style={{ fontWeight: "700", color: on ? h.ink : colors.ink }}>{n}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <Choice
              label={c.fever}
              value={fever}
              onChange={setFever}
              options={[
                { key: "no", label: c.no, hue: "mint" },
                { key: "yes", label: c.yes, hue: "rose" },
              ]}
            />
            <Choice
              label={c.bleeding}
              value={bleeding}
              onChange={setBleeding}
              options={[
                { key: "none", label: c.bleed.none!, hue: "mint" },
                { key: "some", label: c.bleed.some!, hue: "amber" },
                { key: "heavy", label: c.bleed.heavy!, hue: "rose" },
              ]}
            />
            <Choice
              label={c.swelling}
              value={swelling}
              onChange={setSwelling}
              options={[
                { key: "none", label: c.swell.none!, hue: "mint" },
                { key: "same", label: c.swell.same!, hue: "sky" },
                { key: "worse", label: c.swell.worse!, hue: "rose" },
              ]}
            />
            <Field
              value={note}
              onChangeText={setNote}
              placeholder={c.note}
              accessibilityLabel={c.note}
              multiline
              maxLength={500}
            />
            <Pressable
              onPress={() => void pick()}
              accessibilityRole="button"
              style={{
                flexDirection: "row",
                gap: 8,
                alignItems: "center",
                borderWidth: 1,
                borderStyle: "dashed",
                borderColor: colors.border,
                borderRadius: 12,
                padding: spacing.sm,
              }}
            >
              <Ionicons name={photo ? "image" : "camera-outline"} size={18} color={hues.teal.ink} />
              <Text style={[type.body, { color: colors.ink, flex: 1 }]}>{photo ? `${c.photoPicked}: ${photo.name}` : c.photo}</Text>
            </Pressable>
            <Button label={c.save} loading={busy} disabled={!ready} onPress={() => void save()} />
          </View>
        ) : today ? (
          <View style={{ backgroundColor: colors.bg, borderRadius: 12, padding: spacing.sm, gap: 6 }}>
            {justSaved && !today.warn ? (
              <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                <Ionicons name="checkmark-circle" size={18} color={hues.mint.ink} />
                <Text style={[type.body, { color: hues.mint.ink, fontWeight: "600" }]}>{c.saved}</Text>
              </View>
            ) : null}
            <Text style={[type.body, { color: colors.ink }]}>
              {`${c.painIs(today.pain)} · ${c.feverShort}: ${today.fever ? c.yes : c.no} · ${c.bleeding}: ${c.bleed[today.bleeding] ?? today.bleeding} · ${c.swelling}: ${c.swell[today.swelling] ?? today.swelling}`}
            </Text>
            {today.photoUrl ? (
              <LinkButton
                label={c.seePhoto}
                onPress={() =>
                  void openSignedFile(api.healthRecordUrl(today.photoUrl!), `recovery-day-${today.day}.jpg`).catch(() =>
                    setError(c.failed),
                  )
                }
              />
            ) : null}
            <Button
              label={c.change}
              variant="ghost"
              onPress={() => {
                setEditing(true);
                setJustSaved(false);
              }}
            />
          </View>
        ) : null
      ) : rec.days > 0 ? (
        <Muted>{c.ended}</Muted>
      ) : null}

      {rec.checkins.length ? (
        <View style={{ gap: 6 }}>
          <Text style={[type.body, { color: colors.ink, fontWeight: "700" }]}>{c.days}</Text>
          <PainStrip
            pains={rec.checkins.map((x) => ({ day: x.day, pain: x.pain, warn: x.warn }))}
            label={(d) => rec.checkins.find((x) => x.day === d)?.date.slice(0, 5) ?? `D${d}`}
          />
        </View>
      ) : null}

      {rec.review && rec.review.daysLeft >= 0 ? (
        <View
          style={{
            backgroundColor: hues.teal.soft,
            borderRadius: 12,
            padding: spacing.sm,
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.sm,
          }}
        >
          <Ionicons name="calendar-number-outline" size={20} color={hues.teal.ink} />
          <Text style={[type.body, { color: colors.ink, flex: 1, fontWeight: "600" }]}>
            {c.review(rec.review.label, rec.review.date)}
          </Text>
          {plan.bookHref ? (
            <Button label={c.book} compact onPress={() => openDocbookHref(plan.bookHref, c.book)} />
          ) : null}
        </View>
      ) : null}

      <InfoSheet p={plan} c={c} />
      {!today?.warn || editing ? <Muted>{c.emergency}</Muted> : null}
      <ErrorText>{error}</ErrorText>
    </Panel>
  );
}

/** Plan J: getting ready for a procedure and recovering at home afterwards. */
export default function ProceduresScreen() {
  const lang = useContentLang();
  const data = useLoad<MyProceduresView>(() => api.getMyProcedures(lang), [lang], {
    fallback: "Could not load your procedures.",
  });
  const d = data.data;
  const c = COPY[d?.lang ?? lang];

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: c.title, headerTitle: c.title }} />
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d ? (
          !d.upcoming.length && !d.recovery.length && !d.past.length ? (
            <Notice tone="sky" icon="calendar-outline">
              {c.empty}
            </Notice>
          ) : (
            <>
              {d.recovery.map((p) => (
                <RecoveryCard key={p.id} plan={p} c={c} lang={d.lang} />
              ))}
              {d.upcoming.map((p) => (
                <PlanCard key={p.id} initial={p} c={c} onChanged={() => void data.reload()} />
              ))}
              {d.past.length ? (
                <>
                  <SectionTitle>{c.earlier}</SectionTitle>
                  {d.past.map((p) => (
                    <Panel key={p.id} style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
                      <IconTile icon="time-outline" hue="sky" size={32} />
                      <View style={{ flex: 1 }}>
                        <Text style={[type.body, { color: colors.ink, fontWeight: "600" }]}>{p.title}</Text>
                        <Muted>{`${p.whenLabel} · ${p.doctorName}`}</Muted>
                      </View>
                      <Tag
                        label={p.status === "cancelled" ? c.cancelled : c.done}
                        hue={p.status === "cancelled" ? "grey" : "mint"}
                      />
                    </Panel>
                  ))}
                </>
              ) : null}
            </>
          )
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
