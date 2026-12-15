import { describe, expect, it } from "vitest";
import { t } from "./t";

describe("t", () => {
  it("returns English by default path", () => {
    expect(t("en", "nav.findCare")).toBe("Find care");
  });

  it("returns Hindi", () => {
    expect(t("hi", "nav.findCare")).toBe("डॉक्टर खोजें");
  });

  it("falls back to English for missing regional keys", () => {
    expect(t("ta", "patient.askHint")).toBe("Plain-language booking help");
  });

  it("interpolates params", () => {
    expect(t("en", "auth.stepOf", { current: 2, total: 3 })).toBe(
      "Step 2 of 3",
    );
  });
});
