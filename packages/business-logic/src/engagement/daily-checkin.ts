import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { assertCaregiver, CAREGIVER_RELATIONS } from "./caregivers";
import { dayLabel, daysBetween, exAddDays, exIstDay } from "./exercises";
import { notifyUser } from "./inbox";

/**
 * Plan M1: a daily "I'm okay" tap for an older person. If it hasn't come by
 * the time they chose, they get a gentle reminder; half an hour later their
 * caregivers (Plan D2 links the parent agreed to) get a calm note with a link
 * to call. Saying "not feeling well" tells the family straight away.
 */

/** Minutes after the due time before family are told. */
export const CHECKIN_GRACE = 30;
/** Nothing is sent before 5 am or after 9 pm India time. */
const QUIET_FROM = 21 * 60;
const QUIET_UNTIL = 5 * 60;

export const CHECKIN_FEELINGS = [
  "tired",
  "dizzy",
  "pain",
  "fever",
  "breathless",
  "chest",
  "low",
  "sleep",
  "fall",
] as const;
export type CheckinFeeling = (typeof CHECKIN_FEELINGS)[number];

/** English words for notes to family and the doctor's brief. */
export const FEELING_LABEL: Record<CheckinFeeling, string> = {
  tired: "tired",
  dizzy: "dizzy",
  pain: "in pain",
  fever: "feverish",
  breathless: "short of breath",
  chest: "chest discomfort",
  low: "low or sad",
  sleep: "slept badly",
  fall: "had a fall",
};

/** Feelings that need help now rather than a call later. */
export const URGENT_FEELINGS: CheckinFeeling[] = ["breathless", "chest"];

/** Due times offered: 6:00 am to 12:00 pm every half hour. */
export const CHECKIN_DUE_CHOICES = Array.from(
  { length: 13 },
  (_, i) => 360 + i * 30,
);

/** Pure: 600 → "10:00 am". */
export function clockLabel(minute: number): string {
  const h = Math.floor(minute / 60) % 24;
  const m = minute % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

export const istMinuteOf = (d: Date) => {
  const t = new Date(d.getTime() + 330 * 60_000);
  return t.getUTCHours() * 60 + t.getUTCMinutes();
};

export const personFirstName = (n: string | null | undefined) =>
  (n ?? "").trim().split(/\s+/)[0] || "Your family member";
const firstName = personFirstName;

export type CheckinState = "done" | "off" | "waiting" | "due" | "late";

/** Pure: where today's check-in stands. */
export function checkinState(
  setup: { active: boolean; dueMinute: number } | null,
  doneToday: boolean,
  nowMinute: number,
): CheckinState {
  if (doneToday) return "done";
  if (!setup?.active) return "off";
  if (nowMinute < setup.dueMinute) return "waiting";
  if (nowMinute < setup.dueMinute + CHECKIN_GRACE) return "due";
  return "late";
}

/** Pure: days in a row checked in, ending today (or yesterday while today is still open). */
export function checkinStreak(days: string[], today: string): number {
  const set = new Set(days);
  let d = set.has(today) ? today : exAddDays(today, -1);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = exAddDays(d, -1);
  }
  return n;
}

/** Pure: Monday of the week (India date) a day falls in. */
export function checkinWeekStart(day: string): string {
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return exAddDays(day, -((dow + 6) % 7));
}

/**
 * Pure: whole weeks (Monday to Sunday, already over) with at least six
 * check-ins. Each earns care points once.
 */
export function goodCheckinWeeks(days: string[], today: string): string[] {
  const byWeek = new Map<string, number>();
  for (const d of days) {
    const w = checkinWeekStart(d);
    byWeek.set(w, (byWeek.get(w) ?? 0) + 1);
  }
  return [...byWeek.entries()]
    .filter(([w, n]) => n >= 6 && exAddDays(w, 6) < today)
    .map(([w]) => w)
    .sort();
}

type DayRow = {
  day: string;
  status: string;
  feelings: string[];
  note: string | null;
  byUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

const feelingsOf = (raw: string[]) =>
  raw.filter((f): f is CheckinFeeling =>
    (CHECKIN_FEELINGS as readonly string[]).includes(f),
  );

/** Active caregivers of a person, with names and how they are related. */
export async function careHelpersOf(db: PrismaClient, userId: string) {
  const links = await db.caregiverLink.findMany({
    where: { patientUserId: userId, status: "ACTIVE" },
    select: { id: true, caregiverUserId: true, relation: true },
  });
  const users = await db.user.findMany({
    where: { id: { in: links.map((l) => l.caregiverUserId) } },
    select: { id: true, name: true },
  });
  const names = new Map(users.map((u) => [u.id, u.name]));
  return links.map((l) => ({
    linkId: l.id,
    userId: l.caregiverUserId,
    name: names.get(l.caregiverUserId) ?? "Family",
    relation:
      CAREGIVER_RELATIONS[l.relation as keyof typeof CAREGIVER_RELATIONS] ??
      l.relation,
  }));
}

/** Everything a check-in screen shows, for the person or one of their helpers. */
async function checkinView(
  db: PrismaClient,
  userId: string,
  viewerUserId: string,
  now: Date,
) {
  const today = exIstDay(now);
  const nowMinute = istMinuteOf(now);
  const [setup, rows, helpers, person] = await Promise.all([
    db.dailyCheckin.findUnique({ where: { userId } }),
    db.dailyCheckinDay.findMany({
      where: { userId, day: { gte: exAddDays(today, -59) } },
      orderBy: { day: "asc" },
    }) as Promise<DayRow[]>,
    careHelpersOf(db, userId),
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
  ]);
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const todayRow = byDay.get(today) ?? null;
  const since = setup ? exIstDay(setup.createdAt) : today;
  const names = new Map<string, string>([
    [userId, person?.name ?? ""],
    ...helpers.map((h) => [h.userId, h.name] as [string, string]),
  ]);
  const days30 = Array.from({ length: 30 }, (_, i) => {
    const day = exAddDays(today, i - 29);
    const r = byDay.get(day);
    return {
      day,
      label: dayLabel(day),
      state: r
        ? r.status === "unwell"
          ? "unwell"
          : "ok"
        : day === today
          ? "open"
          : day < since || !setup
            ? "off"
            : "missed",
    } as {
      day: string;
      label: string;
      state: "ok" | "unwell" | "open" | "missed" | "off";
    };
  });
  const counted = days30.filter((d) => d.state !== "off" && d.state !== "open");
  const unwell = rows
    .filter((r) => r.status === "unwell" && r.day >= exAddDays(today, -13))
    .reverse()
    .slice(0, 5)
    .map((r) => ({
      day: r.day,
      dayLabel: dayLabel(r.day),
      feelings: feelingsOf(r.feelings),
      note: r.note,
    }));
  return {
    name: person?.name ?? "",
    today,
    todayLabel: dayLabel(today),
    setup: setup
      ? {
          active: setup.active,
          dueMinute: setup.dueMinute,
          dueLabel: clockLabel(setup.dueMinute),
          alertLabel: clockLabel(setup.dueMinute + CHECKIN_GRACE),
          sinceLabel: dayLabel(since),
          setByHelper: setup.setByUserId !== userId,
        }
      : null,
    state: checkinState(setup, !!todayRow, nowMinute),
    todayCheckin: todayRow
      ? {
          status: todayRow.status as "ok" | "unwell",
          feelings: feelingsOf(todayRow.feelings),
          note: todayRow.note,
          timeLabel: clockLabel(istMinuteOf(todayRow.updatedAt)),
          byName:
            todayRow.byUserId === userId
              ? null
              : (names.get(todayRow.byUserId) ?? "A family member"),
          byMe: todayRow.byUserId === viewerUserId,
        }
      : null,
    streak: checkinStreak(
      rows.map((r) => r.day),
      today,
    ),
    days30,
    checked30: counted.filter((d) => d.state === "ok" || d.state === "unwell")
      .length,
    of30: counted.length,
    unwell,
    helpers: helpers.map((h) => ({ name: h.name, relation: h.relation })),
    dueChoices: CHECKIN_DUE_CHOICES.map((m) => ({
      value: m,
      label: clockLabel(m),
    })),
    feelings: [...CHECKIN_FEELINGS],
    urgent: URGENT_FEELINGS,
  };
}

export type CheckinView = Awaited<ReturnType<typeof checkinView>>;

export async function myCheckin(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  return checkinView(db, userId, userId, now);
}

export async function caringCheckin(
  db: PrismaClient,
  caregiverUserId: string,
  linkId: string,
  now = new Date(),
) {
  const { patient } = await assertCaregiver(db, caregiverUserId, linkId);
  return checkinView(db, patient.id, caregiverUserId, now);
}

function readSettings(input: { active?: unknown; dueMinute?: unknown }) {
  const out: { active?: boolean; dueMinute?: number } = {};
  if (input.active !== undefined) out.active = input.active === true;
  if (input.dueMinute !== undefined) {
    const m = Number(input.dueMinute);
    if (!CHECKIN_DUE_CHOICES.includes(m))
      throw new AuthorizationError(
        "VALIDATION_ERROR",
        "Pick a time between 6:00 am and 12:00 pm.",
        400,
      );
    out.dueMinute = m;
  }
  return out;
}

async function saveSettings(
  db: PrismaClient,
  userId: string,
  byUserId: string,
  input: { active?: unknown; dueMinute?: unknown },
) {
  const s = readSettings(input);
  return db.dailyCheckin.upsert({
    where: { userId },
    create: {
      userId,
      dueMinute: s.dueMinute ?? 600,
      active: s.active ?? true,
      setByUserId: byUserId,
    },
    update: { ...s, setByUserId: byUserId },
  });
}

/** `{ active?, dueMinute? }`: the person turns their own check-in on or off, or moves the time. */
export async function setMyCheckin(
  db: PrismaClient,
  userId: string,
  input: { active?: unknown; dueMinute?: unknown },
  now = new Date(),
) {
  await saveSettings(db, userId, userId, input);
  return checkinView(db, userId, userId, now);
}

/** A caregiver turns it on for the person they help (the person is told and can turn it off). */
export async function setCaringCheckin(
  db: PrismaClient,
  caregiverUserId: string,
  linkId: string,
  input: { active?: unknown; dueMinute?: unknown },
  now = new Date(),
) {
  const { patient } = await assertCaregiver(db, caregiverUserId, linkId);
  const before = await db.dailyCheckin.findUnique({
    where: { userId: patient.id },
  });
  const saved = await saveSettings(db, patient.id, caregiverUserId, input);
  const helper = await db.user.findUnique({
    where: { id: caregiverUserId },
    select: { name: true },
  });
  const turnedOn = saved.active && !before?.active;
  const moved =
    saved.active && before?.active && before.dueMinute !== saved.dueMinute;
  if (turnedOn || moved)
    await notifyUser(
      db,
      {
        userId: patient.id,
        kind: "reminder",
        title: turnedOn
          ? `${firstName(helper?.name)} set up a daily check-in for you`
          : `Your daily check-in is now at ${clockLabel(saved.dueMinute)}`,
        body: `Each morning, tap "I'm okay" by ${clockLabel(saved.dueMinute)} so your family know you are well. You can change or turn this off any time.`,
        href: "/patient/check-in",
      },
      { now, push: true },
    ).catch(() => null);
  return checkinView(db, patient.id, caregiverUserId, now);
}

/** Pure: check and tidy a check-in. */
export function readCheckin(input: {
  status?: unknown;
  feelings?: unknown;
  note?: unknown;
}) {
  const status = input.status === "unwell" ? "unwell" : "ok";
  const feelings =
    status === "unwell" && Array.isArray(input.feelings)
      ? [...new Set(feelingsOf(input.feelings.map(String)))]
      : [];
  const note =
    status === "unwell"
      ? String(input.note ?? "")
          .trim()
          .slice(0, 300) || null
      : null;
  return { status, feelings, note } as const;
}

async function saveCheckin(
  db: PrismaClient,
  userId: string,
  byUserId: string,
  input: { status?: unknown; feelings?: unknown; note?: unknown },
  now: Date,
) {
  const today = exIstDay(now);
  const c = readCheckin(input);
  const prev = await db.dailyCheckinDay.findUnique({
    where: { userId_day: { userId, day: today } },
  });
  await db.dailyCheckinDay.upsert({
    where: { userId_day: { userId, day: today } },
    create: { userId, day: today, byUserId, ...c, feelings: [...c.feelings] },
    update: { byUserId, ...c, feelings: [...c.feelings] },
  });
  const helpers = (await careHelpersOf(db, userId)).filter(
    (h) => h.userId !== byUserId,
  );
  if (!helpers.length) return;
  const person = await db.user.findUnique({
    where: { id: userId },
    select: { name: true },
  });
  const who = firstName(person?.name);
  const time = clockLabel(istMinuteOf(now));
  // Unwell: tell the family once a day, straight away.
  if (c.status === "unwell") {
    const claimed = await db.patientMoment.createMany({
      data: [{ userId, key: `ciu:${today}`, notifiedAt: now }],
      skipDuplicates: true,
    });
    if (claimed.count) {
      const words = c.feelings.map((f) => FEELING_LABEL[f]);
      const urgent = c.feelings.some((f) => URGENT_FEELINGS.includes(f));
      for (const h of helpers)
        await notifyUser(
          db,
          {
            userId: h.userId,
            kind: "health",
            title: `${who} is not feeling well today`,
            body: [
              words.length ? `${who} said: ${words.join(", ")}.` : null,
              c.note ? `"${c.note}"` : null,
              urgent
                ? "This may need help now. Please call them, or 108 for an ambulance."
                : "A call today may help.",
            ]
              .filter(Boolean)
              .join(" "),
            href: `/patient/caring/${h.linkId}`,
          },
          { now, push: true },
        ).catch(() => null);
    }
    return;
  }
  // Fine, after the family were told it hadn't come: put their minds at rest.
  if (!prev) {
    const alerted = await db.patientMoment.findFirst({
      where: { userId, key: `cia:${today}` },
      select: { id: true },
    });
    if (alerted)
      for (const h of helpers)
        await notifyUser(
          db,
          {
            userId: h.userId,
            kind: "reminder",
            title: `${who} checked in: all okay`,
            body: `${who} tapped "I'm okay" at ${time}.`,
            href: `/patient/caring/${h.linkId}`,
          },
          { now, push: true },
        ).catch(() => null);
  }
}

/** `{ status: "ok" | "unwell", feelings?, note? }` from the person themself. */
export async function dailyCheckIn(
  db: PrismaClient,
  userId: string,
  input: { status?: unknown; feelings?: unknown; note?: unknown },
  now = new Date(),
) {
  await saveCheckin(db, userId, userId, input, now);
  return checkinView(db, userId, userId, now);
}

/** A caregiver who is with the person checks in for them. */
export async function checkInForParent(
  db: PrismaClient,
  caregiverUserId: string,
  linkId: string,
  input: { status?: unknown; feelings?: unknown; note?: unknown },
  now = new Date(),
) {
  const { patient } = await assertCaregiver(db, caregiverUserId, linkId);
  await saveCheckin(db, patient.id, caregiverUserId, input, now);
  return checkinView(db, patient.id, caregiverUserId, now);
}

/** Small card for the home screens. */
export async function checkinCard(
  db: PrismaClient,
  userId: string,
  now = new Date(),
) {
  const setup = await db.dailyCheckin.findUnique({ where: { userId } });
  if (!setup?.active) return null;
  const today = exIstDay(now);
  const row = await db.dailyCheckinDay.findUnique({
    where: { userId_day: { userId, day: today } },
    select: { status: true, updatedAt: true },
  });
  const days = await db.dailyCheckinDay.findMany({
    where: { userId, day: { gte: exAddDays(today, -60) } },
    select: { day: true },
  });
  return {
    state: checkinState(setup, !!row, istMinuteOf(now)),
    dueLabel: clockLabel(setup.dueMinute),
    status: (row?.status ?? null) as "ok" | "unwell" | null,
    timeLabel: row ? clockLabel(istMinuteOf(row.updatedAt)) : null,
    streak: checkinStreak(
      days.map((d) => d.day),
      today,
    ),
  };
}

/**
 * Sweep step: at the due time a gentle reminder to the person; half an hour
 * later a calm note to each caregiver. Each at most once a day, never at night,
 * and not on the day it was turned on after the due time.
 */
export async function sendCheckinNudges(db: PrismaClient, now = new Date()) {
  const minute = istMinuteOf(now);
  if (minute >= QUIET_FROM || minute < QUIET_UNTIL)
    return { checkinReminders: 0, checkinAlerts: 0 };
  const today = exIstDay(now);
  const setups = await db.dailyCheckin.findMany({
    where: { active: true, dueMinute: { lte: minute } },
    take: 2000,
  });
  if (!setups.length) return { checkinReminders: 0, checkinAlerts: 0 };
  const done = new Set(
    (
      await db.dailyCheckinDay.findMany({
        where: { day: today, userId: { in: setups.map((s) => s.userId) } },
        select: { userId: true },
      })
    ).map((r) => r.userId),
  );
  let reminders = 0;
  let alerts = 0;
  for (const s of setups) {
    if (done.has(s.userId)) continue;
    // Turned on today after the due time: start tomorrow.
    const setOn = exIstDay(s.createdAt);
    if (setOn === today && istMinuteOf(s.createdAt) > s.dueMinute) continue;
    const claim = async (key: string) =>
      (
        await db.patientMoment.createMany({
          data: [{ userId: s.userId, key, notifiedAt: now }],
          skipDuplicates: true,
        })
      ).count > 0;
    if (minute < s.dueMinute + CHECKIN_GRACE) {
      if (!(await claim(`cir:${today}`))) continue;
      await notifyUser(
        db,
        {
          userId: s.userId,
          kind: "reminder",
          title: "Time for your daily check-in",
          body: 'Tap "I\'m okay" so your family know you are well.',
          href: "/patient/check-in",
        },
        { now, push: true },
      ).catch(() => null);
      reminders++;
      continue;
    }
    if (!(await claim(`cia:${today}`))) continue;
    const helpers = await careHelpersOf(db, s.userId);
    if (!helpers.length) continue;
    const person = await db.user.findUnique({
      where: { id: s.userId },
      select: { name: true },
    });
    const who = firstName(person?.name);
    for (const h of helpers)
      await notifyUser(
        db,
        {
          userId: h.userId,
          kind: "reminder",
          title: `${who} hasn't checked in yet today`,
          body: `The daily check-in was due at ${clockLabel(s.dueMinute)}. A quick call may help.`,
          href: `/patient/caring/${h.linkId}`,
        },
        { now, push: true },
      ).catch(() => null);
    alerts++;
  }
  return { checkinReminders: reminders, checkinAlerts: alerts };
}

/** Care point rows: each Monday-to-Sunday week with at least six check-ins. */
export async function checkinEarnings(
  db: PrismaClient,
  userId: string,
  since: Date,
  now = new Date(),
): Promise<{ reason: "checkin"; refId: string; at: Date }[]> {
  const rows = await db.dailyCheckinDay.findMany({
    where: { userId, day: { gte: exIstDay(since) } },
    select: { day: true },
  });
  const today = exIstDay(now);
  return goodCheckinWeeks(
    rows.map((r) => r.day),
    today,
  ).map((w) => ({
    reason: "checkin" as const,
    refId: `ci:${w}`,
    at: new Date(`${exAddDays(w, 6)}T12:00:00+05:30`),
  }));
}

/** Pre-visit brief: how the daily check-ins went in the two weeks before the visit. */
export async function checkinsForVisit(
  db: PrismaClient,
  appt: {
    patientUserId: string;
    familyMemberId: string | null;
    startsAt: Date;
  },
): Promise<{ tone: "info" | "warn" | "good"; text: string }[]> {
  if (appt.familyMemberId) return [];
  const setup = await db.dailyCheckin.findUnique({
    where: { userId: appt.patientUserId },
  });
  if (!setup) return [];
  const end = exIstDay(appt.startsAt);
  const from = exAddDays(end, -14);
  const started = exIstDay(setup.createdAt);
  const first = started > from ? started : from;
  const span = daysBetween(first, end);
  if (span < 3) return [];
  const rows = await db.dailyCheckinDay.findMany({
    where: { userId: appt.patientUserId, day: { gte: first, lt: end } },
    select: { day: true, status: true, feelings: true },
  });
  const unwell = rows.filter((r) => r.status === "unwell");
  const counts = new Map<string, number>();
  for (const r of unwell)
    for (const f of feelingsOf(r.feelings))
      counts.set(f, (counts.get(f) ?? 0) + 1);
  const words = [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(
      ([f, n]) =>
        `${FEELING_LABEL[f as CheckinFeeling]}${n > 1 ? ` ×${n}` : ""}`,
    );
  const missed = span - rows.length;
  const text = [
    `Daily check-ins: ${rows.length} of ${span} days`,
    unwell.length
      ? `said not well on ${unwell.length} day${unwell.length > 1 ? "s" : ""}${words.length ? ` (${words.join(", ")})` : ""}`
      : "felt okay every day",
  ].join("; ");
  return [
    {
      tone: unwell.length >= 2 || missed >= 4 ? "warn" : "good",
      text,
    },
  ];
}
