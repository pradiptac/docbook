import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { LOCALES, t } from "@docbook/i18n";
import {
  TOURISM_CONSENT_TEXT_KEYS,
  TOURISM_CONSENT_TEXT_VERSION,
} from "./consent-text";

/** Never change an old line: saved consents point to it. Add one per version. */
const WORDS: Record<string, string> = {
  "1": "6f48f1adcccfe09e",
};

it("has a new version whenever the consent words change", () => {
  const words = LOCALES.map((l) => TOURISM_CONSENT_TEXT_KEYS.map((k) => t(l, k)));
  const hash = createHash("sha256")
    .update(JSON.stringify([LOCALES, words]))
    .digest("hex")
    .slice(0, 16);
  expect(hash).toBe(WORDS[TOURISM_CONSENT_TEXT_VERSION]);
});

it("is translated: no language shows the English words", () => {
  for (const key of TOURISM_CONSENT_TEXT_KEYS) {
    for (const l of LOCALES) {
      if (l !== "en") expect(t(l, key), `${l} ${key}`).not.toBe(t("en", key));
    }
  }
});
