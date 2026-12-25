import { Stack } from "expo-router";
import type { ClinicProceduresView } from "@docbook/api-client";
import { ProcedureCalendar, ProcedureOutcomes, RecoveringRow } from "@/components/procedures";
import { Muted, ScrollScreen, SectionTitle, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/use-load";

/** Plan J3 (clinic owner): procedures from the clinic's visits. Summaries only: no wound photos or notes. */
export default function ClinicProceduresScreen() {
  const data = useLoad<ClinicProceduresView>(() => api.getClinicProcedures(), [], {
    fallback: "Could not load your clinic's procedures.",
  });
  const d = data.data;
  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: "Procedures", headerTitle: "Procedures" }} />
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d ? (
          <>
            <ProcedureCalendar items={d.upcoming} showDoctor />
            <SectionTitle>In recovery</SectionTitle>
            {d.recovering.length ? (
              d.recovering.map((r) => <RecoveringRow key={r.id} r={r} />)
            ) : (
              <Muted>Patients in their check-in days after a procedure appear here, warning signs first.</Muted>
            )}
            <ProcedureOutcomes o={d.outcomes} byDoctor={d.byDoctor} />
            <Muted>Wound photos and patients&apos; notes are seen only by the doctor who planned the procedure.</Muted>
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
