import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  parseWhatsAppBookingCommand,
  verifyTwilioWhatsAppSignature,
} from "./whatsapp-inbound";

describe("parseWhatsAppBookingCommand", () => {
  it("parses BOOK and CONFIRM", () => {
    expect(parseWhatsAppBookingCommand("BOOK dr-smith 2026-12-20T04:30:00.000Z")).toEqual({
      kind: "book",
      doctorSlug: "dr-smith",
      startsAt: "2026-12-20T04:30:00.000Z",
    });
    expect(parseWhatsAppBookingCommand("CONFIRM hold_123")).toEqual({
      kind: "confirm",
      holdId: "hold_123",
    });
    expect(parseWhatsAppBookingCommand("hello")).toEqual({ kind: "unknown" });
  });
});

describe("verifyTwilioWhatsAppSignature", () => {
  it("accepts a valid Twilio signature", () => {
    const authToken = "test_token";
    const url = "https://example.com/api/v1/notifications/whatsapp/inbound";
    const params = { From: "whatsapp:+919999999999", Body: "CONFIRM abc" };
    const sorted = Object.keys(params)
      .sort()
      .map((k) => `${k}${params[k as keyof typeof params]}`)
      .join("");
    const signature = createHmac("sha1", authToken)
      .update(url + sorted)
      .digest("base64");
    expect(
      verifyTwilioWhatsAppSignature({
        authToken,
        url,
        params,
        signature,
      }),
    ).toBe(true);
    expect(
      verifyTwilioWhatsAppSignature({
        authToken,
        url,
        params,
        signature: "bad",
      }),
    ).toBe(false);
  });
});
