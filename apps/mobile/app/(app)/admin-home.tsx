import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, Text } from "react-native";
import { Redirect, useFocusEffect } from "expo-router";
import { ApiClientError } from "@docbook/api-client";
import {
  ErrorText,
  Muted,
  Panel,
  Screen,
  Title,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

export default function AdminHomeScreen() {
  const { roles } = useSession();
  const isAdmin = roles.includes("SUPER_ADMIN");
  const [overview, setOverview] = useState<Record<string, number> | null>(null);
  const [jobsEnabled, setJobsEnabled] = useState<boolean | null>(null);
  const [failedJobs, setFailedJobs] = useState(0);
  const [openTickets, setOpenTickets] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setRefreshing(true);
    setError(null);
    try {
      const [ov, jobs, tickets] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminJobs(),
        api.listAdminTickets(),
      ]);
      setOverview({
        pendingDoctors: ov.pendingDoctors,
        pendingClinics: ov.pendingClinics,
        users: ov.users,
        appointmentsToday: ov.appointmentsToday,
        paymentsToday: ov.paymentsToday,
        activeSubscriptions: ov.activeSubscriptions,
      });
      setJobsEnabled(jobs.enabled);
      const failed = jobs.queues.reduce(
        (sum, q) => sum + (q.counts?.failed ?? 0),
        0,
      );
      setFailedJobs(failed);
      setOpenTickets(
        tickets.results.filter((t) => t.status !== "CLOSED").length,
      );
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not load admin overview.",
      );
    } finally {
      setRefreshing(false);
    }
  }, [isAdmin]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!isAdmin) return <Redirect href="/(app)" />;

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <Title>Admin</Title>
      <Muted>Lightweight Super Admin snapshot from shared APIs.</Muted>
      <ErrorText>{error}</ErrorText>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load()} />
        }
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
      >
        {overview ? (
          <Panel>
            {(
              [
                ["Pending doctors", overview.pendingDoctors],
                ["Pending clinics", overview.pendingClinics],
                ["Users", overview.users],
                ["Appointments today", overview.appointmentsToday],
                ["Payments today", overview.paymentsToday],
                ["Active subscriptions", overview.activeSubscriptions],
              ] as const
            ).map(([label, value]) => (
              <Text key={label} style={{ color: colors.ink }}>
                {label}: {value}
              </Text>
            ))}
          </Panel>
        ) : null}
        <Panel>
          <Text style={{ fontWeight: "600", color: colors.ink }}>Queues</Text>
          <Muted>
            {jobsEnabled === false
              ? "REDIS_URL offline"
              : `Failed jobs: ${failedJobs}`}
          </Muted>
        </Panel>
        <Panel>
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            Support tickets
          </Text>
          <Muted>Open / non-closed: {openTickets}</Muted>
          <Muted>Full moderation stays on web /admin.</Muted>
        </Panel>
      </ScrollView>
    </Screen>
  );
}
