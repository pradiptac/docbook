import { expect, test } from "@playwright/test";

test.describe("support + SEO surfaces", () => {
  test("support form submits a ticket", async ({ page }) => {
    await page.goto("/support");
    await expect(page.getByRole("heading", { name: "Support" })).toBeVisible();

    await page.getByLabel("Email").fill("e2e.support@example.com");
    await page.getByLabel("Subject").fill("E2E booking question");
    await page
      .getByLabel("Message")
      .fill("This is an automated Playwright support ticket for Docbook.");

    await page.getByRole("button", { name: "Send message" }).click();
    await expect(
      page.getByText("Thanks — your message was received"),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("robots.txt allows public discovery paths", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.ok()).toBeTruthy();
    const text = await res.text();
    expect(text).toContain("User-Agent:");
    expect(text).toContain("Allow: /search");
    expect(text).toContain("Disallow: /admin");
    expect(text).toContain("Sitemap:");
  });

  test("sitemap.xml lists home and search", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.ok()).toBeTruthy();
    const text = await res.text();
    expect(text).toContain("<urlset");
    expect(text).toContain("/search");
  });
});
