import type { Prisma, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { TOURISM_TERMINAL_STATUSES } from "../tourism/lifecycle";

/** Why an account cannot be erased now, in words for the Super Admin. */
export const ERASURE_BLOCKERS = {
  self: "This is your own account. Another Super Admin has to do it.",
  superAdmin: "This person is a Super Admin. Take that role away first.",
  doctor:
    "This person has a doctor profile, which patients and prescriptions rely on. Close the practice with them first.",
  clinic:
    "This person owns or works at a clinic. Hand over the clinic or remove them from its team first.",
  assistant:
    "This person works as a doctor's assistant. The doctor has to remove them first.",
  partner:
    "This person runs an approved travel partner business. Suspend the business first.",
  coordinator:
    "This person coordinates open medical trips. Give those trips to somebody else first.",
  visits:
    "There is a visit booked or under way. It has to take place or be cancelled first.",
  consults:
    "An online consult or second opinion is still open. It has to finish first.",
  labs: "A lab booking is still open. It has to finish or be cancelled first.",
  carePlan: "A care plan is active. It has to be cancelled first.",
  refund: "A refund is still on its way. Wait until it has arrived.",
} as const;
export type ErasureBlocker = keyof typeof ERASURE_BLOCKERS;

type Db = PrismaClient | Prisma.TransactionClient;

export async function erasureBlockers(
  db: Db,
  userId: string,
  actorUserId: string,
  now = new Date(),
): Promise<ErasureBlocker[]> {
  const patientUserId = userId;
  const found = async (rows: Promise<unknown>) => Boolean(await rows);
  const id = { select: { id: true } };
  // One after the other: inside a transaction there is one connection.
  const checks: [ErasureBlocker, () => Promise<boolean>][] = [
    ["self", async () => userId === actorUserId],
    [
      "superAdmin",
      () =>
        found(
          db.userRole.findFirst({
            where: { userId, role: "SUPER_ADMIN" },
            ...id,
          }),
        ),
    ],
    [
      "doctor",
      () => found(db.doctorProfile.findFirst({ where: { userId }, ...id })),
    ],
    [
      "clinic",
      () => found(db.clinicMembership.findFirst({ where: { userId }, ...id })),
    ],
    [
      "assistant",
      () => found(db.doctorAssistant.findFirst({ where: { userId }, ...id })),
    ],
    [
      "partner",
      () =>
        found(
          db.tourismPartner.findFirst({
            where: { ownerUserId: userId, status: "APPROVED" },
            ...id,
          }),
        ),
    ],
    [
      "coordinator",
      () =>
        found(
          db.tourismCase.findFirst({
            where: {
              coordinatorUserId: userId,
              status: { notIn: [...TOURISM_TERMINAL_STATUSES] },
            },
            ...id,
          }),
        ),
    ],
    [
      "visits",
      () =>
        found(
          db.appointment.findFirst({
            where: {
              patientUserId,
              OR: [
                { status: { in: ["CHECKED_IN", "IN_CONSULTATION"] } },
                {
                  status: { in: ["HELD", "PENDING_CONFIRMATION", "CONFIRMED"] },
                  endsAt: { gt: now },
                },
              ],
            },
            ...id,
          }),
        ),
    ],
    [
      "consults",
      async () =>
        (await found(
          db.instantConsult.findFirst({
            where: { patientUserId, status: { in: ["QUEUED", "ACTIVE"] } },
            ...id,
          }),
        )) ||
        found(
          db.secondOpinion.findFirst({
            where: { patientUserId, status: "OPEN" },
            ...id,
          }),
        ),
    ],
    [
      "labs",
      () =>
        found(
          db.labBooking.findFirst({
            where: {
              patientUserId,
              status: { in: ["BOOKED", "SAMPLE_COLLECTED", "PROCESSING"] },
            },
            ...id,
          }),
        ),
    ],
    [
      "carePlan",
      () =>
        found(
          db.carePlanSubscription.findFirst({
            where: { userId, status: "ACTIVE", currentPeriodEnd: { gt: now } },
            ...id,
          }),
        ),
    ],
    [
      "refund",
      async () =>
        (await found(
          db.refund.findFirst({
            where: { status: "PENDING", payment: { payerUserId: userId } },
            ...id,
          }),
        )) ||
        found(
          db.tourismFee.findFirst({
            where: {
              patientUserId,
              state: { in: ["REFUND_DUE", "REFUND_SENDING", "REFUND_FAILED"] },
            },
            ...id,
          }),
        ),
    ],
  ];
  const out: ErasureBlocker[] = [];
  for (const [key, check] of checks) if (await check()) out.push(key);
  return out;
}

export async function assertCanErase(
  db: Db,
  userId: string,
  actorUserId: string,
  now = new Date(),
): Promise<void> {
  const blockers = await erasureBlockers(db, userId, actorUserId, now);
  if (!blockers.length) return;
  throw new AuthorizationError(
    "ERASURE_BLOCKED",
    blockers.map((b) => ERASURE_BLOCKERS[b]).join(" "),
    409,
  );
}
