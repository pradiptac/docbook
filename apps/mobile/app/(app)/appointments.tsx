import { SignInPrompt } from "@/components/sign-in-prompt";
import { useSession } from "@/lib/session";
import { useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import type { AppointmentDto } from "@docbook/api-client";
import {
  Button,
  ButtonRow,
  ChipRow,
  ErrorText,
  LinkButton,
  Notice,
  Panel,
  Pill,
  Screen,
  StateView,
  statusTone,
} from "@/components/ui";
import { api } from "@/lib/api";
import { SavedCopyNote } from "@/components/offline";
import { formatIst, formatIstTime, rupees, statusLabel, visitIsOver } from "@/lib/format";
import {
  appointmentNeedsPayment,
  isAwaitingPayment,
  payScreenHref,
  paymentLabel,
  startAppointmentPayment,
} from "@/lib/payments";
import { canJoinVideo, joinVideoVisit } from "@/lib/video";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const UPCOMING = new Set(["HELD", "PENDING_CONFIRMATION", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"]);

const NOTICES: Record<string, string> = {
  booked: "Your visit is booked.",
  paid: "Payment received. Your visit is confirmed.",
  rescheduled: "Your visit has moved to the new time.",
  cancelled: "Your visit was cancelled.",
};

function AppointmentsScreenSigned() {
  const { notice } = useLocalSearchParams<{ notice?: string }>();
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const handle = useErrorHandler();
  const visits = useLoad(() => api.listMyAppointments(), [], { fallback: "Could not load your visits.", offlineKey: "my-visits" });

  useEffect(() => {
    if (typeof notice === "string" && NOTICES[notice]) {
      setMessage(NOTICES[notice]);
      router.setParams({ notice: undefined });
    }
  }, [notice]);

  const { upcoming, past } = useMemo(() => {
    const rows = visits.data ?? [];
    const coming = (r: AppointmentDto) => UPCOMING.has(r.status) && !visitIsOver(r);
    const up = rows.filter(coming).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    const done = rows.filter((r) => !coming(r)).sort((a, b) => b.startsAt.localeCompare(a.startsAt));
    return { upcoming: up, past: done };
  }, [visits.data]);
  const rows = tab === "upcoming" ? upcoming : past;

  async function pay(row: AppointmentDto) {
    setBusyId(row.id);
    setActionError(null);
    setMessage(null);
    try {
      const result = await startAppointmentPayment(row.id);
      if (result.mode === "razorpay") {
        router.push(payScreenHref(result.paymentId));
        return;
      }
      setMessage("Payment received. Your visit is confirmed.");
      await visits.reload();
    } catch (err) {
      setActionError(handle(err, "Payment couldn't start. Check your connection and tap Pay now again."));
    } finally {
      setBusyId(null);
    }
  }

  async function video(row: AppointmentDto) {
    setBusyId(row.id);
    setActionError(null);
    try {
      await joinVideoVisit(row.id);
    } catch (err) {
      setActionError(handle(err, "Could not join the video visit."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0, paddingTop: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <ChipRow
          options={[
            { value: "upcoming", label: `Upcoming${upcoming.length ? ` (${upcoming.length})` : ""}` },
            { value: "past", label: "Past" },
          ]}
          value={tab}
          onChange={setTab}
        />
        <LinkButton label="Waitlist" onPress={() => router.push("/waitlist")} />
      </View>
      {message ? <Notice>{message}</Notice> : null}
      <ErrorText>{actionError}</ErrorText>
      <ScrollView
        refreshControl={<RefreshControl refreshing={visits.refreshing} onRefresh={() => void visits.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 40 }}
      >
        <SavedCopyNote savedAt={visits.savedAt} />
        <StateView
          loading={visits.loading}
          error={visits.error}
          onRetry={() => void visits.reload()}
          empty={rows.length === 0}
          emptyText={tab === "upcoming" ? "No upcoming visits." : "Past visits will show here."}
          emptyAction={
            tab === "upcoming" ? (
              <Button label="Find a doctor" onPress={() => router.push("/(app)/search")} />
            ) : undefined
          }
        >
          {rows.map((row) => {
            const unpaid = appointmentNeedsPayment(row.paymentStatus, row.feePaise);
            const busy = busyId === row.id;
            return (
              <Panel key={row.id} style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ fontWeight: "700", color: colors.ink, fontSize: 16, flex: 1 }} numberOfLines={1}>
                    {row.doctor?.displayName ?? "Doctor"}
                  </Text>
                  <Pill label={statusLabel(row.status, visitIsOver(row))} tone={isAwaitingPayment(row) ? "amber" : statusTone(row.status)} />
                </View>
                <Text style={{ color: colors.ink }}>
                  {formatIst(row.startsAt)}
                  {row.modality === "TELEMEDICINE" ? " · Video" : row.modality === "HOME_VISIT" ? " · Home visit" : ""}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 13 }}>
                  {[
                    row.familyMember?.fullName ? `For ${row.familyMember.fullName}` : null,
                    row.clinicBranch?.name ?? row.practiceLocation?.name ?? null,
                    row.feePaise ? `${rupees(row.feePaise)} · ${paymentLabel(row.paymentStatus)}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Text>
                {isAwaitingPayment(row) ? (
                  <Notice tone="amber" icon="time-outline">
                    {row.expiresAt
                      ? `Finish payment by ${formatIstTime(row.expiresAt)} to keep this slot.`
                      : "Finish payment within 15 minutes to keep this slot."}
                  </Notice>
                ) : null}
                <ButtonRow>
                  {unpaid && UPCOMING.has(row.status) ? (
                    <Button label="Pay now" compact flex loading={busy} disabled={busyId != null && !busy} onPress={() => void pay(row)} />
                  ) : null}
                  {canJoinVideo(row) ? (
                    <Button label="Join video" compact flex loading={busy} disabled={busyId != null && !busy} onPress={() => void video(row)} />
                  ) : null}
                  <Button label="Details" variant="ghost" compact flex onPress={() => router.push(`/visit/${row.id}`)} />
                </ButtonRow>
              </Panel>
            );
          })}
        </StateView>
      </ScrollView>
    </Screen>
  );
}

export default function AppointmentsScreen() {
  const { me } = useSession();
  if (!me) {
    return (
      <SignInPrompt
        icon="calendar-outline"
        hue="sky"
        title="Your visits live here"
        text="Sign in to see upcoming visits, join the queue and keep your prescriptions in one place."
      />
    );
  }
  return <AppointmentsScreenSigned />;
}
