import { expect, test } from "@playwright/test";
import { makeDoctor, makePatient, otherBrowser, prisma, signIn } from "./support/site";

test("a video visit, then a prescription the patient and a pharmacy can open", async ({ page, browser }) => {
  const [doctor, patient] = [await makeDoctor(), await makePatient()];
  await signIn(page, patient, `/book/${doctor.slug}`);
  await page.getByRole("button", { name: /Video consult/ }).click();
  await page.getByRole("listbox", { name: "Appointment date" }).getByRole("option").nth(1).click();
  await page
    .getByRole("button", { name: /^\d{1,2}:\d{2}/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Confirm booking" }).click();
  await page.waitForURL(/\/book\/confirmed/);
  const visit = await prisma.appointment.findFirstOrThrow({ where: { patientUserId: patient.id } });
  expect(visit).toMatchObject({ modality: "TELEMEDICINE", status: "CONFIRMED" });

  // Both join the same room; a stranger cannot. The call itself needs Twilio and is not tested here.
  await page.goto("/patient/telemedicine");
  await page.getByRole("button", { name: "Join video" }).click();
  await page.waitForURL(/\/video\//);
  await expect(page.getByText(/Mock room ready/)).toBeVisible();
  const room = new URL(page.url()).pathname;
  const consult = await otherBrowser(browser);
  await signIn(consult, doctor, "/doctor/telemedicine");
  await consult.getByRole("button", { name: "Join video" }).click();
  await consult.waitForURL(/\/video\//);
  await expect(consult.getByText(/Mock room ready/)).toBeVisible();
  expect(new URL(consult.url()).pathname).toBe(room);
  const stranger = await otherBrowser(browser);
  await signIn(stranger, await makePatient("Other Test"), "/patient");
  const refused = await stranger.request.post(`/api/v1/appointments/${visit.id}/video/join`);
  expect(refused.status()).toBeGreaterThanOrEqual(400);

  // The doctor writes and signs.
  await consult.goto(`/doctor/consult/${visit.id}`);
  await consult.getByLabel("Diagnosis", { exact: true }).fill("Seasonal fever");
  await consult.getByLabel("Medicine 1 name").fill("Paracetamol 650");
  await consult.keyboard.press("Escape");
  await consult.getByRole("button", { name: "Sign and send" }).click();
  await expect(consult.getByText("Signed and sent to the patient").first()).toBeVisible();

  // The patient sees it; the printed code proves it to anyone, signed in or not.
  await page.goto("/patient/prescriptions");
  await expect(page.getByText("Paracetamol 650").first()).toBeVisible();
  const rx = await prisma.prescription.findFirstOrThrow({ where: { appointmentId: visit.id }, include: { versions: true } });
  const pdf = await page.request.get(`/api/v1/prescriptions/${rx.id}/pdf`);
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  expect((await stranger.request.get(`/api/v1/prescriptions/${rx.id}/pdf`)).status()).toBeGreaterThanOrEqual(400);
  const pharmacy = await otherBrowser(browser);
  await pharmacy.goto(`/rx/${rx.versions[0]!.verifyCode}`);
  await expect(pharmacy.getByRole("heading", { name: "Valid prescription" })).toBeVisible();

  await consult.reload();
  await consult.getByRole("button", { name: "Complete visit" }).click();
  await expect.poll(async () => (await prisma.appointment.findUniqueOrThrow({ where: { id: visit.id } })).status).toBe("COMPLETED");
  for (const p of [consult, stranger, pharmacy]) await p.context().close();
});
