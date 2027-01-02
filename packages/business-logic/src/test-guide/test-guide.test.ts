import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma as db } from "@docbook/database";
import {
  BUILT_IN_TESTS,
  createTestGuideEntry,
  deleteTestGuideEntry,
  getTestGuidePage,
  listTestGuide,
  setTestGuideState,
  updateTestGuideEntry,
} from "./service";
import { TEST_GUIDE_SLUGS, testGuideExists } from "./slugs";
import { LAB_TESTS } from "../engagement/lab-values";

const run = `tg${Date.now()}`;
const name = `Zeta test ${run}`;
const slug = `zeta-test-${run}`;
const input = { ...BUILT_IN_TESTS[0]!, name, trackKey: "" };
let admin = "";
let doctor = "";

beforeAll(async () => {
  const mk = (n: string) => db.user.create({ data: { id: `${run}-${n}`, name: n, email: `${run}-${n}@example.com` } });
  admin = (await mk("admin")).id;
  const u = await mk("doc");
  doctor = (await db.doctorProfile.create({ data: { userId: u.id, slug: `${run}-doc`, displayName: "Dr Review", verificationStatus: "APPROVED" } })).id;
});

afterAll(async () => {
  await db.testGuideEdit.deleteMany({ where: { updatedById: admin } });
  await db.auditLog.deleteMany({ where: { actorId: admin } });
  await db.doctorProfile.deleteMany({ where: { id: doctor } });
  await db.user.deleteMany({ where: { id: { startsWith: run } } });
});

describe("built-in texts", () => {
  it("are complete, use known keys and match the slug list", async () => {
    expect([...TEST_GUIDE_SLUGS].sort()).toEqual(BUILT_IN_TESTS.map((t) => t.slug).sort());
    const specialities = new Set((await db.speciality.findMany({ select: { slug: true } })).map((s) => s.slug));
    for (const t of BUILT_IN_TESTS) {
      expect(t.ranges.length && t.why.length && t.high.length && t.low.length && t.sources.length, t.slug).toBeTruthy();
      expect(specialities.has(t.speciality), `${t.slug}: ${t.speciality}`).toBe(true);
      if (t.trackKey) expect(LAB_TESTS, t.slug).toHaveProperty(t.trackKey);
      for (const s of t.sources) expect(s).toMatch(/^https:\/\/medlineplus\.gov\//);
    }
  });
});

describe("admin changes", () => {
  it("adds a test, and refuses a second with the same name or a built-in name", async () => {
    const row = await createTestGuideEntry(db, admin, input);
    expect(row).toMatchObject({ slug, builtIn: false, review: null });
    expect(await testGuideExists(db, slug)).toBe(true);
    expect((await listTestGuide(db)).tests.some((t) => t.slug === slug)).toBe(true);
    await expect(createTestGuideEntry(db, admin, input)).rejects.toMatchObject({ status: 409 });
    await expect(createTestGuideEntry(db, admin, { ...input, name: "ESR" })).rejects.toMatchObject({ status: 409 });
  });

  it("refuses missing ranges and unsafe sources", async () => {
    await expect(updateTestGuideEntry(db, admin, slug, { ...input, ranges: [] })).rejects.toMatchObject({ status: 400 });
    await expect(updateTestGuideEntry(db, admin, slug, { ...input, sources: ["javascript:alert(1)"] })).rejects.toMatchObject({ status: 400 });
  });

  it("ends a doctor's review when the text changes", async () => {
    await setTestGuideState(db, admin, slug, { reviewerDoctorId: doctor });
    expect((await getTestGuidePage(db, slug)).review?.doctor).toBe("Dr Review");
    await updateTestGuideEntry(db, admin, slug, input);
    expect((await getTestGuidePage(db, slug)).review).not.toBeNull();
    const changed = await updateTestGuideEntry(db, admin, slug, { ...input, seeDoctor: "Changed." });
    expect(changed).toMatchObject({ review: null, reviewOutdated: true });
    expect((await getTestGuidePage(db, slug)).review).toBeNull();
  });

  it("hides, then deletes an added test, but never deletes a built-in one", async () => {
    await setTestGuideState(db, admin, slug, { hidden: true });
    expect(await testGuideExists(db, slug)).toBe(false);
    await expect(getTestGuidePage(db, slug)).rejects.toMatchObject({ status: 404 });
    await expect(deleteTestGuideEntry(db, admin, "esr")).rejects.toMatchObject({ status: 400 });
    await deleteTestGuideEntry(db, admin, slug);
    await expect(getTestGuidePage(db, slug)).rejects.toMatchObject({ status: 404 });
  });
});
