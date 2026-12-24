import { describe, expect, it } from "vitest";
import { joinText } from "./dictate";

describe("joinText", () => {
  it("capitalises a new sentence and adds one space", () => {
    expect(joinText("", "fever for three days")).toBe("Fever for three days");
    expect(joinText("Cough.", "no fever")).toBe("Cough. No fever");
    expect(joinText("Cough with ", " sputum ")).toBe("Cough with sputum");
    expect(joinText("BP high", "")).toBe("BP high");
  });
});
