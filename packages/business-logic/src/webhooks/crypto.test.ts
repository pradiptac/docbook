import { describe, expect, it } from "vitest";
import {
  decryptWebhookSecret,
  encryptWebhookSecret,
  mintWebhookSigningSecret,
  signWebhookBody,
} from "./crypto";

describe("webhook crypto", () => {
  it("round-trips encrypted secrets", () => {
    const { secret, secretPrefix, secretEncrypted } = mintWebhookSigningSecret();
    expect(secret.startsWith("whsec_")).toBe(true);
    expect(secretPrefix).toBe(secret.slice(0, 12));
    expect(decryptWebhookSecret(secretEncrypted)).toBe(secret);
    expect(decryptWebhookSecret(encryptWebhookSecret("abc"))).toBe("abc");
  });

  it("signs raw body with HMAC-SHA256 hex", () => {
    const sig = signWebhookBody("whsec_test", '{"ok":true}');
    expect(sig).toMatch(/^[a-f0-9]{64}$/);
    expect(signWebhookBody("whsec_test", '{"ok":true}')).toBe(sig);
    expect(signWebhookBody("whsec_other", '{"ok":true}')).not.toBe(sig);
  });
});
