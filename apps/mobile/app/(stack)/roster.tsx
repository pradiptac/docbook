import { useMemo, useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, View } from "react-native";
import { Button, ButtonRow, ChipRow, ErrorText, Field, Label, LinkButton, Muted, Panel, Screen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { dayChipLabel, formatCalendarDate, minuteLabel } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const MINUTES = Array.from({ length: 24 * 2 + 1 }, (_, i) => i * 30).filter((m) => m >= 6 * 60 && m <= 23 * 60);

/** Weekly staff shifts. Owners add and remove shifts; staff can view. */
export default function RosterScreen() {
  const handle = useErrorHandler();
  const [week, setWeek] = useState<string | undefined>(undefined);
  const roster = useLoad(() => api.getRosterWeek(week), [week], { fallback: "Could not load the roster." });
  const [adding, setAdding] = useState(false);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [start, setStart] = useState(9 * 60);
  const [end, setEnd] = useState(17 * 60);
  const [branchId, setBranchId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const r = roster.data;

  const names = useMemo(() => new Map((r?.staff ?? []).map((s) => [s.userId, s.name])), [r]);
  const branches = useMemo(() => new Map((r?.branches ?? []).map((b) => [b.id, b.name])), [r]);

  async function save() {
    if (!r) return;
    const who = staffId ?? r.staff[0]?.userId;
    const when = day ?? r.today;
    if (!who) return setError("Add team members on the web first.");
    if (start >= end) return setError("The shift must end after it starts.");
    setSaving(true);
    setError(null);
    try {
      await api.saveShift({ staffUserId: who, date: when, startMin: start, endMin: end, branchId, note: note.trim() || null });
      setAdding(false);
      setNote("");
      await roster.reload();
    } catch (err) {
      setError(handle(err, "Could not save the shift."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={roster.refreshing} onRefresh={() => void roster.reload()} />}
        contentContainerStyle={{ gap: 10, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <StateView loading={roster.loading} error={roster.error} onRetry={() => void roster.reload()}>
          {r ? (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <LinkButton label="‹ Previous" onPress={() => setWeek(r.prevWeek)} />
                <Text style={{ color: colors.ink, fontWeight: "700" }}>Week of {formatCalendarDate(r.weekStart, { weekday: false })}</Text>
                <LinkButton label="Next ›" onPress={() => setWeek(r.nextWeek)} />
              </View>
              <ErrorText>{error}</ErrorText>
              {r.canEdit ? (
                adding ? (
                  <Panel>
                    <Label>Who</Label>
                    <ChipRow options={r.staff.map((s) => ({ value: s.userId, label: s.name }))} value={staffId ?? r.staff[0]?.userId ?? null} onChange={setStaffId} />
                    <Label>Day</Label>
                    <ChipRow options={r.days.map((d) => ({ value: d, label: dayChipLabel(d) }))} value={day ?? (r.days.includes(r.today) ? r.today : r.days[0]!)} onChange={setDay} />
                    <Label>From</Label>
                    <ChipRow options={MINUTES.map((m) => ({ value: m, label: minuteLabel(m) }))} value={start} onChange={setStart} />
                    <Label>Until</Label>
                    <ChipRow options={MINUTES.map((m) => ({ value: m, label: minuteLabel(m), disabled: m <= start }))} value={end} onChange={setEnd} />
                    {r.branches.length > 1 ? (
                      <>
                        <Label>Branch</Label>
                        <ChipRow
                          options={[{ value: "", label: "Any" }, ...r.branches.map((b) => ({ value: b.id, label: b.name }))]}
                          value={branchId ?? ""}
                          onChange={(v) => setBranchId(v || null)}
                        />
                      </>
                    ) : null}
                    <Field placeholder="Note (optional)" value={note} onChangeText={setNote} maxLength={120} />
                    <ButtonRow>
                      <Button label="Save shift" flex loading={saving} onPress={() => void save()} />
                      <Button label="Cancel" variant="ghost" flex onPress={() => setAdding(false)} />
                    </ButtonRow>
                  </Panel>
                ) : (
                  <Button label="Add a shift" variant="ghost" onPress={() => setAdding(true)} />
                )
              ) : null}
              {r.days.map((d) => {
                const shifts = r.shifts.filter((s) => s.date === d);
                return (
                  <Panel key={d} style={{ gap: 6, borderColor: d === r.today ? colors.primary : colors.border }}>
                    <Text style={{ color: colors.ink, fontWeight: "700" }}>{dayChipLabel(d)}</Text>
                    {shifts.length === 0 ? <Muted>No shifts</Muted> : null}
                    {shifts.map((s) => (
                      <View key={s.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Text style={{ flex: 1, color: colors.ink }}>
                          {names.get(s.userId) ?? "Team member"} · {minuteLabel(s.startMin)} – {minuteLabel(s.endMin)}
                          {s.branchId ? ` · ${branches.get(s.branchId) ?? ""}` : ""}
                          {s.note ? ` · ${s.note}` : ""}
                        </Text>
                        {r.canEdit ? (
                          <LinkButton
                            label="Remove"
                            tone="muted"
                            onPress={() =>
                              Alert.alert("Remove this shift?", undefined, [
                                { text: "Keep", style: "cancel" },
                                {
                                  text: "Remove",
                                  style: "destructive",
                                  onPress: () =>
                                    void api
                                      .deleteShift(s.id)
                                      .then(() => roster.reload())
                                      .catch((err: unknown) => setError(handle(err, "Could not remove."))),
                                },
                              ])
                            }
                          />
                        ) : null}
                      </View>
                    ))}
                  </Panel>
                );
              })}
            </>
          ) : null}
        </StateView>
      </ScrollView>
    </Screen>
  );
}
