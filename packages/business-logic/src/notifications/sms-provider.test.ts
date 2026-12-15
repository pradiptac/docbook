import { describe, expect, it } from "vitest";
import { createConsoleSmsProvider } from "./sms-provider";

describe("sms provider", () => {
  it("console provider records sms", async () => {
    const sink: Array<{ to: string; body: string }> = [];
    const provider = createConsoleSmsProvider(sink);
    const result = await provider.send({
      to: "+919999999999",
      body: "Hello",
      channel: "sms",
    });
    expect(result.provider).toBe("console");
    expect(sink[0]?.to).toBe("+919999999999");
  });
});
