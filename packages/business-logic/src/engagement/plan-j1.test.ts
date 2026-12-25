import { describe, expect, it } from "vitest";
import {
  eveReminderTime,
  istLabel,
  reminderTime,
  stepTime,
} from "./procedures";
import { PROCEDURE_LIBRARY } from "./procedure-library";

// 26/12/2026 08:00 IST = 02:30 UTC
const at8am = new Date("2026-12-26T02:30:00Z");

describe("procedure timing", () => {
  it("labels times in IST with dd/mm/yyyy", () => {
    expect(istLabel(at8am)).toBe("8:00 am, 26/12/2026");
    expect(istLabel(new Date("2026-12-25T16:30:00Z"))).toBe(
      "10:00 pm, 25/12/2026",
    );
  });
  it("works out when a step applies", () => {
    expect(stepTime(at8am, 0)).toBeNull();
    expect(istLabel(stepTime(at8am, 6)!)).toBe("2:00 am, 26/12/2026");
    expect(istLabel(stepTime(at8am, 2)!)).toBe("6:00 am, 26/12/2026");
  });
  it("reminds an hour ahead in the daytime", () => {
    // 2 pm procedure, stop drinking at 12 noon, remind at 11 am
    const at2pm = new Date("2026-12-26T08:30:00Z");
    expect(istLabel(reminderTime(stepTime(at2pm, 2)!))).toBe(
      "11:00 am, 26/12/2026",
    );
  });
  it("moves night reminders to 9 pm the evening before", () => {
    // stop eating at 2 am: reminder would be 1 am, goes at 9 pm on 25/12
    expect(istLabel(reminderTime(stepTime(at8am, 6)!))).toBe(
      "9:00 pm, 25/12/2026",
    );
    // stop drinking at 6 am: reminder 5 am, also 9 pm the evening before
    expect(istLabel(reminderTime(stepTime(at8am, 2)!))).toBe(
      "9:00 pm, 25/12/2026",
    );
    // 11:30 pm step: reminder 10:30 pm moves back to 9 pm the same evening
    const late = new Date("2026-12-25T18:00:00Z");
    expect(istLabel(reminderTime(late))).toBe("9:00 pm, 25/12/2026");
  });
  it("sends the evening note at 6 pm the day before", () => {
    expect(istLabel(eveReminderTime(at8am))).toBe("6:00 pm, 25/12/2026");
  });
});

describe("procedure library", () => {
  it("has English and Hindi for every ready-made entry", () => {
    for (const t of PROCEDURE_LIBRARY.filter((x) => x.key !== "custom")) {
      expect(t.infoEn.length).toBeGreaterThan(100);
      expect(t.infoHi.length).toBeGreaterThan(100);
      expect(t.infoEn).toMatch(/Call the clinic/);
      for (const s of t.steps) {
        expect(s.textHi).toBeTruthy();
        if (s.remind) expect(s.hoursBefore).toBeGreaterThan(0);
      }
      expect(new Set(t.steps.map((s) => s.id)).size).toBe(t.steps.length);
    }
  });
  it("never tells the patient to stop a medicine on its own", () => {
    for (const t of PROCEDURE_LIBRARY)
      for (const s of t.steps.filter((x) => x.kind === "medicine"))
        expect(s.text).toMatch(/doctor/);
  });
});
