import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { listLabCatalogue } from "../labs/catalogue";
import { LAB_TESTS } from "../engagement/lab-values";
import { BLOOD, CHOLESTEROL, SUGAR } from "./data/blood";
import { HORMONES, THYROID, VITAMINS } from "./data/hormones";
import { KIDNEY, LIVER, MINERALS } from "./data/organs";
import { HEART, IMMUNE, INFECTION, URINE } from "./data/other";
import { TEST_GUIDE_GROUPS, type TestGuideEntry, type TestGuideGroup, type TestGuideRange } from "./types";

/**
 * The lab test guide on /test-guide. The texts ship with the code; an admin's
 * edit, a hidden page, an added test or a doctor's review is a row on top.
 */
export const BUILT_IN_TESTS: readonly TestGuideEntry[] = [
  ...BLOOD,
  ...SUGAR,
  ...CHOLESTEROL,
  ...LIVER,
  ...KIDNEY,
  ...MINERALS,
  ...THYROID,
  ...VITAMINS,
  ...HORMONES,
  ...HEART,
  ...INFECTION,
  ...IMMUNE,
  ...URINE,
];
const BUILT_IN = new Map(BUILT_IN_TESTS.map((e) => [e.slug, e]));
const GROUP_ORDER = Object.keys(TEST_GUIDE_GROUPS);

const bad = (message: string) => new AuthorizationError("VALIDATION_ERROR", message, 400);
const notFound = () => new AuthorizationError("TEST_NOT_FOUND", "We can't find this test.", 404);

/** Changes whenever the text a doctor approved changes. Key order does not matter. */
export function testGuideHash(e: TestGuideEntry): string {
  const keys = (Object.keys(e) as (keyof TestGuideEntry)[]).filter((k) => e[k] !== undefined).sort();
  const text = JSON.stringify(keys.map((k) => [k, k === "ranges" ? e.ranges.map((r) => [r.who, r.value]) : e[k]]));
  return createHash("sha256").update(text).digest("hex").slice(0, 32);
}

export type TestGuideReview = { doctor: string; slug: string; reviewedAt: string };
type Row = TestGuideEntry & {
  hidden: boolean;
  builtIn: boolean;
  edited: boolean;
  updatedAt: Date | null;
  review: TestGuideReview | null;
  reviewOutdated: boolean;
};

const EDIT_INCLUDE = { reviewerDoctor: { select: { displayName: true, slug: true, verificationStatus: true } } } as const;
type Edit = Prisma.TestGuideEditGetPayload<{ include: typeof EDIT_INCLUDE }>;

function merge(builtIn: TestGuideEntry | undefined, edit: Edit | undefined): Row | null {
  const entry = (edit?.data as unknown as TestGuideEntry | null | undefined) ?? builtIn;
  if (!entry) return null;
  const signed =
    edit?.reviewerDoctor && edit.reviewedAt && edit.reviewerDoctor.verificationStatus === "APPROVED" ? edit.reviewerDoctor : null;
  const current = Boolean(signed) && edit!.reviewedHash === testGuideHash(entry);
  return {
    ...entry,
    hidden: edit?.hidden ?? false,
    builtIn: Boolean(builtIn),
    edited: Boolean(edit?.data && builtIn),
    updatedAt: edit?.updatedAt ?? null,
    review:
      signed && current
        ? { doctor: signed.displayName ?? "DoctorX doctor", slug: signed.slug, reviewedAt: edit!.reviewedAt!.toISOString() }
        : null,
    reviewOutdated: Boolean(signed) && !current,
  };
}

async function loadAll(db: PrismaClient): Promise<Row[]> {
  const edits = new Map((await db.testGuideEdit.findMany({ include: EDIT_INCLUDE })).map((e) => [e.slug, e]));
  const slugs = [...BUILT_IN.keys(), ...[...edits.keys()].filter((s) => !BUILT_IN.has(s))];
  const rows = slugs.map((s) => merge(BUILT_IN.get(s), edits.get(s))).filter((r): r is Row => r !== null);
  return rows.sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
}

async function loadOne(db: PrismaClient, slug: string): Promise<Row | null> {
  const edit = await db.testGuideEdit.findUnique({ where: { slug }, include: EDIT_INCLUDE });
  return merge(BUILT_IN.get(slug), edit ?? undefined);
}

export type TestGuideCard = {
  slug: string;
  name: string;
  aka: string[];
  group: TestGuideGroup;
  groupLabel: string;
  sample: string;
  measures: string;
  reviewed: boolean;
};

const card = (r: Row): TestGuideCard => ({
  slug: r.slug,
  name: r.name,
  aka: r.aka,
  group: r.group,
  groupLabel: TEST_GUIDE_GROUPS[r.group],
  sample: r.sample,
  measures: r.measures,
  reviewed: Boolean(r.review),
});

/** Every test visitors can read, by topic. */
export async function listTestGuide(
  db: PrismaClient,
): Promise<{ tests: TestGuideCard[]; groups: { key: TestGuideGroup; label: string; count: number }[] }> {
  const tests = (await loadAll(db)).filter((r) => !r.hidden).map(card);
  const groups = (Object.keys(TEST_GUIDE_GROUPS) as TestGuideGroup[])
    .map((key) => ({ key, label: TEST_GUIDE_GROUPS[key], count: tests.filter((t) => t.group === key).length }))
    .filter((g) => g.count > 0);
  return { tests, groups };
}

export type TestGuidePage = TestGuideEntry & {
  groupLabel: string;
  review: TestGuideReview | null;
  specialityInfo: { slug: string; name: string } | null;
  /** What to search for on /lab-tests; null when no partner lab offers this test. */
  bookingSearch: string | null;
  /** Patients can save this result and see its trend. */
  trackable: boolean;
  related: TestGuideCard[];
  updatedAt: string | null;
};

/** The first of the test's names that a partner lab uses. */
async function findBookingSearch(db: PrismaClient, e: TestGuideEntry): Promise<string | null> {
  if (e.hospitalOnly) return null;
  const terms = [e.name.replace(/\s*\(.*\)\s*$/, ""), ...e.aka.filter((a) => a.length > 2).slice(0, 4)];
  const found = await Promise.all(terms.map((q) => listLabCatalogue(db, { q, limit: 1 })));
  return terms.find((_, i) => found[i]!.total > 0) ?? null;
}

/** Which guide page explains each result patients can track. */
export async function testGuideByTrackKey(db: PrismaClient): Promise<Record<string, string>> {
  return Object.fromEntries((await loadAll(db)).filter((r) => r.trackKey && !r.hidden).map((r) => [r.trackKey!, r.slug]));
}

/** One test page. */
export async function getTestGuidePage(db: PrismaClient, slug: string): Promise<TestGuidePage> {
  const row = await loadOne(db, slug);
  if (!row || row.hidden) throw notFound();
  const [speciality, all, bookingSearch] = await Promise.all([
    db.speciality.findFirst({ where: { slug: row.speciality, isActive: true }, select: { slug: true, name: true } }),
    listTestGuide(db),
    findBookingSearch(db, row),
  ]);
  const { hidden: _h, builtIn: _b, edited: _e, reviewOutdated: _o, updatedAt, ...entry } = row;
  return {
    ...entry,
    groupLabel: TEST_GUIDE_GROUPS[row.group],
    specialityInfo: speciality,
    bookingSearch,
    trackable: Boolean(row.trackKey && row.trackKey in LAB_TESTS),
    related: all.tests.filter((t) => t.group === row.group && t.slug !== slug).slice(0, 6),
    updatedAt: updatedAt?.toISOString() ?? null,
  };
}

/** Reviewed pages only: pages no doctor has checked are kept out of search engines. */
export async function listTestGuideForSitemap(db: PrismaClient): Promise<{ slug: string; updatedAt: Date | null }[]> {
  return (await loadAll(db)).filter((r) => !r.hidden && r.review).map((r) => ({ slug: r.slug, updatedAt: r.updatedAt }));
}

export type AdminTestGuideRow = TestGuideEntry & {
  groupLabel: string;
  hidden: boolean;
  builtIn: boolean;
  edited: boolean;
  review: TestGuideReview | null;
  reviewOutdated: boolean;
  updatedAt: string | null;
};

const adminRow = (r: Row): AdminTestGuideRow => ({
  ...r,
  groupLabel: TEST_GUIDE_GROUPS[r.group],
  updatedAt: r.updatedAt?.toISOString() ?? null,
});

export async function listAdminTestGuide(db: PrismaClient): Promise<AdminTestGuideRow[]> {
  return (await loadAll(db)).map(adminRow);
}

function text(v: unknown, label: string, max: number, required = true): string {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  if (!s && required) throw bad(`Fill in "${label}".`);
  if (s.length > max) throw bad(`"${label}" can have at most ${max} letters.`);
  return s;
}

function lines(v: unknown, label: string, max: number, required = true): string[] {
  const list = (Array.isArray(v) ? v : []).map((x) => text(x, label, 300, false)).filter(Boolean);
  if (!list.length && required) throw bad(`Add at least one line under "${label}".`);
  if (list.length > max) throw bad(`"${label}" can have at most ${max} lines.`);
  return list;
}

export function testGuideSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

async function parseEntry(db: PrismaClient, slug: string, raw: Record<string, unknown>): Promise<TestGuideEntry> {
  const group = String(raw.group ?? "") as TestGuideGroup;
  if (!Object.hasOwn(TEST_GUIDE_GROUPS, group)) throw bad("Choose a topic.");
  const speciality = text(raw.speciality, "Doctor to ask", 120);
  if (!(await db.speciality.findFirst({ where: { slug: speciality, isActive: true }, select: { id: true } })))
    throw bad("Choose the kind of doctor to ask.");
  const ranges: TestGuideRange[] = (Array.isArray(raw.ranges) ? raw.ranges : [])
    .map((r: { who?: unknown; value?: unknown }) => ({
      who: text(r?.who, "Who the range is for", 80, false),
      value: text(r?.value, "Usual range", 120, false),
    }))
    .filter((r) => r.who || r.value);
  if (!ranges.length) throw bad("Add at least one usual range.");
  if (ranges.length > 12) throw bad("Add at most 12 ranges.");
  if (ranges.some((r) => !r.who || !r.value)) throw bad("Each range needs both who it is for and the value.");
  const sources = lines(raw.sources, "Sources", 6);
  for (const s of sources) {
    if (!URL.canParse(s) || new URL(s).protocol !== "https:") throw bad("Each source must be a web address that starts with https://.");
  }
  const trackKey = text(raw.trackKey, "Result to track", 40, false);
  if (trackKey && !Object.hasOwn(LAB_TESTS, trackKey)) throw bad("Choose a result patients can track, or leave it empty.");
  return {
    slug,
    name: text(raw.name, "Name", 120),
    aka: lines(raw.aka, "Other names", 12, false),
    group,
    sample: text(raw.sample, "Sample", 60),
    prepare: text(raw.prepare, "How to prepare", 600),
    measures: text(raw.measures, "What it measures", 600),
    why: lines(raw.why, "Why it is done", 8),
    ranges,
    high: lines(raw.high, "High or positive result", 8),
    low: lines(raw.low, "Low or negative result", 8),
    ...(raw.yesNo === true ? { yesNo: true } : {}),
    ...(raw.hospitalOnly === true ? { hospitalOnly: true } : {}),
    seeDoctor: text(raw.seeDoctor, "When to see a doctor", 600),
    speciality,
    ...(trackKey ? { trackKey } : {}),
    sources,
  };
}

const audit = (db: PrismaClient, actorId: string, action: string, slug: string, metadata: Prisma.InputJsonObject = {}) =>
  db.auditLog.create({ data: { actorId, action, entityType: "test_guide", entityId: slug, metadata } });

/** Adds a test. Its address comes from the name and does not change later. */
export async function createTestGuideEntry(db: PrismaClient, adminId: string, raw: Record<string, unknown>): Promise<AdminTestGuideRow> {
  const slug = testGuideSlug(text(raw.name, "Name", 120));
  if (!slug) throw bad("The name needs English letters or numbers, because the page address is made from it.");
  const entry = await parseEntry(db, slug, raw);
  const taken = new AuthorizationError("TEST_EXISTS", "There is already a test with this name. Edit that one, or use another name.", 409);
  if (BUILT_IN.has(slug)) throw taken;
  try {
    await db.testGuideEdit.create({ data: { slug, data: entry as unknown as Prisma.InputJsonObject, updatedById: adminId } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw taken;
    throw e;
  }
  await audit(db, adminId, "test_guide.added", slug);
  return adminRow((await loadOne(db, slug))!);
}

/** Saves the whole text of a test. Changed text needs a new doctor's review. */
export async function updateTestGuideEntry(
  db: PrismaClient,
  adminId: string,
  slug: string,
  raw: Record<string, unknown>,
): Promise<AdminTestGuideRow> {
  const row = await loadOne(db, slug);
  if (!row) throw notFound();
  const entry = await parseEntry(db, slug, raw);
  const builtIn = BUILT_IN.get(slug);
  const same = builtIn && testGuideHash(builtIn) === testGuideHash(entry);
  const data = same ? Prisma.DbNull : (entry as unknown as Prisma.InputJsonObject);
  await db.testGuideEdit.upsert({ where: { slug }, create: { slug, data, updatedById: adminId }, update: { data, updatedById: adminId } });
  await audit(db, adminId, "test_guide.edited", slug);
  return adminRow((await loadOne(db, slug))!);
}

/** Show or hide, go back to the built-in text, or record (or remove) a doctor's review. */
export async function setTestGuideState(
  db: PrismaClient,
  adminId: string,
  slug: string,
  raw: { hidden?: unknown; restore?: unknown; reviewerDoctorId?: unknown },
  now = new Date(),
): Promise<AdminTestGuideRow> {
  const row = await loadOne(db, slug);
  if (!row) throw notFound();
  const data: Prisma.TestGuideEditUncheckedUpdateInput = { updatedById: adminId };
  if (typeof raw.hidden === "boolean") data.hidden = raw.hidden;
  if (raw.restore === true) {
    if (!BUILT_IN.has(slug)) throw bad("This test was added by an admin, so there is no built-in text to go back to.");
    data.data = Prisma.DbNull;
  }
  if (raw.reviewerDoctorId === null) Object.assign(data, { reviewerDoctorId: null, reviewedAt: null, reviewedHash: null });
  else if (raw.reviewerDoctorId !== undefined) {
    const doctor = await db.doctorProfile.findFirst({
      where: { id: String(raw.reviewerDoctorId), verificationStatus: "APPROVED", isDemo: false },
      select: { id: true },
    });
    if (!doctor) throw bad("Choose a verified doctor.");
    const entry = raw.restore === true ? BUILT_IN.get(slug)! : pickEntry(row);
    Object.assign(data, { reviewerDoctorId: doctor.id, reviewedAt: now, reviewedHash: testGuideHash(entry) });
  }
  await db.testGuideEdit.upsert({ where: { slug }, create: { ...(data as Prisma.TestGuideEditUncheckedCreateInput), slug }, update: data });
  await audit(db, adminId, "test_guide.changed", slug, {
    fields: (["hidden", "restore", "reviewerDoctorId"] as const).filter((k) => raw[k] !== undefined),
  });
  return adminRow((await loadOne(db, slug))!);
}

function pickEntry(row: Row): TestGuideEntry {
  const { hidden: _h, builtIn: _b, edited: _e, updatedAt: _u, review: _r, reviewOutdated: _o, ...entry } = row;
  return entry;
}

/** Deletes a test an admin added. Built-in tests can only be hidden. */
export async function deleteTestGuideEntry(db: PrismaClient, adminId: string, slug: string): Promise<{ ok: true }> {
  if (BUILT_IN.has(slug)) throw bad("Built-in tests can't be deleted. Hide it instead.");
  const { count } = await db.testGuideEdit.deleteMany({ where: { slug } });
  if (!count) throw notFound();
  await audit(db, adminId, "test_guide.deleted", slug);
  return { ok: true };
}
