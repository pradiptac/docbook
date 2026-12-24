import type { PrismaClient } from "@docbook/database";
import { policyForVisit, type VisitPolicy } from "../appointments/changes";
import { getPlatformFeeBps } from "../payments/platform-fee";

/**
 * Plan D2: everything about money before the patient books: the fee, the
 * platform fee on online payment, the no-show deposit, the refund rules of
 * whoever runs the visit (clinic or doctor) and a hint for their insurance.
 */

export type PriceRules = Omit<VisitPolicy, "paymentMode"> & {
  paymentMode: VisitPolicy["paymentMode"];
  source: "doctor" | "clinic";
};

export type BookingPriceInfo = {
  /** Added to the fee only when it is paid online (basis points). */
  platformFeeBps: number;
  depositPaise: number;
  followUpFreeDays: number;
  /** Keyed like the booking page: "loc:<id>" or "assoc:<id>". */
  rules: Record<string, PriceRules>;
  /** Insurers on the signed-in patient's policies. */
  insurers: string[];
};

export function platformFeeFor(feePaise: number, bps: number): number {
  if (bps <= 0 || feePaise <= 0) return 0;
  return Math.round((feePaise * bps) / 10_000);
}

/** "Free cancellation until 24 h before. After that, 50% back." */
export function refundRuleText(
  r: Pick<
    VisitPolicy,
    "patientCanCancel" | "fullRefundHours" | "lateRefundPercent"
  >,
): string {
  if (!r.patientCanCancel)
    return "Online cancellation is off for this visit. Call the clinic to change it.";
  const full =
    r.fullRefundHours > 0
      ? `Full refund if you cancel ${r.fullRefundHours} h or more before.`
      : "Full refund if you cancel before the visit.";
  if (r.fullRefundHours === 0 || r.lateRefundPercent === 100) return full;
  return `${full} After that, ${r.lateRefundPercent === 0 ? "no refund" : `${r.lateRefundPercent}% back`}.`;
}

export async function bookingPriceInfo(
  db: PrismaClient,
  doctorProfileId: string,
  contexts: {
    locations: Array<{ id: string }>;
    associations: Array<{ id: string }>;
  },
  userId: string | null,
): Promise<BookingPriceInfo> {
  const [doctor, policies] = await Promise.all([
    db.doctorProfile.findUnique({
      where: { id: doctorProfileId },
      select: { noShowDepositPaise: true, followUpFreeDays: true },
    }),
    userId
      ? db.patientInsurance.findMany({
          where: {
            userId,
            OR: [{ validUntil: null }, { validUntil: { gte: new Date() } }],
          },
          select: { provider: { select: { name: true } } },
          take: 5,
        })
      : Promise.resolve([]),
  ]);
  const rules: Record<string, PriceRules> = {};
  const own = await policyForVisit(db, {
    doctorProfileId,
    clinicBranchId: null,
    associationId: null,
  });
  for (const l of contexts.locations) rules[`loc:${l.id}`] = own;
  for (const a of contexts.associations.slice(0, 20)) {
    rules[`assoc:${a.id}`] = await policyForVisit(db, {
      doctorProfileId,
      clinicBranchId: null,
      associationId: a.id,
    });
  }
  return {
    platformFeeBps: getPlatformFeeBps(),
    depositPaise: doctor?.noShowDepositPaise ?? 0,
    followUpFreeDays: doctor?.followUpFreeDays ?? 0,
    rules,
    insurers: [...new Set(policies.map((p) => p.provider.name))],
  };
}
