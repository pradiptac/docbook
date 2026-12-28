import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { LOCALES, t, type MessageKey } from "@docbook/i18n";
import {
  TOURISM_PARTNER_TEXT_KEYS,
  TOURISM_PARTNER_TEXT_VERSION,
  TOURISM_PHONE_TEXT_KEYS,
  TOURISM_PHONE_TEXT_VERSION,
} from "./partner-text";
import { tourismPartnerLastDay } from "./partner-requests";

/** Never change an old line: agreements point to it. Add one per version. */
const REQUEST_WORDS: Record<string, string> = { "1": "6193f41d07f3c5e5" };
const PHONE_WORDS: Record<string, string> = { "1": "b46eca0f7a1c83c7" };

const hashOf = (keys: readonly MessageKey[]) =>
  createHash("sha256")
    .update(
      JSON.stringify([LOCALES, LOCALES.map((l) => keys.map((k) => t(l, k)))]),
    )
    .digest("hex")
    .slice(0, 16);

describe.each([
  [
    "a request to a partner",
    TOURISM_PARTNER_TEXT_KEYS,
    REQUEST_WORDS[TOURISM_PARTNER_TEXT_VERSION],
  ],
  [
    "sharing a phone number",
    TOURISM_PHONE_TEXT_KEYS,
    PHONE_WORDS[TOURISM_PHONE_TEXT_VERSION],
  ],
] as const)("the words of %s", (_name, keys, saved) => {
  it("have a new version whenever they change", () => {
    expect(hashOf(keys)).toBe(saved);
  });

  it("are translated: no language shows the English words", () => {
    for (const key of keys) {
      for (const l of LOCALES) {
        if (l !== "en") expect(t(l, key), `${l} ${key}`).not.toBe(t("en", key));
      }
    }
  });
});

describe("how long a travel partner sees a request", () => {
  const now = new Date("2027-01-05T06:00:00Z");
  it("ends 14 days after the trip, near or far", () => {
    expect(tourismPartnerLastDay("2027-01-31", now)).toBe("2027-02-14");
    expect(tourismPartnerLastDay("2027-11-20", now)).toBe("2027-12-04");
  });
  it("ends after 90 days without travel dates", () => {
    expect(tourismPartnerLastDay(null, now)).toBe("2027-04-05");
  });
});
