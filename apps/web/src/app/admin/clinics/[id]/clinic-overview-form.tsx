"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  PhoneField,
  phoneFieldError,
} from "@/components/forms/phone-field";

export type ClinicOverviewFormValues = {
  facilityType: string;
  name: string;
  legalName: string;
  contactEmail: string;
  contactPhone: string;
  description: string;
  websiteUrl: string;
  gstin: string;
  registrationNumber: string;
  slug: string;
};

export function ClinicOverviewForm({
  id,
  initial,
}: {
  id: string;
  initial: ClinicOverviewFormValues;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState(initial);

  function set<K extends keyof ClinicOverviewFormValues>(
    key: K,
    value: ClinicOverviewFormValues[K],
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const phoneErr = phoneFieldError(form.contactPhone);
    if (phoneErr) {
      setError(phoneErr);
      return;
    }

    const body = {
      facilityType: form.facilityType,
      slug: form.slug.trim() || undefined,
      organization: {
        name: form.name.trim(),
        legalName: form.legalName.trim() || null,
        contactEmail: form.contactEmail.trim() || null,
        contactPhone: form.contactPhone.trim() || null,
        description: form.description.trim() || null,
        websiteUrl: form.websiteUrl.trim() || null,
        gstin: form.gstin.trim() || null,
        registrationNumber: form.registrationNumber.trim() || null,
      },
    };

    const res = await fetch(`/api/v1/admin/clinics/${encodeURIComponent(id)}`, {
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
      <h2 className="font-heading text-lg font-medium">Edit overview</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Facility type</span>
          <select
            className="uv-field h-10"
            value={form.facilityType}
            onChange={(e) => set("facilityType", e.target.value)}
          >
            <option value="CLINIC">Clinic</option>
            <option value="HOSPITAL">Hospital</option>
            <option value="DIAGNOSTIC_CENTRE">Diagnostic centre</option>
            <option value="POLYCLINIC">Polyclinic</option>
            <option value="OTHER">Other</option>
          </select>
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
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="uv-label">Name</span>
          <input
            className="uv-field h-10"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            required
          />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="uv-label">Legal name</span>
          <input
            className="uv-field h-10"
            value={form.legalName}
            onChange={(e) => set("legalName", e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">Contact email</span>
          <input
            type="email"
            className="uv-field h-10"
            value={form.contactEmail}
            onChange={(e) => set("contactEmail", e.target.value)}
          />
        </label>
        <PhoneField
          label="Contact phone"
          value={form.contactPhone}
          onChange={(contactPhone) => set("contactPhone", contactPhone)}
          className="uv-field h-10"
        />
        <label className="flex flex-col gap-1 text-sm">
          <span className="uv-label">GSTIN</span>
          <input
            className="uv-field h-10"
            value={form.gstin}
            onChange={(e) => set("gstin", e.target.value)}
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
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="uv-label">Website</span>
          <input
            className="uv-field h-10"
            value={form.websiteUrl}
            onChange={(e) => set("websiteUrl", e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          <span className="uv-label">Description</span>
          <textarea
            className="uv-field min-h-24"
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
          />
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
