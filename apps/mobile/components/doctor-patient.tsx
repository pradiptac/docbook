import { useState } from "react";
import { Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { PatientActivityView, PatientBookView, PatientProgressView, VisitBriefView } from "@docbook/api-client";
import { Tag, TagRow } from "@/components/home-plans";
import { Stat, StatGrid } from "@/components/older-care";
import {
  Button,
  ButtonRow,
  Chip,
  ErrorText,
  Field,
  IconTile,
  Label,
  Muted,
  Notice,
  Panel,
  Pill,
  statusTone,
  type IconName,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate, formatIstDate, formatIstTime, statusLabel } from "@/lib/format";
import { colors, hues, type, type Hue } from "@/lib/theme";
import { useErrorHandler } from "@/lib/use-load";
import { webScreenHref } from "@/lib/web-session";

const num = (n: number) => n.toLocaleString("en-IN");

export function CardHeading({ icon, hue, title, hint }: { icon: IconName; hue: Hue; title: string; hint?: string | null }) {
  return (
    <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
      <IconTile icon={icon} tone={hue} size={40} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[type.headline, { color: colors.ink }]}>{title}</Text>
        {hint ? <Muted>{hint}</Muted> : null}
      </View>
    </View>
  );
}

const POINT = {
  warn: { icon: "alert-circle-outline", hue: "amber" },
  good: { icon: "checkmark-circle-outline", hue: "mint" },
  info: { icon: "information-circle-outline", hue: "sky" },
} as const;

/** What to know before one visit, things to check first. `links` adds the ways into the file and the consultation. */
export function VisitBriefCard({ brief: b, links }: { brief: VisitBriefView; links?: boolean }) {
  const rank = { warn: 0, good: 1, info: 2 };
  const points = [...b.points].sort((x, y) => rank[x.tone] - rank[y.tone]);
  return (
    <Panel style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
        <IconTile icon="clipboard-outline" tone="sky" size={40} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.headline, { color: colors.ink }]}>{b.patient}</Text>
          <Muted>{`${formatIstDate(b.startsAt)}, ${formatIstTime(b.startsAt)}`}</Muted>
          <Muted>{b.headline}</Muted>
          <View style={{ flexDirection: "row" }}>
            <Pill label={statusLabel(b.status)} tone={statusTone(b.status)} />
          </View>
        </View>
      </View>
      {points.map((p, i) => (
        <View key={`${p.key}-${i}`} style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
          <Ionicons name={POINT[p.tone].icon} size={18} color={hues[POINT[p.tone].hue].ink} style={{ marginTop: 1 }} />
          <Text style={[type.subhead, { flex: 1, color: colors.ink }]}>{p.text}</Text>
        </View>
      ))}
      {!points.length ? <Muted>Nothing noted yet for this visit.</Muted> : null}
      {links ? (
        <ButtonRow>
          <Button
            compact
            variant="ghost"
            label="Patient file"
            onPress={() => router.push(`/doctor-patient?key=${encodeURIComponent(b.patientKey)}`)}
          />
          <Button
            compact
            label="Consultation"
            onPress={() => router.push(webScreenHref(`/doctor/consult/${b.appointmentId}`, "Consultation"))}
          />
        </ButtonRow>
      ) : null}
    </Panel>
  );
}

/** The patient's last 7 days from the health tracker, and the target the doctor sets. */
export function PatientActivityCard({
  patientKey,
  activity: a,
  onChanged,
}: {
  patientKey: string;
  activity: PatientActivityView;
  onChanged: (next: PatientActivityView) => void;
}) {
  const fail = useErrorHandler();
  const [editing, setEditing] = useState(false);
  const [steps, setSteps] = useState("");
  const [active, setActive] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const s = a.summary;
  const before = (v: number | null | undefined) => (v == null ? "" : ` (week before ${num(v)})`);

  function edit() {
    setSteps(a.target?.steps ? String(a.target.steps) : "");
    setActive(a.target?.active ? String(a.target.active) : "");
    setNote(a.target?.note ?? "");
    setDone(null);
    setError(null);
    setEditing(true);
  }
  async function save(input: { steps: string; active: string; note: string }) {
    setBusy(true);
    setError(null);
    try {
      const { target } = await api.setPatientActivityTarget(patientKey, input);
      onChanged({ ...a, target });
      setEditing(false);
      setDone(target ? "Saved. The patient has been told." : "Target removed.");
    } catch (e) {
      setError(fail(e, "Could not save the target."));
    }
    setBusy(false);
  }

  return (
    <Panel style={{ gap: 10 }}>
      <CardHeading
        icon="walk-outline"
        hue="mint"
        title="Activity"
        hint={s ? `${formatCalendarDate(s.from)} to ${formatCalendarDate(s.to)}` : null}
      />
      {!a.sharing ? <Muted>This patient has not shared their health tracker with you.</Muted> : null}
      {a.sharing && !s ? <Muted>No activity recorded in the last 7 days.</Muted> : null}
      {s ? (
        <StatGrid>
          {s.week.avgSteps != null ? (
            <Stat icon="footsteps-outline" hue="teal" label={`Steps a day${before(s.before.avgSteps)}`} value={num(s.week.avgSteps)} />
          ) : null}
          <Stat
            icon="timer-outline"
            hue="amber"
            label={`Active minutes${before(s.before.totalMinutes)}`}
            value={num(s.week.totalMinutes)}
          />
          <Stat icon="calendar-outline" hue="mint" label="Active days of 7" value={s.week.activeDays} />
          {s.week.resting != null ? (
            <Stat icon="heart-outline" hue="rose" label="Resting heart rate" value={`${s.week.resting} bpm`} />
          ) : null}
          {s.week.sleepHours != null ? (
            <Stat icon="moon-outline" hue="lavender" label="Sleep a night" value={`${s.week.sleepHours} h`} />
          ) : null}
          {s.readings ? (
            <Stat
              icon="pulse-outline"
              hue="peach"
              label={`Readings outside ${s.readings.targets === "doctor" ? "your" : "their own"} targets`}
              value={`${s.readings.outside} of ${s.readings.total}`}
            />
          ) : null}
        </StatGrid>
      ) : null}
      {a.target && !editing ? (
        <Notice tone="mint" icon="flag-outline">
          {`Your target: ${[
            a.target.steps ? `${num(a.target.steps)} steps a day` : null,
            a.target.active ? `${num(a.target.active)} active minutes a week` : null,
          ]
            .filter(Boolean)
            .join(", ")}${a.target.note ? `. “${a.target.note}”` : ""}`}
        </Notice>
      ) : null}
      {done ? <Notice tone="mint">{done}</Notice> : null}
      {editing ? (
        <>
          <Label>Steps a day (1,000 to 40,000)</Label>
          <Field
            value={steps}
            onChangeText={(v) => setSteps(v.replace(/\D/g, ""))}
            keyboardType="number-pad"
            maxLength={5}
            placeholder="For example: 6000"
            accessibilityLabel="Steps a day"
          />
          <Label>Active minutes a week (10 to 2,000)</Label>
          <Field
            value={active}
            onChangeText={(v) => setActive(v.replace(/\D/g, ""))}
            keyboardType="number-pad"
            maxLength={4}
            placeholder="For example: 150"
            accessibilityLabel="Active minutes a week"
          />
          <Label>Note for the patient (optional)</Label>
          <Field
            value={note}
            onChangeText={setNote}
            maxLength={200}
            placeholder="For example: walk after dinner"
            accessibilityLabel="Note for the patient"
          />
        </>
      ) : null}
      <ErrorText>{error}</ErrorText>
      {editing ? (
        <ButtonRow>
          <Button
            compact
            label="Save target"
            loading={busy}
            disabled={!steps && !active}
            onPress={() => void save({ steps, active, note })}
          />
          {a.target ? (
            <Button compact variant="ghost" label="Remove" disabled={busy} onPress={() => void save({ steps: "", active: "", note: "" })} />
          ) : null}
          <Button compact variant="ghost" label="Cancel" disabled={busy} onPress={() => setEditing(false)} />
        </ButtonRow>
      ) : a.canSetTarget ? (
        <ButtonRow>
          <Button compact variant="ghost" label={a.target ? "Change target" : "Set a target"} onPress={edit} />
        </ButtonRow>
      ) : null}
    </Panel>
  );
}

/** The doctor's own tags and note on a patient. */
export function PatientBookCard({ patientKey, book }: { patientKey: string; book: PatientBookView }) {
  const fail = useErrorHandler();
  const [saved, setSaved] = useState({ tags: book.tags, note: book.note ?? "" });
  const [tags, setTags] = useState(book.tags);
  const [note, setNote] = useState(book.note ?? "");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const has = (t: string) => tags.some((x) => x.toLowerCase() === t.toLowerCase());
  const offers = [...new Set([...book.known.map((k) => k.tag), ...book.suggested])].filter((t) => !has(t)).slice(0, 8);
  const changed = note !== saved.note || tags.join("\n") !== saved.tags.join("\n");

  function add(raw: string) {
    const t = raw.trim();
    setDone(false);
    if (t && !has(t) && tags.length < 8) setTags([...tags, t]);
    setText("");
  }
  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api.savePatientBook(patientKey, { tags, note });
      setSaved({ tags, note });
      setDone(true);
    } catch (e) {
      setError(fail(e, "Could not save."));
    }
    setBusy(false);
  }

  return (
    <Panel style={{ gap: 10 }}>
      <CardHeading icon="bookmark-outline" hue="lavender" title="Your tags and note" hint="Only you see these." />
      {tags.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {tags.map((t) => (
            <Chip
              key={t}
              label={`${t}  ×`}
              accessibilityLabel={`Remove tag ${t}`}
              selected
              onPress={() => {
                setDone(false);
                setTags(tags.filter((x) => x !== t));
              }}
            />
          ))}
        </View>
      ) : null}
      {tags.length < 8 ? (
        <>
          <Field
            value={text}
            onChangeText={setText}
            maxLength={24}
            placeholder="Add a tag, then press done"
            accessibilityLabel="Add a tag"
            returnKeyType="done"
            onSubmitEditing={() => add(text)}
          />
          {offers.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {offers.map((t) => (
                <Chip key={t} label={`+ ${t}`} selected={false} onPress={() => add(t)} />
              ))}
            </View>
          ) : null}
        </>
      ) : null}
      <Field
        value={note}
        onChangeText={(v) => {
          setDone(false);
          setNote(v);
        }}
        multiline
        maxLength={2000}
        style={{ minHeight: 80, textAlignVertical: "top" }}
        placeholder="A private note, for example: prefers evening calls"
        accessibilityLabel="Private note"
      />
      <ErrorText>{error}</ErrorText>
      {done ? <Notice tone="mint">Saved.</Notice> : null}
      {changed ? <Button compact label="Save" loading={busy} onPress={() => void save()} /> : null}
    </Panel>
  );
}

const TREND = {
  better: { label: "Better", hue: "mint", icon: "trending-up-outline" },
  worse: { label: "Needs a look", hue: "amber", icon: "alert-circle-outline" },
  steady: { label: "Steady", hue: "sky", icon: "remove-outline" },
} as const;

/** Latest readings with the way they are going, and medicine taking. */
export function PatientProgressCard({ progress: p }: { progress: PatientProgressView }) {
  const taken = p.adherence?.pct30 ?? null;
  if (!p.series.length && taken == null) return null;
  return (
    <Panel style={{ gap: 12 }}>
      <CardHeading icon="stats-chart-outline" hue="peach" title="Progress" hint="Shared readings over time" />
      {taken != null ? <Stat icon="medkit-outline" hue="teal" label="Medicines taken, last 30 days" value={`${taken}%`} /> : null}
      {p.series.map((s) => (
        <View key={s.type} style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <Text style={[type.subhead, { color: colors.ink, flexGrow: 1 }]}>{s.label}</Text>
            <Text style={[type.headline, { color: colors.ink }]}>
              {s.latest == null ? "–" : `${s.latest}${s.latest2 != null ? `/${s.latest2}` : ""} ${s.unit}`}
            </Text>
          </View>
          <TagRow>
            {s.trend ? <Tag label={TREND[s.trend].label} hue={TREND[s.trend].hue} icon={TREND[s.trend].icon} /> : null}
            {s.goal ? <Tag label={`Goal ${s.goal}`} hue="lavender" icon="flag-outline" /> : null}
          </TagRow>
        </View>
      ))}
    </Panel>
  );
}
