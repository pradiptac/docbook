import { createHmac, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { expect, type Browser, type Page } from "@playwright/test";
import { prisma } from "@docbook/database";
import {
  ensureDoctorProfile,
  grantPlanByCode,
  saveAvailability,
  saveConsultationConfig,
  savePracticeLocation,
  saveProfessionalDetails,
  setDoctorVerificationStatus,
} from "@docbook/business-logic";
import { auth } from "../../src/lib/auth";

export { prisma };
export const PASSWORD = "Paths-test-2027!";
const tag = () => randomUUID().slice(0, 8);

export type Person = { id: string; name: string; email: string };

export async function makePatient(name = "Asha Test"): Promise<Person> {
  const email = `patient.${tag()}@example.com`;
  const { user } = await auth.api.signUpEmail({ body: { name, email, password: PASSWORD } });
  await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
  return { id: user.id, name, email };
}

/** An approved doctor with a clinic room, open every day, fee ₹500, on a plan with video visits. */
export async function makeDoctor(paymentMode: "ONLINE" | "IN_HAND" = "IN_HAND"): Promise<Person & { slug: string }> {
  const t = tag();
  const name = `Dr Meera ${t}`;
  const email = `doctor.${t}@example.com`;
  const { user } = await auth.api.signUpEmail({ body: { name, email, password: PASSWORD } });
  await prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
  const speciality = await prisma.speciality.findUniqueOrThrow({ where: { slug: "family-medicine" } });
  await ensureDoctorProfile(prisma, { id: user.id, name });
  const profile = await saveProfessionalDetails(prisma, user.id, {
    displayName: name,
    gender: "FEMALE",
    bio: "Family doctor",
    specialityIds: [speciality.id],
    qualifications: [{ degree: "MBBS", institution: "AIIMS", year: 2014 }],
    registrationCouncil: "NMC",
    registrationNumber: `T-${t}`,
    registrationYear: 2015,
    yearsExperience: 8,
    languages: ["English"],
  });
  await savePracticeLocation(prisma, user.id, {
    name: "Test Clinic Room",
    addressLine1: "1 Test Road",
    city: "Bengaluru",
    state: "Karnataka",
    pinCode: "560001",
    latitude: 12.9716,
    longitude: 77.5946,
    googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
    contactPhone: "+919876543210",
  });
  await saveConsultationConfig(prisma, user.id, {
    consultationFeePaise: 50_000,
    followUpFeePaise: 25_000,
    appointmentDurationMin: 30,
    bookingNoticeHours: 0,
    advanceBookingDays: 30,
  });
  await saveAvailability(prisma, user.id, {
    weeklyAvailability: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, start: "10:00", end: "18:00" })),
  });
  await prisma.doctorProfile.update({ where: { id: profile.id }, data: { offersTelemedicine: true, paymentMode } });
  await grantPlanByCode(prisma, { kind: "doctor", doctorProfileId: profile.id }, "doctor_basic");
  await setDoctorVerificationStatus(prisma, profile.id, "APPROVED", user.id);
  return { id: user.id, name, email, slug: profile.slug };
}

/** A partner lab open all week, with one blood test at ₹400. */
export async function makeLab() {
  const t = tag();
  const clinic = await prisma.clinic.create({
    data: {
      name: `Test Lab ${t}`,
      slug: `test-lab-${t}`,
      isLab: true,
      verificationStatus: "APPROVED",
      labCollectionPincodes: ["560001"],
      labWindows: {
        create: [0, 1, 2, 3, 4, 5, 6].flatMap((weekday) =>
          (["HOME", "LAB_VISIT"] as const).map((mode) => ({ mode, weekday, startMin: 480, endMin: 1080 })),
        ),
      },
      labTests: { create: { slug: `blood-count-${t}`, name: `Blood count ${t}`, includes: ["Haemoglobin"], pricePaise: 40_000 } },
    },
    include: { labTests: true },
  });
  return { name: clinic.name, test: clinic.labTests[0]! };
}

export async function signIn(page: Page, who: Person, next: string) {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.locator('input[name="email"]').fill(who.email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in with email" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

/** A second person in a browser of their own. */
export async function otherBrowser(browser: Browser) {
  const context = await browser.newContext({ baseURL: process.env.PLAYWRIGHT_BASE_URL, timezoneId: "Asia/Kolkata", locale: "en-IN" });
  return context.newPage();
}

/** Newest email to this address that fits, as the site handed it to the email service. */
export async function emailTo(address: string, fits: RegExp): Promise<{ subject: string; text: string }> {
  const file = process.env.E2E_MAIL_LOG!;
  let found: { subject: string; text: string } | undefined;
  await expect
    .poll(
      () => {
        const mails = existsSync(file)
          ? readFileSync(file, "utf8")
              .split("\n")
              .filter(Boolean)
              .map((l) => JSON.parse(l) as { to: string | string[]; subject: string; text: string })
          : [];
        found = mails.reverse().find((m) => [m.to].flat().includes(address) && fits.test(m.subject));
        return Boolean(found);
      },
      { message: `an email to ${address} about ${fits}` },
    )
    .toBe(true);
  return found!;
}

/** What Razorpay sends to the site after a payment. Returns the site's answer. */
export async function razorpaySays(
  event: "payment.captured" | "payment.failed",
  order: { id: string; amount: number },
  secret = process.env.RAZORPAY_WEBHOOK_SECRET!,
) {
  const body = JSON.stringify({
    id: `evt_${randomUUID()}`,
    event,
    payload: {
      payment: {
        entity: {
          id: `pay_${tag()}`,
          order_id: order.id,
          amount: order.amount,
          currency: "INR",
          status: event === "payment.captured" ? "captured" : "failed",
        },
      },
    },
  });
  const res = await fetch(`${process.env.PLAYWRIGHT_BASE_URL}/api/v1/payments/razorpay/webhook`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-razorpay-signature": createHmac("sha256", secret).update(body).digest("hex") },
    body,
  });
  return res.status;
}

/** Plays the Razorpay window: "pay" pays and closes, "close" gives up. */
export async function razorpayWindow(page: Page, what: { next: "pay" | "close" }) {
  const opened: { id: string; amount: number }[] = [];
  await page.exposeFunction("__razorpay", async (id: string, amount: number) => {
    opened.push({ id, amount });
    if (what.next === "pay") expect(await razorpaySays("payment.captured", { id, amount })).toBe(200);
    return what.next;
  });
  await page.route("https://checkout.razorpay.com/**", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `window.Razorpay = class { constructor(o) { this.o = o } open() { window.__razorpay(this.o.order_id, this.o.amount).then((r) => r === "pay" ? this.o.handler({}) : this.o.modal.ondismiss()) } }`,
    }),
  );
  return opened;
}
