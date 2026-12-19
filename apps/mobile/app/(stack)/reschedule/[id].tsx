import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  Button,
  Chip,
  ChipRow,
  ErrorText,
  Field,
  Label,
  Muted,
  Notice,
  Panel,
  ScrollScreen,
  StateView,
} from "@/components/ui";
import { api } from "@/lib/api";
import { dayChipLabel, formatIst, formatIstTime, istDays } from "@/lib/format";
import { colors } from "@/lib/theme";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const DAYS = istDays(21);

/** Move a visit to another free slot with the same doctor and place. */
export default function RescheduleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const handle = useErrorHandler();
  const [date, setDate] = useState(DAYS[0]!);
  const [slot, setSlot] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const info = useLoad(() => api.visitChangeInfo(id), [id], { fallback: "Could not load this visit." });
  const [slots, setSlots] = useState<{ startsAt: string }[] | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [slotError, setSlotError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setSlots(null);
    setSlot(null);
    setSlotError(null);
    api
      .visitChangeSlots(id, date)
      .then((r) => {
        if (!live) return;
        setSlots(r.slots);
        setCurrent(r.current);
      })
      .catch((err) => live && setSlotError(handle(err, "Could not load free times.")));
    return () => {
      live = false;
    };
  }, [id, date, handle]);

  const opts = info.data?.options;

  function confirm() {
    if (!slot) return;
    Alert.alert("Move your visit?", `New time: ${formatIst(slot)}`, [
      { text: "Not now", style: "cancel" },
      {
        text: "Move visit",
        onPress: () => {
          void (async () => {
            setSaving(true);
            setError(null);
            try {
              await api.moveVisit(id, { startsAt: slot, ...(reason.trim() ? { reason: reason.trim() } : {}) });
              router.back();
            } catch (err) {
              setError(handle(err, "Could not move the visit. Pick another time."));
            } finally {
              setSaving(false);
            }
          })();
        },
      },
    ]);
  }

  return (
    <ScrollScreen>
      <StateView loading={info.loading} error={info.error} onRetry={() => void info.reload()}>
        {opts && !opts.canReschedule ? (
          <Notice tone="amber">This visit can't be moved online any more. Please call the clinic.</Notice>
        ) : (
          <>
            {current ? <Muted>Now booked for {formatIst(current)}</Muted> : null}
            {opts ? (
              <Muted>
                {opts.freeChange
                  ? "This change is free because the doctor or clinic moved your visit."
                  : `${opts.reschedulesLeft} reschedule${opts.reschedulesLeft === 1 ? "" : "s"} left · changes close ${formatIst(opts.changesCloseAt)}`}
              </Muted>
            ) : null}
            <Label>Pick a day</Label>
            <ChipRow options={DAYS.map((d) => ({ value: d, label: dayChipLabel(d) }))} value={date} onChange={setDate} />
            <Label>Pick a time</Label>
            <Panel>
              {slotError ? (
                <ErrorText>{slotError}</ErrorText>
              ) : slots == null ? (
                <ActivityIndicator color={colors.primary} />
              ) : slots.length === 0 ? (
                <Muted>No free times this day. Try another day.</Muted>
              ) : (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                  {slots.map((s) => (
                    <Chip
                      key={s.startsAt}
                      label={formatIstTime(s.startsAt)}
                      selected={slot === s.startsAt}
                      disabled={s.startsAt === current}
                      onPress={() => setSlot(s.startsAt)}
                    />
                  ))}
                </View>
              )}
            </Panel>
            <Field placeholder="Reason (optional)" value={reason} onChangeText={setReason} maxLength={300} />
            <ErrorText>{error}</ErrorText>
            {slot ? <Text style={{ color: colors.ink }}>New time: {formatIst(slot)}</Text> : null}
            <Button label="Move my visit" disabled={!slot} loading={saving} onPress={confirm} />
          </>
        )}
      </StateView>
    </ScrollScreen>
  );
}
