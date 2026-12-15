import { describe, expect, it } from "vitest";
import {
  apiKeyHasScope,
  hashApiKeySecret,
  mintApiKeySecret,
  parseBearerApiKey,
} from "./service";

describe("api-keys crypto helpers", () => {
  it("mints dbk_live secrets with stable hash and prefix", () => {
    const a = mintApiKeySecret();
    expect(a.secret.startsWith("dbk_live_")).toBe(true);
    expect(a.keyPrefix).toBe(a.secret.slice(0, 16));
    expect(a.keyHash).toBe(hashApiKeySecret(a.secret));
    expect(a.keyHash).toMatch(/^[a-f0-9]{64}$/);
    expect(mintApiKeySecret().secret).not.toBe(a.secret);
  });

  it("parses Bearer header and rejects non-partner tokens", () => {
    const { secret } = mintApiKeySecret();
    expect(parseBearerApiKey(`Bearer ${secret}`)).toBe(secret);
    expect(parseBearerApiKey(`bearer ${secret}`)).toBe(secret);
    expect(parseBearerApiKey("Bearer sk_live_abc")).toBeNull();
    expect(parseBearerApiKey("Basic abc")).toBeNull();
    expect(parseBearerApiKey(null)).toBeNull();
  });

  it("scope helper treats * as wildcard", () => {
    expect(apiKeyHasScope(["*"], "appointments:write")).toBe(true);
    expect(apiKeyHasScope(["appointments:read"], "appointments:write")).toBe(
      false,
    );
    expect(apiKeyHasScope(["appointments:read"], "appointments:read")).toBe(
      true,
    );
  });
});
