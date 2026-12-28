import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { LOCALES, t } from "@docbook/i18n";
import {
  TOURISM_REQUEST_TEXT_KEYS,
  TOURISM_REQUEST_TEXT_VERSION,
} from "./request-text";

/** Never change an old line: sent requests point to it. Add one per version. */
const WORDS: Record<string, string> = {
  "1": "2acefe3da1c3388c",
};

it("has a new version whenever the words a patient agrees to change", () => {
  const words = LOCALES.map((l) =>
    TOURISM_REQUEST_TEXT_KEYS.map((k) => t(l, k)),
  );
  const hash = createHash("sha256")
    .update(JSON.stringify([LOCALES, words]))
    .digest("hex")
    .slice(0, 16);
  expect(hash).toBe(WORDS[TOURISM_REQUEST_TEXT_VERSION]);
});

it("is translated: no language shows the English words", () => {
  for (const key of TOURISM_REQUEST_TEXT_KEYS) {
    for (const l of LOCALES) {
      if (l !== "en") expect(t(l, key), `${l} ${key}`).not.toBe(t("en", key));
    }
  }
});
