import { RefreshControl, ScrollView } from "react-native";
import { router } from "expo-router";
import type { ConsultListItem } from "@docbook/api-client";
import { Button, ListRow, RowGroup, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstShort, rupees } from "@/lib/format";
import { useT } from "@/lib/i18n/locale";
import { colors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const STATUS_KEY = {
  PENDING_PAYMENT: "consult.statusPending",
  QUEUED: "consult.statusQueued",
  ACTIVE: "consult.statusActive",
  COMPLETED: "consult.statusCompleted",
  EXPIRED: "consult.statusExpired",
  CANCELLED: "consult.statusCancelled",
} as const;

/** Patient's instant consults. */
export default function ConsultsScreen() {
  const t = useT();
  const list = useLoad<{ results: ConsultListItem[] }>(() => api.listMyConsults(), [], { fallback: "Could not load your consults." });
  const rows = list.data?.results ?? [];
  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{ padding: 20, gap: 14 }}
      refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => void list.reload()} />}
    >
      <Button label={t("consult.consultNow")} onPress={() => router.push("/consult")} />
      <StateView loading={list.loading} error={list.error} onRetry={() => void list.reload()} empty={rows.length === 0} emptyText={t("consult.noConsults")}>
        <RowGroup>
          {rows.map((r) => (
            <ListRow
              key={r.id}
              icon="chatbubbles-outline"
              title={r.doctorName ? `${r.topic} · ${r.doctorName}` : r.topic}
              subtitle={`${t(r.feePaise === 0 && r.status === "EXPIRED" ? "consult.statusExpiredFree" : STATUS_KEY[r.status])} · ${formatIstShort(r.createdAt)} · ${r.feePaise > 0 ? rupees(r.feePaise) : "Free"}`}
              badge={r.unread || undefined}
              onPress={() => router.push(`/consult/${r.id}`)}
            />
          ))}
        </RowGroup>
      </StateView>
    </ScrollView>
  );
}
