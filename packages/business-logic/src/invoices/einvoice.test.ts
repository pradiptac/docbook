import { describe, expect, it } from "vitest";
import { createConsoleEinvoiceProvider } from "./einvoice";

describe("console EinvoiceProvider", () => {
  it("issues a deterministic-looking IRN", async () => {
    const provider = createConsoleEinvoiceProvider();
    const result = await provider.issue({
      invoiceNumber: "INV-2026-0001",
      amountPaise: 11800,
      taxPaise: 1800,
      sellerGstin: "22AAAAA0000A1Z5",
      buyerGstin: "29BBBBB0000B1Z5",
      billingName: "Test Clinic",
    });
    expect(result.provider).toBe("console");
    expect(result.irn).toContain("CONSOLE-IRN");
    expect(result.ackNo.startsWith("ACK-")).toBe(true);
    expect(result.signedQr.length).toBeGreaterThan(10);
  });
});
