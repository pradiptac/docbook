import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../../..");

/** Where text that people can read is written (packages/i18n has its own guard). */
const SCAN = [
  "apps/web/src",
  "apps/web/public",
  "apps/mobile/app",
  "apps/mobile/components",
  "apps/mobile/lib",
  "apps/mobile/app.json",
  "packages/api-client/src",
  "packages/business-logic/src",
  "packages/database/prisma/seed.ts",
  "packages/validation/src",
  "workers/src",
];

/** The only places the capitalised code name may stay, and why. */
const ALLOWED: Array<[file: string, text: string]> = [
  // Header names and the user agent partners already check for.
  ["apps/web/src/proxy.ts", "X-Docbook-Signature"],
  [
    "apps/web/src/app/clinic/(portal)/webhooks/webhooks-manager.tsx",
    "X-Docbook-Signature",
  ],
  ["packages/business-logic/src/webhooks/service.ts", "X-Docbook-Signature"],
  ["packages/business-logic/src/webhooks/service.ts", "X-Docbook-Event"],
  ["packages/business-logic/src/webhooks/service.ts", "X-Docbook-Delivery-Id"],
  ["packages/business-logic/src/webhooks/service.ts", "X-Docbook-Timestamp"],
  ["packages/business-logic/src/webhooks/service.ts", "Docbook-Webhooks/1.0"],
  // SMS wording registered with operators; an admin switches it in settings.
  [
    "packages/business-logic/src/notifications/sms-brand.ts",
    'DEFAULT_SMS_BRAND = "Docbook"',
  ],
  [
    "apps/web/src/app/admin/settings/settings-meta.ts",
    'Blank keeps \\"Docbook\\"',
  ],
  ["packages/database/prisma/seed.ts", "Docbook: appointment with"],
  // Legal name on invoices, until the owner gives the registered one.
  [
    "packages/business-logic/src/invoices/seller.ts",
    "Docbook Health Technologies",
  ],
];

function files(rel: string): string[] {
  if (statSync(path.join(ROOT, rel)).isFile()) return [rel];
  return readdirSync(path.join(ROOT, rel), { withFileTypes: true }).flatMap(
    (e) => {
      const child = `${rel}/${e.name}`;
      if (e.isDirectory())
        return e.name === "node_modules" || e.name === "vendor"
          ? []
          : files(child);
      return /\.(tsx?|jsx?|css|json|svg|html|txt)$/.test(e.name) &&
        !/\.(test|spec)\.tsx?$/.test(e.name)
        ? [child]
        : [];
    },
  );
}

describe("product name in source", () => {
  it("shows DoctorX, not the code name Docbook", () => {
    const all = SCAN.flatMap(files);
    expect(all.length).toBeGreaterThan(500);
    const hits: string[] = [];
    for (const file of all) {
      let text = readFileSync(path.join(ROOT, file), "utf8");
      for (const [where, allowed] of ALLOWED)
        if (where === file) text = text.replaceAll(allowed, "");
      text.split("\n").forEach((line, i) => {
        // Whole word only: identifiers such as DocbookLogo are code.
        if (/\bDocbook\b/.test(line))
          hits.push(`${file}:${i + 1}: ${line.trim().slice(0, 120)}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
