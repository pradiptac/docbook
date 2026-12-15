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
          const created = await fetch("/api/v1/clinics/me", { method: "POST" });
          if (!created.ok) throw new Error("Could not start clinic profile");
          if (!cancelled) hydrate(await created.json());
          return;
        }
        if (!res.ok) throw new Error("Could not load clinic profile");
        if (!cancelled) hydrate(await res.json());
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
      if (!res.ok) throw new Error(json.message ?? "Save failed");
      hydrate(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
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
      if (!res.ok) throw new Error(json.message ?? "Submit failed");
      hydrate(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submit failed");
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
      if (!res.ok) throw new Error(json.message ?? "Upload failed");
      hydrate(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setPending(false);
    }
  }

  if (!clinic) {
    return <p className="text-muted-foreground">{error ?? "Loading…"}</p>;
  }

  return (
    <WizardShell
      steps={STEPS}
      current={String(step)}
      statusLabel={`Status: ${clinic.verificationStatus}${
        clinic.rejectionReason ? ` — ${clinic.rejectionReason}` : ""
      }`}
      error={error}
    >

      {step === "ORGANIZATION" ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (selectedDepartmentIds.length < 1) {
              setError("Select at least one department.");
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
            Clinic name
            <input
              required
              className="uv-field"
              value={org.name}
              onChange={(e) => setOrg({ ...org, name: e.target.value })}
            />
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm">Departments offered</legend>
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
            Legal name
            <input
              className="uv-field"
              value={org.legalName}
              onChange={(e) => setOrg({ ...org, legalName: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Description
            <textarea
              className="uv-field min-h-24 py-2"
              value={org.description}
              onChange={(e) => setOrg({ ...org, description: e.target.value })}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              GSTIN
              <input
                className="uv-field"
                value={org.gstin}
                onChange={(e) => setOrg({ ...org, gstin: e.target.value })}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Registration number
              <input
                className="uv-field"
                value={org.registrationNumber}
                onChange={(e) =>
                  setOrg({ ...org, registrationNumber: e.target.value })
                }
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Contact email
              <input
                type="email"
                className="uv-field"
                value={org.contactEmail}
                onChange={(e) =>
                  setOrg({ ...org, contactEmail: e.target.value })
                }
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Contact phone
              <input
                className="uv-field"
                value={org.contactPhone}
                onChange={(e) =>
                  setOrg({ ...org, contactPhone: e.target.value })
                }
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-sm">
            Website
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
              Save & continue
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
              setError(
                "Every branch needs a Google Maps location for patient directions.",
              );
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
                Branch {index + 1}
              </legend>
              <label className="flex flex-col gap-1 text-sm">
                Name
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
                Address line 1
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
                Address line 2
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
                  City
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
                  State / UT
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
                    <option value="">Select…</option>
                    {states.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <MapsLocationFields
                  label={`Branch ${index + 1} Google Maps location`}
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
                <label className="flex flex-col gap-1 text-sm">
                  PIN
                  <input
                    required
                    pattern="\d{6}"
                    className="uv-field"
                    value={branch.pinCode}
                    onChange={(e) => {
                      const next = [...branches];
                      next[index] = { ...branch, pinCode: e.target.value };
                      setBranches(next);
                    }}
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1 text-sm">
                Phone
                <input
                  className="uv-field"
                  value={branch.contactPhone}
                  onChange={(e) => {
                    const next = [...branches];
                    next[index] = { ...branch, contactPhone: e.target.value };
                    setBranches(next);
                  }}
                />
              </label>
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
                Primary branch
              </label>
              {branches.length > 1 ? (
                <button
                  type="button"
                  className="w-fit text-sm text-muted-foreground underline"
                  onClick={() =>
                    setBranches(branches.filter((_, i) => i !== index))
                  }
                >
                  Remove branch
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
            Add another branch
          </button>
          <WizardActions>
            <button
              type="submit"
              disabled={pending}
              className="uv-btn-primary min-h-12 w-full touch-manipulation disabled:opacity-50"
            >
              Save & continue
            </button>
          </WizardActions>
        </form>
      ) : null}

      {step === "DOCUMENTS" ? (
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1 text-sm">
            Document type
            <select
              className="uv-field"
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
            >
              <option value="GST_CERTIFICATE">GST certificate</option>
              <option value="TRADE_LICENSE">Trade license</option>
              <option value="CLINIC_PHOTO">Clinic photo</option>
              <option value="LOGO">Logo</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Upload file (JPEG/PNG/WebP/PDF, max 5MB)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
              }}
            />
          </label>
          <ul className="text-sm text-muted-foreground">
            {clinic.documents.map((d) => (
              <li key={d.id}>
                {d.type}: {d.fileName}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            Upload at least a GST certificate or trade license. After upload you
            can review and submit.
          </p>
        </div>
      ) : null}

      {step === "REVIEW" || clinic.onboardingStep === "SUBMITTED" ? (
        <div className="flex flex-col gap-4">
          <dl className="grid gap-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Name</dt>
              <dd>{clinic.name}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Branches</dt>
              <dd>
                {clinic.branches
                  .map((b) => `${b.name} (${b.city})`)
                  .join(", ") || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Documents</dt>
              <dd>
                {clinic.documents.map((d) => d.type).join(", ") || "—"}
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
              Submit for verification
            </button>
          ) : (
            <p className="text-sm text-muted-foreground">
              Submitted. Public profile appears after approval.
            </p>
          )}
          <Link href="/clinic" className="text-sm underline">
            Open clinic dashboard
          </Link>
        </div>
      ) : null}
    </WizardShell>
  );
}
