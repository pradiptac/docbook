"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CatalogSelect, LanguagePicker } from "@/components/admin/catalog-fields";
import {
  RupeeInput,
  paiseToRupeesInput,
  rupeesInputToPaise,
} from "@/components/forms/rupee-input";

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
  const [languages, setLanguages] = useState<string[]>(() =>
    initial.languages
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const [fee, setFee] = useState(() => paiseToRupeesInput(initial.consultationFeePaise));
  const [followUpFee, setFollowUpFee] = useState(() =>
    paiseToRupeesInput(initial.followUpFeePaise),
  );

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

    const langs = languages;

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
    const feePaise = rupeesInputToPaise(fee);
    if (feePaise != null) body.consultationFeePaise = feePaise;
    const followUpPaise = rupeesInputToPaise(followUpFee);
    if (followUpPaise != null) body.followUpFeePaise = followUpPaise;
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
          <CatalogSelect
            source="/api/v1/registration-councils"
            value={form.registrationCouncil}
            onChange={(v) => set("registrationCouncil", v)}
            placeholder="Select a council"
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
        <LanguagePicker
          className="sm:col-span-2"
          value={languages}
          onChange={setLanguages}
        />
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Consultation fee</span>
          <RupeeInput
            value={fee}
            onChange={(e) => setFee(e.target.value)}
            placeholder="e.g. 500"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Follow-up fee</span>
          <RupeeInput
            value={followUpFee}
            onChange={(e) => setFollowUpFee(e.target.value)}
            placeholder="e.g. 300"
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
      {message ? <p className="text-sm text-success">{message}</p> : null}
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
