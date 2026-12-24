import type { Prisma, PrismaClient } from "@docbook/database";
import {
  labCatalogQuerySchema,
  labSettingsSchema,
  labTestSchema,
  labWindowsSchema,
  type LabCatalogQuery,
} from "@docbook/validation";
import { AuthorizationError } from "../authz/permissions";
import { cleanPincodes, getLabsConfig, labTestSlug } from "./config";

function fail(code: string, message: string, status = 400): never {
  throw new AuthorizationError(code, message, status);
}

type Schema<T> = { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: Array<{ message: string }> } } };

export function parseOrFail<T>(schema: Schema<T>, raw: unknown): T {
  const r = schema.safeParse(raw ?? {});
  if (!r.success) fail("VALIDATION_ERROR", r.error.issues[0]?.message ?? "Check the form.");
  return r.data;
}

/* ---------------- Who is lab staff ---------------- */

export type LabClinic = {
  id: string;
  name: string;
  slug: string;
  isLab: boolean;
  labCollectionPincodes: string[];
  labCollectionFeePaise: number;
  labNoticeHours: number;
};

const LAB_SELECT = {
  id: true,
  name: true,
  slug: true,
  isLab: true,
  labCollectionPincodes: true,
  labCollectionFeePaise: true,
  labNoticeHours: true,
} as const;

/**
 * The partner lab this user works at (owner or staff of a clinic marked as a
 * lab). Throws 403 when the user isn't staff at any lab.
 */
export async function requireLabStaff(
  db: PrismaClient,
  userId: string,
  /** Staff also need this clinic permission; owners always pass. */
  need?: "settings:manage" | "queue:manage",
): Promise<LabClinic & { role: "OWNER" | "STAFF" }> {
  const memberships = await db.clinicMembership.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { role: true, permissions: true, clinic: { select: LAB_SELECT } },
  });
  const lab = memberships.find((m) => m.clinic.isLab) ?? null;
  if (!lab) {
    if (memberships.length) fail("LAB_NOT_ENABLED", "Your clinic isn't a partner lab yet. Ask Docbook support to switch it on.", 403);
    fail("FORBIDDEN", "Only lab staff can do this.", 403);
  }
  if (need && lab.role !== "OWNER" && !lab.permissions.includes(need))
    fail("FORBIDDEN", `Missing clinic permission: ${need}`, 403);
  return { ...lab.clinic, role: lab.role };
}

/** Is this user staff at any partner lab (for the portal menu)? */
export async function isLabStaff(db: PrismaClient, userId: string): Promise<boolean> {
  const n = await db.clinicMembership.count({ where: { userId, clinic: { isLab: true } } });
  return n > 0;
}

/* ---------------- Public catalogue ---------------- */

export type LabTestCard = {
  id: string;
  slug: string;
  kind: "TEST" | "PACKAGE";
  name: string;
  description: string | null;
  pricePaise: number;
  turnaroundHours: number;
  sampleType: string;
  homeCollection: boolean;
  preparation: string | null;
  includes: string[];
  /** Packages: who it is for (null = not set). */
  audience: string | null;
  /** Packages: a doctor's review of the results is included. */
  reviewIncluded: boolean;
  lab: { slug: string; name: string; city: string | null };
};

const cardSelect = {
  id: true,
  slug: true,
  kind: true,
  name: true,
  description: true,
  pricePaise: true,
  turnaroundHours: true,
  sampleType: true,
  homeCollection: true,
  preparation: true,
  includes: true,
  concernIds: true,
  audience: true,
  reviewIncluded: true,
  clinic: {
    select: {
      slug: true,
      name: true,
      branches: { where: { isActive: true }, orderBy: [{ isPrimary: "desc" as const }, { createdAt: "asc" as const }], take: 1, select: { city: true } },
    },
  },
} satisfies Prisma.LabTestSelect;

type CardRow = Prisma.LabTestGetPayload<{ select: typeof cardSelect }>;

function toCard(r: CardRow): LabTestCard {
  return {
    id: r.id,
    slug: r.slug,
    kind: r.kind,
    name: r.name,
    description: r.description,
    pricePaise: r.pricePaise,
    turnaroundHours: r.turnaroundHours,
    sampleType: r.sampleType,
    homeCollection: r.homeCollection,
    preparation: r.preparation,
    includes: r.includes,
    audience: r.kind === "PACKAGE" ? r.audience : null,
    reviewIncluded: r.kind === "PACKAGE" && r.reviewIncluded,
    lab: { slug: r.clinic.slug, name: r.clinic.name, city: r.clinic.branches[0]?.city ?? null },
  };
}

/** Tests sold to patients: active, at a partner lab that isn't a sandbox or demo. */
export const LIVE_TEST_WHERE = {
  isActive: true,
  clinic: { isLab: true, isSandbox: false, isDemo: false },
} satisfies Prisma.LabTestWhereInput;

export async function listLabCatalogue(db: PrismaClient, raw: unknown) {
  const q: LabCatalogQuery = parseOrFail(labCatalogQuerySchema, raw);
  const config = await getLabsConfig(db);
  if (!config.labsEnabled) return { enabled: false, results: [] as LabTestCard[], total: 0, concern: null };
  const and: Prisma.LabTestWhereInput[] = [LIVE_TEST_WHERE];
  let concern: { slug: string; name: string } | null = null;
  if (q.concern) {
    const c = await db.healthConcern.findFirst({ where: { slug: q.concern, isActive: true }, select: { id: true, slug: true, name: true } });
    if (!c) return { enabled: true, results: [], total: 0, concern: null };
    concern = { slug: c.slug, name: c.name };
    and.push({ concernIds: { has: c.id } });
  }
  if (q.city) and.push({ clinic: { branches: { some: { isActive: true, city: { equals: q.city, mode: "insensitive" } } } } });
  if (q.lab) and.push({ clinic: { slug: q.lab } });
  if (q.kind) and.push({ kind: q.kind });
  if (q.q) {
    and.push({
      OR: [
        { name: { contains: q.q, mode: "insensitive" } },
        { description: { contains: q.q, mode: "insensitive" } },
        { includes: { has: q.q } },
      ],
    });
  }
  const where: Prisma.LabTestWhereInput = { AND: and };
  const [total, rows] = await Promise.all([
    db.labTest.count({ where }),
    db.labTest.findMany({
      where,
      select: cardSelect,
      orderBy: [{ kind: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
      take: q.limit,
      skip: q.offset,
    }),
  ]);
  return { enabled: true, results: rows.map(toCard), total, concern };
}

/** Concerns that have tests, and the cities partner labs are in (browse filters). */
export async function listLabFilters(db: PrismaClient) {
  const tests = await db.labTest.findMany({ where: LIVE_TEST_WHERE, select: { concernIds: true }, take: 2000 });
  const counts = new Map<string, number>();
  for (const t of tests) for (const id of t.concernIds) counts.set(id, (counts.get(id) ?? 0) + 1);
  const concerns = counts.size
    ? await db.healthConcern.findMany({
        where: { id: { in: [...counts.keys()] }, isActive: true },
        select: { id: true, slug: true, name: true, hindiName: true, icon: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      })
    : [];
  const branches = await db.clinicBranch.findMany({
    where: { isActive: true, clinic: { isLab: true, isSandbox: false, isDemo: false, labTests: { some: { isActive: true } } } },
    select: { city: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
  });
  return {
    concerns: concerns.map((c) => ({ slug: c.slug, name: c.name, hindiName: c.hindiName, icon: c.icon, count: counts.get(c.id) ?? 0 })),
    cities: branches.map((b) => b.city),
  };
}

/** Sitemap: live test pages, only while the lab feature is switched on. */
export async function listPublicLabTestSlugs(db: PrismaClient, take = 5000) {
  const config = await getLabsConfig(db);
  if (!config.labsEnabled) return { enabled: false, tests: [] as Array<{ slug: string; updatedAt: Date }> };
  const tests = await db.labTest.findMany({
    where: LIVE_TEST_WHERE,
    orderBy: [{ updatedAt: "desc" }],
    take,
    select: { slug: true, updatedAt: true },
  });
  return { enabled: true, tests };
}

/** One test page: the test, its lab, concerns and more from the same lab. */
export async function getLabTestPage(db: PrismaClient, slug: string) {
  if (!(await getLabsConfig(db)).labsEnabled) fail("NOT_FOUND", "That test isn't available.", 404);
  const row = await db.labTest.findFirst({ where: { slug, ...LIVE_TEST_WHERE }, select: cardSelect });
  if (!row) fail("NOT_FOUND", "That test isn't available.", 404);
  const [concerns, more, lab] = await Promise.all([
    row.concernIds.length
      ? db.healthConcern.findMany({ where: { id: { in: row.concernIds }, isActive: true }, select: { slug: true, name: true } })
      : Promise.resolve([]),
    db.labTest.findMany({
      where: { ...LIVE_TEST_WHERE, clinic: { ...LIVE_TEST_WHERE.clinic, slug: row.clinic.slug }, id: { not: row.id } },
      select: cardSelect,
      orderBy: [{ kind: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
      take: 6,
    }),
    db.clinic.findUnique({
      where: { slug: row.clinic.slug },
      select: {
        name: true,
        slug: true,
        labCollectionFeePaise: true,
        labCollectionPincodes: true,
        branches: {
          where: { isActive: true },
          orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
          take: 1,
          select: { name: true, addressLine1: true, city: true, state: true, pinCode: true },
        },
      },
    }),
  ]);
  return {
    test: toCard(row),
    concerns,
    more: more.map(toCard),
    lab: lab
      ? {
          name: lab.name,
          slug: lab.slug,
          collectionFeePaise: lab.labCollectionFeePaise,
          homeAreas: lab.labCollectionPincodes.length,
          branch: lab.branches[0] ?? null,
        }
      : null,
  };
}

/** Tests by id for the cart (any lab; the cart shows mixed-lab problems). */
export async function getLabTestsByIds(db: PrismaClient, ids: string[]) {
  if (!ids.length) return [];
  const rows = await db.labTest.findMany({ where: { id: { in: ids.slice(0, 30) }, ...LIVE_TEST_WHERE }, select: cardSelect });
  return rows.map(toCard);
}

/* ---------------- Lab portal ---------------- */

export async function getLabPortal(db: PrismaClient, userId: string) {
  const lab = await requireLabStaff(db, userId);
  const [tests, windows, concerns] = await Promise.all([
    db.labTest.findMany({ where: { clinicId: lab.id }, orderBy: [{ isActive: "desc" }, { kind: "desc" }, { sortOrder: "asc" }, { name: "asc" }] }),
    db.labCollectionWindow.findMany({ where: { clinicId: lab.id }, orderBy: [{ mode: "asc" }, { weekday: "asc" }, { startMin: "asc" }] }),
    db.healthConcern.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);
  return {
    lab: {
      id: lab.id,
      name: lab.name,
      slug: lab.slug,
      role: lab.role,
      collectionPincodes: lab.labCollectionPincodes,
      collectionFeePaise: lab.labCollectionFeePaise,
      noticeHours: lab.labNoticeHours,
    },
    tests: tests.map((t) => ({
      id: t.id,
      slug: t.slug,
      kind: t.kind,
      name: t.name,
      description: t.description,
      includes: t.includes,
      pricePaise: t.pricePaise,
      preparation: t.preparation,
      turnaroundHours: t.turnaroundHours,
      sampleType: t.sampleType,
      homeCollection: t.homeCollection,
      concernIds: t.concernIds,
      audience: t.audience,
      reviewIncluded: t.reviewIncluded,
      isActive: t.isActive,
      sortOrder: t.sortOrder,
    })),
    windows: windows.map((w) => ({
      id: w.id,
      mode: w.mode,
      weekday: w.weekday,
      startMin: w.startMin,
      endMin: w.endMin,
      capacity: w.capacity,
      isActive: w.isActive,
    })),
    concerns,
  };
}

export async function saveLabTest(db: PrismaClient, userId: string, id: string | null, raw: unknown) {
  const lab = await requireLabStaff(db, userId, "settings:manage");
  const input = parseOrFail(labTestSchema, raw);
  if (input.concernIds.length) {
    const n = await db.healthConcern.count({ where: { id: { in: input.concernIds } } });
    if (n !== input.concernIds.length) fail("VALIDATION_ERROR", "Pick health concerns from the list.");
  }
  const dup = await db.labTest.findFirst({ where: { clinicId: lab.id, name: input.name, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
  if (dup) fail("DUPLICATE_TEST", "You already have a test with this name.", 409);
  const data = {
    kind: input.kind,
    name: input.name,
    description: input.description,
    includes: input.kind === "PACKAGE" ? input.includes : [],
    pricePaise: input.pricePaise,
    preparation: input.preparation,
    turnaroundHours: input.turnaroundHours,
    sampleType: input.sampleType,
    homeCollection: input.homeCollection,
    concernIds: input.concernIds,
    audience: input.kind === "PACKAGE" ? (input.audience ?? null) : null,
    reviewIncluded: input.kind === "PACKAGE" ? input.reviewIncluded : false,
    isActive: input.isActive,
    sortOrder: input.sortOrder,
  };
  let row;
  if (id) {
    const existing = await db.labTest.findUnique({ where: { id }, select: { clinicId: true } });
    if (!existing) fail("NOT_FOUND", "Test not found.", 404);
    if (existing.clinicId !== lab.id) fail("FORBIDDEN", "This test belongs to another lab.", 403);
    row = await db.labTest.update({ where: { id }, data });
  } else {
    let slug = labTestSlug(input.name, lab.slug);
    if (await db.labTest.findUnique({ where: { slug }, select: { id: true } })) {
      slug = `${slug.slice(0, 100)}-${Math.random().toString(36).slice(2, 7)}`;
    }
    row = await db.labTest.create({ data: { ...data, clinicId: lab.id, slug } });
  }
  await db.auditLog.create({
    data: { actorId: userId, action: id ? "lab_test.updated" : "lab_test.created", entityType: "lab_test", entityId: row.id, metadata: { pricePaise: row.pricePaise, isActive: row.isActive } },
  });
  return { id: row.id, slug: row.slug };
}

export async function updateLabSettings(db: PrismaClient, userId: string, raw: unknown) {
  const lab = await requireLabStaff(db, userId, "settings:manage");
  const input = parseOrFail(labSettingsSchema, raw);
  await db.clinic.update({
    where: { id: lab.id },
    data: {
      labCollectionPincodes: cleanPincodes(input.collectionPincodes),
      labCollectionFeePaise: input.collectionFeePaise,
      labNoticeHours: input.noticeHours,
    },
  });
  await db.auditLog.create({
    data: { actorId: userId, action: "lab.settings_updated", entityType: "clinic", entityId: lab.id, metadata: { pincodes: input.collectionPincodes.length, feePaise: input.collectionFeePaise } },
  });
  return getLabPortal(db, userId);
}

export async function replaceLabWindows(db: PrismaClient, userId: string, raw: unknown) {
  const lab = await requireLabStaff(db, userId, "settings:manage");
  const input = parseOrFail(labWindowsSchema, raw);
  // Bookings keep their own slot times; the window id on them is only a capacity key.
  await db.$transaction(async (tx) => {
    const existing = await tx.labCollectionWindow.findMany({ where: { clinicId: lab.id } });
    const key = (w: { mode: string; weekday: number; startMin: number; endMin: number }) => `${w.mode}:${w.weekday}:${w.startMin}:${w.endMin}`;
    const wanted = new Map(input.windows.map((w) => [key(w), w]));
    for (const e of existing) {
      const w = wanted.get(key(e));
      if (w) {
        await tx.labCollectionWindow.update({ where: { id: e.id }, data: { capacity: w.capacity, isActive: w.isActive } });
        wanted.delete(key(e));
      } else {
        await tx.labCollectionWindow.update({ where: { id: e.id }, data: { isActive: false } });
      }
    }
    for (const w of wanted.values()) {
      await tx.labCollectionWindow.create({ data: { ...w, clinicId: lab.id } });
    }
  });
  return getLabPortal(db, userId);
}

/* ---------------- Admin ---------------- */

export async function listLabsAdmin(db: PrismaClient) {
  const clinics = await db.clinic.findMany({
    where: { isSandbox: false },
    select: {
      id: true,
      name: true,
      slug: true,
      isLab: true,
      facilityType: true,
      verificationStatus: true,
      labCollectionPincodes: true,
      labCollectionFeePaise: true,
      branches: { where: { isPrimary: true }, select: { city: true }, take: 1 },
      _count: { select: { labTests: { where: { isActive: true } }, labBookings: true } },
    },
    orderBy: [{ isLab: "desc" }, { name: "asc" }],
    take: 500,
  });
  return clinics.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    isLab: c.isLab,
    facilityType: c.facilityType,
    verificationStatus: c.verificationStatus,
    city: c.branches[0]?.city ?? null,
    homeAreas: c.labCollectionPincodes.length,
    collectionFeePaise: c.labCollectionFeePaise,
    activeTests: c._count.labTests,
    bookings: c._count.labBookings,
  }));
}

export async function setClinicLab(db: PrismaClient, adminId: string, clinicId: string, isLab: boolean) {
  const clinic = await db.clinic.findUnique({ where: { id: clinicId }, select: { id: true, isSandbox: true } });
  if (!clinic) fail("NOT_FOUND", "Clinic not found.", 404);
  if (clinic.isSandbox && isLab) fail("SANDBOX_CLINIC", "A sandbox clinic can't be a partner lab.", 409);
  await db.clinic.update({ where: { id: clinicId }, data: { isLab } });
  await db.auditLog.create({ data: { actorId: adminId, action: isLab ? "lab.enabled" : "lab.disabled", entityType: "clinic", entityId: clinicId } });
  return { id: clinicId, isLab };
}

/* ---------------- Health checkups ---------------- */

/** Display order for checkup audiences. */
export const CHECKUP_AUDIENCE_ORDER = ["everyone", "women", "men", "seniors", "children", "diabetes", "heart"] as const;

/** Group packages by audience in display order; packages with none count as "everyone". */
export function groupByAudience<T extends { audience: string | null }>(items: T[]): Array<{ audience: string; items: T[] }> {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const key = it.audience && (CHECKUP_AUDIENCE_ORDER as readonly string[]).includes(it.audience) ? it.audience : "everyone";
    map.set(key, [...(map.get(key) ?? []), it]);
  }
  return CHECKUP_AUDIENCE_ORDER.filter((a) => map.has(a)).map((a) => ({ audience: a, items: map.get(a)! }));
}

/** Public /health-checkups: live packages, grouped by who they are for. */
export async function listHealthCheckups(db: PrismaClient, opts: { audience?: string | null } = {}) {
  const config = await getLabsConfig(db);
  if (!config.labsEnabled) return { enabled: false, groups: [] as Array<{ audience: string; items: LabTestCard[] }>, counts: {} as Record<string, number>, total: 0 };
  const rows = await db.labTest.findMany({
    where: { ...LIVE_TEST_WHERE, kind: "PACKAGE" },
    select: cardSelect,
    orderBy: [{ sortOrder: "asc" }, { pricePaise: "asc" }, { name: "asc" }],
    take: 300,
  });
  const all = groupByAudience(rows.map(toCard));
  const counts = Object.fromEntries(all.map((g) => [g.audience, g.items.length]));
  const groups = opts.audience ? all.filter((g) => g.audience === opts.audience) : all;
  return { enabled: true, groups, counts, total: rows.length };
}

/** Names of booked packages that include a doctor's review of the results. */
export async function packagesWithDoctorReview(db: PrismaClient, labTestIds: Array<string | null>): Promise<string[]> {
  const ids = [...new Set(labTestIds.filter((x): x is string => Boolean(x)))];
  if (!ids.length) return [];
  const rows = await db.labTest.findMany({
    where: { id: { in: ids }, kind: "PACKAGE", reviewIncluded: true },
    select: { name: true },
  });
  return rows.map((r) => r.name);
}
