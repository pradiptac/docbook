import type {
  Prisma,
  PrismaClient,
  TourismCase,
  UserRoleName,
} from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import type { StaffPermission } from "../clinics/permissions";
import { assertTourismOn } from "./config";
import { TOURISM_TERMINAL_STATUSES, type TourismActor } from "./lifecycle";

export type TourismAccessRole = "PATIENT" | "MEMBER" | "COORDINATOR" | "OPS";

export type TourismAccess = {
  role: TourismAccessRole;
  /** Which side of the lifecycle table applies; null means view only. */
  actor: TourismActor | null;
  /** Summary, treatment and consents: health details of the case. */
  seesHealthDetails: boolean;
  seesStaffEvents: boolean;
  /** Invite or remove members, give or withdraw consent. */
  managesSharing: boolean;
  assignsCoordinator: boolean;
};

async function hasRole(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
  roles: readonly UserRoleName[],
) {
  const row = await db.userRole.findFirst({
    where: { userId, role: { in: [...roles] } },
    select: { id: true },
  });
  return row != null;
}

/**
 * Who can hold cases as coordinator: the coordinator role, given by a Super
 * Admin, or a Super Admin. Change it here and nowhere else.
 */
export const TOURISM_COORDINATOR_ROLES = [
  "SUPER_ADMIN",
  "TOURISM_COORDINATOR",
] as const satisfies readonly UserRoleName[];

/** Asked again on every access, so losing the role ends access at once. */
export async function canBeTourismCoordinator(
  db: PrismaClient | Prisma.TransactionClient,
  userId: string,
): Promise<boolean> {
  return hasRole(db, userId, TOURISM_COORDINATOR_ROLES);
}

/** Platform operations: sees every case and assigns coordinators. */
export async function isTourismOps(
  db: PrismaClient,
  userId: string,
): Promise<boolean> {
  return hasRole(db, userId, ["SUPER_ADMIN"]);
}

/**
 * Who reads and answers requests for a clinic or a lab: its owners, and staff
 * with "queue:manage". They already handle named patients, bookings and, at a
 * lab, orders. The other permissions are about bills, stock and settings.
 */
export const TOURISM_CLINIC_STAFF = {
  OR: [
    { role: "OWNER" as const },
    { permissions: { has: "queue:manage" satisfies StaffPermission } },
  ],
} satisfies Prisma.ClinicMembershipWhereInput;

export function notFound(): never {
  // Same answer whether the case is missing or just not theirs.
  throw new AuthorizationError("NOT_FOUND", "Case not found.", 404);
}

/**
 * The one place that decides what a viewer may do on a case. Family and
 * CaregiverLink rows are deliberately not consulted: only the patient, an
 * accepted member of this case, its coordinator and Super Admins get in.
 */
export async function requireTourismAccess(
  db: PrismaClient,
  viewerUserId: string,
  caseId: string,
): Promise<{ access: TourismAccess; row: TourismCase }> {
  await assertTourismOn(db);
  const row = await db.tourismCase.findUnique({ where: { id: caseId } });
  if (!row) notFound();

  // First, so that an admin's own case is never handled by themselves as staff.
  if (row.patientUserId === viewerUserId) {
    return {
      row,
      access: {
        role: "PATIENT",
        actor: "patient",
        seesHealthDetails: true,
        seesStaffEvents: false,
        managesSharing: true,
        assignsCoordinator: false,
      },
    };
  }

  const [ops, coordinator] = await Promise.all([
    isTourismOps(db, viewerUserId),
    row.coordinatorUserId === viewerUserId &&
      canBeTourismCoordinator(db, viewerUserId),
  ]);
  if (ops || coordinator) {
    return {
      row,
      access: {
        role: coordinator ? "COORDINATOR" : "OPS",
        actor: "staff",
        seesHealthDetails: true,
        seesStaffEvents: true,
        managesSharing: false,
        assignsCoordinator: ops,
      },
    };
  }

  const member = await db.tourismCaseMember.findUnique({
    where: { caseId_userId: { caseId, userId: viewerUserId } },
    select: { state: true, seesDocuments: true },
  });
  if (member?.state === "ACCEPTED") {
    return {
      row,
      access: {
        role: "MEMBER",
        actor: null,
        seesHealthDetails: member.seesDocuments,
        seesStaffEvents: false,
        managesSharing: false,
        assignsCoordinator: false,
      },
    };
  }
  return notFound();
}

/** For people who may open the case but not do this on it. */
export function denyTourismAction(): never {
  throw new AuthorizationError(
    "FORBIDDEN",
    "You cannot do this on this case.",
    403,
  );
}

/**
 * Take the case row lock and make sure the case is still open, so a change
 * cannot slip in beside a close, a cancel or an erasure.
 */
export async function lockOpenTourismCase(
  tx: Prisma.TransactionClient,
  caseId: string,
): Promise<void> {
  const { count } = await tx.tourismCase.updateMany({
    where: { id: caseId, status: { notIn: [...TOURISM_TERMINAL_STATUSES] } },
    data: { updatedAt: new Date() },
  });
  if (count === 0) {
    throw new AuthorizationError("INVALID_STATE", "This case is closed.", 409);
  }
}

/** The case row lock alone, for what must also work on a closed case. */
export async function lockTourismCase(
  tx: Prisma.TransactionClient,
  caseId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT 1 FROM "tourism_case" WHERE "id" = ${caseId} FOR UPDATE`;
}

/** Staff side only. The patient, also when they are an admin, is not staff here. */
export async function requireTourismStaff(
  db: PrismaClient,
  viewerUserId: string,
  caseId: string,
): Promise<{ access: TourismAccess; row: TourismCase }> {
  const found = await requireTourismAccess(db, viewerUserId, caseId);
  if (found.access.actor !== "staff") denyTourismAction();
  return found;
}
