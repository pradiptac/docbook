import { describe, expect, it } from "vitest";
import { createConsolePushProvider } from "./push-provider";

describe("push provider", () => {
  it("console provider records messages", async () => {
    const sink: Array<{ to: string; title: string }> = [];
    const provider = createConsolePushProvider(sink as never);
    const results = await provider.send([
      { to: "ExponentPushToken[test]", title: "Hi", body: "Body" },
    ]);
    expect(provider.name).toBe("console");
    expect(results).toHaveLength(1);
    expect(sink[0]?.title).toBe("Hi");
  });
});
