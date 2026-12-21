import { Alert, Text, View } from "react-native";
import type { QueueAppointmentDto } from "@docbook/api-client";
import { Button, ButtonRow, Panel, Pill, statusTone } from "@/components/ui";
import { formatIstTime, statusLabel } from "@/lib/format";
import { colors } from "@/lib/theme";

export type QueueAction = "check_in" | "start_consult" | "complete" | "no_show";

const NEXT: Record<string, Array<{ action: QueueAction; label: string }>> = {
  CONFIRMED: [
    { action: "check_in", label: "Check in" },
    { action: "no_show", label: "No-show" },
  ],
  CHECKED_IN: [
    { action: "start_consult", label: "Start" },
    { action: "no_show", label: "No-show" },
  ],
  IN_CONSULTATION: [{ action: "complete", label: "Complete" }],
};

/** One patient in a day queue, with the next queue steps as buttons. */
export function QueueCard({
  row,
  busy,
  onAction,
  showDoctor,
  extra,
}: {
  row: QueueAppointmentDto;
  busy: boolean;
  onAction: (action: QueueAction) => void;
  showDoctor?: boolean;
  /** Extra links (consult, video, messages). */
  extra?: React.ReactNode;
}) {
  const name = row.familyMember?.fullName ?? row.patient?.name ?? "Patient";
  const actions = NEXT[row.status] ?? [];

  function run(a: { action: QueueAction; label: string }) {
    if (a.action === "no_show") {
      Alert.alert("Mark as no-show?", `${name} didn't come for ${formatIstTime(row.startsAt)}.`, [
        { text: "Cancel", style: "cancel" },
        { text: "Mark no-show", onPress: () => onAction("no_show") },
      ]);
      return;
    }
    onAction(a.action);
  }

  return (
    <Panel style={{ gap: 6, padding: 14 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View
          style={{
            minWidth: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: colors.primarySoft,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 6,
          }}
        >
          <Text style={{ color: colors.primary, fontWeight: "800" }}>
            {row.tokenNumber != null ? `#${row.tokenNumber}` : formatIstTime(row.startsAt).replace(/\s?[ap]m$/i, "")}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 16 }} numberOfLines={1}>
            {name}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>
            {[
              formatIstTime(row.startsAt),
              row.modality === "TELEMEDICINE" ? "Video" : row.modality === "HOME_VISIT" ? "Home visit" : null,
              row.source === "WALK_IN" ? "Walk-in" : null,
              showDoctor ? row.doctor?.displayName : null,
              row.clinicBranch?.name ?? row.practiceLocation?.name,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
        <Pill label={statusLabel(row.status)} tone={statusTone(row.status)} />
      </View>
      {actions.length ? (
        <ButtonRow>
          {actions.map((a, i) => (
            <Button
              key={a.action}
              label={a.label}
              compact
              flex
              variant={i === 0 ? "primary" : "ghost"}
              disabled={busy}
              onPress={() => run(a)}
            />
          ))}
        </ButtonRow>
      ) : null}
      {extra ? <View style={{ flexDirection: "row", gap: 18, flexWrap: "wrap" }}>{extra}</View> : null}
    </Panel>
  );
}

