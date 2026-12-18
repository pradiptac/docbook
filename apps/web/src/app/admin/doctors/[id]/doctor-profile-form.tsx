"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

export type DoctorProfileFormValues = {
  displayName: string;
  gender: string;
  bio: string;
  registrationCouncil: string;
  registrationNumber: string;
  registrationYear: string;
  yearsExperience: string;
  languages: string;
  consultationFeePaise: string;
  followUpFeePaise: string;
  appointmentDurationMin: string;
  offersTelemedicine: boolean;
  slug: string;
};

export function DoctorProfileForm({
  id,
  initial,
}: {
  id: string;
  initial: DoctorProfileFormValues;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState(initial);

  function set<K extends keyof DoctorProfileFormValues>(
    key: K,
    value: DoctorProfileFormValues[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const langs = form.languages
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const body: Record<string, unknown> = {
      displayName: form.displayName.trim(),
      gender: form.gender,
      bio: form.bio.trim() || undefined,
      registrationCouncil: form.registrationCouncil.trim(),
      registrationNumber: form.registrationNumber.trim(),
      registrationYear: Number(form.registrationYear),
      yearsExperience: Number(form.yearsExperience),
      languages: langs,
      offersTelemedicine: form.offersTelemedicine,
      slug: form.slug.trim(),
    };
    if (form.consultationFeePaise !== "") {
      body.consultationFeePaise = Number(form.consultationFeePaise);
    }
    if (form.followUpFeePaise !== "") {
      body.followUpFeePaise = Number(form.followUpFeePaise);
    }
    if (form.appointmentDurationMin !== "") {
      body.appointmentDurationMin = Number(form.appointmentDurationMin);
    }

    const res = await fetch(`/api/v1/admin/doctors/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      setError(data?.message ?? "Update failed.");
      return;
    }
    setMessage("Saved.");
    startTransition(() => router.refresh());
  }

  return (
    <form
      onSubmit={(e) => void save(e)}
      className="uv-panel flex flex-col gap-4 p-5"
    >
      <h2 className="font-heading text-lg font-medium">Edit profile</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="uv-label">Display name</span>
          <input
            className="uv-field h-10"
            value={form.displayName}
            onChange={(e) => set("displayName", e.target.value)}
            required
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Slug</span>
          <input
            className="uv-field h-10"
            value={form.slug}
            onChange={(e) => set("slug", e.target.value)}
            pattern="[a-z0-9-]{2,120}"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Gender</span>
          <select
            className="uv-field h-10"
            value={form.gender}
            onChange={(e) => set("gender", e.target.value)}
          >
            <option value="UNSPECIFIED">Unspecified</option>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
            <option value="OTHER">Other</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="uv-label">Bio</span>
          <textarea
            className="uv-field min-h-24"
            value={form.bio}
            onChange={(e) => set("bio", e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Registration council</span>
          <input
            className="uv-field h-10"
            value={form.registrationCouncil}
            onChange={(e) => set("registrationCouncil", e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Registration number</span>
          <input
            className="uv-field h-10"
            value={form.registrationNumber}
            onChange={(e) => set("registrationNumber", e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Registration year</span>
          <input
            type="number"
            className="uv-field h-10"
            value={form.registrationYear}
            onChange={(e) => set("registrationYear", e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Years experience</span>
          <input
            type="number"
            className="uv-field h-10"
            value={form.yearsExperience}
            onChange={(e) => set("yearsExperience", e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="uv-label">Languages (comma-separated)</span>
          <input
            className="uv-field h-10"
            value={form.languages}
            onChange={(e) => set("languages", e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Consultation fee (paise)</span>
          <input
            type="number"
            className="uv-field h-10"
            value={form.consultationFeePaise}
            onChange={(e) => set("consultationFeePaise", e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Follow-up fee (paise)</span>
          <input
            type="number"
            className="uv-field h-10"
            value={form.followUpFeePaise}
            onChange={(e) => set("followUpFeePaise", e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Appointment duration (min)</span>
          <input
            type="number"
            className="uv-field h-10"
            value={form.appointmentDurationMin}
            onChange={(e) => set("appointmentDurationMin", e.target.value)}
          />
        </label>
        <label className="inline-flex items-center gap-2 self-end text-sm">
          <input
            type="checkbox"
            checked={form.offersTelemedicine}
            onChange={(e) => set("offersTelemedicine", e.target.checked)}
          />
          Offers telemedicine
        </label>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      {message ? <p className="text-sm text-primary">{message}</p> : null}
      <button
        type="submit"
        className="uv-btn-primary h-10 w-fit px-4"
        disabled={pending}
      >
        {pending ? "Saving…" : "Save changes"}
      </button>
    </form>
  );
}
