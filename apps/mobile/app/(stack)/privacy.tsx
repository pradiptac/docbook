import { useState } from "react";
import { Alert, View } from "react-native";
import { Button, ErrorText, ListRow, Muted, Notice, Panel, RowGroup, ScrollScreen, SectionTitle, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIst } from "@/lib/format";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const STATUS: Record<string, string> = {
  PENDING: "Received",
  PROCESSING: "In progress",
  COMPLETED: "Done",
  REJECTED: "Declined",
  FAILED: "Could not finish",
};

/** DPDP rights: a copy of your data, or erasing your account data. */
export default function PrivacyScreen() {
  const handle = useErrorHandler();
  const list = useLoad(() => api.listPrivacyRequests(), [], { fallback: "Could not load your requests." });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const rows = list.data?.requests ?? [];
  const erasurePending = rows.some((r) => r.type === "ERASURE" && (r.status === "PENDING" || r.status === "PROCESSING"));

  async function run(key: string, fn: () => Promise<unknown>, done: string) {
    setBusy(key);
    setError(null);
    setNote(null);
    try {
      await fn();
      setNote(done);
      await list.reload();
    } catch (err) {
      setError(handle(err, "Could not send your request."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <ScrollScreen>
      <Muted>Your health data belongs to you. Ask for a copy, or ask us to erase it.</Muted>
      {note ? <Notice>{note}</Notice> : null}
      <ErrorText>{error}</ErrorText>
      <Panel>
        <SectionTitle>Get a copy</SectionTitle>
        <Muted>We'll prepare your visits, prescriptions and records and email you when it's ready.</Muted>
        <Button
          label="Request my data"
          variant="ghost"
          loading={busy === "export"}
          onPress={() => void run("export", () => api.requestDataExport(), "Request received. We'll email you when your copy is ready.")}
        />
      </Panel>
      <Panel>
        <SectionTitle>Erase my data</SectionTitle>
        <Muted>
          Your personal details are removed. Records the law requires us to keep (like invoices) stay, without your name.
          This can't be undone.
        </Muted>
        <Button
          label={erasurePending ? "Erasure requested" : "Erase my data"}
          variant="danger"
          disabled={erasurePending}
          loading={busy === "erase"}
          onPress={() =>
            Alert.alert(
              "Erase your data?",
              "Your account details will be removed and you'll be signed out when it's done. This can't be undone.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Erase",
                  style: "destructive",
                  onPress: () => void run("erase", () => api.requestDataErasure(), "Erasure requested. We'll confirm by email."),
                },
              ],
            )
          }
        />
      </Panel>
      <View style={{ gap: 6 }}>
        <StateView loading={list.loading} error={list.error} onRetry={() => void list.reload()} empty={rows.length === 0} emptyText="No requests yet.">
          <RowGroup title="Your requests">
            {rows.map((r) => (
              <ListRow
                key={r.id}
                icon={r.type === "EXPORT" ? "download-outline" : "trash-outline"}
                title={r.type === "EXPORT" ? "Copy of my data" : "Erase my data"}
                subtitle={`${formatIst(r.createdAt)}${r.completedAt ? ` · finished ${formatIst(r.completedAt)}` : ""}`}
                right={STATUS[r.status] ?? r.status}
              />
            ))}
          </RowGroup>
        </StateView>
      </View>
    </ScrollScreen>
  );
}
