import type { PrismaClient } from "@docbook/database";
import { labFlag, LAB_TESTS, type LabTestKey } from "./lab-values";
import { listPatientPrograms } from "./programs";
import { listVaccinePlans } from "./vaccines";

/**
 * A simple score per family member for how up to date their care is:
 * a yearly checkup, vaccines, programme readings, recent lab results and
 * readings, and medicine stock. Checks that don't apply to someone (no
 * programme, no children's vaccines) are left out of their score.
 * It measures upkeep, not health, and never diagnoses.
 */

export type ScoreCheck = {
  key: "checkup" | "vaccines" | "programme" | "labs" | "readings" | "medicines";
  label: string;
  weight: number;
  /** 0, 0.5 or 1 of the weight earned. */
  earned: number;
  detail: string;
  /** What to do next, when not fully earned. */
  tip: string | null;
  href: string;
};

export type PersonScore = {
  key: string;
  name: string;
  isSelf: boolean;
  score: number;
  band: "good" | "fair" | "low";
  checks: ScoreCheck[];
};

const DAY = 86_400_000;

/** Pure: score from the checks that apply. */
export function scoreOf(
  checks: Pick<ScoreCheck, "weight" | "earned">[],
): number {
  const total = checks.reduce((s, c) => s + c.weight, 0);
  if (!total) return 0;
  return Math.round(
    (checks.reduce((s, c) => s + c.weight * c.earned, 0) / total) * 100,
  );
}

export function bandOf(score: number): PersonScore["band"] {
  return score >= 80 ? "good" : score >= 50 ? "fair" : "low";
}

export async function familyHealthScore(
  db: PrismaClient,
  userId: string,
  now = new Date(),
): Promise<PersonScore[]> {
  const yearAgo = new Date(now.getTime() - 365 * DAY);
  const monthAgo = new Date(now.getTime() - 30 * DAY);
  const [user, members, visits, labs, readings, reminders, programs, vaccines] =
    await Promise.all([
      db.user.findUnique({ where: { id: userId }, select: { name: true } }),
      db.patientFamilyMember.findMany({
        where: { patientProfile: { userId } },
        orderBy: { createdAt: "asc" },
        select: { id: true, fullName: true, relationship: true },
      }),
      db.appointment.findMany({
        where: {
          patientUserId: userId,
          status: "COMPLETED",
          startsAt: { gte: yearAgo, lte: now },
        },
        select: { familyMemberId: true, startsAt: true },
        orderBy: { startsAt: "desc" },
      }),
      db.labValue.findMany({
        where: { ownerUserId: userId, takenOn: { gte: yearAgo } },
        select: {
          familyMemberId: true,
          test: true,
          value: true,
          takenOn: true,
        },
        orderBy: { takenOn: "desc" },
      }),
      db.vitalReading.findMany({
        where: { ownerUserId: userId, takenAt: { gte: monthAgo } },
        select: { familyMemberId: true },
      }),
      db.medicineReminder.findMany({
        where: { userId, active: true },
        select: {
          familyMemberId: true,
          medicineName: true,
          pillsLeft: true,
          refillAtPills: true,
        },
      }),
      listPatientPrograms(db, userId, now).catch(() => []),
      listVaccinePlans(db, userId, now).catch(() => ({
        subjects: [] as Array<{ key: string; items: Array<{ state: string }> }>,
      })),
    ]);

  const selfMember = members.find((m) => m.relationship === "SELF");
  const keyOf = (memberId: string | null | undefined) =>
    !memberId || memberId === selfMember?.id ? "self" : memberId;
  const people = [
    { key: "self", name: user?.name ?? "You", isSelf: true },
    ...members
      .filter((m) => m.relationship !== "SELF")
      .map((m) => ({ key: m.id, name: m.fullName, isSelf: false })),
  ];

  return people.map((p) => {
    const mine = <T extends { familyMemberId: string | null }>(rows: T[]) =>
      rows.filter((r) => keyOf(r.familyMemberId) === p.key);
    const checks: ScoreCheck[] = [];

    const lastVisit = mine(visits)[0];
    checks.push({
      key: "checkup",
      label: "Doctor visit this year",
      weight: 30,
      earned: lastVisit ? 1 : 0,
      detail: lastVisit
        ? "Seen a doctor in the last 12 months"
        : "No visit in the last 12 months",
      tip: lastVisit ? null : "Book a yearly checkup",
      href: lastVisit ? "/patient/appointments" : "/search",
    });

    const subject = vaccines.subjects.find((s) => s.key === p.key);
    if (subject) {
      const overdue = subject.items.filter((i) => i.state === "overdue").length;
      const due = subject.items.filter((i) => i.state === "due").length;
      checks.push({
        key: "vaccines",
        label: "Vaccines",
        weight: 20,
        earned: overdue ? 0 : due ? 0.5 : 1,
        detail: overdue
          ? `${overdue} overdue`
          : due
            ? `${due} due now`
            : "Up to date",
        tip:
          overdue || due ? "Book the due vaccines and mark them given" : null,
        href: "/patient/vaccines",
      });
    }

    const progs = programs.filter((g) => keyOf(g.familyMemberId) === p.key);
    if (progs.length) {
      const lagging = progs.filter((g) => g.status === "not_logging").length;
      checks.push({
        key: "programme",
        label: "Programme readings",
        weight: 15,
        earned: lagging === 0 ? 1 : lagging < progs.length ? 0.5 : 0,
        detail: lagging
          ? `${lagging} programme${lagging === 1 ? "" : "s"} waiting for readings`
          : "Readings on time",
        tip: lagging ? "Log the readings your doctor asked for" : null,
        href: "/patient/programs",
      });
    }

    const myLabs = mine(labs);
    const latest = new Map<string, { test: LabTestKey; value: number }>();
    for (const l of myLabs)
      if (!latest.has(l.test) && l.test in LAB_TESTS)
        latest.set(l.test, { test: l.test as LabTestKey, value: l.value });
    const out = [...latest.values()].filter(
      (l) => labFlag(l.test, l.value) !== "normal",
    );
    checks.push({
      key: "labs",
      label: "Lab results",
      weight: 15,
      earned: !latest.size ? 0 : out.length ? 0.5 : 1,
      detail: !latest.size
        ? "No lab result in the last 12 months"
        : out.length
          ? `${out.map((l) => LAB_TESTS[l.test].label).join(", ")} outside the usual range`
          : `${latest.size} recent result${latest.size === 1 ? "" : "s"} in the usual range`,
      tip: !latest.size
        ? "Upload your latest report and read the values in"
        : out.length
          ? "Talk to your doctor about the flagged results"
          : null,
      href: "/patient/health",
    });

    const logged = mine(readings).length;
    checks.push({
      key: "readings",
      label: "Readings this month",
      weight: 10,
      earned: logged ? 1 : 0,
      detail: logged
        ? `${logged} reading${logged === 1 ? "" : "s"} in the last 30 days`
        : "No BP, sugar or weight logged this month",
      tip: logged ? null : "Log a BP, sugar or weight reading",
      href: "/patient/health",
    });

    const meds = mine(reminders);
    if (meds.length) {
      const low = meds.filter(
        (r) => r.pillsLeft != null && r.pillsLeft <= r.refillAtPills,
      );
      checks.push({
        key: "medicines",
        label: "Medicine stock",
        weight: 10,
        earned: low.length ? 0 : 1,
        detail: low.length
          ? `${low.map((r) => r.medicineName).join(", ")} running low`
          : "Enough stock",
        tip: low.length ? "Refill before it runs out" : null,
        href: "/patient/medicines",
      });
    }

    const score = scoreOf(checks);
    return { ...p, score, band: bandOf(score), checks };
  });
}
