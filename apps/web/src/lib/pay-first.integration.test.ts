import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import {
  cancelAppointment,
  confirmHold,
  createAppointmentCheckout,
  createHold,
  ensureDoctorProfile,
  istDateDayOfWeek,
  istWallToUtc,
  saveAvailability,
  saveConsultationConfig,
  savePracticeLocation,
  saveProfessionalDetails,
  setDoctorVerificationStatus,
  simulateSandboxCapture,
} from "@docbook/business-logic";
import { auth } from "@/lib/auth";
import { removeTestUsers } from "@/lib/test-users";

const suffix = Date.now();
const doctorEmail = `payfirst.doctor.${suffix}@example.com`;
const patientEmail = `payfirst.patient.${suffix}@example.com`;
const password = "Password123!";

function nextIstWeekday(dayOfWeek: number): [number, number, number] {
  for (let i = 2; i <= 16; i++) {
    const probe = new Date(Date.now() + i * 86400_000);
    const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" })
      .format(probe)
      .split("-")
      .map(Number) as [number, number, number];
    if (istDateDayOfWeek(y, m, d) === dayOfWeek) return [y, m, d];
  }
  throw new Error("no weekday");
}

/** Audit 2026-12: an online-fee visit is confirmed by payment, never before it. */
describe("pay before confirm", () => {
  let doctorSlug = "";
  let locationId = "";
  let patientId = "";
  let day: [number, number, number] = [0, 0, 0];

  beforeAll(async () => {
    const doctor = await auth.api.signUpEmail({ body: { name: `Pay First Doctor ${suffix}`, email: doctorEmail, password } });
    const patient = await auth.api.signUpEmail({ body: { name: "Pay Patient", email: patientEmail, password } });
    patientId = patient.user.id;
    const speciality = await prisma.speciality.upsert({
      where: { slug: "general-medicine" },
      create: { name: "General Medicine", slug: "general-medicine" },
      update: {},
    });
    await ensureDoctorProfile(prisma, { id: doctor.user.id, name: `Pay First Doctor ${suffix}` });
    const profile = await saveProfessionalDetails(prisma, doctor.user.id, {
      displayName: `Dr Pay First ${suffix}`,
      gender: "OTHER",
      bio: "Pay-first test doctor",
      specialityIds: [speciality.id],
      qualifications: [{ degree: "MBBS", institution: "AIIMS", year: 2012 }],
      registrationCouncil: "NMC",
      registrationNumber: `PAYF-${suffix}`,
      registrationYear: 2013,
      yearsExperience: 10,
      languages: ["English"],
    });
    const withLoc = await savePracticeLocation(prisma, doctor.user.id, {
      name: "Pay Chamber",
      addressLine1: "1 Test Road",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560001",
      latitude: 12.97,
      longitude: 77.59,
      googleMapsUrl: "https://www.google.com/maps?q=12.97,77.59",
      contactPhone: "+919876543210",
    });
    locationId = withLoc.locations[0]!.id;
    await saveConsultationConfig(prisma, doctor.user.id, {
      consultationFeePaise: 40000,
      followUpFeePaise: 20000,
      appointmentDurationMin: 30,
      bookingNoticeHours: 0,
      advanceBookingDays: 30,
    });
    await saveAvailability(prisma, doctor.user.id, {
      weeklyAvailability: [{ day: 2, start: "10:00", end: "12:00" }],
    });
    await setDoctorVerificationStatus(prisma, profile.id, "APPROVED", doctor.user.id);
    await prisma.doctorProfile.update({ where: { id: profile.id }, data: { paymentMode: "ONLINE" } });
    doctorSlug = profile.slug;
    day = nextIstWeekday(2);
  });

  afterAll(async () => {
    await removeTestUsers([doctorEmail, patientEmail]);
    await prisma.$disconnect();
  });

  it("refuses to confirm an unpaid online-fee hold, then confirms on capture", async () => {
    const hold = await createHold(prisma, patientId, {
      doctorSlug,
      startsAt: istWallToUtc(...day, 10 * 60).toISOString(),
      practiceLocationId: locationId,
      idempotencyKey: `payfirst-a-${suffix}`,
    });
    expect(hold.paymentStatus).toBe("PENDING");
    await expect(confirmHold(prisma, patientId, hold.id)).rejects.toMatchObject({ code: "PAYMENT_REQUIRED" });

    const first = await createAppointmentCheckout(prisma, patientId, {
      appointmentId: hold.id,
      idempotencyKey: `appt-${hold.id}`,
    });
    // A second checkout with a new key reuses the open order.
    const again = await createAppointmentCheckout(prisma, patientId, {
      appointmentId: hold.id,
      idempotencyKey: `other-${suffix}-key`,
    });
    expect(again.payment.id).toBe(first.payment.id);
    const held = await prisma.appointment.findUniqueOrThrow({ where: { id: hold.id } });
    expect(held.expiresAt!.getTime()).toBeGreaterThan(Date.now() + 10 * 60_000);

    await simulateSandboxCapture(prisma, first.payment.id);
    const done = await prisma.appointment.findUniqueOrThrow({ where: { id: hold.id } });
    expect(done.status).toBe("CONFIRMED");
    expect(done.paymentStatus).toBe("PAID");

    await expect(
      createAppointmentCheckout(prisma, patientId, { appointmentId: hold.id, idempotencyKey: `third-${suffix}-key` }),
    ).rejects.toMatchObject({ code: "ALREADY_PAID" });
  });

  it("lets only one of two parallel cancels through", async () => {
    const hold = await createHold(prisma, patientId, {
      doctorSlug,
      startsAt: istWallToUtc(...day, 11 * 60).toISOString(),
      practiceLocationId: locationId,
      idempotencyKey: `payfirst-b-${suffix}`,
      payMode: "in_hand",
    });
    const results = await Promise.allSettled([
      cancelAppointment(prisma, patientId, hold.id, "race one"),
      cancelAppointment(prisma, patientId, hold.id, "race two"),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  });
});
