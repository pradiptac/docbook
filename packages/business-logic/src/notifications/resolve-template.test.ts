import { describe, expect, it } from "vitest";
import { applyTemplateVars } from "./resolve-template";

describe("applyTemplateVars", () => {
  it("interpolates known keys", () => {
    expect(
      applyTemplateVars("Hi {{ patientName }}, see {{doctorName}}", {
        patientName: "Asha",
        doctorName: "Dr. Mehta",
      }),
    ).toBe("Hi Asha, see Dr. Mehta");
  });

  it("replaces missing keys with empty string", () => {
    expect(applyTemplateVars("x={{missing}}", {})).toBe("x=");
  });
});
