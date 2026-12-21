import { Prisma, type PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getEmailProvider, type EmailProvider } from "../notifications/provider";
import { channelEnabled, notifyUser } from "./inbox";
import { istMinuteOfDay } from "./dates";
import { doctorStrength, scoreProfile, type StrengthItem } from "./insights";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Score below which doctors and clinic owners get the weekly "finish your profile" nudge. */
export const PROFILE_NUDGE_BELOW = 80;

type ClinicStrengthInput = {
  logoObjectKey: string | null;
  description: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  verificationStatus: string;
  branchesWithAddress: number;
  activeDoctors: number;
  doctorsWithHours: number;
  unrepliedReviews: number;
};

/** The clinic's profile checklist (pure). */
export function clinicStrengthItems(c: ClinicStrengthInput): StrengthItem[] {
  return [
    { key: "logo", label: "Add your clinic logo", done: Boolean(c.logoObjectKey), weight: 15, href: "/clinic/settings?section=profile" },
    {
      key: "description",
      label: "Describe your clinic (2–3 lines)",
      done: (c.description?.trim().length ?? 0) >= 80,
      weight: 15,
      href: "/register/clinic",
    },
    {
      key: "contact",
      label: "Add a contact phone or email",
      done: Boolean(c.contactPhone?.trim() || c.contactEmail?.trim()),
      weight: 10,
      href: "/register/clinic",
    },
    { key: "branch", label: "Add a branch with its address", done: c.branchesWithAddress > 0, weight: 15, href: "/register/clinic" },
    { key: "doctors", label: "Link at least one doctor", done: c.activeDoctors > 0, weight: 15, href: "/clinic/associations" },
    { key: "hours", label: "Set doctor timings at your clinic", done: c.doctorsWithHours > 0, weight: 10, href: "/clinic/associations" },
    { key: "verified", label: "Get your clinic verified", done: c.verificationStatus === "APPROVED", weight: 10, href: "/register/clinic" },
    { key: "replies", label: "Reply to your reviews", done: c.unrepliedReviews === 0, weight: 10, href: "/clinic/reviews" },
  ];
}

/** Profile strength for one clinic: score 0–100 and the checklist. */
export async function clinicStrength(db: PrismaClient, clinicId: string) {
  const [c, branchesWithAddress, activeDoctors, doctorsWithHours, unrepliedReviews] = await Promise.all([
    db.clinic.findUnique({
      where: { id: clinicId },
      select: { logoObjectKey: true, description: true, contactPhone: true, contactEmail: true, verificationStatus: true },
    }),
    db.clinicBranch.count({ where: { clinicId, isActive: true, addressLine1: { not: "" }, pinCode: { not: "" } } }),
    db.clinicDoctorAssociation.count({ where: { clinicId, status: "ACTIVE" } }),
    db.clinicDoctorAssociation.count({
      where: {
        clinicId,
        status: "ACTIVE",
        schedules: { some: { isActive: true, weeklyAvailability: { not: Prisma.AnyNull } } },
      },
    }),
    db.clinicReview.count({ where: { clinicId, replyText: null, hidden: false } }),
  ]);
  if (!c) throw new AuthorizationError("CLINIC_NOT_FOUND", "Clinic not found.", 404);
  const items = clinicStrengthItems({ ...c, branchesWithAddress, activeDoctors, doctorsWithHours, unrepliedReviews });
  return { score: scoreProfile(items), items };
}

/** Missing items, heaviest first (what the portal card and the nudge show). */
export function topMissing(items: StrengthItem[], n = 3): StrengthItem[] {
  return items
    .filter((i) => !i.done)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, n);
}

/** Thursday 10:00–13:00 IST. */
export function isProfileNudgeWindow(now: Date): boolean {
  const ist = new Date(now.getTime() + 5.5 * HOUR);
  const minute = istMinuteOfDay(now);
  return ist.getUTCDay() === 4 && minute >= 10 * 60 && minute < 13 * 60;
}

/** True when a nudge is due: not opted out of digests and none in the last 6 days. */
export function profileNudgeDue(
  pref: { digestEmail: boolean; lastProfileNudgeAt: Date | null } | null,
  now: Date,
): boolean {
  if (pref && !pref.digestEmail) return false;
  if (pref?.lastProfileNudgeAt && now.getTime() - pref.lastProfileNudgeAt.getTime() < 6 * DAY) return false;
  return true;
}

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.BETTER_AUTH_URL || "").replace(/\/$/, "");
}

export function profileNudgeText(name: string, score: number, missing: StrengthItem[], homeHref: string): string {
  return [
    `Hello ${name},`,
    "",
    `Your profile is ${score}% complete. Complete profiles get more bookings, because patients can see who you are before they book.`,
    "",
    "What's missing:",
    ...missing.map((m) => `- ${m.label}: ${appUrl()}${m.href}`),
    "",
    `Open your dashboard: ${appUrl()}${homeHref}`,
  ].join("\n");
}

/**
 * Weekly "finish your profile" nudge, Thursday 10 am–1 pm IST, to approved
 * non-demo doctors and clinic owners whose profile is below 80%.
 */
export async function sendProfileNudges(db: PrismaClient, now = new Date(), email: EmailProvider = getEmailProvider()) {
  if (!isProfileNudgeWindow(now)) return { profileNudges: 0 };
  let sent = 0;

  const mark = (userId: string) =>
    db.notificationPreference.upsert({
      where: { userId },
      create: { userId, lastProfileNudgeAt: now },
      update: { lastProfileNudgeAt: now },
    });

  const send = async (
    userId: string,
    to: string | null,
    name: string,
    s: { score: number; items: StrengthItem[] },
    homeHref: string,
  ) => {
    const missing = topMissing(s.items);
    await notifyUser(
      db,
      {
        userId,
        kind: "summary",
        title: `Your profile is ${s.score}% complete`,
        body: missing.length ? `Next: ${missing.map((m) => m.label.toLowerCase()).join(", ")}` : "A few details are still missing",
        href: homeHref,
      },
      { now, push: false },
    );
    if (to && (await channelEnabled(db, userId, "email", now))) {
      await email
        .send({ to, subject: `Your profile is ${s.score}% complete`, text: profileNudgeText(name, s.score, missing, homeHref) })
        .catch(() => null);
    }
    await mark(userId);
    sent += 1;
  };

  const doctors = await db.doctorProfile.findMany({
    where: { verificationStatus: "APPROVED", isDemo: false },
    select: { id: true, userId: true, displayName: true, user: { select: { email: true, name: true } } },
    take: 2000,
  });
  for (const d of doctors) {
    const pref = await db.notificationPreference.findUnique({ where: { userId: d.userId } });
    if (!profileNudgeDue(pref, now)) continue;
    const s = await doctorStrength(db, d.id);
    if (s.score >= PROFILE_NUDGE_BELOW) continue;
    await send(d.userId, d.user.email, d.displayName?.trim() || d.user.name, s, "/doctor");
  }

  const owners = await db.clinicMembership.findMany({
    where: { role: "OWNER", clinic: { verificationStatus: "APPROVED", isDemo: false, isSandbox: false } },
    select: { userId: true, clinicId: true, user: { select: { email: true, name: true } } },
    take: 2000,
  });
  for (const o of owners) {
    // Re-read: a doctor who also owns a clinic may have been nudged above.
    const pref = await db.notificationPreference.findUnique({ where: { userId: o.userId } });
    if (!profileNudgeDue(pref, now)) continue;
    const s = await clinicStrength(db, o.clinicId);
    if (s.score >= PROFILE_NUDGE_BELOW) continue;
    await send(o.userId, o.user.email, o.user.name, s, "/clinic");
  }
  return { profileNudges: sent };
}
