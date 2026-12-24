import { z } from "zod";

export const upsertInventoryItemSchema = z.object({
  sku: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(200),
  unit: z.string().trim().min(1).max(40).optional(),
  quantityOnHand: z.number().int().min(0).max(1_000_000).optional(),
  reorderLevel: z.number().int().min(0).max(1_000_000).optional(),
  expiryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

export const INVENTORY_MOVE_REASONS = ["used", "received", "count", "expired"] as const;

export const adjustInventorySchema = z.object({
  delta: z.number().int().min(-1_000_000).max(1_000_000),
  /** Why stock changed; defaults to used (down) or received (up). */
  reason: z.enum(INVENTORY_MOVE_REASONS).optional(),
});

export const createLabOrderSchema = z.object({
  patientUserId: z.string().min(1),
  appointmentId: z.string().min(1).optional(),
  tests: z
    .array(
      z.object({
        code: z.string().trim().min(1).max(64),
        name: z.string().trim().min(1).max(200),
      }),
    )
    .min(1)
    .max(50),
  notes: z.string().trim().max(2000).optional(),
});

export const updateLabOrderStatusSchema = z.object({
  status: z.enum(["ORDERED", "SAMPLE_COLLECTED", "IN_PROGRESS", "RESULT_READY", "COMPLETED", "CANCELLED"]),
});

export const createOpdCounterSchema = z.object({
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().min(1).max(40),
  branchId: z.string().min(1).optional(),
});

export const setOpdCounterActiveSchema = z.object({
  active: z.boolean(),
});

export type UpsertInventoryItemInput = z.infer<typeof upsertInventoryItemSchema>;
export type AdjustInventoryInput = z.infer<typeof adjustInventorySchema>;
export type CreateLabOrderInput = z.infer<typeof createLabOrderSchema>;
export type UpdateLabOrderStatusInput = z.infer<
  typeof updateLabOrderStatusSchema
>;
export type CreateOpdCounterInput = z.infer<typeof createOpdCounterSchema>;
export type SetOpdCounterActiveInput = z.infer<typeof setOpdCounterActiveSchema>;
