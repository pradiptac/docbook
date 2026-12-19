import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Button, ChipRow, ErrorText, Field, Label, Muted, Notice, ScrollScreen, StateView } from "@/components/ui";
import { api } from "@/lib/api";
import { formatIst } from "@/lib/format";
import { useErrorHandler, useLoad } from "@/lib/use-load";

const SINCE = ["Today", "2–3 days", "About a week", "2+ weeks", "Months"] as const;

/** Pre-visit form: the doctor sees it before the consultation. */
export default function CheckInScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const handle = useErrorHandler();
  const data = useLoad(() => api.getIntake(id), [id], { fallback: "Could not load the check-in form." });
  const [symptoms, setSymptoms] = useState("");
  const [since, setSince] = useState<string | null>(null);
  const [allergies, setAllergies] = useState("");
  const [meds, setMeds] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const i = data.data?.intake;
    if (!i) return;
    setSymptoms(i.symptoms ?? "");
    setSince(i.sinceWhen ?? null);
    setAllergies(i.allergies ?? "");
    setMeds(i.currentMedicines ?? "");
    setNotes(i.notes ?? "");
  }, [data.data]);

  const open = data.data ? ["CONFIRMED", "CHECKED_IN", "HELD"].includes(data.data.status) : false;

  async function save() {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await api.saveIntake(id, {
        symptoms: symptoms.trim() || null,
        sinceWhen: since,
        allergies: allergies.trim() || null,
        currentMedicines: meds.trim() || null,
        notes: notes.trim() || null,
      });
      setSaved(true);
    } catch (err) {
      setError(handle(err, "Could not save. Try again."));
    } finally {
      setSaving(false);
    }
  }

  const sinceOptions = [...SINCE, ...(since && !SINCE.includes(since as (typeof SINCE)[number]) ? [since] : [])].map((s) => ({
    value: s,
    label: s,
  }));

  return (
    <ScrollScreen>
      <StateView loading={data.loading} error={data.error} onRetry={() => void data.reload()}>
        {data.data ? (
          <>
            <Muted>
              {data.data.doctorName} · {formatIst(data.data.startsAt)}
            </Muted>
            {!open ? <Notice tone="grey">Check-in is open only before the visit.</Notice> : null}
            <Label>What's bothering you?</Label>
            <Field value={symptoms} onChangeText={setSymptoms} multiline maxLength={1000} placeholder="Symptoms, in your words" editable={open} style={{ minHeight: 90, textAlignVertical: "top" }} />
            <Label>Since when?</Label>
            <ChipRow wrap options={sinceOptions} value={since} onChange={(v) => open && setSince(v)} />
            <Label>Allergies</Label>
            <Field value={allergies} onChangeText={setAllergies} maxLength={300} placeholder="e.g. penicillin, none" editable={open} />
            <Label>Medicines you take now</Label>
            <Field value={meds} onChangeText={setMeds} multiline maxLength={600} placeholder="Name and dose" editable={open} />
            <Label>Anything else</Label>
            <Field value={notes} onChangeText={setNotes} multiline maxLength={600} editable={open} />
            <ErrorText>{error}</ErrorText>
            {saved ? <Notice>Saved. Your doctor will see this before the visit.</Notice> : null}
            {open ? <Button label="Save check-in" loading={saving} onPress={() => void save()} /> : null}
            <Button label="Back to visit" variant="ghost" onPress={() => router.back()} />
          </>
        ) : null}
      </StateView>
    </ScrollScreen>
  );
}
