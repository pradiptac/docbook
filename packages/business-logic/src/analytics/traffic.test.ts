import { describe, expect, it } from "vitest";
import { change, cleanPath, istDay, parseUserAgent, rangeFor, referrerHost, visitorHash } from "./traffic";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36";
const WIN_EDGE = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0";

describe("parseUserAgent", () => {
  it("reads device, browser and OS", () => {
    expect(parseUserAgent(IPHONE)).toEqual({ bot: false, device: "mobile", browser: "Safari", os: "iOS" });
    expect(parseUserAgent(ANDROID_CHROME)).toMatchObject({ device: "mobile", browser: "Chrome", os: "Android" });
    expect(parseUserAgent(WIN_EDGE)).toMatchObject({ device: "desktop", browser: "Edge", os: "Windows" });
  });
  it("flags bots and empty agents", () => {
    expect(parseUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)").bot).toBe(true);
    expect(parseUserAgent("").bot).toBe(true);
  });
});

describe("visitorHash", () => {
  it("is stable within a day and changes the next day", () => {
    const d1 = new Date("2026-12-21T00:00:00Z");
    const d2 = new Date("2026-12-22T00:00:00Z");
    expect(visitorHash("1.2.3.4", IPHONE, d1, "s")).toBe(visitorHash("1.2.3.4", IPHONE, d1, "s"));
    expect(visitorHash("1.2.3.4", IPHONE, d1, "s")).not.toBe(visitorHash("1.2.3.4", IPHONE, d2, "s"));
    expect(visitorHash("1.2.3.4", IPHONE, d1, "s")).not.toContain("1.2.3.4");
  });
});

describe("helpers", () => {
  it("keeps only outside referrer hosts", () => {
    expect(referrerHost("https://www.google.com/search?q=x", "docbook.in")).toBe("google.com");
    expect(referrerHost("https://docbook.in/doctors", "docbook.in")).toBeNull();
    expect(referrerHost("not a url", null)).toBeNull();
  });
  it("drops query strings from paths", () => {
    expect(cleanPath("/search?q=fever&phone=999")).toBe("/search");
  });
  it("uses the Indian calendar day", () => {
    expect(istDay(new Date("2026-12-21T20:00:00Z")).toISOString().slice(0, 10)).toBe("2026-12-22");
  });
  it("builds a range and the period before it", () => {
    const { current, previous } = rangeFor(7, new Date("2026-12-21T06:00:00Z"));
    expect(current.from.toISOString().slice(0, 10)).toBe("2026-12-15");
    expect(previous.to.toISOString().slice(0, 10)).toBe("2026-12-14");
  });
  it("computes percent change", () => {
    expect(change(150, 100)).toBe(50);
    expect(change(5, 0)).toBeNull();
    expect(change(0, 0)).toBe(0);
  });
});
