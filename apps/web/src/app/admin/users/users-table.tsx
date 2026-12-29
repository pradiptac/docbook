"use client";

import { formatDateTime } from "@/lib/format-ist";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, LogIn, MoreHorizontal, Users } from "lucide-react";
import { Dialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import {
  EntityAvatar,
  MiniStat,
  RelativeDate,
  ROLE_KIND,
  RoleChips,
} from "@/components/admin/people-ui";
import { Badge } from "@/components/ui/badge";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/data-table/DataTable";
import { HUE_TILE } from "@/lib/hues";
import { fmtDate } from "@/lib/status";
import { cn } from "@/lib/utils";
import { PatientSummaryDrawer } from "./patient-summary-drawer";
import { UserRoleControls } from "./role-controls";

export type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  createdAt: string | Date;
  roles: string[];
  doctorProfileId?: string | null;
  /** Set for users with the PATIENT role. */
  patient?: {
    familyCount: number;
    lastVisitAt: string | null;
    nextVisitAt: string | null;
  } | null;
};

/** Main role decides the avatar colour: admin, doctor, clinic, staff, then patient. */
const ROLE_PRIORITY = ["SUPER_ADMIN", "DOCTOR", "CLINIC_OWNER", "CLINIC_STAFF", "TOURISM_COORDINATOR", "TOURISM_PARTNER", "PATIENT"];
function mainKind(roles: string[]) {
  const r = ROLE_PRIORITY.find((p) => roles.includes(p));
  return r ? ROLE_KIND[r] : undefined;
}

const LOGIN_AS_BTN = cn(
  "db-press inline-flex h-8 items-center gap-1.5 rounded-full border border-transparent px-3 text-xs font-medium transition-opacity hover:opacity-85 disabled:opacity-60",
  HUE_TILE.sky,
);

export function AdminUsersTable({
  users,
  exportAll,
  total,
  page,
  pageSize,
  now,
  showPatientColumns,
}: {
  users: AdminUserRow[];
  /** Every matching row, not only this page. */
  exportAll: () => Promise<AdminUserRow[]>;
  total: number;
  page: number;
  pageSize: number;
  /** Request time from the server, for "3 days ago" dates. */
  now: number;
  /** Family, last visit and upcoming columns (All and Patients tabs). */
  showPatientColumns: boolean;
}) {
  const router = useRouter();
  const [manageId, setManageId] = useState<string | null>(null);
  const [loginAs, setLoginAs] = useState<AdminUserRow | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [summaryFor, setSummaryFor] = useState<AdminUserRow | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(false);

  function openSummary(user: AdminUserRow) {
    setSummaryFor(user);
    setSummaryOpen(true);
  }

  async function startLoginAs(user: AdminUserRow) {
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/auth/docbook/impersonate", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      const data = (await res.json().catch(() => null)) as { home?: string; message?: string } | null;
      if (!res.ok) {
        setLoginError(data?.message ?? "Could not log in as this user.");
        setLoginBusy(false);
        return;
      }
      window.location.assign(data?.home ?? "/");
    } catch {
      setLoginError("Could not log in as this user.");
      setLoginBusy(false);
    }
  }
  const managing = users.find((u) => u.id === manageId) ?? null;

  const patientColumns: DataTableColumn<AdminUserRow>[] = showPatientColumns
    ? [
        {
          id: "family",
          header: "Family",
          sortValue: (r) => r.patient?.familyCount ?? -1,
          exportValue: (r) => r.patient?.familyCount ?? null,
          cell: (r) =>
            r.patient ? (
              <MiniStat
                icon={Users}
                value={r.patient.familyCount}
                label="family members"
                hue="lavender"
              />
            ) : (
              <span className="text-muted-foreground">—</span>
            ),
        },
        {
          id: "visits",
          exportValue: (r) => (r.patient?.lastVisitAt ? formatDateTime(r.patient.lastVisitAt) : null),
          header: "Last visit",
          sortValue: (r) =>
            r.patient?.lastVisitAt ? Date.parse(r.patient.lastVisitAt) : 0,
          cell: (r) =>
            r.patient ? (
              <span className="flex flex-wrap items-center gap-1.5">
                <span className={r.patient.lastVisitAt ? "" : "text-muted-foreground"}>
                  {r.patient.lastVisitAt ? fmtDate(r.patient.lastVisitAt) : "None yet"}
                </span>
                {r.patient.nextVisitAt ? (
                  <Badge
                    tone="mint"
                    className="gap-1"
                    title={`Next visit ${fmtDate(r.patient.nextVisitAt)}`}
                  >
                    <CalendarCheck className="size-3" aria-hidden />
                    Upcoming
                  </Badge>
                ) : null}
              </span>
            ) : (
              <span className="text-muted-foreground">—</span>
            ),
        },
      ]
    : [];

  const columns: DataTableColumn<AdminUserRow>[] = [
    {
      id: "name",
      header: "Name",
      primary: true,
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <EntityAvatar name={r.name} kind={mainKind(r.roles)} size="sm" />
          <div className="min-w-0">
            {r.patient ? (
              <button
                type="button"
                onClick={() => openSummary(r)}
                className="block max-w-full truncate text-left font-medium underline-offset-2 hover:text-hue-sky hover:underline"
                title="Open patient summary"
              >
                {r.name}
              </button>
            ) : (
              <p className="truncate font-medium">{r.name}</p>
            )}
            <p className="truncate text-xs text-muted-foreground">{r.email}</p>
          </div>
        </div>
      ),
    },
    {
      id: "email",
      header: "Email",
      sortValue: (r) => r.email,
      cell: (r) => <span className="text-muted-foreground">{r.email}</span>,
      hiddenByDefault: true,
    },
    {
      id: "phone",
      header: "Phone",
      sortValue: (r) => r.phone ?? "",
      cell: (r) =>
        r.phone ? (
          <span className="whitespace-nowrap tabular-nums">{r.phone}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      id: "roles",
      header: "Roles",
      cell: (r) =>
        r.roles.length === 0 ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <RoleChips roles={r.roles} />
        ),
    },
    ...patientColumns,
    {
      id: "created",
      exportValue: (r) => formatDateTime(r.createdAt),
      header: "Joined",
      sortValue: (r) =>
        r.createdAt instanceof Date
          ? r.createdAt.getTime()
          : new Date(r.createdAt).getTime(),
      cell: (r) => <RelativeDate date={r.createdAt} now={now} />,
    },
  ];

  return (
    <>
      <DataTable
        tableId="admin.users"
        columns={columns}
        rows={users}
        exportRows={exportAll}
        total={total}
        page={page}
        pageSize={pageSize}
        rowKey={(r) => r.id}
        searchPlaceholder="Search name, email, or phone"
        emptyTitle="No users yet"
        filteredEmptyTitle="No users match"
        selectable
        enableExport
        filters={[]}
        rowActions={(r) => (
          <span className="flex items-center gap-1.5">
          {!r.roles.includes("SUPER_ADMIN") ? (
            <button
              type="button"
              className={cn(LOGIN_AS_BTN, "max-sm:hidden")}
              onClick={() => {
                setLoginError(null);
                setLoginAs(r);
              }}
            >
              <LogIn className="size-3.5" aria-hidden />
              Log in as
            </button>
          ) : null}
          <Menu.Root>
            <Menu.Trigger
              aria-label={`Actions for ${r.name}`}
              className="db-press inline-flex size-9 items-center justify-center rounded-[8px] hover:bg-foreground/[.06]"
            >
              <MoreHorizontal className="size-4" aria-hidden />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner align="end" sideOffset={4} className="z-50">
                <Menu.Popup className="db-popover min-w-40 rounded-[12px] border border-border bg-popover p-1 shadow-med outline-none">
                  {r.patient ? (
                    <Menu.Item
                      className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                      onClick={() => openSummary(r)}
                    >
                      Patient summary
                    </Menu.Item>
                  ) : null}
                  <Menu.Item
                    className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                    onClick={() => setManageId(r.id)}
                  >
                    Manage roles
                  </Menu.Item>
                  {!r.roles.includes("SUPER_ADMIN") ? (
                    <Menu.Item
                      className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                      onClick={() => {
                        setLoginError(null);
                        setLoginAs(r);
                      }}
                    >
                      Log in as {r.name.split(" ")[0] || "user"}
                    </Menu.Item>
                  ) : null}
                  {r.doctorProfileId ? (
                    <Menu.Item
                      className="flex h-9 cursor-default items-center rounded-[8px] px-2.5 text-sm outline-none data-[highlighted]:bg-foreground/[.06]"
                      onClick={() =>
                        router.push(`/admin/doctors/${r.doctorProfileId}`)
                      }
                    >
                      Open doctor profile
                    </Menu.Item>
                  ) : null}
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
          </span>
        )}
      />

      <PatientSummaryDrawer
        patient={summaryFor}
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
      />

      {managing ? (
        <Dialog.Root
          open
          onOpenChange={(open) => {
            if (!open) setManageId(null);
          }}
        >
          {/* Portal to document.body. An ancestor entrance animation must not
              be the containing block for this overlay. */}
          <Dialog.Portal>
            <Dialog.Backdrop className="db-modal-backdrop fixed inset-0 z-50 bg-black/30" />
            <Dialog.Viewport className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
              <Dialog.Popup className="db-modal-panel pointer-events-auto max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-[16px] border border-border bg-background p-5 shadow-high outline-none">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <Dialog.Title className="font-heading text-lg font-semibold">
                      Manage roles
                    </Dialog.Title>
                    <Dialog.Description className="text-sm text-muted-foreground">
                      {managing.name} · {managing.email}
                    </Dialog.Description>
                  </div>
                  <Dialog.Close className="db-press rounded-[8px] px-2 py-1 text-sm text-muted-foreground hover:bg-foreground/[.04]">
                    Close
                  </Dialog.Close>
                </div>
                <UserRoleControls userId={managing.id} roles={managing.roles} />
              </Dialog.Popup>
            </Dialog.Viewport>
          </Dialog.Portal>
        </Dialog.Root>
      ) : null}

      {loginAs ? (
        <Dialog.Root
          open
          onOpenChange={(open) => {
            if (!open && !loginBusy) setLoginAs(null);
          }}
        >
          <Dialog.Portal>
            <Dialog.Backdrop className="db-modal-backdrop fixed inset-0 z-50 bg-black/30" />
            <Dialog.Viewport className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
              <Dialog.Popup className="db-modal-panel pointer-events-auto w-full max-w-md rounded-[16px] border border-border bg-background p-5 shadow-high outline-none">
                <Dialog.Title className="font-heading text-lg font-semibold">
                  Log in as {loginAs.name}?
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                  You&rsquo;ll see DoctorX as {loginAs.email} sees it and can edit their data on their behalf. A
                  bar at the top shows who you are logged in as, with a button to return to admin. The session
                  ends after one hour and is recorded in the audit log.
                </Dialog.Description>
                {loginError ? (
                  <p role="alert" className="mt-3 text-sm text-destructive">
                    {loginError}
                  </p>
                ) : null}
                <div className="mt-5 flex justify-end gap-2">
                  <Dialog.Close
                    disabled={loginBusy}
                    className="db-press inline-flex h-9 items-center rounded-[8px] border border-border px-3 text-sm hover:bg-foreground/[.04]"
                  >
                    Cancel
                  </Dialog.Close>
                  <button
                    type="button"
                    disabled={loginBusy}
                    onClick={() => startLoginAs(loginAs)}
                    className={cn(LOGIN_AS_BTN, "h-9 rounded-[8px] text-sm")}
                  >
                    <LogIn className="size-4" aria-hidden />
                    {loginBusy ? "Logging in…" : "Log in as user"}
                  </button>
                </div>
              </Dialog.Popup>
            </Dialog.Viewport>
          </Dialog.Portal>
        </Dialog.Root>
      ) : null}
    </>
  );
}
