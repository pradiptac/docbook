import { expect, test } from "@playwright/test";
import { makeLab, makePatient, prisma, razorpayWindow, signIn } from "./support/site";

test("a patient orders a lab test for home collection and pays", async ({ page }) => {
  const [lab, patient] = [await makeLab(), await makePatient()];
  await razorpayWindow(page, { next: "pay" });
  await signIn(page, patient, `/lab-tests/${lab.test.slug}`);
  await page.getByRole("button", { name: "Add to cart" }).click();
  await page.goto("/lab-tests/cart");
  await page.getByPlaceholder("House or flat, street, area, landmark").fill("12 Test Street, near the park");
  const pincode = page.locator('input[inputmode="numeric"]').first();
  const order = page.getByRole("button", { name: /^Pay ₹/ });
  await page.getByRole("tab").nth(1).click();
  await page
    .getByRole("button", { name: /\d{1,2}:\d{2}/ })
    .first()
    .click();

  // A place the lab does not go to is refused.
  await pincode.fill("110001");
  await order.click();
  await expect(page.getByRole("main").getByRole("alert").filter({ hasText: /\S/ }).first()).toBeVisible();
  expect(await prisma.labBooking.count({ where: { patientUserId: patient.id } })).toBe(0);

  await pincode.fill("560001");
  await order.click();
  await page.waitForURL(/\/pay\//);
  await page.getByRole("button", { name: "Pay now", exact: true }).click();
  await page.waitForURL(/\/patient\/lab-tests\//);
  await expect(page.getByText(lab.test.name).first()).toBeVisible();
  const booking = await prisma.labBooking.findFirstOrThrow({ where: { patientUserId: patient.id } });
  expect(booking.status).toBe("BOOKED");
});
