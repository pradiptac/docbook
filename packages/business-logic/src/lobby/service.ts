import { createHash } from "node:crypto";
import type { AppointmentStatus, PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { todayIstDateString } from "../appointments/queue";
import { istWallToUtc, parseIsoDate } from "../appointments/time";
import { activeBreak } from "../engagement/breaks";

const LOBBY_STATUSES: AppointmentStatus[] = [
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "COMPLETED",
  "NO_SHOW",
];

function istDayBounds(date: string) {
  const { year, month, day } = parseIsoDate(date);
  const start = istWallToUtc(year, month, day, 0);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start, end };
}

/** Public, PII-stripped day queue for a clinic branch lobby display. */
export async function getPublicBranchLobby(
  db: PrismaClient,
  clinicSlug: string,
  branchSlug: string,
  date?: string,
) {
  const clinic = await db.clinic.findUnique({
    where: { slug: clinicSlug },
    select: {
      id: true,
      name: true,
      slug: true,
      verificationStatus: true,
      branches: {
        where: { slug: branchSlug, isActive: true },
        select: { id: true, name: true, slug: true, city: true, state: true },
      },
    },
  });
  const branch = clinic?.branches[0];
  if (!clinic || !branch || clinic.verificationStatus !== "APPROVED") {
    throw new AuthorizationError("NOT_FOUND", "Lobby not found.", 404);
  }

  // A public screen shows only today (yesterday too, for a screen left open
  // past midnight); other days would expose the branch's booking history.
  const today = todayIstDateString();
  const yesterday = new Date(Date.parse(`${today}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  const day = date === yesterday ? yesterday : today;
  const { start, end } = istDayBounds(day);

  const rows = await db.appointment.findMany({
    where: {
      clinicBranchId: branch.id,
      startsAt: { gte: start, lt: end },
      status: { in: LOBBY_STATUSES },
    },
    include: {
      doctor: { select: { id: true, displayName: true, slug: true, breakStartedAt: true, breakUntil: true, breakReason: true } },
    },
    orderBy: [{ tokenNumber: "asc" }, { startsAt: "asc" }],
  });

  return {
    clinic: { name: clinic.name, slug: clinic.slug },
    branch: {
      name: branch.name,
      slug: branch.slug,
      city: branch.city,
      state: branch.state,
    },
    date: day,
    // Doctors on a short break right now: the lobby shows a calm "back around" note.
    breaks: [...new Map(rows.map((r) => [r.doctor.id, r.doctor])).values()].flatMap((d) => {
      const b = activeBreak(d);
      return b ? [{ doctorName: d.displayName ?? d.slug, until: b.until }] : [];
    }),
    results: rows.map((r) => ({
      // A stable list key that isn't the appointment id.
      id: createHash("sha256").update(`lobby:${r.id}`).digest("hex").slice(0, 16),
      status: r.status,
      source: r.source,
      tokenNumber: r.tokenNumber,
      startsAt: r.startsAt.toISOString(),
      doctorName: r.doctor.displayName ?? r.doctor.slug,
    })),
  };
}
