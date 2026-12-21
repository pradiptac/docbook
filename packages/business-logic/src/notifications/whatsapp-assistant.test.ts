import { describe, expect, it } from "vitest";
import {
  decodeWaState,
  encodeWaState,
  extractCity,
  formatWaDoctors,
  isUpcomingActive,
  maskPhone,
  normalizeWaPhone,
  parseWhatsAppIntent,
  phoneLookupVariants,
  resolveCity,
  waMenuText,
} from "./whatsapp-assistant";

const CITIES = ["Pune", "Bengaluru", "Mumbai", "New Delhi", "Delhi", "Navi Mumbai"];

describe("parseWhatsAppIntent", () => {
  it("shows the menu for greetings in any case", () => {
    for (const t of ["hi", "Hello", "MENU", "help", "Start", "namaste", "Hi!", "नमस्ते"]) {
      expect(parseWhatsAppIntent(t, CITIES)).toEqual({ kind: "menu" });
    }
  });

  it("maps menu numbers", () => {
    expect(parseWhatsAppIntent("1", CITIES)).toEqual({ kind: "find", query: "", city: null });
    expect(parseWhatsAppIntent("2", CITIES)).toEqual({ kind: "visits" });
    expect(parseWhatsAppIntent("3", CITIES)).toEqual({ kind: "cancel_list" });
    expect(parseWhatsAppIntent("4", CITIES)).toEqual({ kind: "support" });
    expect(parseWhatsAppIntent("My visits", CITIES)).toEqual({ kind: "visits" });
  });

  it("parses find with a city", () => {
    expect(parseWhatsAppIntent("find dentist in pune", CITIES)).toEqual({ kind: "find", query: "dentist", city: "Pune" });
    expect(parseWhatsAppIntent("Find a skin doctor in Bangalore", CITIES)).toEqual({
      kind: "find",
      query: "skin doctor",
      city: "Bengaluru",
    });
    expect(parseWhatsAppIntent("skin doctor bangalore", CITIES)).toEqual({ kind: "find", query: "skin doctor", city: "Bengaluru" });
    expect(parseWhatsAppIntent("dentist navi mumbai", CITIES)).toEqual({ kind: "find", query: "dentist", city: "Navi Mumbai" });
  });

  it("parses find without a city", () => {
    expect(parseWhatsAppIntent("find cardiologist", CITIES)).toEqual({ kind: "find", query: "cardiologist", city: null });
    expect(parseWhatsAppIntent("need a skin doctor", CITIES)).toEqual({ kind: "find", query: "skin doctor", city: null });
  });

  it("keeps an unknown city after 'in'", () => {
    expect(parseWhatsAppIntent("find dentist in nashik", CITIES)).toEqual({ kind: "find", query: "dentist", city: "Nashik" });
  });

  it("parses cancel choices", () => {
    expect(parseWhatsAppIntent("cancel", CITIES)).toEqual({ kind: "cancel_list" });
    expect(parseWhatsAppIntent("Cancel 2", CITIES)).toEqual({ kind: "cancel_pick", index: 2 });
    expect(parseWhatsAppIntent("cancel visit 1", CITIES)).toEqual({ kind: "cancel_pick", index: 1 });
  });

  it("parses yes and no in English and Hindi", () => {
    for (const t of ["YES", "y", "haan", "Haan ji".replace(" ji", ""), "हाँ"]) expect(parseWhatsAppIntent(t).kind).toBe("yes");
    for (const t of ["NO", "n", "nahi", "नहीं"]) expect(parseWhatsAppIntent(t).kind).toBe("no");
  });

  it("keeps the old BOOK and CONFIRM commands", () => {
    expect(parseWhatsAppIntent("BOOK dr-asha 2026-12-24T04:30:00.000Z")).toEqual({
      kind: "book",
      doctorSlug: "dr-asha",
      startsAt: "2026-12-24T04:30:00.000Z",
    });
    expect(parseWhatsAppIntent("CONFIRM cmhold1234567")).toEqual({ kind: "confirm", holdId: "cmhold1234567" });
    expect(parseWhatsAppIntent("confirm")).toEqual({ kind: "yes" });
    expect(parseWhatsAppIntent("book a dentist in pune", CITIES)).toEqual({ kind: "find", query: "dentist", city: "Pune" });
  });

  it("returns unknown for other text", () => {
    expect(parseWhatsAppIntent("what is the weather", CITIES).kind).toBe("unknown");
    expect(parseWhatsAppIntent("pune", CITIES)).toEqual({ kind: "unknown", text: "pune" });
    expect(parseWhatsAppIntent("   ").kind).toBe("unknown");
  });
});

describe("cities", () => {
  it("resolves aliases and case", () => {
    expect(resolveCity("BANGALORE", CITIES)).toBe("Bengaluru");
    expect(resolveCity("new delhi", CITIES)).toBe("New Delhi");
    expect(resolveCity("gurgaon", CITIES)).toBe("Gurugram");
    expect(resolveCity("atlantis", CITIES)).toBeNull();
  });

  it("extracts trailing and 'in' cities", () => {
    expect(extractCity("ent near mumbai", CITIES)).toEqual({ query: "ent", city: "Mumbai" });
    expect(extractCity("back pain", CITIES)).toEqual({ query: "back pain", city: null });
  });
});

describe("phones", () => {
  it("normalises Indian numbers", () => {
    for (const p of ["+919876543210", "919876543210", "9876543210", "09876543210", "whatsapp:+91 98765 43210"]) {
      expect(normalizeWaPhone(p)).toBe("+919876543210");
    }
  });

  it("keeps other international numbers and rejects junk", () => {
    expect(normalizeWaPhone("+14155550123")).toBe("+14155550123");
    expect(normalizeWaPhone("12345")).toBeNull();
    expect(normalizeWaPhone("5876543210")).toBeNull();
  });

  it("lists stored variants", () => {
    expect(phoneLookupVariants("9876543210")).toEqual([
      "+919876543210",
      "919876543210",
      "9876543210",
      "09876543210",
      "+91 9876543210",
    ]);
    expect(phoneLookupVariants("junk")).toEqual([]);
  });

  it("masks all but the last 4", () => {
    expect(maskPhone("+919876543210")).toBe("••••3210");
  });
});

describe("state and replies", () => {
  it("round-trips conversation state", () => {
    expect(decodeWaState(encodeWaState({ kind: "await_city", query: "dentist" }))).toEqual({ kind: "await_city", query: "dentist" });
    expect(decodeWaState(encodeWaState({ kind: "await_cancel", ids: ["cmabc12345", "cmdef67890"] }))).toEqual({
      kind: "await_cancel",
      ids: ["cmabc12345", "cmdef67890"],
    });
    expect(decodeWaState("REPLIED")).toBeNull();
    expect(decodeWaState("AWAIT_CANCEL:<script>")).toBeNull();
  });

  it("writes plain replies", () => {
    const menu = waMenuText();
    expect(menu).toContain("1 Find a doctor");
    expect(menu).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
    const text = formatWaDoctors(
      [{ name: "Dr Asha", speciality: "Dentistry", feeLabel: "Rs 500", nextLabel: "Tue, 24 Dec, 10:00 am", link: "https://x/book/asha" }],
      "Doctors:",
    );
    expect(text).toContain("Book: https://x/book/asha");
  });

  it("only counts future active visits", () => {
    const now = new Date("2026-12-21T10:00:00Z");
    expect(isUpcomingActive({ status: "CONFIRMED", startsAt: new Date("2026-12-22T10:00:00Z") }, now)).toBe(true);
    expect(isUpcomingActive({ status: "CANCELLED", startsAt: new Date("2026-12-22T10:00:00Z") }, now)).toBe(false);
    expect(isUpcomingActive({ status: "CONFIRMED", startsAt: new Date("2026-12-20T10:00:00Z") }, now)).toBe(false);
  });
});
