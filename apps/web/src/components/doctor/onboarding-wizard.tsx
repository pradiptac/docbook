"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  MapsLocationFields,
  type MapsLocationValue,
} from "@/components/location/maps-location-fields";
import {
  WizardActions,
  WizardShell,
} from "@/components/onboarding/wizard-shell";

type CatalogItem = { id: string; name: string; slug: string };

type DoctorDto = {
  id: string;
  slug: string;
  displayName: string | null;
  onboardingStep?: string;
  verificationStatus: string;
  rejectionReason?: string | null;
  department?: CatalogItem | null;
  specialities: CatalogItem[];
  qualifications: Array<{
    qualificationId?: string | null;
    degree: string;
    institution: string;
    year: number | null;
  }>;
  languages?: string[];
  registrationCouncil?: string | null;
  locations: Array<{
    name: string;
    addressLine1: string;
    addressLine2?: string | null;
    city: string;
    state: string;
    pinCode: string;
    latitude?: number | null;
    longitude?: number | null;
    googleMapsUrl?: string | null;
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
  const [specialities, setSpecialities] = useState<CatalogItem[]>([]);
  const [qualifications, setQualifications] = useState<CatalogItem[]>([]);
  const [departments, setDepartments] = useState<CatalogItem[]>([]);
  const [councils, setCouncils] = useState<CatalogItem[]>([]);
  const [languages, setLanguages] = useState<CatalogItem[]>([]);
  const [states, setStates] = useState<CatalogItem[]>([]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([
    "English",
    "Hindi",
  ]);
  const [maps, setMaps] = useState<MapsLocationValue>({
    googleMapsUrl: "",
    latitude: null,
    longitude: null,
  });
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
      const json = (await created.json()) as DoctorDto;
      setDoctor(json);
      if (json.languages?.length) setSelectedLanguages(json.languages);
      syncMapsFromDoctor(json);
      return;
    }
    if (!res.ok) throw new Error("Could not load doctor profile");
    const json = (await res.json()) as DoctorDto;
    setDoctor(json);
    if (json.languages?.length) setSelectedLanguages(json.languages);
    syncMapsFromDoctor(json);
  }

  function syncMapsFromDoctor(json: DoctorDto) {
    const loc = json.locations[0];
    if (!loc) return;
    setMaps({
      googleMapsUrl: loc.googleMapsUrl ?? "",
      latitude: loc.latitude ?? null,
      longitude: loc.longitude ?? null,
    });
  }

  useEffect(() => {
    void (async () => {
      try {
        const [specs, quals, deps, councilsRes, langs, statesRes] =
          await Promise.all([
            fetch("/api/v1/specialities").then((r) => r.json()),
            fetch("/api/v1/qualifications").then((r) => r.json()),
            fetch("/api/v1/departments").then((r) => r.json()),
            fetch("/api/v1/registration-councils").then((r) => r.json()),
            fetch("/api/v1/languages").then((r) => r.json()),
            fetch("/api/v1/states").then((r) => r.json()),
          ]);
        setSpecialities(specs);
        setQualifications(quals);
        setDepartments(deps);
        setCouncils(councilsRes);
        setLanguages(langs);
        setStates(statesRes);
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

  function toggleLanguage(name: string) {
    setSelectedLanguages((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name],
    );
  }

  if (!doctor) {
    return <p className="text-muted-foreground">Preparing your profile…</p>;
  }

  const defaultQual =
    doctor.qualifications[0]?.qualificationId ||
    qualifications.find((q) => q.name === doctor.qualifications[0]?.degree)?.id ||
    qualifications.find((q) => q.slug === "mbbs")?.id ||
    "";

  return (
    <WizardShell
      steps={STEPS}
      current={String(step)}
      statusLabel={`Status: ${doctor.verificationStatus}${
        doctor.rejectionReason ? ` — ${doctor.rejectionReason}` : ""
      }`}
      error={error}
    >

      {step === "PROFESSIONAL" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (selectedLanguages.length < 1) {
              setError("Select at least one language.");
              return;
            }
            const fd = new FormData(e.currentTarget);
            const qualificationId = String(fd.get("qualificationId") || "");
            const qual = qualifications.find((q) => q.id === qualificationId);
            void put("/api/v1/doctors/me/professional", {
              displayName: String(fd.get("displayName")),
              gender: String(fd.get("gender")),
              bio: String(fd.get("bio") || ""),
              specialityIds: [String(fd.get("specialityId"))],
              departmentId: String(fd.get("departmentId") || "") || null,
              qualifications: [
                {
                  qualificationId: qualificationId || null,
                  degree: qual?.name || String(fd.get("degree") || ""),
                  institution: String(fd.get("institution")),
                  year: Number(fd.get("year")),
                },
              ],
              registrationCouncil: String(fd.get("registrationCouncil")),
              registrationNumber: String(fd.get("registrationNumber")),
              registrationYear: Number(fd.get("registrationYear")),
              yearsExperience: Number(fd.get("yearsExperience")),
              languages: selectedLanguages,
            });
          }}
        >
          <Field
            label="Display name"
            name="displayName"
            defaultValue={doctor.displayName ?? ""}
            required
          />
          <label className="flex flex-col gap-1 text-sm">
            Gender
            <select
              name="gender"
              className="h-10 rounded-lg border border-border px-3"
              defaultValue="UNSPECIFIED"
            >
              <option value="UNSPECIFIED">Prefer not to say</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Specialization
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
          <label className="flex flex-col gap-1 text-sm">
            Department
            <select
              name="departmentId"
              className="h-10 rounded-lg border border-border px-3"
              defaultValue={doctor.department?.id ?? ""}
            >
              <option value="">Optional…</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Qualification
            <select
              name="qualificationId"
              required
              className="h-10 rounded-lg border border-border px-3"
              defaultValue={defaultQual}
            >
              <option value="">Select…</option>
              {qualifications.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.name}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="Institution"
            name="institution"
            defaultValue={doctor.qualifications[0]?.institution ?? ""}
            required
          />
          <Field
            label="Graduation year"
            name="year"
            type="number"
            defaultValue={String(doctor.qualifications[0]?.year ?? 2015)}
            required
          />
          <label className="flex flex-col gap-1 text-sm">
            Registration council
            <select
              name="registrationCouncil"
              required
              className="h-10 rounded-lg border border-border px-3"
              defaultValue={
                doctor.registrationCouncil ||
                councils.find((c) => c.slug === "nmc")?.name ||
                ""
              }
            >
              <option value="">Select…</option>
              {councils.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <Field label="Registration number" name="registrationNumber" required />
          <Field
            label="Registration year"
            name="registrationYear"
            type="number"
            defaultValue="2016"
            required
          />
          <Field
            label="Years of experience"
            name="yearsExperience"
            type="number"
            defaultValue="5"
            required
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm">Languages spoken</legend>
            <div className="flex flex-wrap gap-2">
              {languages.map((lang) => {
                const on = selectedLanguages.includes(lang.name);
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => toggleLanguage(lang.name)}
                    className={`rounded-full border px-3 py-1 text-xs ${
                      on
                        ? "border-foreground bg-foreground text-background"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    {lang.name}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1 text-sm">
            Bio
            <textarea
              name="bio"
              rows={3}
              className="rounded-lg border border-border px-3 py-2"
            />
          </label>
          <Submit pending={pending} label="Save & continue" />
        </form>
      ) : null}

      {step === "PRACTICE" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              maps.latitude == null ||
              maps.longitude == null ||
              !maps.googleMapsUrl.trim()
            ) {
              setError(
                "Add a Google Maps location so patients can get directions.",
              );
              return;
            }
            const fd = new FormData(e.currentTarget);
            void put("/api/v1/doctors/me/practice", {
              name: String(fd.get("name")),
              addressLine1: String(fd.get("addressLine1")),
              addressLine2: String(fd.get("addressLine2") || "") || undefined,
              city: String(fd.get("city")),
              state: String(fd.get("state")),
              pinCode: String(fd.get("pinCode")),
              contactPhone: String(fd.get("contactPhone") || "") || undefined,
              latitude: maps.latitude,
              longitude: maps.longitude,
              googleMapsUrl: maps.googleMapsUrl.trim(),
            });
          }}
        >
          <Field
            label="Practice / chamber name"
            name="name"
            defaultValue={doctor.locations[0]?.name ?? ""}
            required
          />
          <Field
            label="Address line 1"
            name="addressLine1"
            defaultValue={doctor.locations[0]?.addressLine1 ?? ""}
            required
          />
          <Field
            label="Address line 2"
            name="addressLine2"
            defaultValue={doctor.locations[0]?.addressLine2 ?? ""}
          />
          <Field
            label="City"
            name="city"
            defaultValue={doctor.locations[0]?.city ?? ""}
            required
          />
          <label className="flex flex-col gap-1 text-sm">
            State / UT
            <select
              name="state"
              required
              className="uv-field min-h-12 text-base"
              defaultValue={doctor.locations[0]?.state ?? ""}
            >
              <option value="">Select…</option>
              {states.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="PIN code"
            name="pinCode"
            defaultValue={doctor.locations[0]?.pinCode ?? ""}
            required
          />
          <Field
            label="Contact phone"
            name="contactPhone"
            defaultValue={doctor.locations[0]?.contactPhone ?? ""}
          />
          <MapsLocationFields
            label="Chamber Google Maps location"
            value={maps}
            onChange={setMaps}
          />
          <WizardActions>
            <Submit pending={pending} label="Save & continue" />
          </WizardActions>
        </form>
      ) : null}

      {step === "CONSULTATION" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            void put("/api/v1/doctors/me/consultation", {
              consultationFeePaise: Math.round(
                Number(fd.get("consultationFee")) * 100,
              ),
              followUpFeePaise: Math.round(Number(fd.get("followUpFee")) * 100),
              appointmentDurationMin: Number(fd.get("appointmentDurationMin")),
              bookingNoticeHours: Number(fd.get("bookingNoticeHours")),
              advanceBookingDays: Number(fd.get("advanceBookingDays")),
            });
          }}
        >
          <Field
            label="Consultation fee (₹)"
            name="consultationFee"
            type="number"
            defaultValue={String((doctor.consultationFeePaise ?? 50000) / 100)}
            required
          />
          <Field
            label="Follow-up fee (₹)"
            name="followUpFee"
            type="number"
            defaultValue={String((doctor.followUpFeePaise ?? 30000) / 100)}
            required
          />
          <Field
            label="Appointment duration (min)"
            name="appointmentDurationMin"
            type="number"
            defaultValue={String(doctor.appointmentDurationMin ?? 15)}
            required
          />
          <Field
            label="Booking notice (hours)"
            name="bookingNoticeHours"
            type="number"
            defaultValue={String(doctor.bookingNoticeHours ?? 2)}
            required
          />
          <Field
            label="Advance booking (days)"
            name="advanceBookingDays"
            type="number"
            defaultValue={String(doctor.advanceBookingDays ?? 30)}
            required
          />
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
            <select
              name="day"
              className="h-10 rounded-lg border border-border px-3"
              defaultValue="1"
            >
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
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Specialization</dt>
              <dd>
                {doctor.specialities.map((s) => s.name).join(", ") || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Department</dt>
              <dd>{doctor.department?.name || "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Qualification</dt>
              <dd>{doctor.qualifications[0]?.degree || "—"}</dd>
            </div>
          </dl>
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
              className="uv-btn-primary disabled:opacity-50"
            >
              {pending ? "Submitting…" : "Submit for verification"}
            </button>
          )}
          <Link href="/doctor" className="text-sm underline underline-offset-4">
            Go to doctor dashboard
          </Link>
        </div>
      ) : null}
    </WizardShell>
  );
}

function Field({
  label,
  name,
  defaultValue,
  required,
  type = "text",
}: {
  label: string;
  name: string;
  defaultValue?: string;
  required?: boolean;
  type?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={defaultValue}
        className="uv-field min-h-12 text-base"
      />
    </label>
  );
}

function Submit({ pending, label }: { pending: boolean; label: string }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="uv-btn-primary min-h-12 w-full touch-manipulation disabled:opacity-50"
    >
      {pending ? "Saving…" : label}
    </button>
  );
}
