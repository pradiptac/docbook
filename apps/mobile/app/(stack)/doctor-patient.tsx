import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type {
  DoctorPatientFile,
  DoctorPatientVisit,
  PatientActivityView,
  PatientBookView,
  PatientProgressView,
  VisitBriefView,
} from "@docbook/api-client";
import { CardHeading, PatientActivityCard, PatientBookCard, PatientProgressCard, VisitBriefCard } from "@/components/doctor-patient";
import { Stat, StatGrid } from "@/components/older-care";
import {
  Button,
  ButtonRow,
  Field,
  IconTile,
  LinkButton,
  Muted,
  Notice,
  Panel,
  Pill,
  ScrollScreen,
  SectionTitle,
  StateView,
  statusTone,
} from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate, formatIst, istIsoDate, statusLabel } from "@/lib/format";
import { colors, type } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";
import { webScreenHref } from "@/lib/web-session";

type Extras = {
  book: PatientBookView | null;
  activity: PatientActivityView | null;
  progress: PatientProgressView | null;
  brief: VisitBriefView | null;
  /** Something other than the main file did not load. */
  partial: boolean;
};
const CAN_CERTIFY = ["CHECKED_IN", "IN_CONSULTATION", "COMPLETED"];
const STEP = 10;

/** One patient's file: what to know before the next visit, activity, progress, private notes, and every visit. `?key=`. */
export default function DoctorPatientScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(STEP);
  const file = useLoad<DoctorPatientFile>(() => api.getMyPatient(key), [key], { fallback: "Could not load this patient." });
  const p = file.data;
  const nextId = p?.upcoming[0]?.id ?? null;
  const extras = useLoad<Extras>(
    async () => {
      let partial = false;
      const soft = <T,>(x: Promise<T>) =>
        x.catch(() => {
          partial = true;
          return null;
        });
      const [book, activity, progress, brief] = await Promise.all([
        soft(api.getPatientBook(key)),
        soft(api.getPatientActivity(key)),
        soft(api.getPatientProgress(key)),
        nextId ? soft(api.getVisitBrief(nextId)) : null,
      ]);
      return { book, activity: activity?.activity ?? null, progress, brief, partial };
    },
    [key, nextId],
    { enabled: Boolean(p) },
  );
  const e = extras.data;
  const words = q.trim().toLowerCase();
  const past = (p?.past ?? []).filter((v) =>
    [formatIst(v.at), v.symptoms, v.chiefComplaint, v.assessment, v.plan, v.place, ...v.medicines].join(" ").toLowerCase().includes(words),
  );

  return (
    <ScrollScreen>
      <StateView loading={file.loading} error={file.error} onRetry={() => void file.reload()}>
        {p ? (
          <>
            <Panel style={{ gap: 12 }}>
              <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                <IconTile icon="person-outline" tone="teal" size={48} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[type.title, { color: colors.ink }]}>{p.name}</Text>
                  <Muted>
                    {[
                      p.age != null ? `${p.age} years` : null,
                      p.bookedBy ? `booked by ${p.bookedBy}` : null,
                      p.abhaLinked ? "ABHA linked" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Age not given"}
                  </Muted>
                </View>
              </View>
              {p.allergies ? (
                <Notice tone="red" icon="warning-outline">{`Allergies: ${p.allergies}`}</Notice>
              ) : (
                <Muted>No allergies reported.</Muted>
              )}
              {p.currentMedicines ? <Muted>{`Takes: ${p.currentMedicines}`}</Muted> : null}
              <StatGrid>
                <Stat icon="checkmark-done-outline" hue="mint" label="Visits done" value={p.completed} />
                <Stat icon="calendar-outline" hue="sky" label="Coming up" value={p.upcoming.length} />
                <Stat icon="close-circle-outline" hue="rose" label="Missed" value={p.noShows} />
              </StatGrid>
              {p.followUps.slice(0, 2).map((f) => (
                <Notice key={f.dueDate} tone="amber" icon="time-outline">
                  {`Follow-up ${f.dueDate.slice(0, 10) < istIsoDate() ? "was due" : "due"} ${formatCalendarDate(f.dueDate)}${f.note ? `: ${f.note}` : ""}`}
                </Notice>
              ))}
              {p.phone ? (
                <Button compact variant="ghost" label={`Call ${p.phone}`} onPress={() => void Linking.openURL(`tel:${p.phone}`)} />
              ) : null}
            </Panel>

            {e?.partial ? <Notice tone="amber">Some parts of this page could not load. Open it again in a moment.</Notice> : null}
            {e?.brief ? (
              <>
                <SectionTitle>Before the next visit</SectionTitle>
                <VisitBriefCard brief={e.brief} />
              </>
            ) : null}
            {p.upcoming.length ? (
              <>
                <SectionTitle>Coming up</SectionTitle>
                {p.upcoming.map((v) => (
                  <VisitCard key={v.id} v={v} name={p.name} />
                ))}
              </>
            ) : null}
            {extras.loading ? <Muted>Loading activity, progress and notes…</Muted> : null}
            {e?.activity ? (
              <PatientActivityCard
                patientKey={key}
                activity={e.activity}
                onChanged={(activity) => extras.setData((x) => (x ? { ...x, activity } : x))}
              />
            ) : null}
            {e?.progress ? <PatientProgressCard progress={e.progress} /> : null}
            {e?.book ? <PatientBookCard key={key} patientKey={key} book={e.book} /> : null}

            <SectionTitle>Past visits</SectionTitle>
            {p.past.length > 3 ? (
              <Field
                placeholder="Search diagnosis, medicine or date"
                accessibilityLabel="Search past visits"
                value={q}
                onChangeText={(v) => {
                  setQ(v);
                  setShown(STEP);
                }}
                autoCorrect={false}
              />
            ) : null}
            {past.slice(0, shown).map((v) => (
              <VisitCard key={v.id} v={v} name={p.name} over />
            ))}
            {!past.length ? <Muted>{p.past.length ? "Nothing matches." : "No past visits with you yet."}</Muted> : null}
            {past.length > shown ? (
              <LinkButton label={`Show more (${past.length - shown})`} onPress={() => setShown(shown + STEP)} />
            ) : null}

            <Panel style={{ gap: 10 }}>
              <CardHeading icon="globe-outline" hue="sky" title="Child growth, pregnancy and more" hint="These parts open as a web page." />
              <Button
                compact
                variant="ghost"
                label="Open the full file"
                onPress={() => router.push(webScreenHref(`/doctor/patients/${encodeURIComponent(key)}`, p.name))}
              />
            </Panel>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}

function VisitCard({ v, name, over }: { v: DoctorPatientVisit; name: string; over?: boolean }) {
  const lines: [string, string | null][] = [
    ["Came with", v.chiefComplaint ?? v.symptoms],
    ["Diagnosis", v.assessment],
    ["Plan", v.plan],
    ["Medicines", v.medicines.join(", ") || null],
  ];
  return (
    <Panel style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
        <IconTile
          icon={v.modality === "VIDEO" ? "videocam-outline" : "medkit-outline"}
          tone={v.modality === "VIDEO" ? "lavender" : "teal"}
          size={36}
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[type.subhead, { color: colors.ink, fontWeight: "600" }]}>{formatIst(v.at)}</Text>
          <Muted>
            {v.modality === "VIDEO"
              ? "Video"
              : [v.place, v.token ? `token ${v.token}` : null].filter(Boolean).join(" · ") || "At the clinic"}
          </Muted>
          <View style={{ flexDirection: "row" }}>
            <Pill label={statusLabel(v.status, over)} tone={statusTone(v.status)} />
          </View>
        </View>
      </View>
      {lines.map(([label, text]) =>
        text ? (
          <Text key={label} style={[type.footnote, { color: colors.ink }]}>
            <Text style={{ color: colors.muted }}>{`${label}: `}</Text>
            {text}
          </Text>
        ) : null,
      )}
      {v.status !== "CANCELLED" && v.status !== "NO_SHOW" ? (
        <ButtonRow>
          <Button
            compact
            variant="ghost"
            label="Consultation"
            onPress={() => router.push(webScreenHref(`/doctor/consult/${v.id}`, "Consultation"))}
          />
          {CAN_CERTIFY.includes(v.status) ? (
            <Button
              compact
              variant="ghost"
              label="Certificate"
              onPress={() =>
                router.push(
                  `/visit-certificate?visit=${encodeURIComponent(v.id)}&name=${encodeURIComponent(name)}&at=${encodeURIComponent(v.at)}`,
                )
              }
            />
          ) : null}
        </ButtonRow>
      ) : null}
    </Panel>
  );
}
