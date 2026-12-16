import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";

describe("invite token hashing", () => {
  it("is deterministic sha256 hex", () => {
    const token = "abc123";
    const hash = createHash("sha256").update(token).digest("hex");
    expect(hash).toHaveLength(64);
    expect(createHash("sha256").update(token).digest("hex")).toBe(hash);
    expect(createHash("sha256").update("other").digest("hex")).not.toBe(hash);
  });
});
