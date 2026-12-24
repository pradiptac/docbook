import type { PrismaClient } from "@docbook/database";
import { formatIstDate } from "../utils/date-format";
import { dateOnly, istDateString } from "./dates";
import { listPatientPrograms } from "./programs";
import { listVaccinePlans } from "./vaccines";

/**
 * "What's due" for everyone in the family on one card: readings a programme
 * is waiting for, vaccines, medicines running low and today's doses. (The
 * patient home already lists follow-ups and upcoming visits.) Each item links
 * to where it is done.
 */

export type DueKind = "program" | "vaccine" | "low_stock" | "doses";
export type DueItem = {
  kind: DueKind;
  title: string;
  detail: string;
  href: string;
  urgent: boolean;
};
export type FamilyDue = {
  key: string;
  name: string;
  isSelf: boolean;
  items: DueItem[];
};

export async function familyDue(
  db: PrismaClient,
  userId: string,
  now = new Date(),
): Promise<FamilyDue[]> {
  const today = istDateString(now);
  const [user, members, programs, vaccines, reminders, todayLogs] =
    await Promise.all([
      db.user.findUnique({ where: { id: userId }, select: { name: true } }),
      db.patientFamilyMember.findMany({
        where: { patientProfile: { userId } },
        orderBy: { createdAt: "asc" },
        select: { id: true, fullName: true },
      }),
      listPatientPrograms(db, userId, now),
      listVaccinePlans(db, userId, now),
      db.medicineReminder.findMany({
        where: {
          userId,
          active: true,
          startDate: { lte: dateOnly(today) },
          OR: [{ endDate: null }, { endDate: { gte: dateOnly(today) } }],
        },
        select: {
          id: true,
          familyMemberId: true,
          medicineName: true,
          times: true,
          pillsLeft: true,
          refillAtPills: true,
        },
      }),
      db.medicineDoseLog.findMany({
        where: { reminder: { userId }, date: dateOnly(today) },
        select: { reminderId: true },
      }),
    ]);

  const people: FamilyDue[] = [
    { key: "self", name: user?.name ?? "You", isSelf: true, items: [] },
    ...members.map((m) => ({
      key: m.id,
      name: m.fullName,
      isSelf: false,
      items: [] as DueItem[],
    })),
  ];
  const of = (memberId: string | null | undefined) =>
    people.find((p) => p.key === (memberId ?? "self")) ?? people[0]!;

  for (const p of programs) {
    if (!p.due) continue;
    of(p.familyMemberId).items.push({
      kind: "program",
      title: `Log ${p.logs}`,
      detail: `${p.label} · ${p.lastLoggedAt ? `last ${formatIstDate(p.lastLoggedAt)}` : "no reading yet"}`,
      href: "/patient/programs",
      urgent: p.status === "not_logging",
    });
  }
  for (const s of vaccines.subjects) {
    const due = s.items.filter(
      (i) => i.state === "overdue" || i.state === "due",
    );
    if (!due.length) continue;
    const overdue = due.filter((i) => i.state === "overdue").length;
    of(s.key).items.push({
      kind: "vaccine",
      title:
        due.length === 1
          ? `${due[0]!.label} vaccine due`
          : `${due.length} vaccines due`,
      detail: overdue
        ? `${overdue} overdue`
        : `Due from ${formatIstDate(`${due[0]!.dueOn}T06:00:00Z`)}`,
      href: "/patient/vaccines",
      urgent: overdue > 0,
    });
  }
  const loggedToday = new Map<string, number>();
  for (const l of todayLogs)
    loggedToday.set(l.reminderId, (loggedToday.get(l.reminderId) ?? 0) + 1);
  const dosesLeft = new Map<string, number>();
  for (const r of reminders) {
    if (r.pillsLeft != null && r.pillsLeft <= r.refillAtPills) {
      of(r.familyMemberId).items.push({
        kind: "low_stock",
        title: `${r.medicineName} running low`,
        detail: `${r.pillsLeft} left`,
        href: "/patient/medicines",
        urgent: r.pillsLeft <= 2,
      });
    }
    const left = Math.max(0, r.times.length - (loggedToday.get(r.id) ?? 0));
    const k = r.familyMemberId ?? "self";
    dosesLeft.set(k, (dosesLeft.get(k) ?? 0) + left);
  }
  for (const [k, n] of dosesLeft) {
    if (!n) continue;
    of(k === "self" ? null : k).items.push({
      kind: "doses",
      title: `${n} dose${n === 1 ? "" : "s"} to take today`,
      detail: "Tap each one when taken",
      href: "/patient/medicines",
      urgent: false,
    });
  }
  for (const p of people)
    p.items.sort((a, b) => Number(b.urgent) - Number(a.urgent));
  return people.filter((p) => p.items.length);
}
