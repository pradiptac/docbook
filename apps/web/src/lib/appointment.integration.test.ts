import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import {
  AuthorizationError,
  cancelAppointment,
  confirmHold,
  createHold,
  ensureDoctorProfile,
  istDateDayOfWeek,
  istWallToUtc,
  listAvailableSlots,
  saveAvailability,
  saveConsultationConfig,
  savePracticeLocation,
  saveProfessionalDetails,
  setDoctorVerificationStatus,
} from "@docbook/business-logic";
import { auth } from "@/lib/auth";

const suffix = Date.now();
const doctorEmail = `appt.doctor.${suffix}@example.com`;
const patientAEmail = `appt.patient.a.${suffix}@example.com`;
const patientBEmail = `appt.patient.b.${suffix}@example.com`;
const password = "Password123!";

function nextWeekdayIso(dayOfWeek: number): string {
  const now = new Date();
  for (let i = 2; i <= 16; i++) {
    const probe = new Date(now.getTime() + i * 86400_000);
    const y = probe.getUTCFullYear();
    const m = probe.getUTCMonth() + 1;
    const d = probe.getUTCDate();
    // Prefer IST calendar day matching via noon IST
    const partsY = Number(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
      }).format(probe),
    );
    const partsM = Number(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        month: "2-digit",
      }).format(probe),
    );
    const partsD = Number(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
      }).format(probe),
    );
    if (istDateDayOfWeek(partsY, partsM, partsD) === dayOfWeek) {
      return `${partsY}-${String(partsM).padStart(2, "0")}-${String(partsD).padStart(2, "0")}`;
    }
    void y;
    void m;
    void d;
  }
  throw new Error("Could not find weekday within window");
}

describe("appointment engine integration", () => {
  let doctorUserId = "";
  let doctorSlug = "";
  let locationId = "";
  let patientAId = "";
  let patientBId = "";
  let bookDate = "";
  let slotStartsAt = "";

  beforeAll(async () => {
    const doctor = await auth.api.signUpEmail({
      body: { name: "Appt Doctor", email: doctorEmail, password },
    });
    doctorUserId = doctor.user.id;

    const patientA = await auth.api.signUpEmail({
      body: { name: "Patient A", email: patientAEmail, password },
    });
    patientAId = patientA.user.id;

    const patientB = await auth.api.signUpEmail({
      body: { name: "Patient B", email: patientBEmail, password },
    });
    patientBId = patientB.user.id;

    const speciality = await prisma.speciality.upsert({
      where: { slug: "general-medicine" },
      create: { name: "General Medicine", slug: "general-medicine" },
      update: {},
    });

    await ensureDoctorProfile(prisma, {
      id: doctorUserId,
      name: "Appt Doctor",
    });

    const profile = await saveProfessionalDetails(prisma, doctorUserId, {
      displayName: "Dr Appt Test",
      gender: "OTHER",
      bio: "Appointment test doctor",
      specialityIds: [speciality.id],
      qualifications: [{ degree: "MBBS", institution: "AIIMS", year: 2012 }],
      registrationCouncil: "NMC",
      registrationNumber: `APPT-${suffix}`,
      registrationYear: 2013,
      yearsExperience: 10,
      languages: ["English", "Hindi"],
    });

    const withLoc = await savePracticeLocation(prisma, doctorUserId, {
      name: "Appt Chamber",
      addressLine1: "1 Test Road",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560001",
      latitude: 12.9716,
      longitude: 77.5946,
      googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
      contactPhone: "+919876543210",
    });
    locationId = withLoc.locations[0]!.id;

    await saveConsultationConfig(prisma, doctorUserId, {
      consultationFeePaise: 40000,
      followUpFeePaise: 20000,
      appointmentDurationMin: 30,
      bookingNoticeHours: 0,
      advanceBookingDays: 30,
    });

    // Monday windows (day 1)
    await saveAvailability(prisma, doctorUserId, {
      weeklyAvailability: [{ day: 1, start: "10:00", end: "12:00" }],
    });

    await setDoctorVerificationStatus(
      prisma,
      profile.id,
      "APPROVED",
      doctorUserId,
    );
    doctorSlug = profile.slug;

    bookDate = nextWeekdayIso(1);
    const [y, m, d] = bookDate.split("-").map(Number) as [number, number, number];
    slotStartsAt = istWallToUtc(y, m, d, 10 * 60).toISOString();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: {
        email: { in: [doctorEmail, patientAEmail, patientBEmail] },
      },
    });
    await prisma.$disconnect();
  });

  it("lists free slots for an approved doctor", async () => {
    const avail = await listAvailableSlots(prisma, {
      doctorSlug,
      date: bookDate,
      locationId,
    });
    expect(avail.slots.length).toBeGreaterThan(0);
    expect(avail.slots.some((s) => s.startsAt === slotStartsAt)).toBe(true);
    expect(avail.practiceLocationId).toBe(locationId);
  });

  it("holds, confirms, and blocks overlapping booking", async () => {
    const hold = await createHold(prisma, patientAId, {
      doctorSlug,
      startsAt: slotStartsAt,
      practiceLocationId: locationId,
      idempotencyKey: `hold-a-${suffix}`,
    });
    expect(hold.status).toBe("HELD");

    const confirmed = await confirmHold(prisma, patientAId, hold.id);
    expect(confirmed.status).toBe("CONFIRMED");

    await expect(
      createHold(prisma, patientBId, {
        doctorSlug,
        startsAt: slotStartsAt,
        practiceLocationId: locationId,
        idempotencyKey: `hold-b-overlap-${suffix}`,
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);

    const avail = await listAvailableSlots(prisma, {
      doctorSlug,
      date: bookDate,
      locationId,
    });
    expect(avail.slots.some((s) => s.startsAt === slotStartsAt)).toBe(false);
  });

  it("allows only one winner under concurrent holds on a free slot", async () => {
    const [y, m, d] = bookDate.split("-").map(Number) as [
      number,
      number,
      number,
    ];
    const contested = istWallToUtc(y, m, d, 10 * 60 + 30).toISOString();

    // Ensure contested slot is free
    await prisma.appointment.deleteMany({
      where: {
        doctorProfileId: (
          await prisma.doctorProfile.findUniqueOrThrow({
            where: { slug: doctorSlug },
          })
        ).id,
        startsAt: new Date(contested),
      },
    });

    const results = await Promise.allSettled([
      createHold(prisma, patientAId, {
        doctorSlug,
        startsAt: contested,
        practiceLocationId: locationId,
        idempotencyKey: `race-a-${suffix}-${randomUUID()}`,
      }),
      createHold(prisma, patientBId, {
        doctorSlug,
        startsAt: contested,
        practiceLocationId: locationId,
        idempotencyKey: `race-b-${suffix}-${randomUUID()}`,
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);

    const winner = (fulfilled[0] as PromiseFulfilledResult<{ id: string }>)
      .value;
    await cancelAppointment(prisma, patientAId, winner.id).catch(() =>
      cancelAppointment(prisma, patientBId, winner.id),
    );
  });

  it("is idempotent on the same hold key", async () => {
    const [y, m, d] = bookDate.split("-").map(Number) as [
      number,
      number,
      number,
    ];
    const slot = istWallToUtc(y, m, d, 11 * 60).toISOString();
    const key = `idem-${suffix}`;

    const first = await createHold(prisma, patientAId, {
      doctorSlug,
      startsAt: slot,
      practiceLocationId: locationId,
      idempotencyKey: key,
    });
    const second = await createHold(prisma, patientAId, {
      doctorSlug,
      startsAt: slot,
      practiceLocationId: locationId,
      idempotencyKey: key,
    });
    expect(second.id).toBe(first.id);
    await cancelAppointment(prisma, patientAId, first.id);
  });
});
