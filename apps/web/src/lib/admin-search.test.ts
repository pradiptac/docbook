import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { bestMatches, matchScore } from "./admin-search-match";
import { adminSearchParts, PAGE_HEADINGS } from "./admin-search-parts";

const APP = path.resolve(__dirname, "../app");

function source(dir: string): string {
  return readdirSync(dir)
    .map((name) => path.join(dir, name))
    .map((file) => (statSync(file).isDirectory() ? source(file) : file.endsWith(".tsx") ? readFileSync(file, "utf8") : ""))
    .join("\n");
}

describe("admin search matching", () => {
  it("needs every word and prefers the name", () => {
    expect(matchScore("razor key", "Razorpay key ID")).toBeGreaterThan(0);
    expect(matchScore("razor fee", "Razorpay key ID")).toBe(0);
    const items = [
      { n: "Payments", w: "coupons" },
      { n: "Coupons", w: "" },
    ];
    expect(bestMatches(items, "coupon", (i) => [i.n, i.w], 5).map((i) => i.n)).toEqual(["Coupons", "Payments"]);
  });

  it("finds names with signs and accents", () => {
    expect(matchScore("q&a", "Health Q&A")).toBeGreaterThan(0);
    expect(matchScore("clinics and hospitals", "Clinics & Hospitals")).toBeGreaterThan(0);
  });
});

describe("parts inside admin pages", () => {
  const parts = adminSearchParts();

  it("gives every setting a readable name", () => {
    expect(parts.filter((p) => /^[a-z]+\.[a-z_]+$/.test(p.label)).map((p) => p.label)).toEqual([]);
    expect(parts.filter((p) => p.kind === "setting").length).toBeGreaterThan(100);
  });

  it("opens pages that exist and lists nothing twice", () => {
    const missing = parts.filter(
      (p) => !p.href.startsWith("/cms-builder/") && !existsSync(path.join(APP, p.href.split("?")[0]!, "page.tsx")),
    );
    expect(missing.map((p) => p.href)).toEqual([]);
    const keys = parts.map((p) => `${p.kind}:${p.href}:${p.anchor ?? p.label}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("names headings that are still on their page", () => {
    const gone = PAGE_HEADINGS.flatMap(([href, , headings]) => {
      const text = source(path.join(APP, href.split("?")[0]!));
      return headings.filter((h) => !text.includes(h)).map((h) => `${href}: ${h}`);
    });
    expect(gone).toEqual([]);
  });
});
