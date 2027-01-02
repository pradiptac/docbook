import { useMemo, useState } from "react";
import { router } from "expo-router";
import type { DoctorPatients, DoctorPatientState } from "@docbook/api-client";
import { PhoneList } from "@/components/phone-list";
import { ChipRow, Pill, ScrollScreen, StateView, type PillTone } from "@/components/ui";
import { api } from "@/lib/api";
import { formatCalendarDate, formatIstDate, formatIstShort } from "@/lib/format";
import type { Hue } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const STATE: Record<DoctorPatientState, { label: string; tone: PillTone; hue: Hue }> = {
  upcoming: { label: "Coming up", tone: "sky", hue: "sky" },
  due: { label: "Follow-up due", tone: "amber", hue: "amber" },
  overdue: { label: "Follow-up overdue", tone: "red", hue: "rose" },
  lapsed: { label: "Not seen for long", tone: "lavender", hue: "lavender" },
  active: { label: "Seen recently", tone: "mint", hue: "mint" },
};
type Filter = keyof DoctorPatients["counts"];
const FILTERS: Filter[] = ["all", "upcoming", "due", "overdue", "lapsed"];

/** The doctor's patients; a tap opens the patient's file. */
export default function DoctorPatientsScreen() {
  const [filter, setFilter] = useState<Filter>("all");
  const data = useLoad<DoctorPatients>(() => api.listMyPatients(), [], { fallback: "Could not load your patients." });
  const d = data.data;
  const rows = useMemo(
    () =>
      (d?.patients ?? [])
        .filter((p) => filter === "all" || p.state === filter)
        .map((p) => ({
          id: p.key,
          title: p.name,
          icon: "person-outline" as const,
          hue: STATE[p.state].hue,
          onPress: () => router.push(`/doctor-patient?key=${encodeURIComponent(p.key)}`),
          cells: {
            phone: p.phone,
            next: p.nextVisit ? formatIstShort(p.nextVisit) : null,
            last: p.lastVisit ? formatIstDate(p.lastVisit) : null,
            visits: String(p.visits),
            followUp: p.followUpDue ? formatCalendarDate(p.followUpDue) : null,
            tags: p.tags.join(", "),
            state: STATE[p.state].label,
          },
          tags: <Pill label={STATE[p.state].label} tone={STATE[p.state].tone} />,
        })),
    [d, filter],
  );
  return (
    <ScrollScreen>
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {d ? (
          <>
            <ChipRow
              options={FILTERS.map((f) => ({ value: f, label: `${f === "all" ? "All" : STATE[f].label} (${d.counts[f]})` }))}
              value={filter}
              onChange={setFilter}
            />
            <PhoneList
              key={filter}
              id="my-patients"
              titleLabel="Patient"
              rows={rows}
              columns={[
                { id: "next", label: "Next visit" },
                { id: "last", label: "Last visit" },
                { id: "visits", label: "Visits" },
                { id: "followUp", label: "Follow-up due" },
                { id: "tags", label: "Tags" },
                { id: "phone", label: "Phone" },
                { id: "state", label: "Status", off: true },
              ]}
              searchPlaceholder="Search by name, phone or tag"
              emptyText={filter === "all" ? "Patients appear here after they book you." : "Nobody in this group."}
            />
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
