import { useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView } from "react-native";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { clampIndianMobileInput, isValidIndianMobile } from "@docbook/validation";
import { QueueCard } from "@/components/queue-card";
import {
  Button,
  ButtonRow,
  ChipRow,
  ErrorText,
  Field,
  Label,
  LinkButton,
  Muted,
  Notice,
  Panel,
  Screen,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { dayChipLabel, istDays } from "@/lib/format";
import { useSession } from "@/lib/session";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const DAYS = istDays(9, -1);
const ACTIVE = new Set(["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"]);

/** Clinic day queue for any date and branch, with walk-ins. */
export default function ClinicQueueScreen() {
  const { roles } = useSession();
  const isClinic = roles.includes("CLINIC_OWNER") || roles.includes("CLINIC_STAFF") || roles.includes("SUPER_ADMIN");
  const handle = useErrorHandler();
  const params = useLocalSearchParams<{ walkin?: string }>();
  const [date, setDate] = useState(DAYS[1]!);
  const [branchId, setBranchId] = useState<string>("all");
  const [filter, setFilter] = useState<"active" | "all">("active");
  const [walkOpen, setWalkOpen] = useState(false);
  const [walkName, setWalkName] = useState("");
  const [walkPhone, setWalkPhone] = useState("");
  const [targetId, setTargetId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const data = useLoad(
    async () => {
      const b = branchId === "all" ? undefined : branchId;
      const [ctx, queue] = await Promise.all([
        api.getClinicOpdContext({ branchId: b }),
        api.listClinicDayQueue({ date, branchId: b }),
      ]);
      return { ctx, rows: queue.results };
    },
    [date, branchId],
    { fallback: "Could not load the clinic queue.", enabled: isClinic, pollMs: 30_000 },
  );

  // Opened from the front desk's "Add walk-in".
  useEffect(() => {
    if (params.walkin === "1") {
      setWalkOpen(true);
      router.setParams({ walkin: undefined });
    }
  }, [params.walkin]);

  useEffect(() => {
    const first = data.data?.ctx.walkInTargets[0];
    if (!targetId && first) setTargetId(first.id);
  }, [data.data, targetId]);

  const rows = useMemo(
    () =>
      (data.data?.rows ?? [])
        .filter((r) => (filter === "active" ? ACTIVE.has(r.status) : r.status !== "HELD" && r.status !== "EXPIRED"))
        .sort((a, b) => (a.tokenNumber ?? 9999) - (b.tokenNumber ?? 9999) || a.startsAt.localeCompare(b.startsAt)),
    [data.data, filter],
  );

  if (!isClinic) return <Redirect href="/(app)" />;
  const ctx = data.data?.ctx;

  async function run(key: string, fn: () => Promise<unknown>, fallback: string, done?: string) {
    setBusy(key);
    setError(null);
    setNote(null);
    try {
      await fn();
      if (done) setNote(done);
      await data.reload();
    } catch (err) {
      setError(handle(err, fallback));
    } finally {
      setBusy(null);
    }
  }

  async function addWalkIn() {
    const target = ctx?.walkInTargets.find((t) => t.id === targetId);
    if (!target) return setError("Pick a doctor.");
    if (!walkName.trim()) return setError("Enter the patient's name.");
    if (!isValidIndianMobile(walkPhone)) return setError("Enter a valid 10-digit mobile number (starts with 6–9).");
    await run(
      "walkin",
      async () => {
        await api.createWalkIn({
          doctorProfileId: target.doctorProfileId,
          associationId: target.id,
          patientName: walkName.trim(),
          patientPhone: walkPhone.trim(),
          idempotencyKey: `walkin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        });
        setWalkName("");
        setWalkPhone("");
        setWalkOpen(false);
      },
      "Could not add the walk-in.",
      "Walk-in added to the queue.",
    );
  }

  return (
    <Screen style={{ paddingBottom: 0, paddingTop: 8 }}>
      <ChipRow options={DAYS.map((d) => ({ value: d, label: dayChipLabel(d) }))} value={date} onChange={setDate} />
      {ctx && ctx.branches.length > 1 ? (
        <ChipRow
          options={[{ value: "all", label: "All branches" }, ...ctx.branches.map((b) => ({ value: b.id, label: b.name }))]}
          value={branchId}
          onChange={setBranchId}
        />
      ) : null}
      {note ? <Notice>{note}</Notice> : null}
      <ErrorText>{error}</ErrorText>
      <ScrollView
        refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        {walkOpen && ctx ? (
          <Panel>
            <Label>Walk-in for</Label>
            {ctx.walkInTargets.length ? (
              <ChipRow options={ctx.walkInTargets.map((t) => ({ value: t.id, label: t.label }))} value={targetId} onChange={setTargetId} />
            ) : (
              <Muted>No doctors are set up for walk-ins at this branch.</Muted>
            )}
            <Field placeholder="Patient name" value={walkName} onChangeText={setWalkName} maxLength={120} />
            <Field
              placeholder="10-digit mobile"
              value={walkPhone}
              onChangeText={(v) => setWalkPhone(clampIndianMobileInput(v))}
              keyboardType="phone-pad"
              maxLength={16}
            />
            <ButtonRow>
              <Button label="Add to queue" flex loading={busy === "walkin"} onPress={() => void addWalkIn()} />
              <Button label="Cancel" variant="ghost" flex onPress={() => setWalkOpen(false)} />
            </ButtonRow>
          </Panel>
        ) : (
          <ButtonRow>
            <Button label="Add walk-in" compact flex onPress={() => setWalkOpen(true)} />
            <LinkButton label={filter === "active" ? "Show all" : "Waiting only"} onPress={() => setFilter((f) => (f === "active" ? "all" : "active"))} />
          </ButtonRow>
        )}
        <StateView
          loading={data.loading}
          error={data.error}
          onRetry={() => void data.reload()}
          empty={rows.length === 0}
          emptyText={filter === "active" ? "Nobody waiting for this day." : "No visits this day."}
        >
          {rows.map((row) => (
            <QueueCard
              key={row.id}
              row={row}
              showDoctor
              busy={busy === row.id}
              onAction={(a) => void run(row.id, () => api.queueTransition(row.id, a), "Queue update failed.")}
            />
          ))}
        </StateView>
      </ScrollView>
    </Screen>
  );
}
