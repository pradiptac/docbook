import { describe, expect, it } from "vitest";
import {
  appointmentCancelledEmail,
  appointmentConfirmedEmail,
} from "./templates";

describe("notification templates", () => {
  it("renders confirmed appointment email", () => {
    const msg = appointmentConfirmedEmail({
      patientName: "Asha",
      doctorName: "Dr. Mehta",
      startsAt: new Date("2026-12-20T04:30:00.000Z"),
      locationLabel: "Koramangala Clinic, Bengaluru",
      appUrl: "https://docbook.example",
    });
    expect(msg.subject).toContain("Dr. Mehta");
    expect(msg.text).toContain("Asha");
    expect(msg.text).toContain("Koramangala Clinic");
    expect(msg.html).toContain("confirmed");
    expect(msg.html).toContain("/patient/appointments");
  });

  it("renders cancelled appointment email with reason", () => {
    const msg = appointmentCancelledEmail({
      patientName: "Asha",
      doctorName: "Dr. Mehta",
      startsAt: new Date("2026-12-20T04:30:00.000Z"),
      reason: "Doctor unavailable",
      appUrl: "https://docbook.example",
    });
    expect(msg.subject).toContain("cancelled");
    expect(msg.text).toContain("Doctor unavailable");
    expect(msg.html).toContain("Find care");
  });
});
