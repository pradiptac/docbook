import { describe, expect, it } from "vitest";
import { doseChartRow, doseFormOf, slotsFromFrequency } from "./dose-chart";

const item = (over: Partial<Parameters<typeof doseChartRow>[0]> = {}) => ({
  medicineName: "Paracetamol 650",
  genericName: null,
  form: null,
  strength: "650 mg",
  route: null,
  frequency: "1-0-1",
  timing: "After food",
  duration: "5 days",
  quantity: null,
  instructions: null,
  ...over,
});

describe("dose chart", () => {
  it("reads 1-0-1 as morning and night, 1-1-1-1 as all four", () => {
    expect(slotsFromFrequency("1-0-1").amounts).toEqual({
      morning: "1",
      afternoon: null,
      evening: null,
      night: "1",
    });
    expect(slotsFromFrequency("1-1-1-1").amounts).toEqual({
      morning: "1",
      afternoon: "1",
      evening: "1",
      night: "1",
    });
    expect(slotsFromFrequency("1/2-0-1").amounts.morning).toBe("½");
  });

  it("reads OD, BD, TDS, HS, SOS and weekly", () => {
    expect(slotsFromFrequency("OD").amounts.morning).toBe("1");
    expect(slotsFromFrequency("BD").amounts).toMatchObject({
      morning: "1",
      night: "1",
      afternoon: null,
    });
    expect(slotsFromFrequency("TDS").amounts).toMatchObject({
      morning: "1",
      afternoon: "1",
      night: "1",
    });
    expect(slotsFromFrequency("HS").amounts).toMatchObject({
      night: "1",
      morning: null,
    });
    expect(slotsFromFrequency("SOS").whenNeeded).toBe(true);
    expect(slotsFromFrequency("Once a week").weekly).toBe(true);
    expect(slotsFromFrequency("as directed").read).toBe(false);
  });

  it("picks the picture from the form, else the name", () => {
    expect(doseFormOf("Syrup", "Ascoril")).toBe("liquid");
    expect(doseFormOf(null, "Cap. Omez 20")).toBe("capsule");
    expect(doseFormOf(null, "Moxifloxacin eye drops")).toBe("drops");
    expect(doseFormOf(null, "Dolo 650")).toBe("tablet");
    expect(doseFormOf("Patch", "Nicotine")).toBe("other");
  });

  it("shows ml for syrups and keeps unread frequencies as written", () => {
    const syrup = doseChartRow(
      item({
        medicineName: "Ascoril LS",
        form: "Syrup",
        strength: "5 ml",
        frequency: "TDS",
      }),
    );
    expect(syrup.amounts).toMatchObject({
      morning: "5 ml",
      afternoon: "5 ml",
      night: "5 ml",
    });
    expect(syrup.days).toBe(5);
    const odd = doseChartRow(item({ frequency: "as directed" }));
    expect(odd.unread).toBe("as directed");
  });
});
