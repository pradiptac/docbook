import { describe, expect, it } from "vitest";
import { t } from "./t";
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

describe("t", () => {
  it("returns English by default path", () => {
    expect(t("en", "nav.findCare")).toBe("Find care");
  });

  it("returns Hindi", () => {
    expect(t("hi", "nav.findCare")).toBe("डॉक्टर खोजें");
  });

  it("returns Tamil when that catalog defines the key", () => {
    expect(t("ta", "patient.askHint")).toBe("எளிய மொழியில் முன்பதிவு உதவி");
  });

  it("interpolates params", () => {
    expect(t("en", "auth.stepOf", { current: 2, total: 3 })).toBe(
      "Step 2 of 3",
    );
  });

  it("has translated theme names in every locale", () => {
    const catalogs = { en, hi, bn, ta, te, mr, gu, kn, ml, pa };
    const keys = [
      "indigo",
      "indigoDesc",
      "sage",
      "sageDesc",
      "dark",
      "darkDesc",
    ] as const;
    for (const [locale, catalog] of Object.entries(catalogs)) {
      for (const key of keys) {
        const value = catalog.theme[key];
        expect(value.trim(), `${locale}.theme.${key}`).not.toBe("");
        expect(value).not.toBe(`theme.${key}`);
        expect(t(locale as keyof typeof catalogs, `theme.${key}`)).toBe(value);
      }
    }
    for (const catalog of [hi, bn, ta, te, mr, gu, kn, ml, pa]) {
      expect(catalog.theme.darkDesc).not.toBe(en.theme.darkDesc);
      expect(catalog.theme.indigoDesc).not.toBe(en.theme.indigoDesc);
      expect(catalog.theme.sageDesc).not.toBe(en.theme.sageDesc);
    }
  });
});
