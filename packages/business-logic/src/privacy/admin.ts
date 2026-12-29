import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { ERASURE_BLOCKERS, erasureBlockers } from "./blockers";
import {
  PRIVACY_REQUEST_DUE_DAYS,
  declinePrivacyRequest,
  declineReason,
  processErasureRequest,
  processExportRequest,
} from "./service";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Closed requests shown under the open ones. */
const RECENT = 500;

export type AdminPrivacyRequestDto = {
  id: string;
  type: "EXPORT" | "ERASURE";
  status: string;
  createdAt: string;
  completedAt: string | null;
  ageDays: number;
  /** Open for longer than a week. */
  late: boolean;
  /** Null for an account that is gone. After an erasure: the placeholder. */
  person: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    roles: string[];
  } | null;
  /** Closed ones that were declined: what the person was told. */
  declineReason: string | null;
  /** Open erasures only: why it cannot be done now. */
  blockers: string[];
};

/** Everything that is open, oldest first, then the last few closed ones. Never the copy itself. */
export async function listPrivacyRequestsForAdmin(
  db: PrismaClient,
  adminUserId: string,
  now = new Date(),
): Promise<{
  open: AdminPrivacyRequestDto[];
  recent: AdminPrivacyRequestDto[];
}> {
  await requireSuperAdmin(db, adminUserId);
  const select = {
    id: true,
    userId: true,
    type: true,
    status: true,
    createdAt: true,
    completedAt: true,
  } as const;
  const open = { in: ["PENDING", "PROCESSING"] };
  const [openRows, recentRows] = await Promise.all([
    db.privacyRequest.findMany({
      where: { status: open },
      select,
      orderBy: { createdAt: "asc" },
      take: 1000,
    }),
    db.privacyRequest.findMany({
      where: { NOT: { status: open } },
      select,
      orderBy: { completedAt: { sort: "desc", nulls: "last" } },
      take: RECENT,
    }),
  ]);
  // Only for declined ones: never load a data copy here.
  const declined = await db.privacyRequest.findMany({
    where: {
      id: { in: recentRows.map((r) => r.id) },
      status: "REJECTED",
    },
    select: { id: true, payload: true },
  });
  const reasons = new Map(
    declined.map((r) => [r.id, declineReason(r.payload)]),
  );
  const users = await db.user.findMany({
    where: { id: { in: [...openRows, ...recentRows].map((r) => r.userId) } },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      roles: { select: { role: true } },
    },
  });
  const people = new Map(users.map((u) => [u.id, u]));

  const toDto = async (
    r: (typeof openRows)[number],
    isOpen: boolean,
  ): Promise<AdminPrivacyRequestDto> => {
    const u = people.get(r.userId);
    const ageDays = Math.floor(
      (now.getTime() - r.createdAt.getTime()) / DAY_MS,
    );
    return {
      id: r.id,
      type: r.type === "ERASURE" ? "ERASURE" : "EXPORT",
      status: r.status,
      createdAt: r.createdAt.toISOString(),
      completedAt: r.completedAt?.toISOString() ?? null,
      ageDays,
      late: isOpen && ageDays >= PRIVACY_REQUEST_DUE_DAYS,
      person: u
        ? {
            id: u.id,
            name: u.name,
            email: u.email,
            phone: u.phone,
            roles: u.roles.map((x) => x.role),
          }
        : null,
      declineReason: reasons.get(r.id) ?? null,
      blockers:
        isOpen && u && r.type === "ERASURE"
          ? (await erasureBlockers(db, u.id, adminUserId, now)).map(
              (b) => ERASURE_BLOCKERS[b],
            )
          : [],
    };
  };
  const openDtos: AdminPrivacyRequestDto[] = [];
  for (const r of openRows) openDtos.push(await toDto(r, true));
  return {
    open: openDtos,
    recent: await Promise.all(recentRows.map((r) => toDto(r, false))),
  };
}

/** Prepares a copy. The admin is told that it worked, not what is in it. */
export async function preparePrivacyExport(
  db: PrismaClient,
  adminUserId: string,
  requestId: string,
): Promise<{ id: string; status: string }> {
  await requireSuperAdmin(db, adminUserId);
  const { id, status } = await processExportRequest(db, requestId, adminUserId);
  return { id, status };
}

/** Closes a request without doing it, with a reason the person can read. */
export async function declinePrivacyRequestAsAdmin(
  db: PrismaClient,
  adminUserId: string,
  requestId: string,
  reason: string,
): Promise<{ id: string; status: string }> {
  await requireSuperAdmin(db, adminUserId);
  return declinePrivacyRequest(db, requestId, adminUserId, reason);
}

/** Erases for good. Only ever started by a Super Admin, never by a sweep. */
export async function erasePrivacyRequest(
  db: PrismaClient,
  adminUserId: string,
  requestId: string,
): Promise<{ id: string; status: string }> {
  await requireSuperAdmin(db, adminUserId);
  return processErasureRequest(db, requestId, adminUserId, { guard: true });
}

async function requireSuperAdmin(db: PrismaClient, userId: string) {
  const role = await db.userRole.findFirst({
    where: { userId, role: "SUPER_ADMIN" },
    select: { id: true },
  });
  if (role) return;
  throw new AuthorizationError(
    "FORBIDDEN",
    "Only a Super Admin can do this.",
    403,
  );
}
