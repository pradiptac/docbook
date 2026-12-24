import { describe, expect, it } from "vitest";
import {
  certificateStatement,
  daysInclusive,
  parseCertificateInput,
} from "./certificates";

const visit = new Date("2026-12-20T05:00:00Z");

describe("parseCertificateInput", () => {
  it("accepts sick leave and counts days inclusively", () => {
    const c = parseCertificateInput(
      {
        kind: "SICK_LEAVE",
        restFrom: "2026-12-20",
        restTo: "2026-12-22",
        diagnosis: " Viral fever ",
      },
      visit,
    );
    expect(c.diagnosis).toBe("Viral fever");
    expect(daysInclusive(c.restFrom!, c.restTo!)).toBe(3);
  });

  it("rejects bad ranges", () => {
    expect(() =>
      parseCertificateInput(
        { kind: "SICK_LEAVE", restFrom: "2026-12-22", restTo: "2026-12-20" },
        visit,
      ),
    ).toThrow(/on or after/);
    expect(() =>
      parseCertificateInput(
        { kind: "SICK_LEAVE", restFrom: "2026-12-01", restTo: "2026-12-20" },
        visit,
      ),
    ).toThrow(/7 days before/);
    expect(() =>
      parseCertificateInput(
        { kind: "SICK_LEAVE", restFrom: "2026-12-20", restTo: "2027-04-20" },
        visit,
      ),
    ).toThrow(/90 days/);
    expect(() => parseCertificateInput({ kind: "FITNESS" }, visit)).toThrow(
      /resume/,
    );
    expect(() => parseCertificateInput({ kind: "OTHER" }, visit)).toThrow(
      /sick leave or fitness/,
    );
  });
});

describe("certificateStatement", () => {
  it("writes the sick-leave sentence with dd/mm/yyyy dates", () => {
    const c = parseCertificateInput(
      {
        kind: "SICK_LEAVE",
        restFrom: "2026-12-20",
        restTo: "2026-12-22",
        diagnosis: "viral fever",
      },
      visit,
    );
    expect(
      certificateStatement(
        c,
        { name: "Arjun Rao", age: 38 },
        visit.toISOString(),
      ),
    ).toBe(
      "This is to certify that Arjun Rao, aged 38 years, was examined by me on 20/12/2026 and was found to be suffering from viral fever. In my opinion, they need rest from 20/12/2026 to 22/12/2026 (3 days) to recover.",
    );
  });

  it("writes the fitness sentence", () => {
    const c = parseCertificateInput(
      { kind: "FITNESS", fitFrom: "2026-12-23" },
      visit,
    );
    expect(
      certificateStatement(
        c,
        { name: "Arjun Rao", age: null },
        visit.toISOString(),
      ),
    ).toBe(
      "This is to certify that Arjun Rao was examined by me on 20/12/2026. In my opinion, they are fit to resume normal duties from 23/12/2026.",
    );
  });
});
