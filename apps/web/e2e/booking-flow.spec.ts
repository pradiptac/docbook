import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { prisma } from "@docbook/database";
import {
  ensureDoctorProfile,
  istDateDayOfWeek,
  istWallToUtc,
  listAvailableSlots,
  saveAvailability,
  saveConsultationConfig,
  savePracticeLocation,
  saveProfessionalDetails,
  searchDoctors,
  setDoctorVerificationStatus,
} from "@docbook/business-logic";
import { auth } from "../src/lib/auth";

const password = "Password123!";

function nextWeekdayIso(dayOfWeek: number): string {
  const now = new Date();
  for (let i = 2; i <= 16; i++) {
    const probe = new Date(now.getTime() + i * 86400_000);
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
  }
  throw new Error("weekday not found");
}

test.describe("patient booking flow", () => {
  const suffix = Date.now();
  const doctorEmail = `e2e.doc.${suffix}@example.com`;
  const patientEmail = `e2e.pat.${suffix}@example.com`;
  let doctorSlug = "";
  let doctorName = "";
  let bookDate = "";

  test.beforeAll(async () => {
    const doctor = await auth.api.signUpEmail({
      body: { name: "E2E Doc", email: doctorEmail, password },
    });
    await auth.api.signUpEmail({
      body: { name: "E2E Patient", email: patientEmail, password },
    });

    const speciality = await prisma.speciality.upsert({
      where: { slug: "family-medicine" },
      create: { name: "Family Medicine", slug: "family-medicine" },
      update: {},
    });

    await ensureDoctorProfile(prisma, {
      id: doctor.user.id,
      name: "E2E Doc",
    });
    doctorName = `E2E Doc ${suffix}`;
    const profile = await saveProfessionalDetails(prisma, doctor.user.id, {
      displayName: doctorName,
      gender: "OTHER",
      bio: "E2E",
      specialityIds: [speciality.id],
      qualifications: [{ degree: "MBBS", institution: "AIIMS", year: 2014 }],
      registrationCouncil: "NMC",
      registrationNumber: `E2E-${suffix}`,
      registrationYear: 2015,
      yearsExperience: 8,
      languages: ["English"],
    });
    await savePracticeLocation(prisma, doctor.user.id, {
      name: "E2E Chamber",
      addressLine1: "1 E2E Road",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "560001",
      latitude: 12.9716,
      longitude: 77.5946,
      googleMapsUrl: "https://www.google.com/maps?q=12.9716,77.5946",
      contactPhone: "+919876543210",
    });
    await saveConsultationConfig(prisma, doctor.user.id, {
      consultationFeePaise: 50000,
      followUpFeePaise: 25000,
      appointmentDurationMin: 30,
      bookingNoticeHours: 0,
      advanceBookingDays: 30,
    });
    await saveAvailability(prisma, doctor.user.id, {
      weeklyAvailability: [{ day: 3, start: "10:00", end: "12:00" }],
    });
    await setDoctorVerificationStatus(
      prisma,
      profile.id,
      "APPROVED",
      doctor.user.id,
    );
    doctorSlug = profile.slug;
    bookDate = nextWeekdayIso(3);

    const loc = await prisma.doctorPracticeLocation.findFirstOrThrow({
      where: { doctorProfileId: profile.id },
    });
    const avail = await listAvailableSlots(prisma, {
      doctorSlug,
      date: bookDate,
      locationId: loc.id,
    });
    expect(avail.slots.length).toBeGreaterThan(0);

    const discovered = await searchDoctors(prisma, {
      city: "Bengaluru",
      q: "E2E Doc",
      limit: 20,
    });
    expect(discovered.results.some((d) => d.slug === doctorSlug)).toBe(true);
  });

  test.afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [doctorEmail, patientEmail] } },
    });
    await prisma.$disconnect();
  });

  test("search API and complete browser booking", async ({ page, request }) => {
    const api = await request.get(
      `/api/v1/doctors?city=Bengaluru&q=${encodeURIComponent("E2E Doc")}`,
    );
    expect(api.ok()).toBeTruthy();
    const payload = (await api.json()) as {
      results: Array<{ slug: string; displayName: string | null }>;
    };
    expect(payload.results.some((r) => r.slug === doctorSlug)).toBe(true);

    await page.goto("/search");
    await expect(
      page.getByRole("heading", { name: /Find doctors/i }),
    ).toBeVisible();
    const nameInput = page.getByPlaceholder("Doctor name");
    await nameInput.click();
    await nameInput.pressSequentially("E2E Doc", { delay: 20 });
    await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes("/api/v1/doctors") &&
          res.request().method() === "GET" &&
          res.ok(),
        { timeout: 20_000 },
      ),
      page.getByRole("button", { name: "Search" }).click(),
    ]);
    await expect(page.getByRole("link", { name: doctorName })).toBeVisible({
      timeout: 10_000,
    });

    await page.goto("/login");
    await page.locator('input[name="email"]').fill(patientEmail);
    await page.locator('input[name="password"]').fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/patient/, { timeout: 15_000 });

    await page.goto(`/book/${doctorSlug}`);
    await expect(
      page.getByRole("heading", { name: doctorName }),
    ).toBeVisible();
    await page.locator('input[type="date"]').fill(bookDate);
    await page.getByRole("button", { name: /Show slots|Refresh slots/i }).click();

    const slotButton = page
      .locator("section button")
      .filter({ hasText: /:/ })
      .first();
    await expect(slotButton).toBeVisible({ timeout: 15_000 });
    await slotButton.click();
    await page.getByRole("button", { name: /Hold slot/i }).click();
    await expect(
      page.getByRole("button", { name: /Confirm booking/i }),
    ).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: /Confirm booking/i }).click();
    await expect(page).toHaveURL(/\/book\/confirmed/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { name: /You.?re all set/i }),
    ).toBeVisible();
  });

  test("hold API rejects missing doctor", async ({ request }) => {
    const [y, m, d] = bookDate.split("-").map(Number) as [
      number,
      number,
      number,
    ];
    const startsAt = istWallToUtc(y, m, d, 10 * 60).toISOString();
    const res = await request.post("/api/v1/appointments/holds", {
      data: {
        doctorSlug: "does-not-exist",
        startsAt,
        practiceLocationId: "x",
        idempotencyKey: randomUUID(),
      },
    });
    expect([401, 404]).toContain(res.status());
  });
});
