import { describe, expect, it } from "vitest";
import { checkThankYouText, outcomeShares, shortName } from "./outcomes";

describe("thank-you notes", () => {
  it("shows a first name and initial only", () => {
    expect(shortName("Asha Rao")).toBe("Asha R.");
    expect(shortName("Arjun Kumar Phonecall")).toBe("Arjun P.");
    expect(shortName("Meera")).toBe("Meera");
    expect(shortName("  ")).toBe("A patient");
    expect(shortName(null)).toBe("A patient");
  });

  it("keeps notes short and free of contact details", () => {
    expect(
      checkThankYouText("  Thank you   for listening so patiently. "),
    ).toBe("Thank you for listening so patiently.");
    expect(() => checkThankYouText("Thanks")).toThrow(/10 to 300/);
    expect(() => checkThankYouText("x".repeat(301))).toThrow(/10 to 300/);
    expect(() =>
      checkThankYouText("Great doctor, see www.example.com"),
    ).toThrow(/links/);
    expect(() => checkThankYouText("Call me on 98765 43210 anytime")).toThrow(
      /phone/,
    );
    expect(() => checkThankYouText("Write to me at a@b.co please")).toThrow(
      /emails/,
    );
  });
});

describe("day-3 outcomes", () => {
  it("counts only answered check-ins", () => {
    const s = outcomeShares([
      { feelingResponse: "better" },
      { feelingResponse: "better" },
      { feelingResponse: "better" },
      { feelingResponse: "same" },
      { feelingResponse: "worse" },
      { feelingResponse: null },
    ]);
    expect(s).toEqual({
      answered: 5,
      better: 3,
      same: 1,
      worse: 1,
      betterPct: 60,
      samePct: 20,
      worsePct: 20,
    });
  });

  it("has no percentages before anyone answers", () => {
    expect(outcomeShares([{ feelingResponse: null }]).betterPct).toBeNull();
  });
});
