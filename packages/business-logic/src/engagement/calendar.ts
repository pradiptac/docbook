import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { appLink } from "./whatsapp";

/** Plan E1: "Add to calendar" for a booked visit, as an iCalendar (.ics) file. */

const CALENDAR_STATUSES = [
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CHECKED_IN",
] as const;

/** Escape text for an iCalendar value (RFC 5545 §3.3.11). */
export function icsEscape(v: string): string {
  return v
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** UTC stamp like 20261225T043000Z. */
export function icsStamp(d: Date): string {
  return d
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/** Fold long lines at 75 octets with CRLF + space, keeping UTF-8 characters whole. */
export function icsFold(line: string): string {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = Buffer.byteLength(ch);
    if (bytes + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export type CalendarVisit = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  doctorName: string;
  patientName: string;
  video: boolean;
  placeName: string | null;
  address: string | null;
  mapsUrl: string | null;
  tokenNumber: number | null;
};

/** Build the .ics text for one visit. Pure, so it is easy to test. */
export function buildVisitIcs(v: CalendarVisit, now = new Date()): string {
  const summary = `Visit with ${v.doctorName}${v.video ? " (video)" : ""}`;
  const location = v.video
    ? "Video consult: join from the visit page"
    : [v.placeName, v.address].filter(Boolean).join(", ");
  const desc = [
    `For: ${v.patientName}`,
    v.tokenNumber ? `Token: ${v.tokenNumber}` : null,
    v.mapsUrl ? `Directions: ${v.mapsUrl}` : null,
    `Visit details: ${appLink(`/patient/visit/${v.id}`)}`,
    "Please reach 10 minutes early.",
  ]
    .filter(Boolean)
    .join("\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Docbook//Visits//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:visit-${v.id}@docbook`,
    `DTSTAMP:${icsStamp(now)}`,
    `DTSTART:${icsStamp(v.startsAt)}`,
    `DTEND:${icsStamp(v.endsAt > v.startsAt ? v.endsAt : new Date(v.startsAt.getTime() + 15 * 60_000))}`,
    `SUMMARY:${icsEscape(summary)}`,
    location ? `LOCATION:${icsEscape(location)}` : null,
    `DESCRIPTION:${icsEscape(desc)}`,
    `URL:${appLink(`/patient/visit/${v.id}`)}`,
    "STATUS:CONFIRMED",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT2H",
    `DESCRIPTION:${icsEscape(summary)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter((l): l is string => l !== null);
  return lines.map(icsFold).join("\r\n") + "\r\n";
}

/** The visit's patient (or the doctor) downloads the calendar file for an upcoming visit. */
export async function visitCalendarFile(
  db: PrismaClient,
  userId: string,
  appointmentId: string,
  now = new Date(),
) {
  const a = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: {
      id: true,
      startsAt: true,
      endsAt: true,
      status: true,
      modality: true,
      tokenNumber: true,
      patientUserId: true,
      patient: { select: { name: true } },
      familyMember: { select: { fullName: true } },
      doctor: {
        select: {
          userId: true,
          displayName: true,
          user: { select: { name: true } },
        },
      },
      practiceLocation: {
        select: {
          name: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          pinCode: true,
          googleMapsUrl: true,
          latitude: true,
          longitude: true,
        },
      },
      clinicBranch: {
        select: {
          name: true,
          addressLine1: true,
          addressLine2: true,
          city: true,
          pinCode: true,
          googleMapsUrl: true,
          latitude: true,
          longitude: true,
          clinic: { select: { name: true } },
        },
      },
    },
  });
  if (!a || (a.patientUserId !== userId && a.doctor.userId !== userId))
    throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  if (
    !(CALENDAR_STATUSES as readonly string[]).includes(a.status) ||
    a.endsAt < now
  )
    throw new AuthorizationError(
      "NOT_UPCOMING",
      "Only upcoming visits can go in your calendar.",
      409,
    );
  const place = a.clinicBranch ?? a.practiceLocation;
  const placeName = a.clinicBranch
    ? a.clinicBranch.clinic.name === a.clinicBranch.name
      ? a.clinicBranch.name
      : `${a.clinicBranch.clinic.name}, ${a.clinicBranch.name}`
    : (a.practiceLocation?.name ?? null);
  const ics = buildVisitIcs(
    {
      id: a.id,
      startsAt: a.startsAt,
      endsAt: a.endsAt,
      doctorName: a.doctor.displayName?.trim() || a.doctor.user.name,
      patientName: a.familyMember?.fullName ?? a.patient.name,
      video: a.modality === "TELEMEDICINE",
      placeName,
      address: place
        ? [place.addressLine1, place.addressLine2, place.city, place.pinCode]
            .filter((x) => x && String(x).trim())
            .join(", ")
        : null,
      mapsUrl: place
        ? place.googleMapsUrl ||
          (place.latitude != null && place.longitude != null
            ? `https://www.google.com/maps/dir/?api=1&destination=${place.latitude},${place.longitude}`
            : null)
        : null,
      tokenNumber: a.tokenNumber,
    },
    now,
  );
  return {
    ics,
    fileName: `visit-${a.startsAt.toISOString().slice(0, 10)}.ics`,
  };
}
