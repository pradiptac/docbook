import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@docbook/database";
import {
  createAppointmentCheckout,
  createHold,
  createSandboxProvider,
  createSubscriptionCheckout,
  ensureDoctorProfile,
  istDateDayOfWeek,
  istWallToUtc,
  processPaymentWebhook,
  razorpayWebhookSignature,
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
const doctorEmail = `pay.doctor.${suffix}@example.com`;
const patientEmail = `pay.patient.${suffix}@example.com`;
const password = "Password123!";
const provider = createSandboxProvider("pay_test_whsec");

function nextWeekdayIso(dayOfWeek: number): string {
  const now = new Date();
  for (let i = 2; i <= 16; i++) {
    const probe = new Date(now.getTime() + i * 86400_000);
    const y = Number(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
      }).format(probe),
    );
    const m = Number(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        month: "2-digit",
      }).format(probe),
    );
    const d = Number(
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
      }).format(probe),
    );
    if (istDateDayOfWeek(y, m, d) === dayOfWeek) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }
  throw new Error("weekday not found");
}

describe("payments integration", () => {
  let doctorUserId = "";
  let doctorProfileId = "";
  let doctorSlug = "";
  let locationId = "";
  let patientUserId = "";
  let bookDate = "";
  let slotStartsAt = "";

  beforeAll(async () => {
    process.env.PAYMENT_WEBHOOK_SECRET = "pay_test_whsec";
    process.env.RAZORPAY_WEBHOOK_SECRET = "pay_test_whsec";
    // Force sandbox (no live Razorpay keys in test).
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;

    const doctor = await auth.api.signUpEmail({
      body: { name: `Pay Doctor ${suffix}`, email: doctorEmail, password },
    });
    doctorUserId = doctor.user.id;
    const patient = await auth.api.signUpEmail({
      body: { name: "Pay Patient", email: patientEmail, password },
    });
    patientUserId = patient.user.id;

    const speciality = await prisma.speciality.upsert({
      where: { slug: "cardiology" },
      create: { name: "Cardiology", slug: "cardiology" },
      update: {},
    });

    await ensureDoctorProfile(prisma, {
      id: doctorUserId,
      name: `Pay Doctor ${suffix}`,
    });
    const profile = await saveProfessionalDetails(prisma, doctorUserId, {
      displayName: `Dr Pay ${suffix}`,
      gender: "OTHER",
      bio: "Pay test",
      specialityIds: [speciality.id],
      qualifications: [{ degree: "MBBS", institution: "AIIMS", year: 2011 }],
      registrationCouncil: "NMC",
      registrationNumber: `PAY-${suffix}`,
      registrationYear: 2012,
      yearsExperience: 10,
      languages: ["English"],
    });
    doctorProfileId = profile.id;
    const withLoc = await savePracticeLocation(prisma, doctorUserId, {
      name: "Pay Chamber",
      addressLine1: "1 Pay Rd",
      city: "Mumbai",
      state: "Maharashtra",
      pinCode: "400001",
      latitude: 12.9716,
      longitude: 77.5946,
      googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
      contactPhone: "+919876543210",
    });
    locationId = withLoc.locations[0]!.id;
    await saveConsultationConfig(prisma, doctorUserId, {
      consultationFeePaise: 75000,
      followUpFeePaise: 40000,
      appointmentDurationMin: 30,
      bookingNoticeHours: 0,
      advanceBookingDays: 30,
    });
    await saveAvailability(prisma, doctorUserId, {
      weeklyAvailability: [{ day: 4, start: "11:00", end: "13:00" }],
    });
    await setDoctorVerificationStatus(
      prisma,
      profile.id,
      "APPROVED",
      doctorUserId,
    );
    doctorSlug = profile.slug;
    bookDate = nextWeekdayIso(4);
    const [y, m, d] = bookDate.split("-").map(Number) as [
      number,
      number,
      number,
    ];
    slotStartsAt = istWallToUtc(y, m, d, 11 * 60).toISOString();

    await prisma.subscriptionPlan.upsert({
      where: { code: "doctor_basic" },
      create: {
        code: "doctor_basic",
        name: "Doctor Basic",
        audience: "DOCTOR",
        description: "Test paid",
        isDefaultFree: false,
        isPlaceholder: true,
        pricePaise: 49900,
        currency: "INR",
        billingInterval: "MONTHLY",
        sortOrder: 10,
        isActive: true,
      },
      update: {
        pricePaise: 49900,
        isActive: true,
      },
    });
  });

  afterAll(async () => {
    await removeTestUsers([doctorEmail, patientEmail]);
    // The refused event names no order of ours.
    await prisma.webhookEvent.deleteMany({ where: { eventId: `evt_bad_${suffix}` } });
    await prisma.$disconnect();
  });

  it("activates paid subscription only after verified webhook", async () => {
    const checkout = await createSubscriptionCheckout(
      prisma,
      doctorUserId,
      {
        planCode: "doctor_basic",
        idempotencyKey: `sub-${suffix}`,
      },
      { kind: "doctor", doctorProfileId },
      provider,
    );
    expect(checkout.payment.status).toBe("PENDING");

    const payload = {
      id: `evt_sub_${suffix}`,
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: `pay_sub_${suffix}`,
            order_id: checkout.order.orderId,
            amount: checkout.order.amountPaise,
            status: "captured",
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const signature = razorpayWebhookSignature(rawBody, "pay_test_whsec");

    const first = await processPaymentWebhook(
      prisma,
      {
        provider: "sandbox",
        eventId: payload.id,
        eventType: "payment.captured",
        rawBody,
        signature,
        payload,
      },
      provider,
    );
    expect(first.status).toBe("PROCESSED");

    const second = await processPaymentWebhook(
      prisma,
      {
        provider: "sandbox",
        eventId: payload.id,
        eventType: "payment.captured",
        rawBody,
        signature,
        payload,
      },
      provider,
    );
    expect(second.status).toBe("DUPLICATE");

    const sub = await prisma.subscription.findFirst({
      where: {
        doctorProfileId,
        status: "ACTIVE",
        plan: { code: "doctor_basic" },
      },
    });
    expect(sub).toBeTruthy();

    const invoice = await prisma.invoice.findUnique({
      where: { paymentId: checkout.payment.id },
    });
    expect(invoice?.invoiceNumber).toMatch(/^INV-/);
  });

  it("refunds appointment payment when hold already expired", async () => {
    const hold = await createHold(prisma, patientUserId, {
      doctorSlug,
      startsAt: slotStartsAt,
      practiceLocationId: locationId,
      idempotencyKey: `appt-hold-${suffix}`,
    });

    const checkout = await createAppointmentCheckout(
      prisma,
      patientUserId,
      {
        appointmentId: hold.id,
        idempotencyKey: `appt-pay-${suffix}`,
      },
      provider,
    );
    expect(checkout.payment.status).toBe("PENDING");

    // Expire the hold after checkout, before webhook capture
    await prisma.appointment.update({
      where: { id: hold.id },
      data: {
        status: "EXPIRED",
        expiresAt: new Date(Date.now() - 60_000),
      },
    });

    const result = await simulateSandboxCapture(
      prisma,
      checkout.payment.id,
      provider,
    );
    expect(result.status).toBe("PROCESSED");

    const payment = await prisma.payment.findUniqueOrThrow({
      where: { id: checkout.payment.id },
      include: { refunds: true },
    });
    expect(["REFUNDED", "REFUND_PENDING"]).toContain(payment.status);
    expect(payment.refunds.length).toBeGreaterThan(0);

    const appointment = await prisma.appointment.findUniqueOrThrow({
      where: { id: hold.id },
    });
    expect(appointment.status).not.toBe("CONFIRMED");
  });

  it("rejects invalid webhook signatures without poisoning the ledger", async () => {
    const payload = { id: `evt_bad_${suffix}`, event: "payment.captured" };
    const rawBody = JSON.stringify(payload);
    const result = await processPaymentWebhook(
      prisma,
      {
        provider: "sandbox",
        eventId: payload.id,
        eventType: "payment.captured",
        rawBody,
        signature: "not-valid",
        payload,
      },
      provider,
    );
    expect(result.status).toBe("FAILED");
    expect(result.webhookEventId).toBeNull();
    expect(result.reason).toMatch(/signature/i);

    const poisoned = await prisma.webhookEvent.findUnique({
      where: {
        provider_eventId: { provider: "sandbox", eventId: payload.id },
      },
    });
    expect(poisoned).toBeNull();

    // A later valid delivery with the same event id must still be insertable.
    const goodSig = razorpayWebhookSignature(rawBody, "pay_test_whsec");
    const accepted = await processPaymentWebhook(
      prisma,
      {
        provider: "sandbox",
        eventId: payload.id,
        eventType: "payment.captured",
        rawBody,
        signature: goodSig,
        payload,
      },
      provider,
    );
    // No matching payment → IGNORED or FAILED after ledger insert, not blocked by poison.
    expect(["IGNORED", "FAILED", "PROCESSED"]).toContain(accepted.status);
    expect(accepted.webhookEventId).toBeTruthy();
  });

  it("rejects missing signature and unstable event ids without ledger writes", async () => {
    const payload = { id: `evt_miss_${suffix}`, event: "payment.captured" };
    const rawBody = JSON.stringify(payload);

    const unsigned = await processPaymentWebhook(
      prisma,
      {
        provider: "sandbox",
        eventId: payload.id,
        eventType: "payment.captured",
        rawBody,
        signature: null,
        payload,
      },
      provider,
    );
    expect(unsigned.status).toBe("FAILED");
    expect(unsigned.webhookEventId).toBeNull();

    const anon = await processPaymentWebhook(
      prisma,
      {
        provider: "sandbox",
        eventId: `anon_${Date.now()}`,
        eventType: "payment.captured",
        rawBody,
        signature: "whatever",
        payload,
      },
      provider,
    );
    expect(anon.status).toBe("FAILED");
    expect(anon.reason).toMatch(/event id/i);
    expect(anon.webhookEventId).toBeNull();
  });
});
