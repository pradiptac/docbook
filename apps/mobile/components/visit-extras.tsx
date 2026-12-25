import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import type {
  AtHomeMatch,
  PlainVisitSummary,
  ThankYouNote,
  VisitQuestion,
  VisitSummary,
} from "@docbook/api-client";
import {
  Button,
  ButtonRow,
  ChipRow,
  ErrorText,
  Field,
  Label,
  LinkButton,
  Muted,
  Notice,
  Panel,
  ToggleRow,
  type IconName,
} from "@/components/ui";
import { api } from "@/lib/api";
import { colors, hues, type Hue } from "@/lib/theme";
import { useErrorHandler } from "@/lib/use-load";
import { sendOrQueue } from "@/lib/outbox";
import { ReadAloud } from "@/components/read-aloud";

const FEELINGS = [
  { value: "better", label: "Better" },
  { value: "same", label: "About the same" },
  { value: "worse", label: "Not better" },
] as const;

/** Coloured icon tile with a title beside it (the icon always sits next to the text). */
export function TileHeading({
  icon,
  hue,
  title,
  hint,
}: {
  icon: IconName;
  hue: Hue;
  title: string;
  hint?: string;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          backgroundColor: hues[hue].soft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={18} color={hues[hue].ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 16 }}>
          {title}
        </Text>
        {hint ? <Muted>{hint}</Muted> : null}
      </View>
    </View>
  );
}

/** "How are you feeling?" with a follow-through when the answer is "Not better". */
export function FeelingPanel({
  summary,
  reload,
}: {
  summary: VisitSummary;
  reload: () => Promise<void>;
}) {
  const handle = useErrorHandler();
  const [value, setValue] = useState<string | null>(summary.feeling);
  const [note, setNote] = useState("");
  const [sent, setSent] = useState<string | null>(summary.feelingNote ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function answer(f: "better" | "same" | "worse") {
    setValue(f);
    setError(null);
    try {
      // Plan H3: with no signal the answer waits on the phone and sends later.
      await sendOrQueue({ kind: "feeling", visitId: summary.id, feeling: f }, "How you're feeling");
    } catch (err) {
      setError(handle(err, "Could not save."));
    }
  }

  async function sendNote() {
    setBusy(true);
    setError(null);
    try {
      await api.answerFeelingNote(summary.id, note.trim());
      setSent(note.trim());
      setNote("");
      await reload();
    } catch (err) {
      setError(handle(err, "Could not send."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel style={{ gap: 10 }}>
      <TileHeading
        icon="pulse-outline"
        hue="teal"
        title="How are you feeling since the visit?"
      />
      <ChipRow
        wrap
        options={FEELINGS}
        value={value as (typeof FEELINGS)[number]["value"] | null}
        onChange={(f) => void answer(f)}
      />
      {value && value !== "worse" ? (
        <Muted>Thanks for letting us know.</Muted>
      ) : null}
      {value === "worse" ? (
        <View
          style={{
            gap: 8,
            backgroundColor: hues.rose.soft,
            borderRadius: 12,
            padding: 12,
          }}
        >
          <Text style={{ color: hues.rose.ink, fontWeight: "600" }}>
            We have told {summary.doctor.name}. If it feels urgent, book a visit
            or call the clinic.
          </Text>
          {sent ? (
            <Text style={{ color: colors.ink }}>
              <Text style={{ fontWeight: "700" }}>You wrote: </Text>
              {sent}
            </Text>
          ) : null}
          <Label>
            {sent
              ? "Anything new to add?"
              : "What is bothering you? (optional)"}
          </Label>
          <Field
            value={note}
            onChangeText={(v) => setNote(v.slice(0, 300))}
            placeholder="e.g. The fever came back last night"
            multiline
            style={{
              minHeight: 64,
              textAlignVertical: "top",
              backgroundColor: colors.panel,
            }}
          />
          <ButtonRow>
            <Button
              flex
              compact
              label={`Send to the doctor`}
              onPress={() => void sendNote()}
              loading={busy}
              disabled={!note.trim()}
            />
            <Button
              flex
              compact
              variant="ghost"
              label="Book a follow-up"
              onPress={() => router.push(`/book/${summary.doctor.slug}`)}
            />
          </ButtonRow>
          <LinkButton
            label="Severe? Call 112"
            tone="danger"
            onPress={() => void Linking.openURL("tel:112")}
          />
        </View>
      ) : null}
      <ErrorText>{error}</ErrorText>
    </Panel>
  );
}

/** "In short": the visit in plain words. */
export function PlainPanel({ plain }: { plain: PlainVisitSummary }) {
  if (plain.empty) return null;
  return (
    <Panel style={{ gap: 10 }}>
      <TileHeading icon="list-outline" hue="mint" title="In short" />
      {/* Plan H4: the summary is written in English. */}
      <ReadAloud
        lang="en"
        label="Listen to the summary"
        text={[
          plain.why ? `Why you came: ${plain.why}` : "",
          plain.found ? `What the doctor found: ${plain.found}` : "",
          ...(plain.todo.length ? ["What to do:", ...plain.todo.map((x) => x.replace(/^•\s*/, ""))] : []),
          plain.watchFor ?? "",
        ]}
      />
      {plain.why ? (
        <Part
          icon="chatbubble-ellipses-outline"
          hue="sky"
          label="Why you came"
          text={plain.why}
        />
      ) : null}
      {plain.found ? (
        <Part
          icon="search-outline"
          hue="lavender"
          label="What the doctor found"
          text={plain.found}
        />
      ) : null}
      {plain.todo.length ? (
        <Part
          icon="checkbox-outline"
          hue="mint"
          label="What to do"
          text={plain.todo.join("\n")}
        />
      ) : null}
      {plain.watchFor ? (
        <Notice tone="amber" icon="alert-circle-outline">
          {plain.watchFor}
        </Notice>
      ) : null}
    </Panel>
  );
}

function Part({
  icon,
  hue,
  label,
  text,
}: {
  icon: IconName;
  hue: Hue;
  label: string;
  text: string;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 10 }}>
      <View
        style={{
          width: 28,
          height: 28,
          borderRadius: 8,
          backgroundColor: hues[hue].soft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={15} color={hues[hue].ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: "600" }}>
          {label}
        </Text>
        <Text style={{ color: colors.ink, fontSize: 15, lineHeight: 21 }}>
          {text}
        </Text>
      </View>
    </View>
  );
}

/** Questions to ask at the next visit with the same doctor. */
export function QuestionsPanel({
  appointmentId,
  doctorName,
}: {
  appointmentId: string;
  doctorName: string;
}) {
  const handle = useErrorHandler();
  const [items, setItems] = useState<VisitQuestion[] | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    api
      .visitQuestions(appointmentId)
      .then((q) => live && setItems(q))
      .catch(() => live && setItems([]));
    return () => {
      live = false;
    };
  }, [appointmentId]);

  async function add() {
    setBusy(true);
    setError(null);
    try {
      const q = await api.addVisitQuestion(appointmentId, text.trim());
      setItems((cur) => [...(cur ?? []), q]);
      setText("");
    } catch (err) {
      setError(handle(err, "Could not add the question."));
    } finally {
      setBusy(false);
    }
  }

  async function toggle(q: VisitQuestion) {
    setItems(
      (cur) =>
        cur?.map((x) => (x.id === q.id ? { ...x, done: !x.done } : x)) ?? null,
    );
    await api.setVisitQuestionDone(q.id, !q.done).catch(() => null);
  }

  async function remove(q: VisitQuestion) {
    setItems((cur) => cur?.filter((x) => x.id !== q.id) ?? null);
    await api.deleteVisitQuestion(q.id).catch(() => null);
  }

  if (items === null) return null;
  return (
    <Panel style={{ gap: 10 }}>
      <TileHeading
        icon="help-circle-outline"
        hue="lavender"
        title="Questions for your next visit"
        hint={`Write them down when you think of them. ${doctorName} sees open questions before you meet.`}
      />
      {items.length === 0 ? <Muted>No questions yet.</Muted> : null}
      {items.map((q) => (
        <View
          key={q.id}
          style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
        >
          <Pressable
            onPress={() => void toggle(q)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: q.done }}
            accessibilityLabel={q.text}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              flex: 1,
              minHeight: 40,
            }}
          >
            <Ionicons
              name={q.done ? "checkbox" : "square-outline"}
              size={20}
              color={q.done ? hues.mint.ink : colors.muted}
            />
            <Text
              style={{
                flex: 1,
                color: q.done ? colors.muted : colors.ink,
                textDecorationLine: q.done ? "line-through" : "none",
              }}
            >
              {q.text}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void remove(q)}
            accessibilityRole="button"
            accessibilityLabel="Remove question"
            hitSlop={8}
          >
            <Ionicons name="close" size={18} color={colors.muted} />
          </Pressable>
        </View>
      ))}
      <Field
        value={text}
        onChangeText={(v) => setText(v.slice(0, 200))}
        placeholder="e.g. Can I stop the tablet once I feel better?"
      />
      <Button
        compact
        label="Add question"
        variant="ghost"
        onPress={() => void add()}
        loading={busy}
        disabled={text.trim().length < 3}
      />
      <ErrorText>{error}</ErrorText>
    </Panel>
  );
}

/** One thank-you note per completed visit. */
export function ThanksPanel({
  appointmentId,
  doctorName,
}: {
  appointmentId: string;
  doctorName: string;
}) {
  const handle = useErrorHandler();
  const [note, setNote] = useState<ThankYouNote | null | undefined>(undefined);
  const [text, setText] = useState("");
  const [publicOk, setPublicOk] = useState(true);
  const [showName, setShowName] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    api
      .visitThanks(appointmentId)
      .then((r) => live && setNote(r.note))
      .catch(() => live && setNote(null));
    return () => {
      live = false;
    };
  }, [appointmentId]);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      setNote(
        await api.sendVisitThanks(appointmentId, {
          body: text.trim(),
          publicOk,
          showName,
        }),
      );
    } catch (err) {
      setError(handle(err, "Could not send. Try again."));
    } finally {
      setBusy(false);
    }
  }

  if (note === undefined) return null;
  return (
    <Panel style={{ gap: 10 }}>
      <TileHeading
        icon="heart-outline"
        hue="rose"
        title={
          note ? `You thanked ${doctorName}` : `Say thank you to ${doctorName}`
        }
        hint={
          note
            ? "Doctors read every note. It means a lot."
            : "A few kind words after a good visit."
        }
      />
      {note ? (
        <View
          style={{
            backgroundColor: hues.rose.soft,
            borderRadius: 12,
            padding: 12,
          }}
        >
          <Text style={{ color: colors.ink, lineHeight: 21 }}>
            “{note.body}”
          </Text>
        </View>
      ) : (
        <>
          <Field
            value={text}
            onChangeText={(v) => setText(v.slice(0, 300))}
            placeholder="e.g. Thank you for explaining everything so patiently."
            multiline
            accessibilityLabel="Your thank-you note"
            style={{ minHeight: 72, textAlignVertical: "top" }}
          />
          <Muted>
            {text.trim().length < 10
              ? "At least 10 characters"
              : `${300 - text.length} left`}
          </Muted>
          <ToggleRow
            label="The doctor may show it on their profile"
            value={publicOk}
            onChange={setPublicOk}
          />
          {publicOk ? (
            <ToggleRow
              label="Show my first name"
              hint="Otherwise it says “A patient”."
              value={showName}
              onChange={setShowName}
            />
          ) : null}
          <ErrorText>{error}</ErrorText>
          <Button
            label="Send thank-you"
            onPress={() => void send()}
            loading={busy}
            disabled={text.trim().length < 10}
          />
        </>
      )}
    </Panel>
  );
}

function ddmmyyyy(key: string) {
  const [y, m, d] = key.split("-");
  return `${d}/${m}/${y}`;
}

/** Plan E3: the prescribed medicine is already in the home cabinet. */
export function AtHomeHint({ home }: { home: AtHomeMatch }) {
  const expired = home.status === "expired";
  const until = home.usableUntil ? ddmmyyyy(home.usableUntil) : null;
  const hue: Hue = expired ? "rose" : "lavender";
  return (
    <Pressable
      onPress={() => router.push("/cabinet")}
      accessibilityRole="link"
      style={{ flexDirection: "row", gap: 6, alignItems: "flex-start", backgroundColor: hues[hue].soft, borderRadius: 8, padding: 8 }}
    >
      <Ionicons name="archive-outline" size={14} color={hues[hue].ink} style={{ marginTop: 1 }} />
      <Text style={{ flex: 1, color: hues[hue].ink, fontSize: 13, fontWeight: "600" }}>
        {expired
          ? `The ${home.name} at home expired on ${until}. Buy fresh and throw the old one away.`
          : `You may already have this at home: ${home.name}${home.quantity ? ` (${home.quantity})` : ""}${
              until ? `, use by ${until}` : ""
            }. Check before buying.`}
      </Text>
    </Pressable>
  );
}
