"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  PhoneField,
  phoneFieldError,
} from "@/components/forms/phone-field";
import { CatalogSelect, useCatalog } from "@/components/admin/catalog-fields";
import { lookupIndianPincode } from "@/lib/indian-pincode";

type OwnerMode = "userId" | "invite";

export function ClinicCreateForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [facilityType, setFacilityType] = useState("CLINIC");
  const [name, setName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");

  const [branchName, setBranchName] = useState("Main");
  const [addressLine1, setAddressLine1] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [branchPhone, setBranchPhone] = useState("");
  const states = useCatalog("/api/v1/states");

  function applyPin(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 6);
    setPinCode(digits);
    const hit = lookupIndianPincode(digits, states ?? []);
    if (!hit) return;
    if (hit.city) setCity(hit.city);
    setState(hit.state);
  }

  const [ownerMode, setOwnerMode] = useState<OwnerMode>("userId");
  const [ownerUserId, setOwnerUserId] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [verificationStatus, setVerificationStatus] = useState("APPROVED");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const orgPhoneErr = phoneFieldError(contactPhone);
    if (orgPhoneErr) {
      setError(orgPhoneErr);
      return;
    }
    const branchPhoneErr = phoneFieldError(branchPhone);
    if (branchPhoneErr) {
      setError(branchPhoneErr);
      return;
    }

    const body = {
      facilityType,
      organization: {
        name: name.trim(),
        ...(legalName.trim() ? { legalName: legalName.trim() } : {}),
        ...(contactEmail.trim() ? { contactEmail: contactEmail.trim() } : {}),
        ...(contactPhone.trim() ? { contactPhone: contactPhone.trim() } : {}),
      },
      branches: [
        {
          name: branchName.trim() || "Main",
          addressLine1: addressLine1.trim(),
          city: city.trim(),
          state: state.trim(),
          pinCode: pinCode.trim(),
          ...(branchPhone.trim() ? { contactPhone: branchPhone.trim() } : {}),
          isPrimary: true,
        },
      ],
      owner:
        ownerMode === "userId"
          ? { userId: ownerUserId.trim() }
          : { inviteEmail: inviteEmail.trim() },
      verificationStatus,
      doctorAssignments: [],
    };

    const res = await fetch("/api/v1/admin/clinics", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => null)) as {
      message?: string;
      clinic?: { id: string };
    } | null;
    if (!res.ok || !data?.clinic?.id) {
      setError(data?.message ?? "Failed to create clinic.");
      return;
    }
    startTransition(() => {
      router.push(`/admin/clinics/${data.clinic!.id}`);
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="uv-panel flex max-w-2xl flex-col gap-5 p-5"
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="font-heading text-lg font-medium">
          Organization
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">Facility type</span>
            <select
              className="uv-field h-10"
              value={facilityType}
              onChange={(e) => setFacilityType(e.target.value)}
            >
              <option value="CLINIC">Clinic</option>
              <option value="HOSPITAL">Hospital</option>
              <option value="DIAGNOSTIC_CENTRE">Diagnostic centre</option>
              <option value="POLYCLINIC">Polyclinic</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">Verification</span>
            <select
              className="uv-field h-10"
              value={verificationStatus}
              onChange={(e) => setVerificationStatus(e.target.value)}
            >
              <option value="APPROVED">Approved</option>
              <option value="PENDING">Pending</option>
              <option value="DRAFT">Draft</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="uv-label">Name</span>
            <input
              className="uv-field h-10"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="uv-label">Legal name (optional)</span>
            <input
              className="uv-field h-10"
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">Contact email</span>
            <input
              type="email"
              className="uv-field h-10"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
            />
          </label>
          <PhoneField
            label="Contact phone"
            value={contactPhone}
            onChange={setContactPhone}
            className="uv-field h-10"
          />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="font-heading text-lg font-medium">
          Primary branch
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="uv-label">Branch name</span>
            <input
              className="uv-field h-10"
              value={branchName}
              onChange={(e) => setBranchName(e.target.value)}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="uv-label">Address line 1</span>
            <input
              className="uv-field h-10"
              value={addressLine1}
              onChange={(e) => setAddressLine1(e.target.value)}
              required
              minLength={3}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">PIN code</span>
            <input
              className="uv-field h-10"
              value={pinCode}
              onChange={(e) => applyPin(e.target.value)}
              required
              inputMode="numeric"
              pattern="\d{6}"
              title="6-digit PIN"
            />
            <span className="text-xs text-muted-foreground">
              Fills city and state automatically.
            </span>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">State</span>
            <CatalogSelect
              source="/api/v1/states"
              value={state}
              onChange={setState}
              placeholder="Select a state"
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">City</span>
            <input
              className="uv-field h-10"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
            />
          </label>
          <PhoneField
            label="Branch phone (optional)"
            value={branchPhone}
            onChange={setBranchPhone}
            className="uv-field h-10"
          />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="font-heading text-lg font-medium">Owner</legend>
        <div className="flex flex-wrap gap-3 text-sm">
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="ownerMode"
              checked={ownerMode === "userId"}
              onChange={() => setOwnerMode("userId")}
            />
            Existing user ID
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="ownerMode"
              checked={ownerMode === "invite"}
              onChange={() => setOwnerMode("invite")}
            />
            Invite email
          </label>
        </div>
        {ownerMode === "userId" ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">Owner user ID</span>
            <input
              className="uv-field h-10"
              value={ownerUserId}
              onChange={(e) => setOwnerUserId(e.target.value)}
              required
            />
          </label>
        ) : (
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">Invite email</span>
            <input
              type="email"
              className="uv-field h-10"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
            />
          </label>
        )}
      </fieldset>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <button
        type="submit"
        className="uv-btn-primary h-10 w-fit px-4"
        disabled={pending}
      >
        {pending ? "Creating…" : "Create clinic"}
      </button>
    </form>
  );
}
