import { useMemo, useState } from "react";
import { RefreshControl, Switch, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import type { CampDeskView, CampReadingInput, DeskAttendee, EventHostSide } from "@docbook/api-client";
import { EventHead, ReadingTiles } from "@/components/events";
import { IconTile } from "@/components/habits";
import { Tag } from "@/components/procedures";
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
  ScrollScreen,
  SectionTitle,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { colors, hues, spacing, type, type Hue } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

type Ctx = "fasting" | "after_meal" | "random";
const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));

function ReadingForm({
  a,
  onSave,
  onCancel,
}: {
  a: DeskAttendee;
  onSave: (input: CampReadingInput) => Promise<void>;
  onCancel: () => void;
}) {
  const r = a.reading;
  const [sys, setSys] = useState(r?.systolic?.toString() ?? "");
  const [dia, setDia] = useState(r?.diastolic?.toString() ?? "");
  const [sugar, setSugar] = useState(r?.sugar?.toString() ?? "");
  const [ctx, setCtx] = useState<Ctx>(r?.sugarContext ?? "random");
  const [h, setH] = useState(r?.heightCm?.toString() ?? "");
  const [w, setW] = useState(r?.weightKg?.toString() ?? "");
  const [note, setNote] = useState(r?.note ?? "");
  const [consent, setConsent] = useState(r?.consent ?? false);
  const [busy, setBusy] = useState(false);
  const hn = num(h);
  const wn = num(w);
  const bmi = hn && wn && hn > 0 ? Math.round((wn / (hn / 100) ** 2) * 10) / 10 : null;
  async function save() {
    setBusy(true);
    try {
      await onSave({
        systolic: num(sys),
        diastolic: num(dia),
        sugar: num(sugar),
        sugarContext: sugar.trim() ? ctx : null,
        heightCm: hn,
        weightKg: wn,
        note: note.trim() || null,
        consent: a.hasAccount && consent,
      });
    } finally {
      setBusy(false);
    }
  }
  const pair = (label: string, value: string, set: (v: string) => void) => (
    <View style={{ flex: 1, gap: 4 }}>
      <Label>{label}</Label>
      <Field value={value} onChangeText={set} keyboardType="decimal-pad" maxLength={5} accessibilityLabel={label} />
    </View>
  );
  return (
    <View style={{ gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {pair("BP upper", sys, setSys)}
        {pair("BP lower", dia, setDia)}
      </View>
      <View style={{ flexDirection: "row", gap: spacing.sm }}>{pair("Sugar (mg/dL)", sugar, setSugar)}</View>
      <ChipRow<Ctx>
        options={[
          { value: "fasting", label: "Fasting" },
          { value: "after_meal", label: "After a meal" },
          { value: "random", label: "Any time" },
        ]}
        value={ctx}
        onChange={setCtx}
      />
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {pair("Height (cm)", h, setH)}
        {pair("Weight (kg)", w, setW)}
      </View>
      {bmi ? <Tag label={`BMI ${bmi}`} hue="lavender" /> : null}
      <Field value={note} onChangeText={setNote} placeholder="Note (optional)" maxLength={300} />
      {a.hasAccount ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
          <Switch value={consent} onValueChange={setConsent} accessibilityLabel="Agrees to save to health record" />
          <Text style={[type.subhead, { color: colors.ink, flex: 1 }]}>{`${a.name} agrees to save these readings to their Docbook health record.`}</Text>
        </View>
      ) : (
        <Muted>No Docbook account, so the readings stay with this camp.</Muted>
      )}
      <ButtonRow>
        <Button label="Save readings" onPress={() => void save()} loading={busy} disabled={busy} flex />
        <Button label="Cancel" variant="ghost" onPress={onCancel} flex />
      </ButtonRow>
    </View>
  );
}

/** Plan K4: the camp desk: check people in by code, add walk-ins and note readings. */
export default function CampDeskScreen() {
  const { side: raw, id = "" } = useLocalSearchParams<{ side?: string; id: string }>();
  const side: EventHostSide = raw === "clinics" ? "clinics" : "doctors";
  const handle = useErrorHandler();
  const data = useLoad<CampDeskView>(() => api.getCampDesk(side, id), [side, id], {
    fallback: "Could not load the camp desk.",
  });
  const [code, setCode] = useState("");
  const [walk, setWalk] = useState(false);
  const [wName, setWName] = useState("");
  const [wPhone, setWPhone] = useState("");
  const [wAge, setWAge] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const d = data.data;

  const people = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (d?.attendees ?? []).filter(
      (a) => !s || a.name.toLowerCase().includes(s) || a.code.toLowerCase().includes(s) || (a.phone ?? "").includes(s),
    );
  }, [d, q]);

  async function run(fn: () => Promise<string>) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      setMessage(await fn());
      await data.reload({ silent: true });
    } catch (err) {
      setError(handle(err, "Something went wrong. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  const checkIn = (by: { code: string } | { signupId: string }) =>
    run(async () => {
      const r = await api.campCheckIn(side, id, by);
      setCode("");
      return r.already ? `${r.attendee.name} is already checked in.` : `Checked in: ${r.attendee.name}.`;
    });

  const stats: { label: string; value: number; icon: React.ComponentProps<typeof IconTile>["icon"]; hue: Hue }[] = d
    ? [
        { label: "Booked", value: d.stats.booked, icon: "clipboard-outline", hue: "teal" },
        { label: d.today ? "Here today" : "Came", value: d.stats.checkedIn, icon: "person-add-outline", hue: "mint" },
        { label: "Walk-ins", value: d.stats.walkIns, icon: "walk-outline", hue: "peach" },
        { label: "Readings", value: d.stats.readings, icon: "pulse-outline", hue: "sky" },
        { label: "Follow-up", value: d.stats.followUp, icon: "alert-circle-outline", hue: "amber" },
      ]
    : [];

  return (
    <ScrollScreen refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}>
      <Stack.Screen options={{ title: "Camp desk", headerTitle: "Camp desk" }} />
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d ? (
          <>
            <Panel style={{ gap: spacing.sm }}>
              <EventHead
                kind={d.event.kind}
                title={d.event.title}
                whenLabel={d.event.whenLabel}
                where={d.event.venue}
                extra={
                  d.today ? (
                    <Tag
                      label={`Today${d.event.sessionCount > 1 ? `: session ${d.today.index} of ${d.event.sessionCount}` : ""}`}
                      hue="mint"
                    />
                  ) : null
                }
              />
            </Panel>
            {d.note ? <Notice tone="sky">{d.note}</Notice> : null}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
              {stats.map((s) => (
                <View
                  key={s.label}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 8,
                    backgroundColor: hues[s.hue].soft,
                    borderRadius: 14,
                    paddingHorizontal: 10,
                    paddingVertical: 8,
                    minWidth: "47%",
                    flexGrow: 1,
                  }}
                >
                  <IconTile icon={s.icon} hue={s.hue} size={30} />
                  <View>
                    <Text style={[type.headline, { color: hues[s.hue].ink }]}>{s.value}</Text>
                    <Text style={[type.caption, { color: hues[s.hue].ink }]}>{s.label}</Text>
                  </View>
                </View>
              ))}
            </View>

            {d.canCheckIn ? (
              <Panel style={{ gap: spacing.sm }}>
                <Label>Booking code</Label>
                <Field
                  value={code}
                  onChangeText={setCode}
                  placeholder="e.g. X2SV5S"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={40}
                  accessibilityLabel="Booking code"
                  onSubmitEditing={() => code.trim() && void checkIn({ code })}
                />
                <ButtonRow>
                  <Button label="Check in" onPress={() => void checkIn({ code })} disabled={busy || !code.trim()} flex />
                  <Button label={walk ? "Close" : "Add a walk-in"} variant="ghost" onPress={() => setWalk((x) => !x)} flex />
                </ButtonRow>
                {walk ? (
                  <View style={{ gap: spacing.sm }}>
                    <Field value={wName} onChangeText={setWName} placeholder="Name" maxLength={80} accessibilityLabel="Walk-in name" />
                    <View style={{ flexDirection: "row", gap: spacing.sm }}>
                      <Field
                        value={wPhone}
                        onChangeText={setWPhone}
                        placeholder="Mobile (optional)"
                        keyboardType="phone-pad"
                        maxLength={14}
                        style={{ flex: 2 }}
                        accessibilityLabel="Walk-in mobile"
                      />
                      <Field
                        value={wAge}
                        onChangeText={setWAge}
                        placeholder="Age"
                        keyboardType="number-pad"
                        maxLength={3}
                        style={{ flex: 1 }}
                        accessibilityLabel="Walk-in age"
                      />
                    </View>
                    <Button
                      label="Add"
                      disabled={busy || wName.trim().length < 2}
                      onPress={() =>
                        void run(async () => {
                          const r = await api.addCampWalkIn(side, id, { name: wName, phone: wPhone, age: wAge ? Number(wAge) : null });
                          setWName("");
                          setWPhone("");
                          setWAge("");
                          setWalk(false);
                          return `Added ${r.attendee.name} as a walk-in.`;
                        })
                      }
                    />
                  </View>
                ) : null}
              </Panel>
            ) : null}
            {message ? <Notice tone="mint">{message}</Notice> : null}
            <ErrorText>{error}</ErrorText>

            <SectionTitle>People</SectionTitle>
            <Field value={q} onChangeText={setQ} placeholder="Name, code or mobile" accessibilityLabel="Search people" />
            {people.map((a) => (
              <Panel key={a.id} style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "flex-start" }}>
                  <IconTile icon={a.checkedIn ? "person-outline" : "people-outline"} hue={a.checkedIn ? "mint" : "sky"} size={36} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[type.headline, { color: colors.ink }]}>{`${a.name}${a.age != null ? ` · ${a.age} yrs` : ""}`}</Text>
                    <Text style={[type.footnote, { color: colors.muted }]}>{`${a.code}${a.phone ? ` · ${a.phone}` : ""}`}</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                      {a.walkIn ? <Tag label="Walk-in" hue="peach" /> : null}
                      {a.status === "waitlist" ? <Tag label="Waitlist" hue="amber" /> : null}
                      {a.reading?.flags.length ? <Tag label="Follow-up" hue="amber" /> : null}
                      {a.reading?.savedToRecord ? <Tag label="In record" hue="teal" /> : null}
                      {a.checkedInToday ? <Tag label="Here" hue="mint" /> : a.checkedIn ? <Tag label="Came" hue="mint" /> : null}
                    </View>
                  </View>
                </View>
                {d.canCheckIn && !a.checkedInToday ? (
                  <Button compact variant="ghost" label="Check in" disabled={busy} onPress={() => void checkIn({ signupId: a.id })} />
                ) : null}
                {open === a.id ? (
                  <ReadingForm
                    a={a}
                    onCancel={() => setOpen(null)}
                    onSave={async (input) => {
                      try {
                        const r = await api.saveCampReading(side, id, a.id, input);
                        data.setData((x) => (x ? { ...x, attendees: x.attendees.map((y) => (y.id === a.id ? r.attendee : y)) } : x));
                        setOpen(null);
                        setError(null);
                        setMessage(`Saved readings for ${a.name}.`);
                        void data.reload({ silent: true });
                      } catch (err) {
                        setError(handle(err, "Could not save the readings."));
                      }
                    }}
                  />
                ) : (
                  <>
                    {a.reading ? <ReadingTiles r={a.reading} /> : null}
                    {d.readingsOpen && a.checkedIn ? (
                      <LinkButton label={a.reading ? "Edit readings" : "Add readings"} onPress={() => setOpen(a.id)} />
                    ) : null}
                  </>
                )}
              </Panel>
            ))}
            {!people.length ? <Muted>No one matches.</Muted> : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
