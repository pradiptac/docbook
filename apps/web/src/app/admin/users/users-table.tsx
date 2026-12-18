"use client";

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
      cell: (r) => (
        <span className="text-muted-foreground">{r.email}</span>
      ),
      className: "hidden lg:table-cell",
    },
    {
      id: "phone",
      header: "Phone",
      sortValue: (r) => r.phone ?? "",
      cell: (r) => r.phone ?? "—",
      className: "hidden xl:table-cell",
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
      className: "hidden md:table-cell",
    },
    {
      id: "actions",
      header: "Manage",
      cell: (r) => <UserRoleControls userId={r.id} roles={r.roles} />,
    },
  ];

  return (
    <DataTable
      columns={columns}
      rows={users}
      total={total}
      page={page}
      pageSize={pageSize}
      rowKey={(r) => r.id}
      searchPlaceholder="Search name, email, or phone"
      emptyTitle="No users match"
      emptyBody="Try another search, or clear the query to see everyone."
    />
  );
}
