import { describe, expect, it } from "vitest";
import { assertPublicWebhookUrl, isPrivateAddress } from "./public-host";

describe("webhook host guard", () => {
  it("flags internal addresses", () => {
    for (const ip of ["10.0.0.1", "172.20.1.1", "192.168.1.1", "169.254.169.254", "127.0.0.1", "::1", "::ffff:10.0.0.1", "fd00::1", "100.64.0.1"]) {
      expect(isPrivateAddress(ip)).toBe(true);
    }
    expect(isPrivateAddress("8.8.8.8")).toBe(false);
    expect(isPrivateAddress("2606:4700::1111")).toBe(false);
  });
  it("rejects literal internal URLs", async () => {
    await expect(assertPublicWebhookUrl("https://169.254.169.254/latest")).rejects.toThrow();
    await expect(assertPublicWebhookUrl("http://example.com")).rejects.toThrow();
  });
});
