import { describe, expect, it } from "vitest";
import { LOCALES } from "./locales";
import { bn } from "./messages/bn";
import { en } from "./messages/en";
import { gu } from "./messages/gu";
import { hi } from "./messages/hi";
import { kn } from "./messages/kn";
import { ml } from "./messages/ml";
import { mr } from "./messages/mr";
import { pa } from "./messages/pa";
import { ta } from "./messages/ta";
import { te } from "./messages/te";

const catalogs = { en, hi, bn, ta, te, mr, gu, kn, ml, pa };

/** The old product name, in Latin letters and as each script wrote it. */
const OLD_NAME =
  /docbook|डॉकबुक|ডকবুক|ડૉકબુક|ಡಾಕ್\u200c?ಬುಕ್|ഡോക്\u200c?ബുക്ക്|ਡੌਕਬੁੱਕ|டாக்புக்|డాక్\u200c?బుక్/i;

function strings(value: unknown, path = ""): Array<[string, string]> {
  if (typeof value === "string") return [[path, value]];
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([k, v]) =>
    strings(v, path ? `${path}.${k}` : k),
  );
}

describe("product name in messages", () => {
  it("covers every locale", () => {
    expect(Object.keys(catalogs).sort()).toEqual([...LOCALES].sort());
  });

  it.each(Object.entries(catalogs))(
    "%s says DoctorX, never the code name",
    (_locale, catalog) => {
      const all = strings(catalog);
      expect(all.length).toBeGreaterThan(100);
      expect(all.filter(([, text]) => OLD_NAME.test(text))).toEqual([]);
      expect(catalog.common.brand).toBe("DoctorX");
      expect(catalog.theme.teal).toContain("DoctorX");
      expect(catalog.theme.cTeal).toContain("DoctorX");
    },
  );
});
