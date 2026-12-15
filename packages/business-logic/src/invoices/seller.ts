export type InvoiceSeller = {
  name: string;
  gstin: string | null;
  address: string | null;
  email: string | null;
  phone: string | null;
};

/** Platform seller block for tax invoices (env-configured). */
export function getInvoiceSeller(): InvoiceSeller {
  return {
    name:
      process.env.INVOICE_SELLER_NAME?.trim() ||
      "Docbook Health Technologies",
    gstin: process.env.INVOICE_SELLER_GSTIN?.trim() || null,
    address: process.env.INVOICE_SELLER_ADDRESS?.trim() || null,
    email: process.env.INVOICE_SELLER_EMAIL?.trim() || null,
    phone: process.env.INVOICE_SELLER_PHONE?.trim() || null,
  };
}
