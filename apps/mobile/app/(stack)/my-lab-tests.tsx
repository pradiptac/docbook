import { RefreshControl, ScrollView, Text, View } from "react-native";
import { Stack, router } from "expo-router";
import type { LabBooking } from "@docbook/api-client";
import { Button, ListRow, Muted, Notice, RowGroup, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { rupees } from "@/lib/format";
import { useLocale, useT } from "@/lib/i18n/locale";
import { LAB_STATUS_KEYS, slotWhen } from "@/lib/labs";
import { colors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

/** Patient: lab test orders, newest first. */
export default function MyLabTestsScreen() {
  const t = useT();
  const { locale } = useLocale();
  const data = useLoad<LabBooking[]>(() => api.listMyLabBookings(), [], { fallback: t("labs.errGeneric") });
  const rows = data.data ?? [];
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}
    >
      <Stack.Screen options={{ title: t("labs.myTitle"), headerTitle: t("labs.myTitle") }} />
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.ink, fontWeight: "700", fontSize: 22 }}>{t("labs.myTitle")}</Text>
        <Muted>{t("labs.myIntro")}</Muted>
      </View>
      <StateView
        loading={data.loading}
        error={data.error}
        onRetry={() => void data.reload()}
        empty={rows.length === 0}
        emptyText={t("labs.myEmpty")}
        emptyAction={<Button label={t("labs.bookTests")} onPress={() => router.push("/lab-tests")} />}
      >
        <RowGroup>
          {rows.map((b) => (
            <ListRow
              key={b.id}
              icon={b.status === "REPORT_READY" || b.status === "COMPLETED" ? "document-text-outline" : "flask-outline"}
              title={b.items.map((i) => i.name).join(", ")}
              subtitle={`${t(LAB_STATUS_KEYS[b.status] ?? "labs.stBooked")} · ${b.lab.name} · ${slotWhen(b.slotStart, locale)}`}
              right={rupees(b.totalPaise)}
              onPress={() => router.push(`/lab-order/${encodeURIComponent(b.id)}`)}
            />
          ))}
        </RowGroup>
        <Button variant="ghost" label={t("labs.bookTests")} onPress={() => router.push("/lab-tests")} />
      </StateView>
      {rows.some((b) => b.status === "PENDING_PAYMENT") ? <Notice tone="amber">{t("labs.payFirstNote")}</Notice> : null}
    </ScrollView>
  );
}
