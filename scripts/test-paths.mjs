#!/usr/bin/env node
/**
 * Checks the main paths in a real browser before a deploy:
 *
 *   pnpm test:paths                 build the site, then test it
 *   pnpm test:paths --no-build      test the build that is there
 *   pnpm test:paths booking         only tests whose file or name matches
 *
 * First time: pnpm --filter @docbook/web exec playwright install chromium
 * (or point PLAYWRIGHT_CHROMIUM_PATH at a Chromium that is there already).
 *
 * Needs PostgreSQL (the server in DATABASE_URL or .env). It uses a database
 * of its own, <name>_paths_test, made new each time; the real one is never
 * opened. Payments, emails and SMS go to stand-ins (apps/web/e2e/support).
 * Exits 1 if any check fails. Report: apps/web/playwright-report/index.html
 */
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const web = path.join(root, "apps/web");
const PORT = process.env.TEST_PATHS_PORT || "3100";
const BASE = `http://localhost:${PORT}`;
const args = process.argv.slice(2);
const build = !args.includes("--no-build");
const filters = args.filter((a) => a !== "--no-build" && a !== "--");

const stop = (message) => {
  console.error(message);
  process.exit(1);
};
const fromEnvFile = () => {
  const file = path.join(root, ".env");
  const line = existsSync(file) && readFileSync(file, "utf8").match(/^DATABASE_URL=(.*)$/m);
  return line ? line[1].trim().replace(/^["']|["']$/g, "") : "";
};
const source = process.env.DATABASE_URL || fromEnvFile();
if (!source) stop("DATABASE_URL is not set and not in .env.");

const url = new URL(source);
const name = `${url.pathname.slice(1)}_paths_test`;
if (!/^[a-z0-9_]{1,63}$/i.test(name)) stop(`Cannot make a test database called ${name}.`);
const admin = new URL(source);
admin.pathname = "/postgres";
admin.search = "";
url.pathname = `/${name}`;

const browser =
  process.env.PLAYWRIGHT_CHROMIUM_PATH || createRequire(path.join(web, "package.json"))("@playwright/test").chromium.executablePath();
if (!existsSync(browser)) stop("The test browser is missing. Run once: pnpm --filter @docbook/web exec playwright install chromium");

const work = mkdtempSync(path.join(tmpdir(), "doctorx-paths-"));
// Only what is listed here reaches the site: no key from .env can be used by accident.
const passed = ["PATH", "HOME", "LANG", "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY", "NODE_EXTRA_CA_CERTS"];
const env = {
  ...Object.fromEntries(passed.filter((k) => process.env[k]).map((k) => [k, process.env[k]])),
  DATABASE_URL: url.href,
  NEXT_PUBLIC_APP_URL: BASE,
  BETTER_AUTH_URL: BASE,
  BETTER_AUTH_SECRET: "paths-test-only-not-a-real-secret-0000",
  DOCBOOK_UPLOAD_DIR: path.join(work, "uploads"),
  RAZORPAY_KEY_ID: "rzp_test_paths",
  RAZORPAY_KEY_SECRET: "paths-test",
  RAZORPAY_WEBHOOK_SECRET: "paths-test-webhook",
  RESEND_API_KEY: "paths-test",
  EMAIL_FROM: "DoctorX <test@example.com>",
  API_RATE_LIMIT: "5000",
  E2E_MAIL_LOG: path.join(work, "mail.jsonl"),
  NEXT_TELEMETRY_DISABLED: "1",
};

let server;
const clean = () => {
  server?.kill("SIGTERM");
  rmSync(work, { recursive: true, force: true });
};
process.on("SIGINT", () => {
  clean();
  process.exit(130);
});
const run = (label, command, argv, cwd, extra = {}) => {
  const started = Date.now();
  process.stdout.write(`${label}… `);
  const r = spawnSync(command, argv, { cwd, env: { ...env, ...extra }, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) {
    console.log("failed");
    console.error(`${r.stdout ?? ""}${r.stderr ?? ""}${r.error ?? ""}`.slice(-4000));
    clean();
    process.exit(1);
  }
  console.log(`${Math.round((Date.now() - started) / 1000)} s`);
};

const { Client } = createRequire(path.join(root, "packages/database/package.json"))("pg");
const db = new Client({ connectionString: admin.href });
await db.connect().catch((e) => stop(`PostgreSQL does not answer: ${e.message}`));
await db.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
await db.query(`CREATE DATABASE "${name}"`);
await db.end();
run("Test database", "pnpm", ["-s", "db:migrate"], root);
run("First data", "pnpm", ["-s", "db:seed"], root);
if (build) run("Building the site", "pnpm", ["exec", "next", "build"], web, { NODE_OPTIONS: "--max-old-space-size=4096" });

const standalone = path.join(web, ".next/standalone/apps/web");
if (!existsSync(path.join(standalone, "server.js"))) stop("No build found. Run without --no-build.");
cpSync(path.join(web, ".next/static"), path.join(standalone, ".next/static"), { recursive: true });
cpSync(path.join(web, "public"), path.join(standalone, "public"), { recursive: true });

const serverLog = path.join(web, ".next/paths-server.log");
const out = openSync(serverLog, "w");
server = spawn(process.execPath, ["--import", path.join(web, "e2e/support/fakes.mjs"), "server.js"], {
  cwd: standalone,
  env: { ...env, NODE_ENV: "production", PORT, HOSTNAME: "localhost" },
  stdio: ["ignore", out, out],
});
let up = false;
for (let i = 0; i < 60 && !up && server.exitCode === null; i++) {
  await new Promise((r) => setTimeout(r, 500));
  up = await fetch(`${BASE}/api/v1/health`).then(
    (r) => r.ok,
    () => false,
  );
}
if (!up || server.exitCode !== null) {
  clean();
  stop(`The site did not start (is port ${PORT} in use?). See ${serverLog}`);
}

const tests = spawnSync("pnpm", ["exec", "playwright", "test", ...filters], {
  cwd: web,
  env: { ...env, PLAYWRIGHT_BASE_URL: BASE, PLAYWRIGHT_CHROMIUM_PATH: browser },
  stdio: "inherit",
});
clean();
const report = path.join(web, "playwright-report");
if (existsSync(report)) cpSync(serverLog, path.join(report, "site.log"));
if (tests.status !== 0) stop(`\nSomething is broken: do not deploy. What went wrong, with pictures: apps/web/playwright-report/index.html`);
console.log("\nAll main paths work.");
