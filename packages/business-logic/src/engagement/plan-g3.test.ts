import { describe, expect, it } from "vitest";
import { sniffAudio } from "./voice-notes";

const pad = (head: number[] | string) =>
  Buffer.concat([
    typeof head === "string" ? Buffer.from(head, "latin1") : Buffer.from(head),
    Buffer.alloc(16),
  ]);

describe("voice message audio check", () => {
  it("recognises the formats browsers record", () => {
    expect(sniffAudio(pad([0x1a, 0x45, 0xdf, 0xa3]))).toBe("audio/webm");
    expect(sniffAudio(pad("OggS"))).toBe("audio/ogg");
    expect(sniffAudio(pad("\0\0\0\x20ftypM4A "))).toBe("audio/mp4");
    expect(sniffAudio(pad("RIFF\0\0\0\0WAVE"))).toBe("audio/wav");
    expect(sniffAudio(pad("ID3"))).toBe("audio/mpeg");
    expect(sniffAudio(pad([0xff, 0xfb]))).toBe("audio/mpeg");
  });
  it("refuses everything else", () => {
    expect(sniffAudio(pad("%PDF-1.7"))).toBeNull();
    expect(sniffAudio(pad([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(sniffAudio(pad("<html>"))).toBeNull();
    expect(sniffAudio(Buffer.from("OggS"))).toBeNull();
  });
});
