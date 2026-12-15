import { describe, expect, it } from "vitest";
import { createConsoleAbdmProvider } from "./provider";

describe("console AbdmProvider", () => {
  it("links a well-formed ABHA number and address", async () => {
    const provider = createConsoleAbdmProvider();
    const result = await provider.link({
      abhaNumber: "91-1234-5678-9012",
      abhaAddress: "demo.user@sbx",
    });
    expect(result.verified).toBe(true);
    expect(result.abhaNumber).toBe("91123456789012");
    expect(result.abhaAddress).toBe("demo.user@sbx");
    expect(result.provider).toBe("console");
  });
});
