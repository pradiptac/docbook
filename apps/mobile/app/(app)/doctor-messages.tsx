import { RefreshControl, ScrollView } from "react-native";
import { Redirect, router } from "expo-router";
import { ListRow, RowGroup, Screen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstShort } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useLoad } from "@/lib/use-load";

/** Doctor: patient questions after visits. */
export default function DoctorMessagesScreen() {
  const { roles } = useSession();
  const isDoctor = roles.includes("DOCTOR");
  const threads = useLoad(() => api.listDoctorThreads(), [], {
    fallback: "Could not load messages.",
    enabled: isDoctor,
    pollMs: 60_000,
  });
  if (!isDoctor) return <Redirect href="/(app)" />;
  const rows = threads.data ?? [];

  return (
    <Screen style={{ paddingBottom: 0, paddingTop: 8 }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={threads.refreshing} onRefresh={() => void threads.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
      >
        <StateView
          loading={threads.loading}
          error={threads.error}
          onRetry={() => void threads.reload()}
          empty={rows.length === 0}
          emptyText="Patients can ask short questions after a visit. They appear here."
        >
          <RowGroup>
            {rows.map((t) => (
              <ListRow
                key={t.appointmentId}
                icon="chatbubble-outline"
                title={t.patient}
                subtitle={t.last ? `${t.last.fromDoctor ? "You: " : ""}${t.last.body}` : `Visit ${formatIstShort(t.visitAt)}`}
                right={t.last ? formatIstShort(t.last.at) : null}
                badge={t.unread}
                onPress={() => router.push(`/messages/${t.appointmentId}`)}
              />
            ))}
          </RowGroup>
        </StateView>
      </ScrollView>
    </Screen>
  );
}
