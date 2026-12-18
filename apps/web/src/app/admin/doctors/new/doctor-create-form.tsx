"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  PhoneField,
  phoneFieldError,
} from "@/components/forms/phone-field";

type UserMode = "existing" | "invite";

export function DoctorCreateForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [userMode, setUserMode] = useState<UserMode>("existing");
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [gender, setGender] = useState("UNSPECIFIED");
  const [registrationCouncil, setRegistrationCouncil] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [registrationYear, setRegistrationYear] = useState("");
  const [yearsExperience, setYearsExperience] = useState("0");
  const [languages, setLanguages] = useState("English");
  const [approveImmediately, setApproveImmediately] = useState(true);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (userMode === "invite") {
      const phoneErr = phoneFieldError(phone);
      if (phoneErr) {
        setError(phoneErr);
        return;
      }
    }

    const year = Number(registrationYear);
    const years = Number(yearsExperience);
    const langs = languages
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const body = {
      user:
        userMode === "existing"
          ? { userId: userId.trim() }
          : {
              email: email.trim(),
              name: name.trim(),
              ...(phone.trim() ? { phone: phone.trim() } : {}),
            },
      professional: {
        displayName: displayName.trim(),
        gender,
        registrationCouncil: registrationCouncil.trim(),
        registrationNumber: registrationNumber.trim(),
        registrationYear: year,
        yearsExperience: years,
        languages: langs,
      },
      approveImmediately,
    };

    const res = await fetch("/api/v1/admin/doctors", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => null)) as {
      message?: string;
      doctor?: { id: string };
    } | null;
    if (!res.ok || !data?.doctor?.id) {
      setError(data?.message ?? "Failed to create doctor.");
      return;
    }
    startTransition(() => {
      router.push(`/admin/doctors/${data.doctor!.id}`);
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="uv-panel flex max-w-2xl flex-col gap-5 p-5"
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="font-heading text-lg font-medium">Account</legend>
        <div className="flex flex-wrap gap-3 text-sm">
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="userMode"
              checked={userMode === "existing"}
              onChange={() => setUserMode("existing")}
            />
            Link existing user
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="userMode"
              checked={userMode === "invite"}
              onChange={() => setUserMode("invite")}
            />
            Invite by email
          </label>
        </div>
        {userMode === "existing" ? (
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">User ID</span>
            <input
              className="uv-field h-10"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
              placeholder="cuid of existing user"
            />
          </label>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="uv-label">Email</span>
              <input
                type="email"
                className="uv-field h-10"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="uv-label">Name</span>
              <input
                className="uv-field h-10"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
              />
            </label>
            <PhoneField
              label="Phone (optional)"
              value={phone}
              onChange={setPhone}
              className="uv-field h-10"
            />
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Invitees must already have registered; admin cannot set passwords.
        </p>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="font-heading text-lg font-medium">
          Professional
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="uv-label">Display name</span>
            <input
              className="uv-field h-10"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              minLength={2}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">Gender</span>
            <select
              className="uv-field h-10"
              value={gender}
              onChange={(e) => setGender(e.target.value)}
            >
              <option value="UNSPECIFIED">Unspecified</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">Years experience</span>
            <input
              type="number"
              className="uv-field h-10"
              value={yearsExperience}
              onChange={(e) => setYearsExperience(e.target.value)}
              min={0}
              max={70}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">Registration council</span>
            <input
              className="uv-field h-10"
              value={registrationCouncil}
              onChange={(e) => setRegistrationCouncil(e.target.value)}
              required
              minLength={2}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">Registration number</span>
            <input
              className="uv-field h-10"
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              required
              minLength={2}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">Registration year</span>
            <input
              type="number"
              className="uv-field h-10"
              value={registrationYear}
              onChange={(e) => setRegistrationYear(e.target.value)}
              min={1950}
              max={2100}
              required
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="uv-label">Languages (comma-separated)</span>
            <input
              className="uv-field h-10"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              required
            />
          </label>
        </div>
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={approveImmediately}
            onChange={(e) => setApproveImmediately(e.target.checked)}
          />
          Approve immediately
        </label>
      </fieldset>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <button
        type="submit"
        className="uv-btn-primary h-10 w-fit px-4"
        disabled={pending}
      >
        {pending ? "Creating…" : "Create doctor"}
      </button>
    </form>
  );
}
