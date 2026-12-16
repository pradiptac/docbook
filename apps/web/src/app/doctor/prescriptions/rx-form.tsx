"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Item = {
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
};

const emptyItem = (): Item => ({
  medicineName: "",
  dosage: "",
  frequency: "",
  duration: "",
  instructions: "",
});

export function RxForm({
  completedAppointments,
}: {
  completedAppointments: Array<{
    id: string;
    label: string;
  }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [appointmentId, setAppointmentId] = useState(
    completedAppointments[0]?.id ?? "",
  );
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<Item[]>([emptyItem()]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/v1/prescriptions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        appointmentId,
        notes: notes.trim() || undefined,
        items: items
          .filter((i) => i.medicineName.trim())
          .map((i) => ({
            medicineName: i.medicineName.trim(),
            dosage: i.dosage.trim(),
            frequency: i.frequency.trim(),
            duration: i.duration.trim(),
            instructions: i.instructions.trim() || undefined,
          })),
      }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(body?.message ?? "Could not save prescription.");
      return;
    }
    setNotes("");
    setItems([emptyItem()]);
    startTransition(() => router.refresh());
  }

  if (completedAppointments.length === 0) {
    return (
      <p className="text-muted-foreground">
        Complete a consult from the day queue before writing a prescription.
      </p>
    );
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        Appointment
        <select
          className="uv-input h-10"
          value={appointmentId}
          onChange={(e) => setAppointmentId(e.target.value)}
          required
        >
          {completedAppointments.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </label>
      {items.map((item, idx) => (
        <div key={idx} className="uv-panel grid gap-2 p-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            Medicine
            <input
              className="uv-input h-10"
              value={item.medicineName}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, medicineName: e.target.value };
                setItems(next);
              }}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Dosage
            <input
              className="uv-input h-10"
              value={item.dosage}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, dosage: e.target.value };
                setItems(next);
              }}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Frequency
            <input
              className="uv-input h-10"
              value={item.frequency}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, frequency: e.target.value };
                setItems(next);
              }}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Duration
            <input
              className="uv-input h-10"
              value={item.duration}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, duration: e.target.value };
                setItems(next);
              }}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Instructions
            <input
              className="uv-input h-10"
              value={item.instructions}
              onChange={(e) => {
                const next = [...items];
                next[idx] = { ...item, instructions: e.target.value };
                setItems(next);
              }}
            />
          </label>
        </div>
      ))}
      <button
        type="button"
        className="uv-btn-secondary h-9 w-fit"
        onClick={() => setItems((prev) => [...prev, emptyItem()])}
      >
        Add medicine
      </button>
      <label className="flex flex-col gap-1 text-sm">
        Notes
        <textarea
          className="uv-input min-h-20 py-2"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <button type="submit" className="uv-btn-primary h-10 w-fit" disabled={pending}>
        Save prescription
      </button>
    </form>
  );
}
