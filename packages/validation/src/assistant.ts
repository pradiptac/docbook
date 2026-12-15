import { z } from "zod";

export const bookingAssistantSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  city: z.string().trim().min(1).max(80).optional(),
});

export type BookingAssistantInput = z.infer<typeof bookingAssistantSchema>;
