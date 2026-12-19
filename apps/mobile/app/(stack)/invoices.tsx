import { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { ErrorText, LinkButton, Muted, Panel, Pill, Screen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { openSignedFile } from "@/lib/files";
import { formatIst, rupees } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const PURPOSE: Record<string, string> = {
  APPOINTMENT: "Consultation",
  SUBSCRIPTION: "Subscription",
};

/** GST invoices for payments, with the PDF. */
export default function InvoicesScreen() {
  const handle = useErrorHandler();
  const list = useLoad(() => api.listInvoices(), [], { fallback: "Could not load invoices." });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rows = list.data?.results ?? [];

  async function open(id: string, number: string) {
    setBusy(id);
    setError(null);
    try {
      await openSignedFile(api.invoicePdfUrl(id), `${number}.pdf`, "application/pdf");
    } catch (err) {
      setError(handle(err, "Could not open the invoice PDF."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ErrorText>{error}</ErrorText>
      <ScrollView
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => void list.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 40 }}
      >
        <StateView
          loading={list.loading}
          error={list.error}
          onRetry={() => void list.reload()}
          empty={rows.length === 0}
          emptyText="Invoices for your payments appear here."
        >
          {rows.map((inv) => (
            <Panel key={inv.id} style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ flex: 1, color: colors.ink, fontWeight: "700" }}>{inv.invoiceNumber}</Text>
                <Text style={{ color: colors.ink, fontWeight: "700" }}>{rupees(inv.amountPaise)}</Text>
              </View>
              <Muted>
                {PURPOSE[inv.payment.purpose] ?? inv.payment.purpose} · {formatIst(inv.issuedAt)}
              </Muted>
              {inv.taxPaise ? <Muted>Includes GST {rupees(inv.taxPaise)}</Muted> : null}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Pill label={inv.payment.status === "PAID" ? "Paid" : inv.payment.status.replace(/_/g, " ").toLowerCase()} tone={inv.payment.status === "PAID" ? "mint" : "grey"} />
                <LinkButton label={busy === inv.id ? "Opening…" : "View PDF"} disabled={busy != null} onPress={() => void open(inv.id, inv.invoiceNumber)} />
              </View>
            </Panel>
          ))}
        </StateView>
      </ScrollView>
    </Screen>
  );
}
