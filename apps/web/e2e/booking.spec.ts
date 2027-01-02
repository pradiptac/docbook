import { expect, test, type Page } from "@playwright/test";
import { makeDoctor, makePatient, otherBrowser, prisma, razorpaySays, razorpayWindow, signIn } from "./support/site";

/** Opens the booking page on tomorrow and picks the first open time. */
async function pickTime(page: Page) {
  await page.getByRole("listbox", { name: "Appointment date" }).getByRole("option").nth(1).click();
  const slot = page.getByRole("button", { name: /^\d{1,2}:\d{2}/ }).first();
  const time = (await slot.innerText()).trim();
  await slot.click();
  await expect(slot).toHaveAttribute("aria-pressed", "true");
  return time;
}
const confirm = (page: Page) => page.getByRole("button", { name: "Confirm booking" }).click();

test("a patient books a visit and pays at the clinic", async ({ page, browser }) => {
  const [doctor, patient, second] = [await makeDoctor(), await makePatient(), await makePatient("Ravi Test")];
  await signIn(page, patient, `/book/${doctor.slug}`);
  const time = await pickTime(page);
  const late = await otherBrowser(browser);
  await signIn(late, second, `/book/${doctor.slug}`);
  await pickTime(late);

  await confirm(page);
  await page.waitForURL(/\/book\/confirmed/);
  await expect(page.getByText(doctor.name).first()).toBeVisible();
  await expect(page.getByText(time).first()).toBeVisible();
  const visits = await prisma.appointment.findMany({ where: { patientUserId: patient.id } });
  expect(visits.map((v) => v.status)).toEqual(["CONFIRMED"]);

  await page.goto("/patient/appointments");
  await expect(page.getByText(doctor.name).first()).toBeVisible();

  // The same time cannot be sold twice.
  await confirm(late);
  await expect(late.getByText(/no longer|just (been )?(taken|booked)|another time|not available/i).first()).toBeVisible();
  expect(await prisma.appointment.count({ where: { patientUserId: second.id, status: "CONFIRMED" } })).toBe(0);
  await late.context().close();
});

test("a visit is booked only when the online payment is real", async ({ page }) => {
  const [doctor, patient] = [await makeDoctor("ONLINE"), await makePatient()];
  const what: { next: "pay" | "close" } = { next: "close" };
  const opened = await razorpayWindow(page, what);
  await signIn(page, patient, `/book/${doctor.slug}`);
  await pickTime(page);
  await confirm(page);
  await page.waitForURL(/\/pay\//);

  const pay = page.getByRole("button", { name: "Pay now", exact: true });
  const payment = () =>
    prisma.payment.findFirstOrThrow({ where: { appointment: { patientUserId: patient.id } }, include: { appointment: true } });
  // Closing the window books nothing.
  await pay.click();
  await expect.poll(() => opened.length).toBe(1);
  await expect(pay).toBeEnabled();
  expect(opened[0]!.amount).toBe((await payment()).amountPaise);
  expect((await payment()).amountPaise).toBeGreaterThanOrEqual(50_000);
  // Nor does a forged message from someone who isn't Razorpay.
  expect(await razorpaySays("payment.captured", opened[0]!, "wrong-secret")).toBeGreaterThanOrEqual(400);
  expect((await payment()).status).not.toBe("PAID");
  expect((await payment()).appointment!.status).not.toBe("CONFIRMED");

  what.next = "pay";
  await pay.click();
  await page.waitForURL(/\/book\/confirmed/);
  await expect(page.getByText(doctor.name).first()).toBeVisible();
  expect((await payment()).status).toBe("PAID");
  expect((await payment()).appointment!.status).toBe("CONFIRMED");
});

test("video is offered only when the doctor can take it, and a refusal is shown", async ({ page }) => {
  const [doctor, patient] = [await makeDoctor(), await makePatient()];
  const offers = (on: boolean) => prisma.doctorProfile.update({ where: { userId: doctor.id }, data: { offersTelemedicine: on } });
  await signIn(page, patient, `/book/${doctor.slug}`);
  await page.getByRole("button", { name: /Video consult/ }).click();
  await pickTime(page);
  await offers(false);
  await confirm(page);
  await expect(page.getByText("This doctor does not offer video consults.")).toBeVisible();

  // Switched on again, but on a plan without video.
  await offers(true);
  await prisma.subscription.deleteMany({ where: { doctor: { userId: doctor.id } } });
  await page.reload();
  await expect(page.getByText("Choose a day")).toBeVisible();
  await expect(page.getByRole("button", { name: /Video consult/ })).toHaveCount(0);
});
