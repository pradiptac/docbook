import { describe, expect, it } from "vitest";
import {
  buildDirectionsUrl,
  buildGoogleMapsUrl,
  parseGoogleMapsUrl,
} from "./maps";

describe("parseGoogleMapsUrl", () => {
  it("parses @lat,lng URLs", () => {
    expect(
      parseGoogleMapsUrl(
        "https://www.google.com/maps/place/Foo/@12.9716,77.5946,17z",
      ),
    ).toEqual({ latitude: 12.9716, longitude: 77.5946 });
  });

  it("parses q=lat,lng", () => {
    expect(
      parseGoogleMapsUrl("https://maps.google.com/?q=28.6139,77.2090"),
    ).toEqual({ latitude: 28.6139, longitude: 77.209 });
  });

  it("builds directions links", () => {
    expect(buildDirectionsUrl(12.97, 77.59)).toContain("destination=12.97,77.59");
    expect(buildGoogleMapsUrl(12.97, 77.59)).toContain("q=12.97,77.59");
  });
});
