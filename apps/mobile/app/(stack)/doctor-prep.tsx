import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import type { VisitBriefView } from "@docbook/api-client";
import { VisitBriefCard } from "@/components/doctor-patient";
import { Chip, ChipRow, Field, Muted, Notice, ScrollScreen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate } from "@/lib/format";
import { useLoad } from "@/lib/use-load";

const DAYS = [
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "Tomorrow" },
] as const;

/** Before the clinic starts: what to know about each patient of the day. `?visit=` puts that visit first. */
export default function DoctorPrepScreen() {
  const { visit } = useLocalSearchParams<{ visit?: string }>();
  const [day, setDay] = useState<"today" | "tomorrow">("today");
  const [warnOnly, setWarnOnly] = useState(false);
  const [q, setQ] = useState("");
  const data = useLoad<{ date: string; briefs: VisitBriefView[] }>(() => api.getDoctorPrep(day), [day], {
    fallback: "Could not load the summaries.",
  });
  const briefs = data.data?.briefs ?? [];
  const needsLook = (b: VisitBriefView) => b.points.some((p) => p.tone === "warn");
  const warn = briefs.filter(needsLook).length;
  const shown = briefs
    .filter((b) => (!warnOnly || needsLook(b)) && b.patient.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => Number(b.appointmentId === visit) - Number(a.appointmentId === visit));
  return (
    <ScrollScreen>
      <ChipRow options={DAYS} value={day} onChange={setDay} />
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {data.data ? (
          <>
            <Muted>{`${formatCalendarDate(data.data.date)} · ${briefs.length} visit${briefs.length === 1 ? "" : "s"}`}</Muted>
            {briefs.length > 3 ? <Field placeholder="Search by patient" value={q} onChangeText={setQ} autoCorrect={false} /> : null}
            {warn ? (
              <View style={{ flexDirection: "row" }}>
                <Chip label={`Something to check (${warn})`} selected={warnOnly} onPress={() => setWarnOnly((v) => !v)} />
              </View>
            ) : null}
            {shown.map((b) => (
              <VisitBriefCard key={b.appointmentId} brief={b} links />
            ))}
            {!briefs.length ? <Notice tone="mint">{`No visits booked for ${day}.`}</Notice> : null}
            {briefs.length && !shown.length ? <Muted>Nobody matches.</Muted> : null}
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
