import { describe, expect, it } from "vitest";
import { daysFromDuration, timesFromFrequency } from "./medicines";
import { sniffRecordMime } from "../storage/upload-safety";

describe("timesFromFrequency", () => {
  it("reads 1-0-1 style patterns", () => {
    expect(timesFromFrequency("1-0-1")).toEqual(["08:00", "21:00"]);
    expect(timesFromFrequency("1-1-1")).toHaveLength(3);
    expect(timesFromFrequency("0-0-1")).toEqual(["21:00"]);
    expect(timesFromFrequency("0-0-0")).toEqual(["08:00"]);
  });
  it("reads abbreviations and words", () => {
    expect(timesFromFrequency("BD")).toEqual(["09:00", "21:00"]);
    expect(timesFromFrequency("TDS")).toEqual(["08:00", "14:00", "21:00"]);
    expect(timesFromFrequency("QID")).toHaveLength(4);
    expect(timesFromFrequency("twice daily")).toEqual(["09:00", "21:00"]);
    expect(timesFromFrequency("HS")).toEqual(["21:30"]);
    expect(timesFromFrequency("OD")).toEqual(["09:00"]);
  });
  it("gives no fixed time for as-needed medicines", () => {
    expect(timesFromFrequency("SOS")).toEqual([]);
    expect(timesFromFrequency("as needed")).toEqual([]);
  });
});

describe("daysFromDuration", () => {
  it("parses days, weeks and months", () => {
    expect(daysFromDuration("5 days")).toBe(5);
    expect(daysFromDuration("10d")).toBe(10);
    expect(daysFromDuration("2 weeks")).toBe(14);
    expect(daysFromDuration("1 month")).toBe(30);
    expect(daysFromDuration("7")).toBe(7);
  });
  it("treats ongoing or unknown as open-ended", () => {
    expect(daysFromDuration("continue")).toBeNull();
    expect(daysFromDuration("long term")).toBeNull();
    expect(daysFromDuration("as advised")).toBeNull();
  });
});

describe("sniffRecordMime", () => {
  it("accepts PDF, JPEG, PNG and WebP by their bytes", () => {
    expect(sniffRecordMime(Buffer.from("%PDF-1.7 ..."))).toBe("application/pdf");
    expect(sniffRecordMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe("image/jpeg");
    expect(sniffRecordMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe("image/png");
    expect(sniffRecordMime(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]))).toBe("image/webp");
  });
  it("rejects anything else, whatever the file name says", () => {
    expect(() => sniffRecordMime(Buffer.from("<html><script>"))).toThrow(/PDF, JPG, PNG or WebP/);
    expect(() => sniffRecordMime(Buffer.alloc(0))).toThrow();
  });
});
