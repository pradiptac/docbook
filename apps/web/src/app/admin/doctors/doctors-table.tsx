"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { Menu } from "@base-ui/react/menu";
import { DemoBadge, useDemoFlag } from "@/components/admin/demo-flag";
import {
  ProfileImageDialog,
  type ProfileImageDialogTarget,
} from "@/components/admin/profile-image-dialog";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/data-table/DataTable";
import { StatusBadge } from "@/components/ui/status-badge";
import { fmtDate } from "@/lib/status";
import { formatFeePaise } from "@/lib/format-ist";

export type AdminDoctorRow = {
  id: string;
  slug: string;
  displayName: string | null;
  registrationCouncil: string | null;
  registrationNumber: string | null;
  verificationStatus: string;
  consultationFeePaise: number | null;
  isDemo?: boolean;
  photoObjectKey?: string | null;
  createdAt: string | Date;
  user: { email: string; phone: string | null; name: string };
  specialities: { id: string; name: string }[];
  activeClinics: number;
  appointmentCount: number;
};

/** "National Medical Commission (NMC)" → "NMC"; other names pass through. */
function councilShortName(council: string): string {
  const acronym = council.match(/\(([A-Z][A-Z0-9-]{1,11})\)\s*$/)?.[1];
  return acronym ?? council;
}

export function AdminDoctorsTable({
  doctors,
  total,
  page,
  pageSize,
}: {
  doctors: AdminDoctorRow[];
  total: number;
  page: number;
  pageSize: number;
}) {
  const router = useRouter();
  const { setDemo } = useDemoFlag("doctors");
  const [imageTarget, setImageTarget] =
    useState<ProfileImageDialogTarget | null>(null);
  const columns: DataTableColumn<AdminDoctorRow>[] = [
    {
      id: "doctor",
      header: "Doctor",
      primary: true,
      sortValue: (r) => r.displayName ?? r.user.name,
      cell: (r) => (
        <div className="min-w-0">
          <Link
            href={`/admin/doctors/${r.id}`}
            className="truncate font-medium hover:underline"
          >
            {r.displayName ?? r.user.name}
          </Link>
          {r.isDemo ? <DemoBadge /> : null}
          <p className="truncate text-xs text-muted-foreground">/{r.slug}</p>
        </div>
      ),
    },
    {
      id: "registration",
      header: "Registration",
      sortValue: (r) => r.registrationNumber ?? "",
      cell: (r) =>
        r.registrationNumber ? (
          <div className="min-w-0" title={r.registrationCouncil ?? undefined}>
            <p className="whitespace-nowrap font-mono text-[13px] font-medium">
              {r.registrationNumber}
            </p>
            {r.registrationCouncil ? (
              <p className="max-w-[12rem] truncate text-xs text-muted-foreground">
                {councilShortName(r.registrationCouncil)}
              </p>
            ) : null}
          </div>
        ) : (
          "—"
        ),
    },
    {
      id: "specialities",
      header: "Specialities",
      cell: (r) => {
        const names = r.specialities.map((s) => s.name);
        if (names.length === 0) return "—";
        const shown = names.slice(0, 2).join(", ");
        return names.length > 2 ? `${shown} +${names.length - 2}` : shown;
      },
    },
    {
      id: "status",
      header: "Verification",
      sortValue: (r) => r.verificationStatus,
      cell: (r) => <StatusBadge status={r.verificationStatus} />,
    },
    {
      id: "clinics",
      header: "Clinics",
      sortValue: (r) => r.activeClinics,
      cell: (r) => (
        <Link
          href={`/admin/doctors/${r.id}?tab=clinics`}
          className="inline-flex whitespace-nowrap rounded-full bg-[var(--db-brand-soft,#E7F1F0)] px-2 py-0.5 text-xs font-medium text-[var(--db-brand-ink,#0A4F4C)] hover:underline"
        >
          {r.activeClinics} {r.activeClinics === 1 ? "clinic" : "clinics"}
        </Link>
      ),
    },
    {
      id: "appointments",
      header: "Appointments",
      sortValue: (r) => r.appointmentCount,
      cell: (r) => (
        <Link
          href={`/admin/appointments?doctorId=${r.id}`}
          className="hover:underline"
        >
          {r.appointmentCount}
        </Link>
      ),
    },
    {
      id: "fee",
      header: "Fee",
      sortValue: (r) => r.consultationFeePaise ?? 0,
      cell: (r) => formatFeePaise(r.consultationFeePaise) ?? "—",
      hiddenByDefault: true,
    },
    {
      id: "contact",
      header: "Email / phone",
      cell: (r) => (
        <div className="min-w-0 text-sm">
          <p className="truncate">{r.user.email}</p>
          <p className="truncate text-muted-foreground">
            {r.user.phone ?? "—"}
          </p>
        </div>
      ),
    },
    {
      id: "created",
      header: "Created",
      sortValue: (r) => new Date(r.createdAt).getTime(),
      cell: (r) => fmtDate(r.createdAt),
    },
  ];

  return (
    <>
      <DataTable
        tableId="admin.doctors"
        columns={columns}
        rows={doctors}
        total={total}
        page={page}
        pageSize={pageSize}
        rowKey={(r) => r.id}
        searchPlaceholder="Search doctor, registration no., email"
        emptyTitle="No doctors yet"
        filteredEmptyTitle="No doctors match"
        selectable
        bulkActions={[
          {
            id: "mark-demo",
            label: "Mark as demo",
            onClick: (ids) => setDemo(ids, true),
          },
          {
            id: "unmark-demo",
            label: "Unmark demo",
            onClick: (ids) => setDemo(ids, false),
          },
        ]}
        enableExport
        filters={[
          {
            id: "status",
            label: "Verification",
            options: [
              { value: "DRAFT", label: "Draft" },
              { value: "PENDING", label: "Pending" },
              { value: "UNDER_REVIEW", label: "Under review" },
              { value: "APPROVED", label: "Approved" },
              { value: "REJECTED", label: "Rejected" },
              { value: "SUSPENDED", label: "Suspended" },
            ],
          },
        ]}
        primaryAction={
          <Link
            href="/admin/doctors/new"
            className="uv-btn-primary h-9 px-3 text-sm"
          >
            + New Doctor
          </Link>
        }
        rowActions={(r) => (
          <Menu.Root>
            <Menu.Trigger
              aria-label={`Actions for ${r.displayName ?? r.user.name}`}
              className="db-press inline-flex size-9 items-center justify-center rounded-[8px] hover:bg-foreground/[.06]"
            >
              <MoreHorizontal className="size-4" aria-hidden />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner align="end" sideOffset={4} className="z-50">
                <Menu.Popup className="db-popover min-w-44 rounded-[12px] border border-border bg-popover p-1 shadow-med outline-none">
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() => router.push(`/admin/doctors/${r.id}`)}
                  >
                    View / Manage
                  </Menu.Item>
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() =>
                      router.push(`/admin/appointments?doctorId=${r.id}`)
                    }
                  >
                    View Appointments
                  </Menu.Item>
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() =>
                      router.push(`/admin/doctors/${r.id}?tab=clinics`)
                    }
                  >
                    Clinics & availability
                  </Menu.Item>
                  {r.verificationStatus === "APPROVED" ? (
                    <Menu.Item
                      className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                      onClick={() =>
                        window.open(`/doctor/${r.slug}`, "_blank", "noopener")
                      }
                    >
                      Open public page
                    </Menu.Item>
                  ) : null}
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() =>
                      setImageTarget({
                        kind: "doctor",
                        id: r.id,
                        name: r.displayName ?? r.user.name,
                        hasImage: Boolean(r.photoObjectKey),
                      })
                    }
                  >
                    Change photo
                  </Menu.Item>
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() => void setDemo([r.id], !r.isDemo)}
                  >
                    {r.isDemo ? "Unmark demo data" : "Mark as demo data"}
                  </Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        )}
      />
      <ProfileImageDialog
        target={imageTarget}
        onClose={() => setImageTarget(null)}
      />
    </>
  );
}
