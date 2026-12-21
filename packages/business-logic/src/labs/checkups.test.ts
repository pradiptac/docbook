import { describe, expect, it } from "vitest";
import { labTestSchema } from "@docbook/validation";
import { groupByAudience } from "./catalogue";

describe("health checkup grouping", () => {
  it("groups by audience in display order, unset counts as everyone", () => {
    const groups = groupByAudience([
      { id: "a", audience: "heart" },
      { id: "b", audience: null },
      { id: "c", audience: "women" },
      { id: "d", audience: "everyone" },
      { id: "e", audience: "unknown" },
    ]);
    expect(groups.map((g) => g.audience)).toEqual(["everyone", "women", "heart"]);
    expect(groups[0]!.items.map((i) => i.id)).toEqual(["b", "d", "e"]);
  });
});

describe("lab test form", () => {
  const base = { name: "Full body checkup", pricePaise: 99_900, turnaroundHours: 24, kind: "PACKAGE" as const };
  it("accepts an audience and doctor review", () => {
    const r = labTestSchema.parse({ ...base, audience: "seniors", reviewIncluded: true });
    expect(r.audience).toBe("seniors");
    expect(r.reviewIncluded).toBe(true);
  });
  it("defaults to no audience and no review", () => {
    const r = labTestSchema.parse(base);
    expect(r.audience).toBeNull();
    expect(r.reviewIncluded).toBe(false);
  });
  it("rejects an unknown audience", () => {
    expect(labTestSchema.safeParse({ ...base, audience: "pets" }).success).toBe(false);
  });
});
