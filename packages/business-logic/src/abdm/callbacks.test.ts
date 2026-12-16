import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { AuthorizationError } from "../authz/permissions";
import { verifyAbdmCallbackAuth } from "./callbacks";

describe("verifyAbdmCallbackAuth", () => {
  afterEach(() => {
    delete process.env.ABDM_CALLBACK_SECRET;
    delete process.env.ABDM_CLIENT_SECRET;
  });

  it("allows unsigned callbacks when no secret configured", () => {
    expect(() =>
      verifyAbdmCallbackAuth(new Headers(), "{}"),
    ).not.toThrow();
  });

  it("rejects missing signature when secret is set", () => {
    process.env.ABDM_CALLBACK_SECRET = "test-secret";
    expect(() => verifyAbdmCallbackAuth(new Headers(), "{}")).toThrow(
      AuthorizationError,
    );
  });

  it("accepts valid HMAC signature", () => {
    process.env.ABDM_CALLBACK_SECRET = "test-secret";
    const body = '{"requestId":"r1"}';
    const sig = createHmac("sha256", "test-secret").update(body).digest("hex");
    const headers = new Headers({ "x-abdm-signature": sig });
    expect(() => verifyAbdmCallbackAuth(headers, body)).not.toThrow();
  });

  it("accepts shared secret header", () => {
    process.env.ABDM_CALLBACK_SECRET = "test-secret";
    const headers = new Headers({ "x-abdm-shared-secret": "test-secret" });
    expect(() => verifyAbdmCallbackAuth(headers, "{}")).not.toThrow();
  });
});
