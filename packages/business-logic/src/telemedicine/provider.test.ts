import { afterEach, describe, expect, it } from "vitest";
import {
  createConsoleVideoRoomProvider,
  createTwilioVideoRoomProvider,
} from "./provider";

describe("console VideoRoomProvider", () => {
  it("builds a mock join URL", async () => {
    const provider = createConsoleVideoRoomProvider("https://docbook.test");
    const room = await provider.createRoom("appt123", "user_abc");
    expect(room.provider).toBe("console");
    expect(room.joinUrl).toContain("/video/");
    expect(room.joinUrl).toContain("appointmentId=appt123");
  });
});

describe("twilio VideoRoomProvider", () => {
  afterEach(() => {
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_API_KEY_SID;
    delete process.env.TWILIO_API_KEY_SECRET;
  });

  it("mints distinct tokens per identity for create and rejoin", async () => {
    process.env.TWILIO_ACCOUNT_SID = "ACtestaccountsid000000000000000000";
    process.env.TWILIO_API_KEY_SID = "SKtestapikeysid0000000000000000000";
    process.env.TWILIO_API_KEY_SECRET = "testsecret";
    const provider = createTwilioVideoRoomProvider("https://docbook.test");
    const room = await provider.createRoom("appt456", "user_patient");
    expect(room.provider).toBe("twilio");
    expect(room.accessToken?.split(".")).toHaveLength(3);
    const remint = await provider.mintAccessToken?.(
      "appt456",
      room.roomId,
      "user_doctor",
    );
    expect(remint?.split(".")).toHaveLength(3);
    expect(remint).not.toBe(room.accessToken);
  });
});
