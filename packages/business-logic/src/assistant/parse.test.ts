import { describe, expect, it } from "vitest";
import { parseBookingIntent, specialitySlugsForText } from "./parse";

describe("parseBookingIntent", () => {
  it("extracts cardiology in Mumbai soon", () => {
    const intent = parseBookingIntent(
      "Need a cardiologist in Mumbai tomorrow for chest pain",
    );
    expect(intent.specialityHint).toBe("cardiology");
    expect(intent.cityHint).toBe("Mumbai");
    expect(intent.wantsSoon).toBe(true);
  });

  it("extracts dermatology without city", () => {
    const intent = parseBookingIntent("Skin rash, looking for a dermatologist");
    expect(intent.specialityHint).toBe("dermatology");
    expect(intent.cityHint).toBeNull();
  });

  it("does not read 'dentist' as ENT or 'near' as ear", () => {
    expect(parseBookingIntent("I need a dentist").specialityHint).toBe(
      "dentistry",
    );
    expect(
      parseBookingIntent("doctor near Kolkata for fever").specialityHint,
    ).toBe("general-physician");
  });

  it("still matches short keys as whole words", () => {
    expect(parseBookingIntent("ENT specialist please").specialityHint).toBe(
      "ent",
    );
    expect(parseBookingIntent("ear pain since Monday").specialityHint).toBe(
      "ent",
    );
  });
});

describe("specialitySlugsForText", () => {
  it("maps search phrases to speciality slugs", () => {
    expect(specialitySlugsForText("cardiologist")).toEqual(["cardiology"]);
    expect(specialitySlugsForText("skin doctor")).toEqual(["dermatology"]);
    expect(specialitySlugsForText("eye")).toEqual(["ophthalmology"]);
    expect(specialitySlugsForText("heartburn")).toEqual(["gastroenterology"]);
  });

  it("returns nothing for names and unrelated words", () => {
    expect(specialitySlugsForText("Mukherjee")).toEqual([]);
    expect(specialitySlugsForText("entire clinic")).toEqual([]);
  });

  it("tolerates common typos", () => {
    expect(specialitySlugsForText("dermatolgist")).toEqual(["dermatology"]);
    expect(specialitySlugsForText("cardiologyst")).toEqual(["cardiology"]);
    expect(specialitySlugsForText("dentsit")).toEqual(["dentistry"]);
    expect(specialitySlugsForText("pediatrican")).toEqual(["pediatrics"]);
    expect(specialitySlugsForText("neurologst")).toEqual(["neurology"]);
  });

  it("does not fuzz short words or doctor names", () => {
    expect(specialitySlugsForText("rental")).toEqual([]);
    expect(specialitySlugsForText("Banerjee")).toEqual([]);
    expect(specialitySlugsForText("Chatterjee")).toEqual([]);
    expect(specialitySlugsForText("Mukherjee")).toEqual([]);
  });
});
