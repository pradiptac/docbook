import { expect, test } from "@playwright/test";
import { PASSWORD, emailTo, prisma } from "./support/site";

test("a new patient signs up with the code sent by email", async ({ page }) => {
  const email = `new.${Date.now()}@example.com`;
  await page.goto("/register");
  await page.locator('input[name="name"]').fill("Nina Test");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.locator('input[name="email"]').fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();

  const code = (await emailTo(email, /code/i)).subject.match(/\d{6}/)![0];
  const wrong = code === "000000" ? "111111" : "000000";
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('input[name="email-code"]').fill(wrong);
  await page.getByRole("button", { name: /create/i }).click();
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  expect(await prisma.user.count({ where: { email } })).toBe(0);

  await page.locator('input[name="email-code"]').fill(code);
  await page.getByRole("button", { name: /create/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/register"));
  await page.goto("/patient");
  await expect(page.getByText("No upcoming visits")).toBeVisible();
  expect((await prisma.user.findUniqueOrThrow({ where: { email } })).emailVerified).toBe(true);
});
