import { describe, expect, it } from "vitest";
import { fillReminderTemplate } from "./reminders";

describe("reminder template", () => {
  it("fills vars and uses {{link}} when present", () => {
    expect(fillReminderTemplate("Visit with {{doctorName}} on {{when}}: {{link}}", { doctorName: "Dr A", when: "22 Dec", link: "https://x/v/t" })).toBe(
      "Visit with Dr A on 22 Dec: https://x/v/t",
    );
  });
  it("appends the link when the template lacks it", () => {
    expect(fillReminderTemplate("Visit with {{doctorName}}. ", { doctorName: "Dr A", link: "https://x/v/t" })).toBe(
      "Visit with Dr A. Confirm or cancel: https://x/v/t",
    );
  });
  it("leaves templates alone without a link", () => {
    expect(fillReminderTemplate("Hi {{doctorName}}", { doctorName: "Dr A" })).toBe("Hi Dr A");
  });
});
