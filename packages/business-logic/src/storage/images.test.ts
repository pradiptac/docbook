import { describe, expect, it } from "vitest";
import { AuthorizationError } from "../authz/permissions";
import { processImageUpload, sniffImageMime } from "./images";

const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

const JPEG_1X1 = Buffer.from(
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGcP//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//Z",
  "base64",
);

describe("sniffImageMime", () => {
  it("accepts PNG magic bytes", () => {
    expect(sniffImageMime(PNG_1X1)).toBe("image/png");
  });

  it("accepts JPEG magic bytes", () => {
    expect(sniffImageMime(JPEG_1X1)).toBe("image/jpeg");
  });

  it("rejects SVG markup", () => {
    const svg = Buffer.from(
      '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>',
      "utf8",
    );
    expect(() => sniffImageMime(svg)).toThrow(AuthorizationError);
    try {
      sniffImageMime(svg);
    } catch (e) {
      expect(e).toBeInstanceOf(AuthorizationError);
      expect((e as AuthorizationError).code).toBe("INVALID_FILE_TYPE");
    }
  });

  it("rejects GIF magic bytes", () => {
    const gif = Buffer.from("GIF89a......");
    expect(() => sniffImageMime(gif)).toThrow(AuthorizationError);
  });

  it("rejects PDF magic bytes", () => {
    const pdf = Buffer.from("%PDF-1.4 fake");
    expect(() => sniffImageMime(pdf)).toThrow(AuthorizationError);
  });

  it("rejects EXE / unknown magic", () => {
    const exe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    expect(() => sniffImageMime(exe)).toThrow(AuthorizationError);
  });

  it("rejects empty buffers", () => {
    expect(() => sniffImageMime(Buffer.alloc(0))).toThrow(AuthorizationError);
  });
});

describe("processImageUpload", () => {
  it("re-encodes a PNG and strips to a bounded output", async () => {
    const result = await processImageUpload(PNG_1X1, { maxEdge: 64 });
    expect(result.body.byteLength).toBeGreaterThan(0);
    expect(result.body.byteLength).toBeLessThanOrEqual(2 * 1024 * 1024);
    expect(["image/png", "image/webp", "image/jpeg"]).toContain(
      result.contentType,
    );
  });

  it("rejects oversized input before decoding", async () => {
    const huge = Buffer.concat([PNG_1X1, Buffer.alloc(10 * 1024 * 1024 + 1)]);
    // Corrupt size but still starts with PNG — size check runs first.
    await expect(processImageUpload(huge)).rejects.toBeInstanceOf(
      AuthorizationError,
    );
  });
});
