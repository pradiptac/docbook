import type { PrismaClient } from "@docbook/database";
import { DEFAULT_PLATFORM_NAME } from "../settings/branding";
import { getSystemSetting } from "../settings/service";

export type InvoiceSeller = {
  name: string;
  gstin: string | null;
  address: string | null;
  email: string | null;
  phone: string | null;
};

/**
 * Seller block for tax invoices, from admin settings (Payments & Billing).
 * A blank setting uses the server's env value. The registered company name has
 * no safe default, so without one the invoice shows the product name.
 */
export async function getInvoiceSeller(
  db: PrismaClient,
): Promise<InvoiceSeller> {
  const read = async (field: string, env: string) =>
    (
      await getSystemSetting(db, `payments.invoice_seller_${field}`, env)
    ).value?.trim() || null;
  const [name, gstin, address, email, phone] = await Promise.all([
    read("name", "INVOICE_SELLER_NAME"),
    read("gstin", "INVOICE_SELLER_GSTIN"),
    read("address", "INVOICE_SELLER_ADDRESS"),
    read("email", "INVOICE_SELLER_EMAIL"),
    read("phone", "INVOICE_SELLER_PHONE"),
  ]);
  return {
    name: name ?? DEFAULT_PLATFORM_NAME,
    gstin: gstin?.toUpperCase() ?? null,
    address,
    email,
    phone,
  };
}
