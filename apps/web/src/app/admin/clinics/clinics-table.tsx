"use client";

import { formatDateTime } from "@/lib/format-ist";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin, MoreHorizontal, Stethoscope, Users } from "lucide-react";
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
import {
  ChipList,
  EntityAvatar,
  MiniStat,
  PeopleStatus,
  RelativeDate,
} from "@/components/admin/people-ui";
import { humanizeEnum } from "@/lib/status";
import { FacilityChip } from "./clinic-ui";

export type AdminClinicRow = {
  id: string;
  name: string;
  slug: string;
  legalName: string | null;
  facilityType: string;
  verificationStatus: string;
  isSandbox: boolean;
  isDemo?: boolean;
  logoObjectKey?: string | null;
  createdAt: string | Date;
  primaryBranch: { city: string; state: string; name: string } | null;
  owner: { id: string; name: string; email: string } | null;
  branchCount: number;
  staffCount: number;
  registeredDoctors: number;
};

export function AdminClinicsTable({
  now,
  clinics,
  exportAll,
  total,
  page,
  pageSize,
}: {
  /** Server time, for "3 days ago" dates. */
  now: number;
  clinics: AdminClinicRow[];
  /** Every matching row, not only this page. */
  exportAll: () => Promise<AdminClinicRow[]>;
  total: number;
  page: number;
  pageSize: number;
}) {
  const router = useRouter();
  const { setDemo } = useDemoFlag("clinics");
  const [imageTarget, setImageTarget] =
    useState<ProfileImageDialogTarget | null>(null);
  const columns: DataTableColumn<AdminClinicRow>[] = [
    {
      id: "clinic",
      header: "Clinic / Hospital",
      primary: true,
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <EntityAvatar name={r.name} kind="clinic" />
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1.5">
              <Link
                href={`/admin/clinics/${r.id}`}
                className="truncate font-medium hover:underline"
              >
                {r.name}
              </Link>
              {r.isDemo ? <DemoBadge /> : null}
            </div>
            <p className="truncate text-xs text-muted-foreground">
              {r.legalName ?? `/${r.slug}`}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "type",
      header: "Type",
      sortValue: (r) => humanizeEnum(r.facilityType),
      cell: (r) => <FacilityChip type={r.facilityType} />,
    },
    {
      id: "location",
      header: "City / State",
      sortValue: (r) =>
        r.primaryBranch
          ? `${r.primaryBranch.city}, ${r.primaryBranch.state}`
          : null,
      cell: (r) =>
        r.primaryBranch ? (
          <ChipList
            items={[r.primaryBranch.city, r.primaryBranch.state].filter(
              (v, i, a) => v && a.indexOf(v) === i,
            )}
          />
        ) : (
          "—"
        ),
    },
    {
      id: "doctors",
      header: "Registered doctors",
      sortValue: (r) => r.registeredDoctors,
      cell: (r) => (
        <Link
          href={`/admin/clinics/${r.id}?tab=doctors`}
          className="rounded-md hover:underline"
          aria-label={`${r.registeredDoctors} registered doctors at ${r.name}`}
        >
          <MiniStat
            icon={Stethoscope}
            value={r.registeredDoctors}
            label="Registered doctors"
            hue="teal"
          />
        </Link>
      ),
    },
    {
      id: "branches",
      header: "Branches",
      sortValue: (r) => r.branchCount,
      cell: (r) => (
        <MiniStat
          icon={MapPin}
          value={r.branchCount}
          label="Branches"
          hue="peach"
        />
      ),
    },
    {
      id: "staff",
      header: "Staff",
      sortValue: (r) => r.staffCount,
      cell: (r) => (
        <MiniStat icon={Users} value={r.staffCount} label="Staff" hue="mint" />
      ),
    },
    {
      id: "status",
      header: "Verification",
      sortValue: (r) => r.verificationStatus,
      cell: (r) => <PeopleStatus status={r.verificationStatus} />,
    },
    {
      id: "owner",
      header: "Owner",
      sortValue: (r) => r.owner?.name ?? null,
      cell: (r) =>
        r.owner ? (
          <span className="flex min-w-0 items-center gap-2">
            <EntityAvatar name={r.owner.name} size="sm" />
            <span className="min-w-0">
              <span className="block truncate text-sm">{r.owner.name}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {r.owner.email}
              </span>
            </span>
          </span>
        ) : (
          <PeopleStatus status="INVITED" label="Invite pending" />
        ),
    },
    {
      id: "created",
      exportValue: (r) => formatDateTime(r.createdAt),
      header: "Created",
      sortValue: (r) => new Date(r.createdAt).getTime(),
      cell: (r) => <RelativeDate date={r.createdAt} now={now} />,
    },
  ];

  return (
    <>
      <DataTable
        tableId="admin.clinics"
        columns={columns}
        rows={clinics}
        exportRows={exportAll}
        total={total}
        page={page}
        pageSize={pageSize}
        rowKey={(r) => r.id}
        searchPlaceholder="Search clinic, legal name, email"
        emptyTitle="No clinics yet"
        filteredEmptyTitle="No clinics match"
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
          {
            id: "type",
            label: "Type",
            options: [
              { value: "CLINIC", label: "Clinic" },
              { value: "HOSPITAL", label: "Hospital" },
              { value: "DIAGNOSTIC_CENTRE", label: "Diagnostic centre" },
              { value: "POLYCLINIC", label: "Polyclinic" },
              { value: "OTHER", label: "Other" },
            ],
          },
          {
            id: "sandbox",
            label: "Sandbox",
            options: [{ value: "1", label: "Show sandbox" }],
          },
        ]}
        primaryAction={
          <Link
            href="/admin/clinics/new"
            className="uv-btn-primary h-9 px-3 text-sm"
          >
            + New Clinic / Hospital
          </Link>
        }
        rowActions={(r) => (
          <Menu.Root>
            <Menu.Trigger
              aria-label={`Actions for ${r.name}`}
              className="db-press inline-flex size-9 items-center justify-center rounded-[8px] hover:bg-foreground/[.06]"
            >
              <MoreHorizontal className="size-4" aria-hidden />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner align="end" sideOffset={4} className="z-50">
                <Menu.Popup className="db-popover min-w-44 rounded-[12px] border border-border bg-popover p-1 shadow-med outline-none">
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() => router.push(`/admin/clinics/${r.id}`)}
                  >
                    View details
                  </Menu.Item>
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() =>
                      router.push(`/admin/clinics/${r.id}?tab=doctors`)
                    }
                  >
                    Registered doctors
                  </Menu.Item>
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() =>
                      router.push(`/admin/appointments?clinicId=${r.id}`)
                    }
                  >
                    Appointments
                  </Menu.Item>
                  {r.verificationStatus === "APPROVED" ? (
                    <Menu.Item
                      className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                      onClick={() =>
                        window.open(`/clinic/${r.slug}`, "_blank", "noopener")
                      }
                    >
                      Open public page
                    </Menu.Item>
                  ) : null}
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() =>
                      setImageTarget({
                        kind: "clinic",
                        id: r.id,
                        name: r.name,
                        hasImage: Boolean(r.logoObjectKey),
                      })
                    }
                  >
                    Change logo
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
