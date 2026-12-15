"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

type Speciality = { id: string; name: string; slug: string };

type DoctorDto = {
  id: string;
  slug: string;
  displayName: string | null;
  onboardingStep?: string;
  verificationStatus: string;
  rejectionReason?: string | null;
  specialities: Speciality[];
  qualifications: Array<{
    degree: string;
    institution: string;
    year: number | null;
  }>;
  locations: Array<{
    name: string;
    addressLine1: string;
    addressLine2?: string | null;
    city: string;
    state: string;
    pinCode: string;
    contactPhone: string | null;
  }>;
  documents: Array<{ id: string; type: string; fileName: string }>;
  consultationFeePaise: number | null;
  followUpFeePaise: number | null;
  appointmentDurationMin: number | null;
  bookingNoticeHours: number | null;
  advanceBookingDays: number | null;
  weeklyAvailability: Array<{ day: number; start: string; end: string }> | null;
};

const STEPS = [
  "PROFESSIONAL",
  "PRACTICE",
  "CONSULTATION",
  "AVAILABILITY",
  "DOCUMENTS",
  "REVIEW",
] as const;

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function DoctorOnboardingWizard() {
  const [doctor, setDoctor] = useState<DoctorDto | null>(null);
  const [specialities, setSpecialities] = useState<Speciality[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const step = useMemo(() => {
    if (!doctor?.onboardingStep) return "PROFESSIONAL";
    if (doctor.onboardingStep === "SUBMITTED") return "REVIEW";
    return doctor.onboardingStep;
  }, [doctor]);

  async function refresh() {
    const res = await fetch("/api/v1/doctors/me");
    if (res.status === 404) {
      const created = await fetch("/api/v1/doctors/me", { method: "POST" });
      if (!created.ok) throw new Error("Could not start doctor profile");
      setDoctor(await created.json());
      return;
    }
    if (!res.ok) throw new Error("Could not load doctor profile");
    setDoctor(await res.json());
  }

  useEffect(() => {
    void (async () => {
      try {
        const specs = await fetch("/api/v1/specialities").then((r) => r.json());
        setSpecialities(specs);
        await refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      }
    })();
  }, []);

  async function put(path: string, body: unknown) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(path, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Save failed");
      setDoctor(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setPending(false);
    }
  }

  async function upload(type: string, file: File) {
    setPending(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("type", type);
      form.set("file", file);
      const res = await fetch("/api/v1/doctors/me/documents", {
        method: "POST",
        body: form,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Upload failed");
      setDoctor(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setPending(false);
    }
  }

  async function submit() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/doctors/me/submit", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message ?? "Submit failed");
      setDoctor(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submit failed");
    } finally {
      setPending(false);
    }
  }

  if (!doctor) {
    return <p className="text-muted-foreground">Preparing your profile…</p>;
  }

  return (
    <div className="flex flex-col gap-6">
      <ol className="flex flex-wrap gap-2 text-xs">
        {STEPS.map((s) => (
          <li
            key={s}
            className={`rounded-full border px-2.5 py-1 ${
              s === step
                ? "border-foreground bg-foreground text-background"
                : "border-border text-muted-foreground"
            }`}
          >
            {s.toLowerCase()}
          </li>
        ))}
      </ol>

      <p className="text-sm text-muted-foreground">
        Status: <strong>{doctor.verificationStatus}</strong>
        {doctor.rejectionReason ? ` — ${doctor.rejectionReason}` : ""}
      </p>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {step === "PROFESSIONAL" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            void put("/api/v1/doctors/me/professional", {
              displayName: String(fd.get("displayName")),
              gender: String(fd.get("gender")),
              bio: String(fd.get("bio") || ""),
              specialityIds: [String(fd.get("specialityId"))],
              qualifications: [
                {
                  degree: String(fd.get("degree")),
                  institution: String(fd.get("institution")),
                  year: Number(fd.get("year")),
                },
              ],
              registrationCouncil: String(fd.get("registrationCouncil")),
              registrationNumber: String(fd.get("registrationNumber")),
              registrationYear: Number(fd.get("registrationYear")),
              yearsExperience: Number(fd.get("yearsExperience")),
              languages: String(fd.get("languages"))
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            });
          }}
        >
          <Field label="Display name" name="displayName" defaultValue={doctor.displayName ?? ""} required />
          <label className="flex flex-col gap-1 text-sm">
            Gender
            <select name="gender" className="h-10 rounded-lg border border-border px-3" defaultValue="UNSPECIFIED">
              <option value="UNSPECIFIED">Prefer not to say</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Speciality
            <select
              name="specialityId"
              required
              className="h-10 rounded-lg border border-border px-3"
              defaultValue={doctor.specialities[0]?.id}
            >
              <option value="">Select…</option>
              {specialities.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <Field label="Degree" name="degree" defaultValue={doctor.qualifications[0]?.degree ?? "MBBS"} required />
          <Field label="Institution" name="institution" defaultValue={doctor.qualifications[0]?.institution ?? ""} required />
          <Field label="Graduation year" name="year" type="number" defaultValue={String(doctor.qualifications[0]?.year ?? 2015)} required />
          <Field label="Registration council" name="registrationCouncil" defaultValue="NMC" required />
          <Field label="Registration number" name="registrationNumber" required />
          <Field label="Registration year" name="registrationYear" type="number" defaultValue="2016" required />
          <Field label="Years of experience" name="yearsExperience" type="number" defaultValue="5" required />
          <Field label="Languages (comma-separated)" name="languages" defaultValue="English, Hindi" required />
          <label className="flex flex-col gap-1 text-sm">
            Bio
            <textarea name="bio" rows={3} className="rounded-lg border border-border px-3 py-2" />
          </label>
          <Submit pending={pending} label="Save & continue" />
        </form>
      ) : null}

      {step === "PRACTICE" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            void put("/api/v1/doctors/me/practice", {
              name: String(fd.get("name")),
              addressLine1: String(fd.get("addressLine1")),
              addressLine2: String(fd.get("addressLine2") || "") || undefined,
              city: String(fd.get("city")),
              state: String(fd.get("state")),
              pinCode: String(fd.get("pinCode")),
              contactPhone: String(fd.get("contactPhone") || "") || undefined,
            });
          }}
        >
          <Field label="Practice / chamber name" name="name" defaultValue={doctor.locations[0]?.name ?? ""} required />
          <Field label="Address line 1" name="addressLine1" defaultValue={doctor.locations[0]?.addressLine1 ?? ""} required />
          <Field label="Address line 2" name="addressLine2" defaultValue={doctor.locations[0]?.addressLine2 ?? ""} />
          <Field label="City" name="city" defaultValue={doctor.locations[0]?.city ?? ""} required />
          <Field label="State" name="state" defaultValue={doctor.locations[0]?.state ?? ""} required />
          <Field label="PIN code" name="pinCode" defaultValue={doctor.locations[0]?.pinCode ?? ""} required />
          <Field label="Contact phone" name="contactPhone" defaultValue={doctor.locations[0]?.contactPhone ?? ""} />
          <Submit pending={pending} label="Save & continue" />
        </form>
      ) : null}

      {step === "CONSULTATION" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            void put("/api/v1/doctors/me/consultation", {
              consultationFeePaise: Math.round(Number(fd.get("consultationFee")) * 100),
              followUpFeePaise: Math.round(Number(fd.get("followUpFee")) * 100),
              appointmentDurationMin: Number(fd.get("appointmentDurationMin")),
              bookingNoticeHours: Number(fd.get("bookingNoticeHours")),
              advanceBookingDays: Number(fd.get("advanceBookingDays")),
            });
          }}
        >
          <Field label="Consultation fee (₹)" name="consultationFee" type="number" defaultValue={String((doctor.consultationFeePaise ?? 50000) / 100)} required />
          <Field label="Follow-up fee (₹)" name="followUpFee" type="number" defaultValue={String((doctor.followUpFeePaise ?? 30000) / 100)} required />
          <Field label="Appointment duration (minutes)" name="appointmentDurationMin" type="number" defaultValue={String(doctor.appointmentDurationMin ?? 20)} required />
          <Field label="Booking notice (hours)" name="bookingNoticeHours" type="number" defaultValue={String(doctor.bookingNoticeHours ?? 2)} required />
          <Field label="Advance booking window (days)" name="advanceBookingDays" type="number" defaultValue={String(doctor.advanceBookingDays ?? 14)} required />
          <Submit pending={pending} label="Save & continue" />
        </form>
      ) : null}

      {step === "AVAILABILITY" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            void put("/api/v1/doctors/me/availability", {
              weeklyAvailability: [
                {
                  day: Number(fd.get("day")),
                  start: String(fd.get("start")),
                  end: String(fd.get("end")),
                },
              ],
            });
          }}
        >
          <p className="text-sm text-muted-foreground">
            Add at least one weekly slot for now. Full calendar rules expand in a
            later phase.
          </p>
          <label className="flex flex-col gap-1 text-sm">
            Day
            <select name="day" className="h-10 rounded-lg border border-border px-3" defaultValue="1">
              {DAY_LABELS.map((label, idx) => (
                <option key={label} value={idx}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <Field label="Start (HH:MM)" name="start" defaultValue="09:00" required />
          <Field label="End (HH:MM)" name="end" defaultValue="13:00" required />
          <Submit pending={pending} label="Save & continue" />
        </form>
      ) : null}

      {step === "DOCUMENTS" || step === "REVIEW" ? (
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm">
            Medical registration proof (PDF/image)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              disabled={pending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload("MEDICAL_REGISTRATION", file);
              }}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Profile photo (optional)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={pending}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload("PROFILE_PHOTO", file);
              }}
            />
          </label>
          <ul className="text-sm text-muted-foreground">
            {doctor.documents.map((d) => (
              <li key={d.id}>
                {d.type}: {d.fileName}
              </li>
            ))}
          </ul>
          {doctor.verificationStatus === "PENDING" ||
          doctor.verificationStatus === "UNDER_REVIEW" ? (
            <p className="text-sm">Submitted — awaiting review.</p>
          ) : doctor.verificationStatus === "APPROVED" ? (
            <p className="text-sm">
              Approved.{" "}
              <Link className="underline" href={`/doctor/${doctor.slug}`}>
                View public profile
              </Link>
            </p>
          ) : (
            <button
              type="button"
              disabled={pending}
              onClick={() => void submit()}
              className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
            >
              {pending ? "Submitting…" : "Submit for verification"}
            </button>
          )}
          <Link href="/doctor" className="text-sm underline underline-offset-4">
            Go to doctor dashboard
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function Field(props: {
  label: string;
  name: string;
  defaultValue?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {props.label}
      <input
        name={props.name}
        type={props.type ?? "text"}
        required={props.required}
        defaultValue={props.defaultValue}
        className="h-10 rounded-lg border border-border bg-background px-3"
      />
    </label>
  );
}

function Submit({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex h-10 items-center justify-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
    >
      {pending ? "Saving…" : label}
    </button>
  );
}
