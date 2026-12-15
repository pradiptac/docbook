import { describe, expect, it } from "vitest";
import { createConsoleVideoRoomProvider } from "./provider";

describe("console VideoRoomProvider", () => {
  it("builds a mock join URL", async () => {
    const provider = createConsoleVideoRoomProvider("https://docbook.test");
    const room = await provider.createRoom("appt123");
    expect(room.provider).toBe("console");
    expect(room.joinUrl).toContain("/video/");
    expect(room.joinUrl).toContain("appointmentId=appt123");
  });
});
