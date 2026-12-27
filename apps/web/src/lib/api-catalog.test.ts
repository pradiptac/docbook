import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..", "..", "..");

describe("API catalogue", () => {
  it("docs/API_REFERENCE.md, API.md index and the generated catalogue match the route files (run pnpm api:catalog if this fails)", () => {
    expect(() =>
      execFileSync(process.execPath, [join(ROOT, "scripts/api-catalog.mjs"), "--check"], { stdio: "pipe" }),
    ).not.toThrow();
  });
});
