"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { Dialog } from "@base-ui/react/dialog";
import { Menu } from "@base-ui/react/menu";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/ui/data-table/DataTable";
import { fmtDate } from "@/lib/status";
import { UserRoleControls } from "./role-controls";

export type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  createdAt: string | Date;
  roles: string[];
  doctorProfileId?: string | null;
};

export function AdminUsersTable({
  users,
  total,
  page,
  pageSize,
}: {
  users: AdminUserRow[];
  total: number;
  page: number;
  pageSize: number;
}) {
  const router = useRouter();
  const [manageId, setManageId] = useState<string | null>(null);
  const [loginAs, setLoginAs] = useState<AdminUserRow | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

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

  const columns: DataTableColumn<AdminUserRow>[] = [
    {
      id: "name",
      header: "Name",
      primary: true,
      sortValue: (r) => r.name,
      cell: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{r.name}</p>
          <p className="truncate text-xs text-muted-foreground md:hidden">
            {r.email}
          </p>
        </div>
      ),
    },
    {
      id: "email",
      header: "Email",
      sortValue: (r) => r.email,
      cell: (r) => <span className="text-muted-foreground">{r.email}</span>,
    },
    {
      id: "phone",
      header: "Phone",
      sortValue: (r) => r.phone ?? "",
      cell: (r) => r.phone ?? "—",
      hiddenByDefault: true,
    },
    {
      id: "roles",
      header: "Roles",
      cell: (r) =>
        r.roles.length === 0 ? (
          <span className="text-muted-foreground">—</span>
        ) : (
          <span className="flex flex-wrap gap-1">
            {r.roles.map((role) => (
              <StatusBadge key={role} status={role} dot={false} />
            ))}
          </span>
        ),
    },
    {
      id: "created",
      header: "Joined",
      sortValue: (r) =>
        r.createdAt instanceof Date
          ? r.createdAt.getTime()
          : new Date(r.createdAt).getTime(),
      cell: (r) => fmtDate(r.createdAt),
    },
  ];

  return (
    <>
      <DataTable
        tableId="admin.users"
        columns={columns}
        rows={users}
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
        )}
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
                  You&rsquo;ll see Docbook as {loginAs.email} sees it and can edit their data on their behalf. A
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
                    className="db-press inline-flex h-9 items-center rounded-[8px] bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
                  >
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
