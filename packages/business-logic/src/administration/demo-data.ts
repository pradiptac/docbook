import type { PrismaClient } from "@docbook/database";

export type DemoKind = "doctors" | "clinics";

/** Payments that make a profile's data worth keeping even if it is marked demo. */
const KEEP_PAYMENT_STATUSES = [
  "PAID",
  "REFUND_PENDING",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
] as const;

/** Mark or unmark doctor/clinic profiles as seed/QA data. */
export async function setDemoFlag(
  db: PrismaClient,
  actorId: string,
  input: { kind: DemoKind; ids: string[]; isDemo: boolean },
): Promise<{ updated: number }> {
  const ids = [...new Set(input.ids)].slice(0, 500);
  if (!ids.length) return { updated: 0 };
  return db.$transaction(async (tx) => {
    const result =
      input.kind === "doctors"
        ? await tx.doctorProfile.updateMany({
            where: { id: { in: ids } },
            data: { isDemo: input.isDemo },
          })
        : await tx.clinic.updateMany({
            where: { id: { in: ids } },
            data: { isDemo: input.isDemo },
          });
    await tx.auditLog.create({
      data: {
        actorId,
        action: input.isDemo ? "admin.demo_marked" : "admin.demo_unmarked",
        entityType: input.kind === "doctors" ? "doctor_profile" : "clinic",
        entityId: ids.length === 1 ? ids[0] : null,
        metadata: { ids, count: result.count },
      },
    });
    return { updated: result.count };
  });
}

export type DemoProfileRow = {
  kind: DemoKind;
  id: string;
  name: string;
  slug: string;
  email: string | null;
  appointments: number;
  paidPayments: number;
  /** False when real money is attached: purge skips it. */
  purgeable: boolean;
};

export async function listDemoProfiles(db: PrismaClient): Promise<DemoProfileRow[]> {
  const [doctors, clinics] = await Promise.all([
    db.doctorProfile.findMany({
      where: { isDemo: true },
      orderBy: { createdAt: "asc" },
      take: 500,
      select: {
        id: true,
        slug: true,
        displayName: true,
        user: { select: { email: true, name: true } },
        _count: { select: { appointments: true } },
      },
    }),
    db.clinic.findMany({
      where: { isDemo: true },
      orderBy: { createdAt: "asc" },
      take: 500,
      select: { id: true, slug: true, name: true },
    }),
  ]);

  const doctorPaid = doctors.length
    ? await db.payment.groupBy({
        by: ["appointmentId"],
        where: {
          status: { in: [...KEEP_PAYMENT_STATUSES] },
          appointment: { doctorProfileId: { in: doctors.map((d) => d.id) } },
        },
        _count: true,
      })
    : [];
  const paidByDoctor = new Map<string, number>();
  if (doctorPaid.length) {
    const appts = await db.appointment.findMany({
      where: {
        id: {
          in: doctorPaid
            .map((p) => p.appointmentId)
            .filter((id): id is string => Boolean(id)),
        },
      },
      select: { id: true, doctorProfileId: true },
    });
    for (const a of appts) {
      paidByDoctor.set(a.doctorProfileId, (paidByDoctor.get(a.doctorProfileId) ?? 0) + 1);
    }
  }

  const clinicRows = await Promise.all(
    clinics.map(async (c) => {
      const [appointments, paidPayments, owner] = await Promise.all([
        db.appointment.count({ where: { clinicBranch: { clinicId: c.id } } }),
        db.payment.count({
          where: {
            status: { in: [...KEEP_PAYMENT_STATUSES] },
            appointment: { clinicBranch: { clinicId: c.id } },
          },
        }),
        db.clinicMembership.findFirst({
          where: { clinicId: c.id, role: "OWNER" },
          select: { user: { select: { email: true } } },
        }),
      ]);
      return {
        kind: "clinics" as const,
        id: c.id,
        name: c.name,
        slug: c.slug,
        email: owner?.user.email ?? null,
        appointments,
        paidPayments,
        purgeable: paidPayments === 0,
      };
    }),
  );

  return [
    ...doctors.map((d) => {
      const paid = paidByDoctor.get(d.id) ?? 0;
      return {
        kind: "doctors" as const,
        id: d.id,
        name: d.displayName ?? d.user.name ?? d.slug,
        slug: d.slug,
        email: d.user.email,
        appointments: d._count.appointments,
        paidPayments: paid,
        purgeable: paid === 0,
      };
    }),
    ...clinicRows,
  ];
}

/** Delete a user account only if nothing else hangs off it. */
async function deleteUserIfOrphaned(
  tx: Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0],
  userId: string,
) {
  const [doctor, membership, adminRole, patientVisits] = await Promise.all([
    tx.doctorProfile.findUnique({ where: { userId }, select: { id: true } }),
    tx.clinicMembership.findFirst({ where: { userId }, select: { id: true } }),
    tx.userRole.findFirst({
      where: { userId, role: "SUPER_ADMIN" },
      select: { id: true },
    }),
    tx.appointment.count({ where: { patientUserId: userId } }),
  ]);
  // Keep accounts that are still used elsewhere, are admins, or booked care.
  if (doctor || membership || adminRole || patientVisits > 0) return false;
  await tx.user.delete({ where: { id: userId } }).catch(() => undefined);
  return true;
}

/**
 * Delete every demo-flagged doctor and clinic that has no paid payments,
 * plus their login accounts when those accounts have no other use. Profiles
 * with real payments are skipped and reported so an admin can review them.
 */
export async function purgeDemoData(
  db: PrismaClient,
  actorId: string,
): Promise<{
  deletedDoctors: number;
  deletedClinics: number;
  deletedUsers: number;
  skipped: Array<{ kind: DemoKind; id: string; name: string; reason: string }>;
}> {
  const rows = await listDemoProfiles(db);
  const skipped = rows
    .filter((r) => !r.purgeable)
    .map((r) => ({
      kind: r.kind,
      id: r.id,
      name: r.name,
      reason: `${r.paidPayments} paid payment(s)`,
    }));
  const doctorIds = rows.filter((r) => r.purgeable && r.kind === "doctors").map((r) => r.id);
  const clinicIds = rows.filter((r) => r.purgeable && r.kind === "clinics").map((r) => r.id);

  const result = await db.$transaction(
    async (tx) => {
      const doctorUsers = await tx.doctorProfile.findMany({
        where: { id: { in: doctorIds }, isDemo: true },
        select: { userId: true },
      });
      const clinicUsers = await tx.clinicMembership.findMany({
        where: { clinicId: { in: clinicIds } },
        select: { userId: true },
      });
      const deletedDoctors = await tx.doctorProfile.deleteMany({
        where: { id: { in: doctorIds }, isDemo: true },
      });
      const deletedClinics = await tx.clinic.deleteMany({
        where: { id: { in: clinicIds }, isDemo: true },
      });

      // Never remove the admin running the purge.
      const userIds = [
        ...new Set([...doctorUsers, ...clinicUsers].map((u) => u.userId)),
      ].filter((id) => id !== actorId);
      let deletedUsers = 0;
      for (const userId of userIds) {
        if (await deleteUserIfOrphaned(tx, userId)) deletedUsers += 1;
      }

      await tx.auditLog.create({
        data: {
          actorId,
          action: "admin.demo_purged",
          entityType: "platform",
          entityId: null,
          metadata: {
            doctorIds,
            clinicIds,
            deletedUsers,
            skipped: skipped.map((s) => `${s.kind}:${s.id}`),
          },
        },
      });
      return {
        deletedDoctors: deletedDoctors.count,
        deletedClinics: deletedClinics.count,
        deletedUsers,
      };
    },
    { timeout: 60_000 },
  );

  return { ...result, skipped };
}
