import { z } from "zod";

export const prescriptionItemSchema = z.object({
  medicineName: z.string().trim().min(1).max(120),
  dosage: z.string().trim().min(1).max(80),
  frequency: z.string().trim().min(1).max(80),
  duration: z.string().trim().min(1).max(80),
  instructions: z.string().trim().max(500).optional(),
});

export const createPrescriptionSchema = z.object({
  appointmentId: z.string().min(1),
  notes: z.string().trim().max(2000).optional(),
  items: z.array(prescriptionItemSchema).min(1).max(30),
});

export type CreatePrescriptionInput = z.infer<typeof createPrescriptionSchema>;
export type PrescriptionItemInput = z.infer<typeof prescriptionItemSchema>;
