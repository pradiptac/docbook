import { describe, expect, it } from "vitest";
import { parseBookingIntent } from "./parse";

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
});
