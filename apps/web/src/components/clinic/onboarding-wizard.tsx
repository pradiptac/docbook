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

type CatalogItem = { id: string; name: string; slug: string };

type ClinicDto = {
  id: string;
  name: string;
  slug: string;
  legalName: string | null;
  description: string | null;
  gstin: string | null;
  registrationNumber: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  websiteUrl: string | null;
  onboardingStep?: string;
  verificationStatus: string;
  rejectionReason?: string | null;
  departments?: CatalogItem[];
  branches: Array<{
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
    isPrimary: boolean;
  }>;
  documents: Array<{ id: string; type: string; fileName: string }>;
};

const STEPS = ["ORGANIZATION", "BRANCHES", "DOCUMENTS", "REVIEW"] as const;

type BranchForm = {
  name: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  pinCode: string;
  contactPhone: string;
  isPrimary: boolean;
  googleMapsUrl: string;
  latitude: number | null;
  longitude: number | null;
};

const emptyBranch = (): BranchForm => ({
  name: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  pinCode: "",
  contactPhone: "",
  isPrimary: true,
  googleMapsUrl: "",
  latitude: null,
  longitude: null,
});

export function ClinicOnboardingWizard() {
  const t = useT();
  const [clinic, setClinic] = useState<ClinicDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [departments, setDepartments] = useState<CatalogItem[]>([]);
  const [states, setStates] = useState<CatalogItem[]>([]);
  const [selectedDepartmentIds, setSelectedDepartmentIds] = useState<string[]>(
    [],
  );
  const [org, setOrg] = useState({
    name: "",
    legalName: "",
    description: "",
    gstin: "",
    registrationNumber: "",
    contactEmail: "",
    contactPhone: "",
    websiteUrl: "",
  });
  const [branches, setBranches] = useState<BranchForm[]>([emptyBranch()]);
  const [docType, setDocType] = useState("GST_CERTIFICATE");

  const step = useMemo(() => {
    if (!clinic?.onboardingStep) return "ORGANIZATION";
    if (clinic.onboardingStep === "SUBMITTED") return "REVIEW";
    return clinic.onboardingStep;
  }, [clinic]);

  const stepLabels = [
    t("portal.wizard.clinic.stepOrganization"),
    t("portal.wizard.clinic.stepBranches"),
    t("portal.wizard.clinic.stepDocuments"),
    t("portal.wizard.clinic.stepReview"),
  ];
  const stepIndex = STEPS.indexOf(step as (typeof STEPS)[number]);

  function hydrate(json: ClinicDto) {
    setClinic(json);
    setOrg({
      name: json.name ?? "",
      legalName: json.legalName ?? "",
      description: json.description ?? "",
      gstin: json.gstin ?? "",
      registrationNumber: json.registrationNumber ?? "",
      contactEmail: json.contactEmail ?? "",
      contactPhone: json.contactPhone ?? "",
      websiteUrl: json.websiteUrl ?? "",
    });
    if (json.departments?.length) {
      setSelectedDepartmentIds(json.departments.map((d) => d.id));
    }
    if (json.branches.length) {
      setBranches(
        json.branches.map((b, i) => ({
          name: b.name,
          addressLine1: b.addressLine1,
          addressLine2: b.addressLine2 ?? "",
          city: b.city,
          state: b.state,
          pinCode: b.pinCode,
          contactPhone: b.contactPhone ?? "",
          isPrimary: b.isPrimary || i === 0,
          googleMapsUrl: b.googleMapsUrl ?? "",
          latitude: b.latitude ?? null,
          longitude: b.longitude ?? null,
        })),
      );
    }
  }

  const [needsStart, setNeedsStart] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [deps, statesRes] = await Promise.all([
          fetch("/api/v1/departments").then((r) => r.json()),
          fetch("/api/v1/states").then((r) => r.json()),
        ]);
        if (!cancelled) {
          setDepartments(deps);
          setStates(statesRes);
        }
        const res = await fetch("/api/v1/clinics/me");
        if (cancelled) return;
        if (res.status === 404) {
          setNeedsStart(true);
          return;
        }
        if (!res.ok) throw new Error(t("portal.wizard.clinic.couldNotLoad"));
        if (!cancelled) {
          setNeedsStart(false);
          hydrate(await res.json());
        }
      } catch (e) {
        if (!cancelled) {
          setError(
            e instanceof Error
              ? e.message
              : t("portal.wizard.shared.failedToLoad"),
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // Load once on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function startOnboarding() {
    setPending(true);
    setError(null);
    try {
      const created = await fetch("/api/v1/clinics/me", { method: "POST" });
      if (!created.ok) throw new Error(t("portal.wizard.clinic.couldNotStart"));
      setNeedsStart(false);
      hydrate(await created.json());
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t("portal.wizard.clinic.couldNotStart"),
      );
    } finally {
      setPending(false);
    }
  }

  function toggleDepartment(id: string) {
    setSelectedDepartmentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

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
      hydrate(json);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t("portal.wizard.shared.saveFailed"),
      );
    } finally {
      setPending(false);
    }
  }

  async function submit() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/clinics/me/submit", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(json.message ?? t("portal.wizard.shared.submitFailed"));
      hydrate(json);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t("portal.wizard.shared.submitFailed"),
      );
    } finally {
      setPending(false);
    }
  }

  async function upload(file: File) {
    setPending(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("type", docType);
      form.set("file", file);
      const res = await fetch("/api/v1/clinics/me/documents", {
        method: "POST",
        body: form,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(json.message ?? t("portal.wizard.shared.uploadFailed"));
      hydrate(json);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : t("portal.wizard.shared.uploadFailed"),
      );
    } finally {
      setPending(false);
    }
  }

  if (!clinic) {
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
        {error ?? t("common.loading")}
      </p>
    );
  }

  const statusPretty = clinic.verificationStatus
    .toLowerCase()
    .replaceAll("_", " ");
  const statusText = `${statusPretty}${
    clinic.rejectionReason ? ` — ${clinic.rejectionReason}` : ""
  }`;

  return (
    <WizardShell
      stepLabels={stepLabels}
      stepIndex={stepIndex < 0 ? 0 : stepIndex}
      statusLabel={t("portal.statusLabel", { status: statusText })}
      error={error}
    >
      {step === "ORGANIZATION" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (selectedDepartmentIds.length < 1) {
              setError(t("portal.wizard.clinic.selectDepartment"));
              return;
            }
            const phoneErr = phoneFieldError(org.contactPhone);
            if (phoneErr) {
              setError(phoneErr);
              return;
            }
            void put("/api/v1/clinics/me/organization", {
              name: org.name,
              legalName: org.legalName || undefined,
              description: org.description || undefined,
              gstin: org.gstin || undefined,
              registrationNumber: org.registrationNumber || undefined,
              contactEmail: org.contactEmail || undefined,
              contactPhone: org.contactPhone || undefined,
              websiteUrl: org.websiteUrl || undefined,
              departmentIds: selectedDepartmentIds,
            });
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.clinic.clinicName")}
            <input
              required
              className="uv-field"
              value={org.name}
              onChange={(e) => setOrg({ ...org, name: e.target.value })}
            />
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm">
              {t("portal.wizard.clinic.departmentsOffered")}
            </legend>
            <div className="flex flex-wrap gap-2">
              {departments.map((dep) => {
                const on = selectedDepartmentIds.includes(dep.id);
                return (
                  <button
                    key={dep.id}
                    type="button"
                    onClick={() => toggleDepartment(dep.id)}
                    className={`rounded-full border px-3 py-1 text-xs ${
                      on
                        ? "border-foreground bg-foreground text-background"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    {dep.name}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.clinic.legalName")}
            <input
              className="uv-field"
              value={org.legalName}
              onChange={(e) => setOrg({ ...org, legalName: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.clinic.description")}
            <textarea
              className="uv-field min-h-24 py-2"
              value={org.description}
              onChange={(e) => setOrg({ ...org, description: e.target.value })}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              {t("portal.wizard.clinic.gstin")}
              <input
                className="uv-field"
                value={org.gstin}
                onChange={(e) => setOrg({ ...org, gstin: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("portal.wizard.shared.registrationNumber")}
              <input
                className="uv-field"
                value={org.registrationNumber}
                onChange={(e) =>
                  setOrg({ ...org, registrationNumber: e.target.value })
                }
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              {t("portal.wizard.shared.contactEmail")}
              <input
                type="email"
                className="uv-field"
                value={org.contactEmail}
                onChange={(e) =>
                  setOrg({ ...org, contactEmail: e.target.value })
                }
              />
            </label>
            <PhoneField
              label={t("portal.wizard.shared.contactPhone")}
              value={org.contactPhone}
              onChange={(contactPhone) => setOrg({ ...org, contactPhone })}
              className="uv-field"
            />
          </div>
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.clinic.website")}
            <input
              className="uv-field"
              value={org.websiteUrl}
              onChange={(e) => setOrg({ ...org, websiteUrl: e.target.value })}
            />
          </label>
          <WizardActions>
            <button
              type="submit"
              disabled={pending}
              className="uv-btn-primary min-h-12 w-full touch-manipulation disabled:opacity-50"
            >
              {pending
                ? t("portal.wizard.shared.saving")
                : t("portal.wizard.shared.saveContinue")}
            </button>
          </WizardActions>
        </form>
      ) : null}

      {step === "BRANCHES" ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const invalid = branches.find(
              (b) =>
                b.latitude == null ||
                b.longitude == null ||
                !b.googleMapsUrl.trim(),
            );
            if (invalid) {
              setError(t("portal.wizard.clinic.mapsRequired"));
              return;
            }
            const badPhone = branches.find(
              (b) => phoneFieldError(b.contactPhone) != null,
            );
            if (badPhone) {
              setError(phoneFieldError(badPhone.contactPhone)!);
              return;
            }
            void put("/api/v1/clinics/me/branches", {
              branches: branches.map((b) => ({
                name: b.name,
                addressLine1: b.addressLine1,
                addressLine2: b.addressLine2 || undefined,
                city: b.city,
                state: b.state,
                pinCode: b.pinCode,
                contactPhone: b.contactPhone || undefined,
                isPrimary: b.isPrimary,
                latitude: b.latitude,
                longitude: b.longitude,
                googleMapsUrl: b.googleMapsUrl.trim(),
              })),
            });
          }}
        >
          {branches.map((branch, index) => (
            <fieldset
              key={index}
              className="flex flex-col gap-3 border-t border-border pt-4"
            >
              <legend className="text-sm font-medium">
                {t("portal.wizard.clinic.branchN", { n: index + 1 })}
              </legend>
              <label className="flex flex-col gap-1 text-sm">
                {t("portal.wizard.shared.name")}
                <input
                  required
                  className="uv-field"
                  value={branch.name}
                  onChange={(e) => {
                    const next = [...branches];
                    next[index] = { ...branch, name: e.target.value };
                    setBranches(next);
                  }}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("portal.wizard.shared.addressLine1")}
                <input
                  required
                  className="uv-field"
                  value={branch.addressLine1}
                  onChange={(e) => {
                    const next = [...branches];
                    next[index] = { ...branch, addressLine1: e.target.value };
                    setBranches(next);
                  }}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                {t("portal.wizard.shared.addressLine2")}
                <input
                  className="uv-field"
                  value={branch.addressLine2}
                  onChange={(e) => {
                    const next = [...branches];
                    next[index] = { ...branch, addressLine2: e.target.value };
                    setBranches(next);
                  }}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-sm">
                  {t("portal.wizard.shared.pinCode")}
                  <input
                    required
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    autoComplete="postal-code"
                    className="uv-field"
                    value={branch.pinCode}
                    onChange={(e) => {
                      const digits = e.target.value
                        .replace(/\D/g, "")
                        .slice(0, 6);
                      const hit = lookupIndianPincode(digits, states);
                      const next = [...branches];
                      next[index] = {
                        ...branch,
                        pinCode: digits,
                        ...(hit
                          ? { city: hit.city, state: hit.state }
                          : {}),
                      };
                      setBranches(next);
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  {t("portal.wizard.shared.city")}
                  <input
                    required
                    className="uv-field"
                    value={branch.city}
                    onChange={(e) => {
                      const next = [...branches];
                      next[index] = { ...branch, city: e.target.value };
                      setBranches(next);
                    }}
                  />
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  {t("portal.wizard.shared.stateUt")}
                  <select
                    required
                    className="uv-field min-h-12 text-base"
                    value={branch.state}
                    onChange={(e) => {
                      const next = [...branches];
                      next[index] = { ...branch, state: e.target.value };
                      setBranches(next);
                    }}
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
                <MapsLocationFields
                  label={t("portal.wizard.clinic.branchMapsLabel", {
                    n: index + 1,
                  })}
                  value={{
                    googleMapsUrl: branch.googleMapsUrl,
                    latitude: branch.latitude,
                    longitude: branch.longitude,
                  }}
                  onChange={(maps: MapsLocationValue) => {
                    const next = [...branches];
                    next[index] = {
                      ...branch,
                      googleMapsUrl: maps.googleMapsUrl,
                      latitude: maps.latitude,
                      longitude: maps.longitude,
                    };
                    setBranches(next);
                  }}
                />
              </div>
              <PhoneField
                label={t("portal.wizard.clinic.phone")}
                value={branch.contactPhone}
                onChange={(contactPhone) => {
                  const next = [...branches];
                  next[index] = { ...branch, contactPhone };
                  setBranches(next);
                }}
                className="uv-field"
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="primaryBranch"
                  checked={branch.isPrimary}
                  onChange={() => {
                    setBranches(
                      branches.map((b, i) => ({
                        ...b,
                        isPrimary: i === index,
                      })),
                    );
                  }}
                />
                {t("portal.wizard.clinic.primaryBranch")}
              </label>
              {branches.length > 1 ? (
                <button
                  type="button"
                  className="w-fit text-sm text-muted-foreground underline"
                  onClick={() =>
                    setBranches(branches.filter((_, i) => i !== index))
                  }
                >
                  {t("portal.wizard.clinic.removeBranch")}
                </button>
              ) : null}
            </fieldset>
          ))}
          <button
            type="button"
            className="w-fit text-sm underline"
            onClick={() =>
              setBranches([
                ...branches.map((b) => ({ ...b, isPrimary: false })),
                { ...emptyBranch(), isPrimary: false },
              ])
            }
          >
            {t("portal.wizard.clinic.addBranch")}
          </button>
          <WizardActions>
            <button
              type="submit"
              disabled={pending}
              className="uv-btn-primary min-h-12 w-full touch-manipulation disabled:opacity-50"
            >
              {pending
                ? t("portal.wizard.shared.saving")
                : t("portal.wizard.shared.saveContinue")}
            </button>
          </WizardActions>
        </form>
      ) : null}

      {step === "DOCUMENTS" ? (
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm">
            {t("portal.wizard.clinic.documentType")}
            <select
              className="uv-field"
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
            >
              <option value="GST_CERTIFICATE">
                {t("portal.wizard.clinic.docGst")}
              </option>
              <option value="TRADE_LICENSE">
                {t("portal.wizard.clinic.docTradeLicense")}
              </option>
              <option value="CLINIC_PHOTO">
                {t("portal.wizard.clinic.docClinicPhoto")}
              </option>
              <option value="LOGO">{t("portal.wizard.clinic.docLogo")}</option>
              <option value="OTHER">{t("portal.wizard.clinic.docOther")}</option>
            </select>
          </label>
          {docType === "LOGO" ? (
            <div className="flex flex-col gap-1 text-sm">
              <span>{t("portal.wizard.clinic.uploadFileHint")}</span>
              <ImageCropUpload
                label={t("portal.wizard.clinic.docLogo")}
                disabled={pending}
                defaultAspectId="1:1"
                aspectPresets={[
                  { id: "free", label: "Free", aspect: null },
                  { id: "1:1", label: "1:1", aspect: 1 },
                  { id: "3:1", label: "3:1", aspect: 3 },
                ]}
                onCropped={async (blob, fileName) => {
                  const file = new File([blob], fileName, {
                    type: blob.type || "image/png",
                  });
                  await upload(file);
                }}
              />
            </div>
          ) : (
            <label className="flex flex-col gap-1 text-sm">
              {t("portal.wizard.clinic.uploadFileHint")}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void upload(file);
                }}
              />
            </label>
          )}
          <ul className="text-sm text-muted-foreground">
            {clinic.documents.map((d) => (
              <li key={d.id}>
                {d.type}: {d.fileName}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            {t("portal.wizard.clinic.documentsSupport")}
          </p>
        </div>
      ) : null}

      {step === "REVIEW" || clinic.onboardingStep === "SUBMITTED" ? (
        <div className="flex flex-col gap-4">
          <dl className="grid gap-2 text-sm">
            <div>
              <dt className="text-muted-foreground">
                {t("portal.wizard.clinic.reviewName")}
              </dt>
              <dd>{clinic.name}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {t("portal.wizard.clinic.reviewBranches")}
              </dt>
              <dd>
                {clinic.branches
                  .map((b) => `${b.name} (${b.city})`)
                  .join(", ") || t("portal.wizard.shared.empty")}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {t("portal.wizard.clinic.reviewDocuments")}
              </dt>
              <dd>
                {clinic.documents.map((d) => d.type).join(", ") ||
                  t("portal.wizard.shared.empty")}
              </dd>
            </div>
          </dl>
          {clinic.verificationStatus === "DRAFT" ||
          clinic.verificationStatus === "REJECTED" ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => void submit()}
              className="uv-btn-primary w-fit disabled:opacity-50"
            >
              {pending
                ? t("portal.wizard.shared.submitting")
                : t("portal.wizard.shared.submitForVerification")}
            </button>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("portal.wizard.clinic.submittedPendingApproval")}
            </p>
          )}
          <Link href="/clinic" className="text-sm underline">
            {t("portal.wizard.clinic.openDashboard")}
          </Link>
        </div>
      ) : null}
    </WizardShell>
  );
}
