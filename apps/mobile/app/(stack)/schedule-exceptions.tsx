import { useMemo, useState } from "react";
import { Alert, RefreshControl, ScrollView } from "react-native";
import { Button, ButtonRow, ChipRow, ErrorText, Field, Label, ListRow, Muted, Notice, Panel, RowGroup, Screen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { dayChipLabel, formatCalendarDate, istDays, istIsoDate, minuteLabel } from "@/lib/format";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const DAYS = istDays(60);
const MINUTES = Array.from({ length: (22 - 6) * 2 + 1 }, (_, i) => 6 * 60 + i * 30);

/** Doctor leave (closed days) and one-off custom hours. */
export default function ScheduleExceptionsScreen() {
  const handle = useErrorHandler();
  const list = useLoad(() => api.listScheduleExceptions(), [], { fallback: "Could not load your leave and custom hours." });
  const [adding, setAdding] = useState(false);
  const [date, setDate] = useState(DAYS[1]!);
  const [kind, setKind] = useState<"leave" | "hours">("leave");
  const [start, setStart] = useState(10 * 60);
  const [end, setEnd] = useState(13 * 60);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const today = istIsoDate();
  const rows = useMemo(
    () => (list.data?.exceptions ?? []).filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date)),
    [list.data, today],
  );

  async function save() {
    if (kind === "hours" && start >= end) {
      setError("End time must be after the start time.");
      return;
    }
    setSaving(true);
    setError(null);
    setNote(null);
    try {
      await api.saveScheduleException({
        date,
        isClosed: kind === "leave",
        startMinute: kind === "hours" ? start : null,
        endMinute: kind === "hours" ? end : null,
        reason: reason.trim() || null,
      });
      setAdding(false);
      setReason("");
      setNote(kind === "leave" ? "Leave added. Booking is closed that day." : "Custom hours saved.");
      await list.reload();
    } catch (err) {
      setError(handle(err, "Could not save."));
    } finally {
      setSaving(false);
    }
  }

  function remove(id: string, label: string) {
    Alert.alert("Remove this?", label, [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () =>
          void api
            .deleteScheduleException(id)
            .then(() => list.reload())
            .catch((err: unknown) => setError(handle(err, "Could not remove."))),
      },
    ]);
  }

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => void list.reload()} />}
        contentContainerStyle={{ gap: 12, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <Muted>Your weekly hours stay as they are. These change single days only. Existing visits are kept.</Muted>
        {note ? <Notice>{note}</Notice> : null}
        <ErrorText>{error}</ErrorText>
        {adding ? (
          <Panel>
            <Label>Day</Label>
            <ChipRow options={DAYS.map((d) => ({ value: d, label: dayChipLabel(d) }))} value={date} onChange={setDate} />
            <ChipRow
              options={[
                { value: "leave", label: "On leave (closed)" },
                { value: "hours", label: "Custom hours" },
              ]}
              value={kind}
              onChange={setKind}
            />
            {kind === "hours" ? (
              <>
                <Label>From</Label>
                <ChipRow options={MINUTES.map((m) => ({ value: m, label: minuteLabel(m) }))} value={start} onChange={setStart} />
                <Label>Until</Label>
                <ChipRow options={MINUTES.map((m) => ({ value: m, label: minuteLabel(m), disabled: m <= start }))} value={end} onChange={setEnd} />
              </>
            ) : null}
            <Field placeholder="Note (optional), e.g. conference" value={reason} onChangeText={setReason} maxLength={500} />
            <ButtonRow>
              <Button label="Save" flex loading={saving} onPress={() => void save()} />
              <Button label="Cancel" variant="ghost" flex onPress={() => setAdding(false)} />
            </ButtonRow>
          </Panel>
        ) : (
          <Button label="Add leave or custom hours" variant="ghost" onPress={() => setAdding(true)} />
        )}
        <StateView
          loading={list.loading}
          error={list.error}
          onRetry={() => void list.reload()}
          empty={rows.length === 0}
          emptyText="No leave or custom hours coming up."
        >
          <RowGroup title="Coming up">
            {rows.map((e) => {
              const title = formatCalendarDate(e.date, { year: true });
              const what = e.isClosed
                ? "On leave"
                : e.startMinute != null && e.endMinute != null
                  ? `Open ${minuteLabel(e.startMinute)} – ${minuteLabel(e.endMinute)}`
                  : "Custom hours";
              return (
                <ListRow
                  key={e.id}
                  icon={e.isClosed ? "airplane-outline" : "time-outline"}
                  title={title}
                  subtitle={[what, e.reason].filter(Boolean).join(" · ")}
                  right="Remove"
                  onPress={() => remove(e.id, `${title}: ${what}`)}
                />
              );
            })}
          </RowGroup>
        </StateView>
      </ScrollView>
    </Screen>
  );
}
