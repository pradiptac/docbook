"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useT } from "@/components/i18n/locale-provider";

type StaffRow = {
  membershipId: string;
  role: string;
  user: { id: string; email: string; name: string };
};
type InviteRow = {
  id: string;
  email: string;
  role: string;
  status: string;
  expiresAt: string;
};

export function ClinicStaffClient() {
  const t = useT();
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [invitations, setInvitations] = useState<InviteRow[]>([]);
  const [email, setEmail] = useState("");
  const [tokenOnce, setTokenOnce] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      const res = await fetch("/api/v1/clinics/me/staff", {
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Failed to load staff.");
        return;
      }
      setStaff(data.staff ?? []);
      setInvitations(data.invitations ?? []);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function invite() {
    startTransition(async () => {
      setError(null);
      setTokenOnce(null);
      const res = await fetch("/api/v1/clinics/me/staff/invite", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, role: "STAFF" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message ?? "Invite failed.");
        return;
      }
      setTokenOnce(data.token ?? null);
      setEmail("");
      load();
    });
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <p className="uv-label">
          {t("portal.clinicLabel")}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {t("portal.staff")}
        </h1>
        <p className="text-muted-foreground">
          {t("portal.staffSupport")}
        </p>
        <Link href="/clinic" className="text-sm text-primary underline">
          {t("common.back")}
        </Link>
      </div>

      {tokenOnce ? (
        <section className="uv-panel mt-6 border border-primary/30 p-5 text-sm">
          <p className="font-medium">{t("portal.shareInviteToken")}</p>
          <p className="mt-2 break-all font-mono text-xs">{tokenOnce}</p>
          <p className="mt-2 text-muted-foreground">
            Accept at{" "}
            <code className="text-xs">POST /api/v1/clinics/invitations/accept</code>
          </p>
        </section>
      ) : null}

      <section className="uv-panel mt-6 flex flex-col gap-3 p-5">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Staff email
          <input
            className="uv-field"
            type="email"
            autoComplete="off"
            placeholder="staff@clinic.example"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={pending}
          />
        </label>
        <button
          type="button"
          className="uv-btn-primary h-10 w-fit"
          onClick={invite}
          disabled={pending || !email.includes("@")}
        >
          {t("portal.inviteStaff")}
        </button>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
      </section>

      <section className="uv-panel mt-6 p-5 text-sm">
        <h2 className="font-heading text-lg font-medium">{t("portal.members")}</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {staff.map((s) => (
            <li key={s.membershipId}>
              {s.user.name}, {s.user.email}, {s.role}
            </li>
          ))}
        </ul>
      </section>

      <section className="uv-panel mt-6 p-5 text-sm">
        <h2 className="font-heading text-lg font-medium">{t("portal.invitations")}</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {invitations.map((i) => (
            <li key={i.id}>
              {i.email}, {i.status}, expires {i.expiresAt}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
