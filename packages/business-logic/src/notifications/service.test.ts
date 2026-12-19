import { describe, expect, it, vi } from "vitest";

vi.mock("@docbook/queue", () => ({
  enqueueEmailRetry: vi.fn(async () => false),
}));

vi.mock("./push", () => ({
  pushAppointmentConfirmed: vi.fn(async () => undefined),
  pushAppointmentCancelled: vi.fn(async () => undefined),
}));

vi.mock("./sms", () => ({
  smsAppointmentConfirmed: vi.fn(async () => undefined),
  smsAppointmentCancelled: vi.fn(async () => undefined),
}));

import { enqueueEmailRetry } from "@docbook/queue";
import {
  createConsoleEmailProvider,
  type EmailMessage,
} from "./provider";
import {
  notifyAppointmentCancelled,
  notifyAppointmentConfirmed,
} from "./service";

function fakeAppointment() {
  return {
    id: "appt_1",
    patientUserId: "user_1",
    startsAt: new Date("2026-12-20T04:30:00.000Z"),
    doctor: { id: "doc_1", slug: "dr-mehta", displayName: "Dr. Mehta", consultationFeePaise: 50000 },
    familyMember: null,
    practiceLocation: {
      id: "loc_1",
      name: "Clinic A",
      city: "Bengaluru",
      state: "KA",
      timezone: "Asia/Kolkata",
    },
    clinicBranch: null,
  } as never;
}

describe("notification service", () => {
  it("sends confirmed email and audits success", async () => {
    const sink: EmailMessage[] = [];
    const provider = createConsoleEmailProvider(sink);
    const auditCreate = vi.fn(async () => ({}));
    const db = {
      user: {
        findUnique: vi.fn(async () => ({
          email: "asha@example.com",
          name: "Asha",
        })),
      },
      auditLog: { create: auditCreate },
    };

    await notifyAppointmentConfirmed(db as never, fakeAppointment(), provider);

    expect(sink).toHaveLength(1);
    expect(sink[0]?.to).toBe("asha@example.com");
    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "notification.appointment_confirmed",
          entityId: "appt_1",
        }),
      }),
    );
  });

  it("audits failure when provider throws", async () => {
    const provider = {
      name: "broken",
      send: async () => {
        throw new Error("smtp down");
      },
    };
    const auditCreate = vi.fn(async () => ({}));
    const db = {
      user: {
        findUnique: vi.fn(async () => ({
          email: "asha@example.com",
          name: "Asha",
        })),
      },
      auditLog: { create: auditCreate },
    };

    await notifyAppointmentCancelled(
      db as never,
      fakeAppointment(),
      "Changed plans",
      provider,
    );

    expect(auditCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "notification.appointment_cancelled_failed",
        }),
      }),
    );
    expect(enqueueEmailRetry).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: "cancelled",
        appointmentId: "appt_1",
      }),
    );
  });

  it("skips enqueue and fails the job when enqueueRetryOnFailure is false", async () => {
    vi.mocked(enqueueEmailRetry).mockClear();
    const provider = {
      name: "broken",
      send: async () => {
        throw new Error("smtp down");
      },
    };
    const db = {
      user: {
        findUnique: vi.fn(async () => ({
          email: "asha@example.com",
          name: "Asha",
        })),
      },
      auditLog: { create: vi.fn(async () => ({})) },
    };

    // Inside the retry worker the error is rethrown so BullMQ's backoff retries.
    await expect(
      notifyAppointmentConfirmed(db as never, fakeAppointment(), provider, {
        enqueueRetryOnFailure: false,
      }),
    ).rejects.toThrow("smtp down");

    expect(enqueueEmailRetry).not.toHaveBeenCalled();
    expect(db.auditLog.create).toHaveBeenCalled();
  });
});
