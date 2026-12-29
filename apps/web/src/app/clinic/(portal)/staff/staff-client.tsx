"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, Mail, UserPlus, Users } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDate, getStatusMeta } from "@/lib/status";
import { DataList, type DataListColumn } from "@/components/ui/data-list/data-list";

const STAFF_COLUMNS: DataListColumn[] = [
  { id: "name", header: "Name" },
  { id: "email", header: "Email" },
  { id: "role", header: "Role" },
];

const INVITE_COLUMNS: DataListColumn[] = [
  { id: "email", header: "Email" },
  { id: "role", header: "Role" },
  { id: "status", header: "Status" },
  { id: "expires", header: "Expires" },
];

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
      <PageHeader
        eyebrow={t("portal.clinicLabel")}
        title={t("portal.staff")}
        description={t("portal.staffSupport")}
        actions={
          <Link href="/clinic" className="uv-btn-ghost h-9 text-sm">
            <ArrowLeft className="size-4" aria-hidden />
            {t("common.back")}
          </Link>
        }
      />

      {tokenOnce ? (
        <section className="mt-5 flex flex-col gap-2 rounded-[10px] border border-brand/25 bg-brand-soft/50 p-4 text-sm">
          <p className="inline-flex items-center gap-2 font-medium text-brand-ink">
            <KeyRound className="size-4" aria-hidden />
            {t("portal.shareInviteToken")}
          </p>
          <p className="break-all rounded-lg bg-card px-3 py-2 font-mono text-xs ring-1 ring-border">{tokenOnce}</p>
          <p className="text-xs text-muted-foreground">
            This one-time code is shown only once. Share it privately with your staff member so they can join the clinic.
          </p>
        </section>
      ) : null}

      <section className="uv-panel mt-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium">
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
          <UserPlus className="size-4" aria-hidden />
          {t("portal.inviteStaff")}
        </button>
      </section>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <section className="uv-panel flex flex-col gap-3 p-4 text-sm">
          <h2 className="font-heading text-base font-semibold">{t("portal.members")}</h2>
          {staff.length === 0 ? (
            <EmptyState art="doctor"
              className="py-8"
              icon={<Users aria-hidden />}
              title="No team members yet"
              description="Invite your front-desk staff by email to share the clinic workload."
            />
          ) : (
            <DataList
              listId="clinic-staff"
              label={t("portal.members")}
              columns={STAFF_COLUMNS}
              cardsClassName="divide-y divide-border"
              rows={staff.map((s) => ({
                id: s.membershipId,
                cells: {
                  name: { v: s.user.name },
                  email: { v: s.user.email },
                  role: { v: getStatusMeta(s.role).label },
                },
                card: (
                  <div className="flex items-center gap-3 py-2.5">
                    <span
                      aria-hidden
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-ink"
                    >
                      {initials(s.user.name || s.user.email)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{s.user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{s.user.email}</p>
                    </div>
                    <StatusBadge status={s.role} dot={false} />
                  </div>
                ),
              }))}
            />
          )}
        </section>

        <section className="uv-panel flex flex-col gap-3 p-4 text-sm">
          <h2 className="font-heading text-base font-semibold">{t("portal.invitations")}</h2>
          {invitations.length === 0 ? (
            <EmptyState art="doctor"
              className="py-8"
              icon={<Mail aria-hidden />}
              title="No pending invitations"
              description="Invitations you send appear here until they are accepted or expire."
            />
          ) : (
            <DataList
              listId="clinic-staff-invitations"
              label={t("portal.invitations")}
              columns={INVITE_COLUMNS}
              cardsClassName="divide-y divide-border"
              rows={invitations.map((i) => ({
                id: i.id,
                cells: {
                  email: { v: i.email },
                  role: { v: getStatusMeta(i.role).label },
                  status: { v: getStatusMeta(i.status).label },
                  expires: { v: fmtDate(i.expiresAt), sort: i.expiresAt },
                },
                card: (
                  <div className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{i.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {getStatusMeta(i.role).label} · expires {fmtDate(i.expiresAt)}
                      </p>
                    </div>
                    <StatusBadge status={i.status} />
                  </div>
                ),
              }))}
            />
          )}
        </section>
      </div>
    </>
  );
}

function initials(name: string) {
  return name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
