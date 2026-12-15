import { describe, expect, it } from "vitest";
import {
  mintOauthAccessToken,
  mintOauthClientCredentials,
  parseBearerOauthAccessToken,
} from "./service";

describe("oauth helpers", () => {
  it("mints client id/secret with expected prefixes", () => {
    const creds = mintOauthClientCredentials();
    expect(creds.clientId.startsWith("dbk_cid_")).toBe(true);
    expect(creds.clientSecret.startsWith("dbk_csec_")).toBe(true);
    expect(creds.clientSecretHash).toHaveLength(64);
    expect(creds.clientSecretPrefix).toHaveLength(16);
  });

  it("parses Bearer access tokens only", () => {
    const { accessToken } = mintOauthAccessToken();
    expect(parseBearerOauthAccessToken(`Bearer ${accessToken}`)).toBe(
      accessToken,
    );
    expect(parseBearerOauthAccessToken("Bearer dbk_live_abc")).toBeNull();
    expect(parseBearerOauthAccessToken(null)).toBeNull();
  });
});
