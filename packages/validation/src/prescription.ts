import { z } from "zod";

export const prescriptionItemSchema = z.object({
  medicineName: z.string().trim().min(1).max(120),
  dosage: z.string().trim().min(1).max(80),
  frequency: z.string().trim().min(1).max(80),
  duration: z.string().trim().min(1).max(80),
  instructions: z.string().trim().max(500).optional(),
  genericName: z.string().trim().max(120).optional(),
  form: z.string().trim().max(40).optional(),
  route: z.string().trim().max(40).optional(),
  timing: z.string().trim().max(60).optional(),
  quantity: z.string().trim().max(40).optional(),
});

export const createPrescriptionSchema = z.object({
  appointmentId: z.string().min(1),
  notes: z.string().trim().max(2000).optional(),
  diagnosis: z.string().trim().max(500).optional(),
  complaints: z.string().trim().max(800).optional(),
  advice: z.string().trim().max(1500).optional(),
  testsAdvised: z.string().trim().max(800).optional(),
  /** YYYY-MM-DD */
  followUpDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  items: z.array(prescriptionItemSchema).min(1).max(30),
  /** The doctor saw the safety warnings and signs anyway. */
  acknowledgeSafety: z.boolean().optional(),
});

export type CreatePrescriptionInput = z.infer<typeof createPrescriptionSchema>;
export type PrescriptionItemInput = z.infer<typeof prescriptionItemSchema>;

/** Medicine forms offered in the prescription writer. */
export const RX_FORMS = ["Tablet", "Capsule", "Syrup", "Suspension", "Drops", "Injection", "Cream", "Ointment", "Gel", "Inhaler", "Spray", "Sachet", "Lotion", "Soap"] as const;

/** When to take a medicine. */
export const RX_TIMINGS = ["After food", "Before food", "With food", "Empty stomach", "At bedtime", "When needed"] as const;

/** Doses per day for a frequency like "1-0-1", "BD" or "TDS"; null when not fixed (SOS). */
export function dosesPerDay(frequency: string): number | null {
  const f = frequency.trim().toUpperCase();
  const pattern = /^(\d+(?:\.\d+)?|½)(?:\s*-\s*(\d+(?:\.\d+)?|½))+$/;
  if (pattern.test(f)) {
    return f
      .split("-")
      .map((p) => (p.trim() === "½" ? 0.5 : Number(p.trim())))
      .reduce((a, b) => a + b, 0);
  }
  const named: Record<string, number> = {
    OD: 1, HS: 1, BD: 2, BID: 2, TDS: 3, TID: 3, QID: 4, QDS: 4,
    "ONCE A WEEK": 1 / 7, WEEKLY: 1 / 7,
  };
  return named[f] ?? null;
}

/** Days in a duration like "5 days", "2 weeks" or "1 month"; null when open-ended. */
export function durationDays(duration: string): number | null {
  const m = /^(\d+)\s*(day|days|d|week|weeks|wk|month|months)$/i.exec(duration.trim());
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2]!.toLowerCase();
  return unit.startsWith("w") ? n * 7 : unit.startsWith("m") ? n * 30 : n;
}

/** Quantity to dispense for tablets and capsules, e.g. "10 tablets"; null otherwise. */
export function suggestRxQuantity(input: { frequency: string; duration: string; form?: string | null }): string | null {
  const form = (input.form ?? "").toLowerCase();
  const unit = form === "tablet" ? "tablet" : form === "capsule" ? "capsule" : null;
  if (!unit) return null;
  const perDay = dosesPerDay(input.frequency);
  const days = durationDays(input.duration);
  if (!perDay || !days) return null;
  const n = Math.ceil(perDay * days);
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

/**
 * Medicines that India's Telemedicine Practice Guidelines (2020) do not allow
 * on an online consultation: Schedule X drugs and narcotic / psychotropic
 * substances under the NDPS Act. Matched on the medicine or generic name.
 * A starter list, not a complete register.
 */
export const RESTRICTED_FOR_ONLINE = [
  "alprazolam", "amphetamine", "buprenorphine", "butorphanol", "chlordiazepoxide", "clobazam", "clonazepam",
  "codeine", "diazepam", "fentanyl", "ketamine", "lorazepam", "meprobamate", "methadone", "methylphenidate",
  "midazolam", "morphine", "nitrazepam", "pentazocine", "pethidine", "phenobarbital", "phenobarbitone",
  "tapentadol", "tramadol", "zolpidem",
] as const;

export function restrictedForOnline(items: Array<{ medicineName: string; genericName?: string | null }>): string[] {
  const hits = new Set<string>();
  for (const it of items) {
    const text = `${it.medicineName} ${it.genericName ?? ""}`.toLowerCase();
    for (const drug of RESTRICTED_FOR_ONLINE) if (text.includes(drug)) hits.add(it.medicineName);
  }
  return [...hits];
}
