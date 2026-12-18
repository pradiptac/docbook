#!/usr/bin/env node
/**
 * Post-deploy smoke test. Read-only: it signs in but never changes data.
 *
 *   SMOKE_BASE_URL=https://example.com node scripts/smoke.mjs
 *
 * Optional:
 *   SMOKE_ADMIN_EMAIL / SMOKE_ADMIN_PASSWORD  also check the admin area and
 *                                             the CMS rich-text editor
 *   SMOKE_BROWSER=0                           HTTP checks only (no Chromium)
 *
 * Browser checks use Playwright from apps/web (`pnpm install` brings it in;
 * run `pnpm --filter web exec playwright install chromium` once if needed).
 * Exits 1 if any check fails.
 */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

const BASE = (process.env.SMOKE_BASE_URL || process.argv[2] || "").replace(/\/$/, "");
if (!BASE) {
  console.error("Set SMOKE_BASE_URL (or pass the URL as the first argument).");
  process.exit(2);
}
const ADMIN_EMAIL = process.env.SMOKE_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.SMOKE_ADMIN_PASSWORD;
const USE_BROWSER = process.env.SMOKE_BROWSER !== "0";

const results = [];
function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
}
async function check(name, fn) {
  try {
    const detail = await fn();
    record(name, true, typeof detail === "string" ? detail : "");
  } catch (err) {
    record(name, false, err instanceof Error ? err.message : String(err));
  }
}
function assert(cond, message) {
  if (!cond) throw new Error(message);
}
async function get(pathname, init) {
  const res = await fetch(BASE + pathname, { redirect: "manual", ...init });
  return res;
}

// ---------- HTTP checks ----------
await check("home page loads", async () => {
  const res = await get("/");
  assert(res.status === 200, `status ${res.status}`);
  const html = await res.text();
  assert(/<title>[^<]+<\/title>/.test(html), "no <title>");
  return `${html.length} bytes`;
});

await check("security headers", async () => {
  const res = await get("/");
  const h = res.headers;
  assert(h.get("x-content-type-options") === "nosniff", "missing nosniff");
  assert(!h.get("x-powered-by"), "X-Powered-By is exposed");
  if (BASE.startsWith("https://")) {
    assert(h.get("strict-transport-security"), "missing HSTS");
  }
});

await check("health endpoint", async () => {
  const res = await get("/api/v1/health");
  assert(res.status === 200, `status ${res.status}`);
  await res.json();
});

await check("robots.txt points at this site", async () => {
  const res = await get("/robots.txt");
  assert(res.status === 200, `status ${res.status}`);
  const text = await res.text();
  const sitemap = text.match(/Sitemap:\s*(\S+)/i)?.[1] ?? "";
  assert(sitemap.startsWith(BASE), `Sitemap is ${sitemap || "missing"}`);
});

await check("sitemap.xml", async () => {
  const res = await get("/sitemap.xml");
  assert(res.status === 200, `status ${res.status}`);
  assert((await res.text()).includes("<urlset"), "not a sitemap");
});

await check("web app manifest", async () => {
  const res = await get("/manifest.webmanifest");
  assert(res.status === 200, `status ${res.status}`);
  const body = await res.json();
  assert(body.name && body.icons?.length, "missing name or icons");
  return body.name;
});

await check("OpenAPI document uses this server", async () => {
  const res = await get("/api/v1/openapi");
  assert(res.status === 200, `status ${res.status}`);
  const doc = await res.json();
  const server = doc.servers?.[0]?.url ?? "";
  assert(server.startsWith(BASE), `servers[0] is ${server || "missing"}`);
});

await check("specialities API", async () => {
  const res = await get("/api/v1/specialities");
  assert(res.status === 200, `status ${res.status}`);
  const body = await res.json();
  const list = Array.isArray(body) ? body : body.results ?? [];
  assert(list.length > 0, "no specialities");
  return `${list.length} specialities`;
});

let sampleDoctor = null;
await check("doctor search API", async () => {
  const res = await get("/api/v1/doctors?limit=1");
  assert(res.status === 200, `status ${res.status}`);
  const body = await res.json();
  sampleDoctor = body.results?.[0]?.slug ?? null;
  return `${body.total} doctors`;
});

await check("search page", async () => {
  const res = await get("/search?q=dentist");
  assert(res.status === 200, `status ${res.status}`);
});

if (sampleDoctor) {
  await check(`doctor page /doctor/${sampleDoctor}`, async () => {
    const res = await get(`/doctor/${sampleDoctor}`);
    assert(res.status === 200, `status ${res.status}`);
  });
  await check(`booking page /book/${sampleDoctor}`, async () => {
    const res = await get(`/book/${sampleDoctor}`);
    assert(res.status === 200, `status ${res.status}`);
  });
}

await check("cross-site writes are rejected", async () => {
  const res = await get("/api/v1/me/locale", {
    method: "PATCH",
    headers: {
      origin: "https://smoke-test.invalid",
      cookie: "smoke=1",
      "content-type": "application/json",
    },
    body: JSON.stringify({ locale: "en" }),
  });
  assert(res.status === 403, `status ${res.status}`);
});

// ---------- Browser checks ----------
async function loadPlaywright() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const require = createRequire(path.join(here, "../apps/web/package.json"));
  for (const id of ["playwright", "@playwright/test"]) {
    try {
      return require(id);
    } catch {
      /* try next */
    }
  }
  return null;
}

if (USE_BROWSER) {
  const pw = await loadPlaywright();
  if (!pw?.chromium) {
    record("browser checks", false, "Playwright not found; set SMOKE_BROWSER=0 to skip");
  } else {
    const browser = await pw.chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(`${page.url()}: ${e.message}`));

    await check("home renders without script errors", async () => {
      pageErrors.length = 0;
      await page.goto(BASE + "/", { waitUntil: "networkidle" });
      assert(!pageErrors.length, pageErrors.join("; "));
    });

    await check("API reference renders", async () => {
      pageErrors.length = 0;
      await page.goto(BASE + "/api-docs", { waitUntil: "networkidle" });
      await page.waitForFunction(
        () => document.body.innerText.includes("/api/v1/"),
        null,
        { timeout: 20_000 },
      );
      assert(!pageErrors.length, pageErrors.join("; "));
    });

    if (ADMIN_EMAIL && ADMIN_PASSWORD) {
      await check("admin sign-in", async () => {
        const res = await context.request.post(BASE + "/api/auth/sign-in/email", {
          data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
          headers: { origin: BASE },
        });
        assert(res.ok(), `status ${res.status()}`);
      });

      await check("admin overview renders", async () => {
        pageErrors.length = 0;
        await page.goto(BASE + "/admin", { waitUntil: "networkidle" });
        assert(!page.url().includes("/login"), "redirected to login");
        await page.getByText("Needs attention").waitFor({ timeout: 15_000 });
        assert(!pageErrors.length, pageErrors.join("; "));
      });

      await check("CMS rich-text editor loads", async () => {
        pageErrors.length = 0;
        await page.goto(BASE + "/admin/cms?category=home&tab=content", {
          waitUntil: "networkidle",
        });
        await page.locator(".note-editor").first().waitFor({ timeout: 20_000 });
        const buttons = await page.locator(".note-toolbar button").count();
        assert(buttons > 5, `${buttons} toolbar buttons`);
        assert(!pageErrors.length, pageErrors.join("; "));
        return `${buttons} toolbar buttons`;
      });
    } else {
      console.log("SKIP  admin checks (set SMOKE_ADMIN_EMAIL and SMOKE_ADMIN_PASSWORD)");
    }

    await browser.close();
  }
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed against ${BASE}`);
process.exit(failed.length ? 1 : 0);
