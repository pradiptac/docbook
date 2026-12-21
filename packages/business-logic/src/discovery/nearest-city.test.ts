import { describe, expect, it } from "vitest";
import { distanceKm, nearestKnownCity } from "./nearest-city";

describe("nearest city", () => {
  it("measures Bengaluru to Mysuru at about 128 km", () => {
    expect(Math.round(distanceKm(12.9716, 77.5946, 12.2958, 76.6394))).toBeGreaterThan(120);
    expect(Math.round(distanceKm(12.9716, 77.5946, 12.2958, 76.6394))).toBeLessThan(140);
  });

  it("names the closest large city", () => {
    expect(nearestKnownCity(12.93, 77.62)?.city).toBe("Bengaluru");
    expect(nearestKnownCity(22.6, 88.4)?.city).toBe("Kolkata");
  });

  it("returns nothing far from every city", () => {
    expect(nearestKnownCity(0, 0)).toBeNull();
  });
});
