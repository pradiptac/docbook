import { expect, test } from "@playwright/test";
import { prisma } from "@docbook/database";
import { auth } from "../src/lib/auth";

const password = "Password123!";

test.describe("DataTable search (admin users)", () => {
  const suffix = Date.now();
  const adminEmail = `e2e.admin.search.${suffix}@example.com`;

  test.beforeAll(async () => {
    const admin = await auth.api.signUpEmail({
      body: { name: "E2E Super Admin", email: adminEmail, password },
    });
    await prisma.userRole.upsert({
      where: {
        userId_role: { userId: admin.user.id, role: "SUPER_ADMIN" },
      },
      create: { userId: admin.user.id, role: "SUPER_ADMIN" },
      update: {},
    });
  });

  test.afterAll(async () => {
    await prisma.user.deleteMany({ where: { email: adminEmail } });
    await prisma.$disconnect();
  });

  async function signInAsAdmin(
    page: import("@playwright/test").Page,
  ): Promise<void> {
    await page.goto("/login?next=/admin/users");
    await page.locator('input[name="email"]').fill(adminEmail);
    await page.locator('input[name="password"]').fill(password);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/admin\/users/, { timeout: 20_000 });
  }

  test("fast typing keeps the full query in the search field", async ({
    page,
  }) => {
    await signInAsAdmin(page);
    const search = page.getByRole("searchbox", {
      name: /Search name, email, or phone/i,
    });
    await expect(search).toBeVisible();

    const query = "abcxyz";
    await search.click();
    await search.pressSequentially(query, { delay: 40 });
    await page.waitForTimeout(1000);
    await expect(search).toHaveValue(query);
  });

  test("trailing spaces stay visible in the search field", async ({
    page,
  }) => {
    await signInAsAdmin(page);
    const search = page.getByRole("searchbox", {
      name: /Search name, email, or phone/i,
    });
    await expect(search).toBeVisible();

    const query = "admin ";
    await search.click();
    await search.pressSequentially(query, { delay: 40 });
    await page.waitForTimeout(1000);
    await expect(search).toHaveValue(query);
  });
});
