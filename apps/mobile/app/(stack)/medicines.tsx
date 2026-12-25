import { useState } from "react";
import { Alert, RefreshControl, ScrollView, Text, View } from "react-native";
import type { DoseSlotItem, ReminderItem } from "@docbook/api-client";
import {
  Button,
  ButtonRow,
  Chip,
  ChipRow,
  ErrorText,
  Field,
  Label,
  LinkButton,
  Muted,
  Panel,
  Screen,
  SectionTitle,
  StateView,
  ToggleRow,
} from "@/components/ui";
import { router } from "expo-router";
import { TileHeading } from "@/components/visit-extras";
import { api } from "@/lib/api";
import { minuteLabel } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";
import { OutboxNote, SavedCopyNote } from "@/components/offline";
import { sendOrQueue } from "@/lib/outbox";

const LABEL: Record<DoseSlotItem["status"], string> = {
  taken: "Taken",
  skipped: "Skipped",
  due: "Due now",
  upcoming: "Later today",
  missed: "Missed",
};

const TIME_CHOICES = ["07:00", "08:00", "09:00", "12:00", "14:00", "18:00", "20:00", "21:00", "21:30"];
const DAY_CHOICES = [
  { value: 0, label: "Ongoing" },
  { value: 3, label: "3 days" },
  { value: 5, label: "5 days" },
  { value: 7, label: "1 week" },
  { value: 14, label: "2 weeks" },
  { value: 30, label: "1 month" },
];

const timeLabel = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return minuteLabel((h ?? 0) * 60 + (m ?? 0));
};

export default function MedicinesScreen() {
  const handle = useErrorHandler();
  const dash = useLoad(() => api.medicineDashboard(), [], { fallback: "Could not load medicines.", offlineKey: "medicines" });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  async function act(key: string, fn: () => Promise<unknown>, fallback: string) {
    setBusy(key);
    setError(null);
    try {
      await fn();
      await dash.reload();
    } catch (err) {
      setError(handle(err, fallback));
    } finally {
      setBusy(null);
    }
  }

  /** Plan H3: a dose ticked with no signal is shown at once and sent when the phone is back online. */
  async function mark(d: DoseSlotItem, status: "taken" | "skipped" | "undo") {
    const id = `${d.reminderId}:${d.time}`;
    setBusy(id);
    setError(null);
    try {
      const label = `${d.medicineName} ${timeLabel(d.time)} ${status === "undo" ? "undone" : status}`;
      const r = await sendOrQueue({ kind: "dose", input: { reminderId: d.reminderId, slot: d.time, status } }, label);
      if (r === "queued") {
        dash.setData((prev) =>
          prev
            ? {
                ...prev,
                today: prev.today.map((x) =>
                  x.reminderId === d.reminderId && x.time === d.time ? { ...x, status: status === "undo" ? "due" : status } : x,
                ),
              }
            : prev,
        );
      } else await dash.reload();
    } catch (err) {
      setError(handle(err, "Could not save."));
    } finally {
      setBusy(null);
    }
  }

  const today = dash.data?.today ?? [];
  const reminders: ReminderItem[] = dash.data?.reminders ?? [];

  return (
    <Screen style={{ paddingBottom: 0 }}>
      <ScrollView
        refreshControl={<RefreshControl refreshing={dash.refreshing} onRefresh={() => void dash.reload()} />}
        contentContainerStyle={{ gap: 12, paddingBottom: 48 }}
        keyboardShouldPersistTaps="handled"
      >
        <SavedCopyNote savedAt={dash.savedAt} daily />
        <OutboxNote />
        <StateView loading={dash.loading} error={dash.error} onRetry={() => void dash.reload()}>
          <Muted>
            {reminders.filter((x) => x.active).length} active reminder
            {reminders.filter((x) => x.active).length === 1 ? "" : "s"}
            {dash.data?.adherence7d != null ? ` · ${dash.data.adherence7d}% taken this week` : ""}
          </Muted>
          <ErrorText>{error}</ErrorText>
          <SectionTitle>Today</SectionTitle>
          {today.length === 0 ? <Muted>No doses today.</Muted> : null}
          {today.map((d) => {
            const id = `${d.reminderId}:${d.time}`;
            const done = d.status === "taken" || d.status === "skipped";
            return (
              <Panel key={id} style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ color: colors.primary, fontWeight: "800", width: 64 }}>{timeLabel(d.time)}</Text>
                  <Text style={{ color: colors.ink, fontWeight: "700", flex: 1 }}>{d.medicineName}</Text>
                  <Text style={{ color: d.status === "due" ? colors.primary : colors.muted, fontSize: 12, fontWeight: "600" }}>
                    {LABEL[d.status]}
                  </Text>
                </View>
                {d.dosage || d.instructions ? <Muted>{[d.dosage, d.instructions].filter(Boolean).join(" · ")}</Muted> : null}
                {done ? (
                  <LinkButton label="Undo" disabled={busy === id} onPress={() => void mark(d, "undo")} />
                ) : (
                  <ButtonRow>
                    <Button label="Taken" compact flex disabled={busy === id} onPress={() => void mark(d, "taken")} />
                    <Button label="Skip" variant="ghost" compact flex disabled={busy === id} onPress={() => void mark(d, "skipped")} />
                  </ButtonRow>
                )}
              </Panel>
            );
          })}

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <SectionTitle>Reminders</SectionTitle>
            {!adding ? <LinkButton label="Add reminder" onPress={() => setAdding(true)} /> : null}
          </View>
          {adding ? (
            <AddReminder
              onCancel={() => setAdding(false)}
              onSaved={async () => {
                setAdding(false);
                await dash.reload();
              }}
            />
          ) : null}
          {reminders.length === 0 && !adding ? (
            <Muted>Add your own, or tap "Remind me" on a prescription.</Muted>
          ) : null}
          {reminders.map((r) => (
            <Panel key={r.id} style={{ gap: 4 }}>
              <ToggleRow
                label={r.medicineName}
                hint={[r.dosage, r.times.map(timeLabel).join(", "), r.daysLeft != null ? `${r.daysLeft} days left` : "ongoing"].filter(Boolean).join(" · ")}
                value={r.active}
                disabled={busy === r.id}
                onChange={(v) => void act(r.id, () => api.updateReminder(r.id, { active: v }), "Could not update.")}
              />
              <LinkButton
                label="Delete"
                tone="muted"
                disabled={busy === r.id}
                onPress={() =>
                  Alert.alert("Delete reminder?", r.medicineName, [
                    { text: "Keep", style: "cancel" },
                    { text: "Delete", style: "destructive", onPress: () => void act(r.id, () => api.deleteReminder(r.id), "Could not delete.") },
                  ])
                }
              />
            </Panel>
          ))}
        </StateView>
        {/* Plan E3: what is kept at home, and a link to the current list. */}
        <Panel style={{ gap: 6 }}>
          <TileHeading
            icon="archive-outline"
            hue="peach"
            title="Medicine cabinet at home"
            hint="Track expiry dates, see what you already have, and share your medicine list."
          />
          <LinkButton label="Open the cabinet" onPress={() => router.push("/cabinet")} />
        </Panel>
      </ScrollView>
    </Screen>
  );
}

function AddReminder({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => Promise<void> }) {
  const handle = useErrorHandler();
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [times, setTimes] = useState<string[]>(["09:00"]);
  const [days, setDays] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!name.trim()) return setError("Enter the medicine name.");
    if (!times.length) return setError("Pick at least one time.");
    setSaving(true);
    setError(null);
    try {
      await api.addReminder({ medicineName: name.trim(), dosage: dosage.trim() || null, times, days: days || null });
      await onSaved();
    } catch (err) {
      setError(handle(err, "Could not add the reminder."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel>
      <Field placeholder="Medicine name" value={name} onChangeText={setName} maxLength={120} />
      <Field placeholder="Dose, e.g. 1 tablet (optional)" value={dosage} onChangeText={setDosage} maxLength={60} />
      <Label>Times (India time)</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {TIME_CHOICES.map((t) => (
          <Chip
            key={t}
            label={timeLabel(t)}
            selected={times.includes(t)}
            onPress={() => setTimes((xs) => (xs.includes(t) ? xs.filter((x) => x !== t) : [...xs, t].sort()))}
          />
        ))}
      </View>
      <Label>For how long</Label>
      <ChipRow options={DAY_CHOICES} value={days} onChange={setDays} />
      <ErrorText>{error}</ErrorText>
      <ButtonRow>
        <Button label="Save" flex loading={saving} onPress={() => void save()} />
        <Button label="Cancel" variant="ghost" flex onPress={onCancel} />
      </ButtonRow>
    </Panel>
  );
}
