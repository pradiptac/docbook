import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Redirect, useFocusEffect } from "expo-router";
import type {
  ClinicOpdContext,
  QueueAppointmentDto,
} from "@docbook/api-client";
import { ApiClientError } from "@docbook/api-client";
import {
  clampIndianMobileInput,
  isValidIndianMobile,
} from "@docbook/validation";
import {
  Button,
  ErrorText,
  Field,
  Muted,
  Panel,
  Screen,
  Title,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors } from "@/lib/theme";

const ACTIONS: Record<string, { action: string; label: string }[]> = {
  CONFIRMED: [
    { action: "check_in", label: "Check in" },
    { action: "complete", label: "Complete" },
    { action: "no_show", label: "No-show" },
  ],
  CHECKED_IN: [
    { action: "start_consult", label: "Start" },
    { action: "complete", label: "Complete" },
    { action: "no_show", label: "No-show" },
  ],
  IN_CONSULTATION: [{ action: "complete", label: "Complete" }],
};

function todayIst() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function formatIst(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export default function ClinicQueueScreen() {
  const { roles } = useSession();
  const isClinic =
    roles.includes("CLINIC_OWNER") ||
    roles.includes("CLINIC_STAFF") ||
    roles.includes("SUPER_ADMIN");

  const [date, setDate] = useState(todayIst());
  const [branchId, setBranchId] = useState<string | undefined>();
  const [ctx, setCtx] = useState<ClinicOpdContext | null>(null);
  const [rows, setRows] = useState<QueueAppointmentDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [walkName, setWalkName] = useState("");
  const [walkPhone, setWalkPhone] = useState("");
  const [targetId, setTargetId] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!isClinic) return;
    setRefreshing(true);
    setError(null);
    try {
      const [context, queue] = await Promise.all([
        api.getClinicOpdContext({ branchId }),
        api.listClinicDayQueue({ date, branchId }),
      ]);
      setCtx(context);
      setRows(queue.results);
      if (!targetId && context.walkInTargets[0]) {
        setTargetId(context.walkInTargets[0].id);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not load clinic queue.",
      );
    } finally {
      setRefreshing(false);
    }
  }, [branchId, date, isClinic, targetId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const active = useMemo(
    () =>
      rows.filter((r) =>
        ["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(r.status),
      ),
    [rows],
  );

  if (!isClinic) return <Redirect href="/(app)" />;

  async function runAction(
    id: string,
    action: "check_in" | "start_consult" | "complete" | "no_show",
  ) {
    setBusy(true);
    setError(null);
    try {
      await api.queueTransition(id, action);
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Queue action failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function addWalkIn() {
    const target = ctx?.walkInTargets.find((t) => t.id === targetId);
    if (!target || !walkName.trim() || !walkPhone.trim()) {
      setError("Pick a doctor and enter patient name + phone.");
      return;
    }
    if (!isValidIndianMobile(walkPhone)) {
      setError("Enter a valid 10-digit Indian mobile (starts with 6–9).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.createWalkIn({
        doctorProfileId: target.doctorProfileId,
        associationId: target.id,
        patientName: walkName.trim(),
        patientPhone: walkPhone.trim(),
        idempotencyKey: `walkin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
      setWalkName("");
      setWalkPhone("");
      await load();
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : "Walk-in create failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <Title>Clinic OPD</Title>
      <Muted>
        {ctx?.clinic.name ?? "Clinic"} · day queue and walk-ins
      </Muted>
      <ErrorText>{error}</ErrorText>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void load()} />
        }
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
      >
        <Panel>
          <Text style={{ fontWeight: "600", color: colors.ink }}>Date (IST)</Text>
          <Field value={date} onChangeText={setDate} autoCapitalize="none" />
          <Muted>Branches</Muted>
          <Pressable onPress={() => setBranchId(undefined)}>
            <Text
              style={{
                color: !branchId ? colors.primary : colors.muted,
                fontWeight: !branchId ? "700" : "400",
              }}
            >
              All branches
            </Text>
          </Pressable>
          {ctx?.branches.map((b) => (
            <Pressable key={b.id} onPress={() => setBranchId(b.id)}>
              <Text
                style={{
                  color: branchId === b.id ? colors.primary : colors.muted,
                  fontWeight: branchId === b.id ? "700" : "400",
                }}
              >
                {b.name}
              </Text>
            </Pressable>
          ))}
          <Button label="Reload" variant="ghost" onPress={() => void load()} />
        </Panel>

        <Panel>
          <Text style={{ fontWeight: "600", color: colors.ink }}>
            Walk-in
          </Text>
          {ctx?.walkInTargets.map((t) => (
            <Pressable key={t.id} onPress={() => setTargetId(t.id)}>
              <Text
                style={{
                  color: targetId === t.id ? colors.primary : colors.muted,
                  fontWeight: targetId === t.id ? "700" : "400",
                }}
              >
                {t.label}
              </Text>
            </Pressable>
          ))}
          <Field
            placeholder="Patient name"
            value={walkName}
            onChangeText={setWalkName}
          />
          <Field
            placeholder="10-digit mobile"
            value={walkPhone}
            onChangeText={(v) => setWalkPhone(clampIndianMobileInput(v))}
            keyboardType="phone-pad"
            maxLength={16}
          />
          <Button
            label="Add walk-in"
            onPress={() => void addWalkIn()}
            loading={busy}
          />
        </Panel>

        {active.length === 0 ? <Muted>No active patients in queue.</Muted> : null}
        {active.map((row) => (
          <Panel key={row.id}>
            <Text style={{ fontWeight: "700", color: colors.ink }}>
              {row.tokenNumber != null ? `#${row.tokenNumber} · ` : ""}
              {row.patient?.name ?? "Patient"} · {row.status}
            </Text>
            <Text style={{ color: colors.muted }}>
              {row.doctor?.displayName ?? "Doctor"} · {formatIst(row.startsAt)}
              {row.source === "WALK_IN" ? " · walk-in" : ""}
            </Text>
            <View style={{ gap: 6, marginTop: 6 }}>
              {(ACTIONS[row.status] ?? []).map((a) => (
                <Button
                  key={a.action}
                  label={a.label}
                  variant="ghost"
                  disabled={busy}
                  onPress={() =>
                    void runAction(
                      row.id,
                      a.action as
                        | "check_in"
                        | "start_consult"
                        | "complete"
                        | "no_show",
                    )
                  }
                />
              ))}
            </View>
          </Panel>
        ))}
      </ScrollView>
    </Screen>
  );
}
