import type { Prisma, PrismaClient } from "@docbook/database";
import { reachCheckoutSchema, reachPackageSchema } from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { getPaymentProvider, type PaymentProvider } from "../payments/provider";
import { notifyUser } from "../engagement/inbox";
import { getLabsConfig } from "../labs/config";
import { parseOrFail } from "../labs/catalogue";
import { reachDay } from "./events";

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

const DAY_MS = 86_400_000;

/* ---------------- Packages (admin) ---------------- */

function packageDto(p: { id: string; name: string; views: number; pricePaise: number; city: string | null; validityDays: number; isActive: boolean; sortOrder: number; specialityId: string | null; speciality?: { name: string } | null }) {
  return {
    id: p.id,
    name: p.name,
    views: p.views,
    pricePaise: p.pricePaise,
    city: p.city,
    specialityId: p.specialityId,
    speciality: p.speciality?.name ?? null,
    validityDays: p.validityDays,
    isActive: p.isActive,
    sortOrder: p.sortOrder,
  };
}

export async function listReachPackagesAdmin(db: PrismaClient) {
  const rows = await db.reachPackage.findMany({
    include: { speciality: { select: { name: true } }, _count: { select: { campaigns: true } } },
    orderBy: [{ isActive: "desc" }, { sortOrder: "asc" }, { pricePaise: "asc" }],
  });
  return rows.map((r) => ({ ...packageDto(r), campaigns: r._count.campaigns }));
}

export async function saveReachPackage(db: PrismaClient, adminId: string, id: string | null, raw: unknown) {
  const input = parseOrFail(reachPackageSchema, raw);
  if (input.specialityId && !(await db.speciality.findUnique({ where: { id: input.specialityId }, select: { id: true } }))) {
    fail("VALIDATION_ERROR", "Pick a speciality from the list.");
  }
  const row = id
    ? await db.reachPackage.update({ where: { id }, data: input })
    : await db.reachPackage.create({ data: input });
  await db.auditLog.create({ data: { actorId: adminId, action: id ? "reach_package.updated" : "reach_package.created", entityType: "reach_package", entityId: row.id, metadata: { views: row.views, pricePaise: row.pricePaise } } });
  return packageDto(row);
}

export async function listReachCampaignsAdmin(db: PrismaClient) {
  const rows = await db.reachCampaign.findMany({
    where: { status: { not: "PENDING_PAYMENT" } },
    orderBy: { createdAt: "desc" },
    take: 1000,
    include: { doctor: { select: { displayName: true, slug: true, user: { select: { name: true } } } }, package: { select: { name: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    doctor: r.doctor.displayName?.trim() || r.doctor.user.name,
    doctorSlug: r.doctor.slug,
    package: r.package.name,
    status: r.status,
    city: r.city,
    viewsPurchased: r.viewsPurchased,
    viewsDelivered: r.viewsDelivered,
    clicks: r.clicks,
    pricePaise: r.pricePaise,
    startsAt: r.startsAt?.toISOString() ?? null,
    endsAt: r.endsAt?.toISOString() ?? null,
  }));
}

/* ---------------- Doctor: buy and track ---------------- */

async function doctorOf(db: PrismaClient, userId: string) {
  const d = await db.doctorProfile.findUnique({ where: { userId }, select: { id: true, verificationStatus: true, displayName: true, user: { select: { name: true } } } });
  if (!d) fail("DOCTOR_NOT_FOUND", "Doctor profile not found.", 404);
  return d;
}

/** Packages the doctor can buy, with their stats and campaigns. */
export async function getDoctorReach(db: PrismaClient, userId: string, now = new Date(), take = 20) {
  const doctor = await doctorOf(db, userId);
  const config = await getLabsConfig(db);
  const since = new Date(`${reachDay(new Date(now.getTime() - 29 * DAY_MS))}T00:00:00.000Z`);
  const [packages, campaigns, stats] = await Promise.all([
    db.reachPackage.findMany({ where: { isActive: true }, include: { speciality: { select: { name: true } } }, orderBy: [{ sortOrder: "asc" }, { pricePaise: "asc" }] }),
    db.reachCampaign.findMany({
      where: { doctorProfileId: doctor.id, status: { not: "PENDING_PAYMENT" } },
      include: { package: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take,
    }),
    db.listingStatDay.findMany({ where: { doctorProfileId: doctor.id, day: { gte: since } }, orderBy: { day: "asc" } }),
  ]);
  const specialityNames = new Map(
    (await db.speciality.findMany({ where: { id: { in: campaigns.map((c) => c.specialityId).filter((x): x is string => Boolean(x)) } }, select: { id: true, name: true } })).map((s) => [s.id, s.name]),
  );
  const byDay = new Map<string, { impressions: number; clicks: number }>();
  const totals = { featured: { impressions: 0, clicks: 0 }, sponsored: { impressions: 0, clicks: 0 } };
  for (const s of stats) {
    const key = s.day.toISOString().slice(0, 10);
    const d = byDay.get(key) ?? { impressions: 0, clicks: 0 };
    d.impressions += s.impressions;
    d.clicks += s.clicks;
    byDay.set(key, d);
    const t = s.placement === "sponsored" ? totals.sponsored : totals.featured;
    t.impressions += s.impressions;
    t.clicks += s.clicks;
  }
  const days: { date: string; impressions: number; clicks: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const date = reachDay(new Date(now.getTime() - i * DAY_MS));
    days.push({ date, ...(byDay.get(date) ?? { impressions: 0, clicks: 0 }) });
  }
  return {
    enabled: config.reachEnabled,
    approved: doctor.verificationStatus === "APPROVED",
    packages: packages.map(packageDto),
    campaigns: campaigns.map((c) => ({
      id: c.id,
      package: c.package.name,
      status: c.status,
      city: c.city,
      speciality: c.specialityId ? specialityNames.get(c.specialityId) ?? null : null,
      viewsPurchased: c.viewsPurchased,
      viewsDelivered: Math.min(c.viewsDelivered, c.viewsPurchased),
      remaining: Math.max(0, c.viewsPurchased - c.viewsDelivered),
      clicks: c.clicks,
      pricePaise: c.pricePaise,
      startsAt: c.startsAt?.toISOString() ?? null,
      endsAt: c.endsAt?.toISOString() ?? null,
      completedAt: c.completedAt?.toISOString() ?? null,
    })),
    last30: { days, totals },
  };
}

/** Doctor buys a view package: pay-first order, activated by the payment. */
export async function createReachCheckout(db: PrismaClient, userId: string, raw: unknown, providerIn?: PaymentProvider) {
  const input = parseOrFail(reachCheckoutSchema, raw);
  const config = await getLabsConfig(db);
  if (!config.reachEnabled) fail("REACH_OFF", "Sponsored listings aren't available right now.", 409);
  const doctor = await doctorOf(db, userId);
  if (doctor.verificationStatus !== "APPROVED") fail("DOCTOR_NOT_APPROVED", "Sponsored listings open once your profile is approved.", 403);
  const existing = await db.reachCampaign.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (existing) {
    if (existing.doctorProfileId !== doctor.id) fail("IDEMPOTENCY_CONFLICT", "Idempotency key belongs to another user.", 409);
    const p = existing.payments[0];
    return { campaignId: existing.id, payment: p ? { id: p.id, status: p.status, amountPaise: p.amountPaise } : null };
  }
  const pkg = await db.reachPackage.findUnique({ where: { id: input.packageId } });
  if (!pkg || !pkg.isActive) fail("PACKAGE_NOT_FOUND", "That package isn't available.", 404);
  if (pkg.specialityId) {
    const has = await db.doctorSpeciality.count({ where: { doctorProfileId: doctor.id, specialityId: pkg.specialityId } });
    if (!has) fail("PACKAGE_NOT_FOR_YOU", "This package is for another speciality.", 400);
  }
  if (pkg.city) {
    const here = await db.doctorPracticeLocation.count({ where: { doctorProfileId: doctor.id, city: { equals: pkg.city, mode: "insensitive" } } });
    const viaClinic = await db.clinicDoctorAssociation.count({
      where: { doctorProfileId: doctor.id, status: "ACTIVE", clinic: { branches: { some: { city: { equals: pkg.city, mode: "insensitive" } } } } },
    });
    if (!here && !viaClinic) fail("PACKAGE_NOT_FOR_YOU", `This package is for doctors who practise in ${pkg.city}.`, 400);
  }
  const provider = providerIn ?? getPaymentProvider();
  const order = await provider.createOrder({
    amountPaise: pkg.pricePaise,
    currency: "INR",
    receipt: `reach_${input.idempotencyKey}`.slice(0, 40),
    notes: { purpose: "REACH_PACKAGE", doctorProfileId: doctor.id },
  });
  const result = await db.$transaction(async (tx: Prisma.TransactionClient) => {
    const campaign = await tx.reachCampaign.create({
      data: {
        doctorProfileId: doctor.id,
        packageId: pkg.id,
        city: pkg.city,
        specialityId: pkg.specialityId,
        viewsPurchased: pkg.views,
        pricePaise: pkg.pricePaise,
        status: "PENDING_PAYMENT",
        idempotencyKey: input.idempotencyKey,
      },
    });
    const payment = await tx.payment.create({
      data: {
        provider: order.provider,
        providerOrderId: order.orderId,
        amountPaise: pkg.pricePaise,
        currency: order.currency,
        status: "PENDING",
        purpose: "REACH_PACKAGE",
        idempotencyKey: `reach-${campaign.id}`,
        payerUserId: userId,
        reachCampaignId: campaign.id,
        metadata: { receipt: order.orderId, packageId: pkg.id, views: pkg.views },
      },
    });
    return { campaignId: campaign.id, payment: { id: payment.id, status: payment.status, amountPaise: payment.amountPaise } };
  });
  return result;
}

/** Webhook step for REACH_PACKAGE payments: the campaign starts serving. */
export async function activateReachCampaignFromPayment(
  db: PrismaClient,
  payment: { id: string; reachCampaignId: string | null; amountPaise: number; payerUserId: string },
  providerPaymentId: string,
  _provider: PaymentProvider,
  now = new Date(),
) {
  await db.payment.update({ where: { id: payment.id }, data: { status: "PAID", providerPaymentId, paidAt: now } });
  const { issueInvoice } = await import("../payments/service");
  await issueInvoice(db, payment.id, { amountPaise: payment.amountPaise, currency: "INR", lineDescription: "Sponsored listing views" });
  if (!payment.reachCampaignId) return;
  const c = await db.reachCampaign.findUnique({ where: { id: payment.reachCampaignId }, include: { package: { select: { validityDays: true, name: true } } } });
  if (!c) return;
  const started = await db.reachCampaign.updateMany({
    where: { id: c.id, status: "PENDING_PAYMENT" },
    data: { status: "ACTIVE", startsAt: now, endsAt: new Date(now.getTime() + c.package.validityDays * DAY_MS) },
  });
  if (started.count === 1) {
    await notifyUser(
      db,
      {
        userId: payment.payerUserId,
        kind: "system",
        title: "Your sponsored listing is live",
        body: `${c.package.name}: ${c.viewsPurchased.toLocaleString("en-IN")} views. Your card shows as "Sponsored" in matching searches.`,
        href: "/doctor/reach",
      },
      { now },
    );
  }
  await db.auditLog.create({ data: { actorId: payment.payerUserId, action: "reach_campaign.activated", entityType: "reach_campaign", entityId: c.id, metadata: { paymentId: payment.id } } });
}

/* ---------------- Serving ---------------- */

/**
 * Sponsored campaigns that may show on a results page: live, views left, and
 * targeted at this city and speciality (a campaign with no city or
 * speciality shows anywhere). Least-delivered first so campaigns pace evenly.
 */
export async function pickSponsored(
  db: PrismaClient,
  query: { city?: string | null; specialitySlug?: string | null },
  limit: number,
  now = new Date(),
): Promise<{ campaignId: string; doctorProfileId: string }[]> {
  if (limit <= 0) return [];
  let specialityId: string | null = null;
  if (query.specialitySlug) {
    const s = await db.speciality.findFirst({
      where: { OR: [{ slug: query.specialitySlug }, { name: { equals: query.specialitySlug, mode: "insensitive" } }] },
      select: { id: true },
    });
    specialityId = s?.id ?? null;
  }
  const rows = await db.reachCampaign.findMany({
    where: {
      status: "ACTIVE",
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      AND: [
        query.city ? { OR: [{ city: null }, { city: { equals: query.city, mode: "insensitive" } }] } : { city: null },
        specialityId ? { OR: [{ specialityId: null }, { specialityId }] } : { specialityId: null },
      ],
      doctor: { verificationStatus: "APPROVED", isDemo: false },
    },
    select: { id: true, doctorProfileId: true, viewsDelivered: true, viewsPurchased: true },
    take: 100,
  });
  const live = rows
    .filter((r) => r.viewsDelivered < r.viewsPurchased)
    .map((r) => ({ ...r, pace: r.viewsDelivered / Math.max(1, r.viewsPurchased), tie: Math.random() }))
    .sort((a, b) => a.pace - b.pace || a.tie - b.tie);
  const out: { campaignId: string; doctorProfileId: string }[] = [];
  const seen = new Set<string>();
  for (const r of live) {
    if (seen.has(r.doctorProfileId)) continue;
    seen.add(r.doctorProfileId);
    out.push({ campaignId: r.id, doctorProfileId: r.doctorProfileId });
    if (out.length >= limit) break;
  }
  return out;
}

/** Unpaid campaigns are dropped after a day so they don't clutter the list. */
export async function releaseStaleReachCheckouts(db: PrismaClient, now = new Date()) {
  const r = await db.reachCampaign.updateMany({
    where: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(now.getTime() - DAY_MS) } },
    data: { status: "CANCELLED" },
  });
  return { cancelled: r.count };
}
