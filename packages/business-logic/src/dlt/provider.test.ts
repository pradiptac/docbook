import { describe, expect, it } from "vitest";
import { createConsoleDltProvider } from "./provider";

describe("console DltProvider", () => {
  it("auto-approves and returns a template id", async () => {
    const provider = createConsoleDltProvider(true);
    const result = await provider.submitTemplate({
      key: "appointment_confirmed",
      header: "DOCBOK",
      bodyText: "Hi {{patientName}}, your visit is confirmed.",
    });
    expect(result.status).toBe("APPROVED");
    expect(result.templateId).toMatch(/^TMP\d{9}$/);
  });
});
