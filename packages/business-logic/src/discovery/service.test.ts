import { describe, expect, it } from "vitest";
import { doctorSearchQuerySchema, clinicSearchQuerySchema } from "@docbook/validation";

describe("discovery query schemas", () => {
  it("accepts doctor filters", () => {
    const parsed = doctorSearchQuerySchema.parse({
      q: "Sharma",
      city: "Bengaluru",
      speciality: "cardiology",
    });
    expect(parsed.limit).toBe(20);
    expect(parsed.city).toBe("Bengaluru");
  });

  it("accepts clinic filters", () => {
    const parsed = clinicSearchQuerySchema.parse({ city: "Mumbai", limit: "10" });
    expect(parsed.limit).toBe(10);
  });
});
