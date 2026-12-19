"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  MapsLocationFields,
  type MapsLocationValue,
} from "@/components/location/maps-location-fields";
import { ImageCropUpload } from "@/components/media/image-crop-upload";
import {
  WizardActions,
  WizardShell,
} from "@/components/onboarding/wizard-shell";
import {
  PhoneField,
  phoneFieldError,
} from "@/components/forms/phone-field";
import { useT } from "@/components/i18n/locale-provider";
import { lookupIndianPincode } from "@/lib/indian-pincode";
import { useConfirm } from "@/components/ui/confirm-dialog";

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

const DAY_KEYS = [
  "portal.wizard.shared.daySun",
  "portal.wizard.shared.dayMon",
  "portal.wizard.shared.dayTue",
  "portal.wizard.shared.dayWed",
  "portal.wizard.shared.dayThu",
  "portal.wizard.shared.dayFri",
  "portal.wizard.shared.daySat",
] as const;

/** Catalogue list from a public endpoint; a failed request throws instead of handing an error body to .map(). */
async function fetchList(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Could not load lists. Refresh the page to try again.");
  const body: unknown = await res.json();
  return Array.isArray(body) ? body : [];
}

export function DoctorOnboardingWizard() {
  const t = useT();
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
  const [practiceCity, setPracticeCity] = useState("");
  const [practiceState, setPracticeState] = useState("");
  const [practicePin, setPracticePin] = useState("");
  const [practiceContactPhone, setPracticeContactPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  const step = useMemo(() => {
    if (!doctor?.onboardingStep) return "PROFESSIONAL";
    if (doctor.onboardingStep === "SUBMITTED") return "REVIEW";
    return doctor.onboardingStep;
  }, [doctor]);

  const stepLabels = [
    t("portal.wizard.doctor.stepProfessional"),
    t("portal.wizard.doctor.stepPractice"),
    t("portal.wizard.doctor.stepConsultation"),
    t("portal.wizard.doctor.stepAvailability"),
    t("portal.wizard.doctor.stepDocuments"),
    t("portal.wizard.doctor.stepReview"),
  ];
  const stepIndex = STEPS.indexOf(step as (typeof STEPS)[number]);

  const [needsStart, setNeedsStart] = useState(false);

  async function refresh() {
    const res = await fetch("/api/v1/doctors/me");
    if (res.status === 404) {
      setNeedsStart(true);
      setDoctor(null);
      return;
    }
    if (!res.ok) throw new Error(t("portal.wizard.doctor.couldNotLoad"));
    const json = (await res.json()) as DoctorDto;
    setNeedsStart(false);
    setDoctor(json);
    if (json.languages?.length) setSelectedLanguages(json.languages);
    syncMapsFromDoctor(json);
  }

  async function startOnboarding() {
    setPending(true);
    setError(null);
    try {
      const created = await fetch("/api/v1/doctors/me", { method: "POST" });
      if (!created.ok) throw new Error(t("portal.wizard.doctor.couldNotStart"));
      const json = (await created.json()) as DoctorDto;
      setNeedsStart(false);
      setDoctor(json);
      if (json.languages?.length) setSelectedLanguages(json.languages);
      syncMapsFromDoctor(json);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t("portal.wizard.doctor.couldNotStart"),
      );
    } finally {
      setPending(false);
    }
  }

  function syncMapsFromDoctor(json: DoctorDto) {
    const loc = json.locations[0];
    if (!loc) return;
    setMaps({
      googleMapsUrl: loc.googleMapsUrl ?? "",
      latitude: loc.latitude ?? null,
      longitude: loc.longitude ?? null,
    });
    setPracticeCity(loc.city ?? "");
    setPracticeState(loc.state ?? "");
    setPracticePin(loc.pinCode ?? "");
    setPracticeContactPhone(loc.contactPhone ?? "");
  }

  function applyPincodeAutofill(pin: string) {
    const digits = pin.replace(/\D/g, "").slice(0, 6);
    setPracticePin(digits);
    const hit = lookupIndianPincode(digits, states);
    if (!hit) return;
    setPracticeCity(hit.city);
    setPracticeState(hit.state);
  }

  useEffect(() => {
    void (async () => {
      try {
        const [specs, quals, deps, councilsRes, langs, statesRes] =
          await Promise.all([
            fetchList("/api/v1/specialities"),
            fetchList("/api/v1/qualifications"),
            fetchList("/api/v1/departments"),
            fetchList("/api/v1/registration-councils"),
            fetchList("/api/v1/languages"),
            fetchList("/api/v1/states"),
          ]);
        setSpecialities(specs);
        setQualifications(quals);
        setDepartments(deps);
        setCouncils(councilsRes);
        setLanguages(langs);
        setStates(statesRes);
        await refresh();
      } catch (e) {
        setError(
          e instanceof Error ? e.message : t("portal.wizard.shared.failedToLoad"),
        );
      }
    })();
    // Load the catalogues once on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      if (!res.ok)
        throw new Error(json.message ?? t("portal.wizard.shared.saveFailed"));
      setDoctor(json);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t("portal.wizard.shared.saveFailed"),
      );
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
      if (!res.ok)
        throw new Error(json.message ?? t("portal.wizard.shared.uploadFailed"));
      setDoctor(json);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t("portal.wizard.shared.uploadFailed"),
      );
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
      if (!res.ok)
        throw new Error(json.message ?? t("portal.wizard.shared.submitFailed"));
      setDoctor(json);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t("portal.wizard.shared.submitFailed"),
      );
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
    if (needsStart) {
      return (
        <div className="flex flex-col gap-4">
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <p className="text-muted-foreground">
            {t("portal.wizard.shared.startOnboardingHint")}
          </p>
          <button
            type="button"
            disabled={pending}
            className="uv-btn-primary h-11 w-fit disabled:opacity-50"
            onClick={() => void startOnboarding()}
          >
            {pending
              ? t("portal.wizard.shared.saving")
              : t("portal.wizard.shared.startOnboarding")}
          </button>
        </div>
      );
    }
    return (
      <p className="text-muted-foreground">
        {error ?? t("portal.wizard.doctor.preparingProfile")}
      </p>
    );
  }

  const defaultQual =
    doctor.qualifications[0]?.qualificationId ||
    qualifications.find((q) => q.name === doctor.qualifications[0]?.degree)?.id ||
    qualifications.find((q) => q.slug === "mbbs")?.id ||
    "";

  const statusPretty = doctor.verificationStatus
    .toLowerCase()
    .replaceAll("_", " ");
  const statusText = `${statusPretty}${
    doctor.rejectionReason ? ` — ${doctor.rejectionReason}` : ""
  }`;

  return (
    <WizardShell
      stepLabels={stepLabels}
      stepIndex={stepIndex < 0 ? 0 : stepIndex}
      statusLabel={t("portal.statusLabel", { status: statusText })}
      error={error}
    >
      {confirmDialog}
      {step === "PROFESSIONAL" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (selectedLanguages.length < 1) {
              setError(t("portal.wizard.doctor.selectLanguage"));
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
            label={t("portal.wizard.doctor.displayName")}
            name="displayName"
            defaultValue={doctor.displayName ?? ""}
            required
          />
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.doctor.gender")}
            <select
              name="gender"
              className="uv-input min-h-12 text-base"
              defaultValue="UNSPECIFIED"
            >
              <option value="UNSPECIFIED">
                {t("portal.wizard.doctor.genderUnspecified")}
              </option>
              <option value="FEMALE">
                {t("portal.wizard.doctor.genderFemale")}
              </option>
              <option value="MALE">{t("portal.wizard.doctor.genderMale")}</option>
              <option value="OTHER">
                {t("portal.wizard.doctor.genderOther")}
              </option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.doctor.specialization")}
            <select
              name="specialityId"
              required
              className="uv-input min-h-12 text-base"
              defaultValue={doctor.specialities[0]?.id}
            >
              <option value="">
                {t("portal.wizard.shared.selectPlaceholder")}
              </option>
              {specialities.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.doctor.department")}
            <select
              name="departmentId"
              className="uv-input min-h-12 text-base"
              defaultValue={doctor.department?.id ?? ""}
            >
              <option value="">
                {t("portal.wizard.shared.optionalPlaceholder")}
              </option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.doctor.qualification")}
            <select
              name="qualificationId"
              required
              className="uv-input min-h-12 text-base"
              defaultValue={defaultQual}
            >
              <option value="">
                {t("portal.wizard.shared.selectPlaceholder")}
              </option>
              {qualifications.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.name}
                </option>
              ))}
            </select>
          </label>
          <Field
            label={t("portal.wizard.doctor.institution")}
            name="institution"
            defaultValue={doctor.qualifications[0]?.institution ?? ""}
            required
          />
          <Field
            label={t("portal.wizard.doctor.graduationYear")}
            name="year"
            type="number"
            defaultValue={String(doctor.qualifications[0]?.year ?? 2015)}
            required
          />
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.doctor.registrationCouncil")}
            <select
              name="registrationCouncil"
              required
              className="uv-input min-h-12 text-base"
              defaultValue={
                doctor.registrationCouncil ||
                councils.find((c) => c.slug === "nmc")?.name ||
                ""
              }
            >
              <option value="">
                {t("portal.wizard.shared.selectPlaceholder")}
              </option>
              {councils.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <Field
            label={t("portal.wizard.shared.registrationNumber")}
            name="registrationNumber"
            required
          />
          <Field
            label={t("portal.wizard.doctor.registrationYear")}
            name="registrationYear"
            type="number"
            defaultValue="2016"
            required
          />
          <Field
            label={t("portal.wizard.doctor.yearsExperience")}
            name="yearsExperience"
            type="number"
            defaultValue="5"
            required
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm">
              {t("portal.wizard.doctor.languagesSpoken")}
            </legend>
            <div className="flex flex-wrap gap-2">
              {languages.map((lang) => {
                const on = selectedLanguages.includes(lang.name);
                return (
                  <button
                    key={lang.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleLanguage(lang.name)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      on
                        ? "border-brand bg-brand-soft text-brand-ink"
                        : "border-border text-muted-foreground hover:border-brand/40"
                    }`}
                  >
                    {lang.name}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.doctor.bio")}
            <textarea
              name="bio"
              rows={3}
              className="uv-input h-auto min-h-24 py-2 text-base"
            />
          </label>
          <Submit
            pending={pending}
            label={t("portal.wizard.shared.saveContinue")}
            pendingLabel={t("portal.wizard.shared.saving")}
          />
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
              setError(t("portal.wizard.doctor.mapsRequired"));
              return;
            }
            const phoneErr = phoneFieldError(practiceContactPhone);
            if (phoneErr) {
              setError(phoneErr);
              return;
            }
            const fd = new FormData(e.currentTarget);
            void put("/api/v1/doctors/me/practice", {
              name: String(fd.get("name")),
              addressLine1: String(fd.get("addressLine1")),
              addressLine2: String(fd.get("addressLine2") || "") || undefined,
              city: practiceCity.trim(),
              state: practiceState,
              pinCode: practicePin,
              contactPhone: practiceContactPhone.trim() || undefined,
              latitude: maps.latitude,
              longitude: maps.longitude,
              googleMapsUrl: maps.googleMapsUrl.trim(),
            });
          }}
        >
          <Field
            label={t("portal.wizard.doctor.practiceName")}
            name="name"
            defaultValue={doctor.locations[0]?.name ?? ""}
            required
          />
          <Field
            label={t("portal.wizard.shared.addressLine1")}
            name="addressLine1"
            defaultValue={doctor.locations[0]?.addressLine1 ?? ""}
            required
          />
          <Field
            label={t("portal.wizard.shared.addressLine2")}
            name="addressLine2"
            defaultValue={doctor.locations[0]?.addressLine2 ?? ""}
          />
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.shared.pinCode")}
            <input
              name="pinCode"
              required
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              autoComplete="postal-code"
              className="uv-field min-h-12 text-base"
              value={practicePin}
              onChange={(e) => applyPincodeAutofill(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.shared.city")}
            <input
              name="city"
              required
              className="uv-field min-h-12 text-base"
              value={practiceCity}
              onChange={(e) => setPracticeCity(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.shared.stateUt")}
            <select
              name="state"
              required
              className="uv-field min-h-12 text-base"
              value={practiceState}
              onChange={(e) => setPracticeState(e.target.value)}
            >
              <option value="">
                {t("portal.wizard.shared.selectPlaceholder")}
              </option>
              {states.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <PhoneField
            label={t("portal.wizard.shared.contactPhone")}
            name="contactPhone"
            value={practiceContactPhone}
            onChange={setPracticeContactPhone}
            className="uv-field min-h-12 text-base"
          />
          <MapsLocationFields
            label={t("portal.wizard.doctor.chamberMapsLabel")}
            value={maps}
            onChange={setMaps}
          />
          <WizardActions>
            <Submit
              pending={pending}
              label={t("portal.wizard.shared.saveContinue")}
              pendingLabel={t("portal.wizard.shared.saving")}
            />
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
            label={t("portal.wizard.doctor.consultationFee")}
            name="consultationFee"
            type="number"
            defaultValue={String((doctor.consultationFeePaise ?? 50000) / 100)}
            required
          />
          <Field
            label={t("portal.wizard.doctor.followUpFee")}
            name="followUpFee"
            type="number"
            defaultValue={String((doctor.followUpFeePaise ?? 30000) / 100)}
            required
          />
          <Field
            label={t("portal.wizard.doctor.appointmentDuration")}
            name="appointmentDurationMin"
            type="number"
            defaultValue={String(doctor.appointmentDurationMin ?? 15)}
            required
          />
          <Field
            label={t("portal.wizard.doctor.bookingNotice")}
            name="bookingNoticeHours"
            type="number"
            defaultValue={String(doctor.bookingNoticeHours ?? 2)}
            required
          />
          <Field
            label={t("portal.wizard.doctor.advanceBooking")}
            name="advanceBookingDays"
            type="number"
            defaultValue={String(doctor.advanceBookingDays ?? 30)}
            required
          />
          <Submit
            pending={pending}
            label={t("portal.wizard.shared.saveContinue")}
            pendingLabel={t("portal.wizard.shared.saving")}
          />
        </form>
      ) : null}

      {step === "AVAILABILITY" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const start = String(fd.get("start")).trim();
            const end = String(fd.get("end")).trim();
            if (/^\d{2}:\d{2}$/.test(start) && /^\d{2}:\d{2}$/.test(end)) {
              if (end <= start) {
                setError("End time must be after start time.");
                return;
              }
              if (
                (start < "06:00" || end > "23:00") &&
                !(await confirm({
                  title: "Include late-night hours?",
                  description: `Patients will be able to book between ${start} and ${end}, which includes late-night hours.`,
                  confirmLabel: "Save hours",
                  cancelLabel: "Go back",
                }))
              ) {
                return;
              }
            }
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
            {t("portal.wizard.doctor.availabilityHint")}
          </p>
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.doctor.day")}
            <select
              name="day"
              className="uv-input min-h-12 text-base"
              defaultValue="1"
            >
              {DAY_KEYS.map((key, idx) => (
                <option key={key} value={idx}>
                  {t(key)}
                </option>
              ))}
            </select>
          </label>
          <Field
            label={t("portal.wizard.doctor.startTime")}
            name="start"
            defaultValue="09:00"
            required
          />
          <Field
            label={t("portal.wizard.doctor.endTime")}
            name="end"
            defaultValue="13:00"
            required
          />
          <Submit
            pending={pending}
            label={t("portal.wizard.shared.saveContinue")}
            pendingLabel={t("portal.wizard.shared.saving")}
          />
        </form>
      ) : null}

      {step === "DOCUMENTS" || step === "REVIEW" ? (
        <div className="flex flex-col gap-4">
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">
                {t("portal.wizard.doctor.specialization")}
              </dt>
              <dd>
                {doctor.specialities.map((s) => s.name).join(", ") ||
                  t("portal.wizard.shared.empty")}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {t("portal.wizard.doctor.department")}
              </dt>
              <dd>
                {doctor.department?.name || t("portal.wizard.shared.empty")}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {t("portal.wizard.doctor.qualification")}
              </dt>
              <dd>
                {doctor.qualifications[0]?.degree ||
                  t("portal.wizard.shared.empty")}
              </dd>
            </div>
          </dl>
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.doctor.medicalRegProof")}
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
          <div className="flex flex-col gap-1 text-sm">
            <span>{t("portal.wizard.doctor.profilePhotoOptional")}</span>
            <ImageCropUpload
              label={t("portal.wizard.doctor.profilePhotoOptional")}
              disabled={pending}
              defaultAspectId="1:1"
              aspectPresets={[
                { id: "1:1", label: "1:1", aspect: 1 },
                { id: "4:3", label: "4:3", aspect: 4 / 3 },
                { id: "free", label: "Free", aspect: null },
              ]}
              onCropped={async (blob, fileName) => {
                const file = new File([blob], fileName, {
                  type: blob.type || "image/png",
                });
                await upload("PROFILE_PHOTO", file);
              }}
            />
          </div>
          <ul className="text-sm text-muted-foreground">
            {doctor.documents.map((d) => (
              <li key={d.id}>
                {d.type}: {d.fileName}
              </li>
            ))}
          </ul>
          {doctor.verificationStatus === "PENDING" ||
          doctor.verificationStatus === "UNDER_REVIEW" ? (
            <p className="text-sm">
              {t("portal.wizard.doctor.submittedAwaiting")}
            </p>
          ) : doctor.verificationStatus === "APPROVED" ? (
            <p className="text-sm">
              {t("portal.wizard.doctor.approved")}{" "}
              <Link className="underline" href={`/doctor/${doctor.slug}`}>
                {t("portal.wizard.doctor.viewPublicProfile")}
              </Link>
            </p>
          ) : (
            <button
              type="button"
              disabled={pending}
              onClick={() => void submit()}
              className="uv-btn-primary disabled:opacity-50"
            >
              {pending
                ? t("portal.wizard.shared.submitting")
                : t("portal.wizard.shared.submitForVerification")}
            </button>
          )}
          <Link href="/doctor" className="text-sm underline underline-offset-4">
            {t("portal.wizard.doctor.goToDashboard")}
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

function Submit({
  pending,
  label,
  pendingLabel,
}: {
  pending: boolean;
  label: string;
  pendingLabel: string;
}) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="uv-btn-primary min-h-12 w-full touch-manipulation disabled:opacity-50"
    >
      {pending ? pendingLabel : label}
    </button>
  );
}
