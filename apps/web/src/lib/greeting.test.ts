import { describe, expect, it } from "vitest";
import { greetingFor, greetingName } from "./greeting";

describe("greetingName", () => {
  it("uses the first name of a real person", () => {
    expect(greetingName("Asha Mehta")).toBe("Asha");
    expect(greetingName("  Ravi ")).toBe("Ravi");
  });

  it("skips placeholder and role names", () => {
    expect(greetingName("Docbook Admin")).toBeNull();
    expect(greetingName("DoctorX Admin")).toBeNull();
    expect(greetingName("Super Admin")).toBeNull();
    expect(greetingName("Test User")).toBeNull();
    expect(greetingName("")).toBeNull();
    expect(greetingName(null)).toBeNull();
  });

  it("skips the platform's own name", () => {
    expect(greetingName("DoctorX", ["DoctorX"])).toBeNull();
    expect(greetingName("DoctorX Team", ["DoctorX"])).toBeNull();
    expect(greetingName("Pradipta", ["DoctorX"])).toBe("Pradipta");
  });
});

describe("greetingFor", () => {
  const morning = new Date("2026-12-19T04:00:00Z"); // 9:30 am IST
  it("adds the name only when there is one", () => {
    expect(greetingFor("Asha Mehta", [], morning)).toBe("Good morning, Asha");
    expect(greetingFor("Docbook Admin", [], morning)).toBe("Good morning");
  });
});
