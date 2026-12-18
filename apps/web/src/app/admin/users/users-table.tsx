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
    </>
  );
}
