import { useMemo, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { LAB_ORDER_STATUSES, type LabOrderDto, type LabOrderStatus } from "@docbook/api-client";
import { Button, ButtonRow, ChipRow, ErrorText, Field, Label, Muted, Notice, Panel, Pill, Screen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIstShort } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const STATUS_LABEL: Record<LabOrderStatus, string> = {
  ORDERED: "Ordered",
  SAMPLE_COLLECTED: "Sample collected",
  IN_PROGRESS: "In progress",
  RESULT_READY: "Result ready",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

/** Common tests as quick picks; anything else can be typed. */
const COMMON_TESTS = ["CBC", "Blood sugar (fasting)", "HbA1c", "Lipid profile", "Thyroid profile", "Liver function", "Kidney function", "Urine routine", "Vitamin D", "Vitamin B12"];

function testNames(tests: unknown): string {
  if (!Array.isArray(tests)) return "";
  return tests
    .map((t) => (t && typeof t === "object" && "name" in t ? String((t as { name: unknown }).name) : ""))
    .filter(Boolean)
    .join(", ");
}

/** Clinic lab orders: create, and move through collection to results. */
export default function LabOrdersScreen() {
  const handle = useErrorHandler();
  const data = useLoad(
    async () => {
      const [orders, patients] = await Promise.all([api.listLabOrders(), api.listLabPatients()]);
      return { orders: orders.orders, patients: patients.patients };
    },
    [],
    { fallback: "Could not load lab orders. Only clinic owners can manage them." },
  );
  const [adding, setAdding] = useState(false);
  const [patientKey, setPatientKey] = useState<string | null>(null);
  const [tests, setTests] = useState<string[]>([]);
  const [custom, setCustom] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [filter, setFilter] = useState<"open" | "all">("open");

  const patients = data.data?.patients ?? [];
  const names = useMemo(() => new Map(patients.map((p) => [p.userId, p.name])), [patients]);
  const orders = (data.data?.orders ?? []).filter((o) => filter === "all" || (o.status !== "COMPLETED" && o.status !== "CANCELLED"));

  async function create() {
    const p = patients.find((x) => `${x.userId}:${x.appointmentId}` === patientKey);
    const all = [...tests, ...custom.split(",").map((t) => t.trim()).filter(Boolean)];
    if (!p) return setError("Pick a patient.");
    if (!all.length) return setError("Add at least one test.");
    setBusy("create");
    setError(null);
    try {
      await api.createLabOrder({
        patientUserId: p.userId,
        appointmentId: p.appointmentId,
        tests: all.map((name) => ({ code: name.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 64), name })),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      setAdding(false);
      setTests([]);
      setCustom("");
      setNotes("");
      setNote("Lab order created.");
      await data.reload();
    } catch (err) {
      setError(handle(err, "Could not create the order."));
    } finally {
      setBusy(null);
    }
  }

  async function setStatus(o: LabOrderDto, status: LabOrderStatus) {
    setBusy(o.id);
    setError(null);
    try {
      await api.updateLabOrderStatus(o.id, status);
      await data.reload();
    } catch (err) {
      setError(handle(err, "Could not update the order."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={data.refreshing} onRefresh={() => void data.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        {note ? <Notice>{note}</Notice> : null}
        <ErrorText>{error}</ErrorText>
        <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
          {adding ? (
            <Panel>
              <Label>Patient (seen in the last 4 months)</Label>
              {patients.length ? (
                <ChipRow
                  options={patients.slice(0, 60).map((p) => ({ value: `${p.userId}:${p.appointmentId}`, label: p.name }))}
                  value={patientKey}
                  onChange={setPatientKey}
                />
              ) : (
                <Muted>No recent patients yet.</Muted>
              )}
              <Label>Tests</Label>
              <ChipRow
                wrap
                options={COMMON_TESTS.map((t) => ({ value: t, label: tests.includes(t) ? `✓ ${t}` : t }))}
                value={null}
                onChange={(t) => setTests((xs) => (xs.includes(t) ? xs.filter((x) => x !== t) : [...xs, t]))}
              />
              <Field placeholder="Other tests, separated by commas" value={custom} onChangeText={setCustom} maxLength={400} />
              <Field placeholder="Notes for the lab (optional)" value={notes} onChangeText={setNotes} multiline maxLength={2000} />
              <ButtonRow>
                <Button label="Create order" flex loading={busy === "create"} onPress={() => void create()} />
                <Button label="Cancel" variant="ghost" flex onPress={() => setAdding(false)} />
              </ButtonRow>
            </Panel>
          ) : (
            <ButtonRow>
              <Button label="New lab order" compact flex onPress={() => setAdding(true)} />
              <Button label={filter === "open" ? "Show all" : "Open only"} variant="ghost" compact flex onPress={() => setFilter((f) => (f === "open" ? "all" : "open"))} />
            </ButtonRow>
          )}
          <StateView loading={false} error={null} onRetry={() => undefined} empty={orders.length === 0} emptyText="No open lab orders.">
            {orders.map((o) => (
              <Panel key={o.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ flex: 1, color: colors.ink, fontWeight: "700" }}>{names.get(o.patientUserId) ?? "Patient"}</Text>
                  <Pill label={STATUS_LABEL[o.status] ?? o.status} tone={o.status === "COMPLETED" || o.status === "RESULT_READY" ? "mint" : o.status === "CANCELLED" ? "grey" : "teal"} />
                </View>
                <Text style={{ color: colors.ink }}>{testNames(o.tests)}</Text>
                <Muted>Ordered {formatIstShort(o.createdAt)}{o.notes ? ` · ${o.notes}` : ""}</Muted>
                {o.status !== "COMPLETED" && o.status !== "CANCELLED" ? (
                  <ChipRow
                    options={LAB_ORDER_STATUSES.filter((s) => s !== o.status).map((s) => ({ value: s, label: STATUS_LABEL[s], disabled: busy === o.id }))}
                    value={null}
                    onChange={(s) => void setStatus(o, s)}
                  />
                ) : null}
              </Panel>
            ))}
          </StateView>
          <Muted>To attach a result file, use Lab orders on the web.</Muted>
        </StateView>
      </ScrollView>
    </Screen>
  );
}
