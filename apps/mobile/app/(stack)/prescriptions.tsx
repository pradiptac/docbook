import { useState } from "react";
import { RefreshControl, ScrollView, Share, Text, View } from "react-native";
import { router } from "expo-router";
import { Button, ErrorText, LinkButton, Muted, Notice, Panel, Screen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { API_BASE_URL } from "@/lib/config";
import { formatIst } from "@/lib/format";
import { patientRxInstruction } from "@docbook/validation";
import { useLocale } from "@/lib/i18n/locale";
import { colors, hues } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";
import { SavedCopyNote } from "@/components/offline";
import { webScreenHref } from "@/lib/web-session";
import { useWorkspace } from "@/lib/workspace";

/** Patients: their prescriptions. Doctors: prescriptions they wrote. */
export default function PrescriptionsScreen() {
  const { workspace } = useWorkspace();
  const handle = useErrorHandler();
  const list = useLoad(() => api.listPrescriptions(), [workspace], {
    fallback: "Could not load prescriptions.",
    offlineKey: `prescriptions-${workspace}`,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rows = list.data?.results ?? [];
  const asDoctor = workspace === "doctor";
  const { locale } = useLocale();

  async function remind(id: string) {
    setBusy(id);
    setError(null);
    setNote(null);
    try {
      const r = await api.remindersFromPrescription(id);
      setNote(
        r.created
          ? `${r.created} reminder${r.created === 1 ? "" : "s"} added. See Medicines.`
          : "Reminders for these medicines are already set.",
      );
    } catch (err) {
      setError(handle(err, "Could not add reminders."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      {note ? <Notice>{note}</Notice> : null}
      <ErrorText>{error}</ErrorText>
      <ScrollView
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => void list.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 40 }}
      >
        <SavedCopyNote savedAt={list.savedAt} />
        <StateView
          loading={list.loading}
          error={list.error}
          onRetry={() => void list.reload()}
          empty={rows.length === 0}
          emptyText={asDoctor ? "Prescriptions you write in consultations appear here." : "Prescriptions from your visits appear here."}
        >
          {rows.map((rx) => (
            <Panel key={rx.id} style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Text style={{ flex: 1, color: colors.ink, fontWeight: "700" }}>
                  {asDoctor ? "Visit" : (rx.doctor?.displayName ?? "Doctor")}
                </Text>
                <Muted>{formatIst(rx.appointment.startsAt)}</Muted>
              </View>
              {rx.items.map((i) => (
                <View key={i.id} style={{ gap: 2 }}>
                  <Text style={{ color: colors.ink, fontWeight: "600" }}>{i.medicineName}</Text>
                  <Text style={{ color: colors.muted, fontSize: 13 }}>
                    {[i.dosage, i.frequency, i.timing, i.duration].filter(Boolean).join(" · ")}
                    {i.instructions ? ` · ${i.instructions}` : ""}
                  </Text>
                  {!asDoctor && patientRxInstruction(i, locale) ? (
                    <Text style={{ color: hues.teal.ink, fontSize: 14, fontWeight: "600" }}>
                      {patientRxInstruction(i, locale)}
                    </Text>
                  ) : null}
                </View>
              ))}
              {rx.notes ? <Muted>{rx.notes}</Muted> : null}
              <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 8, alignItems: "center" }}>
                {asDoctor ? (
                  <LinkButton label="Open visit" onPress={() => router.push(webScreenHref(`/doctor/consult/${rx.appointmentId}`, "Consultation"))} />
                ) : (
                  <>
                    <Button label="Remind me" variant="ghost" compact loading={busy === rx.id} onPress={() => void remind(rx.id)} />
                    <Button label="Dose chart" variant="ghost" compact onPress={() => router.push(`/dose-chart/${rx.id}`)} />
                    {rx.verifyPath ? (
                      <Button
                        label="Share"
                        variant="ghost"
                        compact
                        onPress={() =>
                          void Share.share({
                            message: `Prescription ${rx.rxNumber ?? ""} from ${rx.doctor?.displayName ?? "my doctor"}. See the medicines and check it is genuine: ${API_BASE_URL}${rx.verifyPath}`.replace(/\s+/g, " "),
                          })
                        }
                      />
                    ) : null}
                    <LinkButton label="Visit details" onPress={() => router.push(`/visit/${rx.appointmentId}`)} />
                  </>
                )}
              </View>
            </Panel>
          ))}
        </StateView>
      </ScrollView>
    </Screen>
  );
}
