import { prisma } from "@docbook/database";
import { addReminder, medicineDashboard, remindersFromPrescription } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";

/** Reminders, today's doses and the 7-day adherence. */
export async function GET() {
  return meRoute((userId) => medicineDashboard(prisma, userId));
}

/** `{ prescriptionId }` to add every line of a prescription, or `{ medicineName, dosage, times, days, pillsLeft?, refillAtPills? }`. */
export async function POST(request: Request) {
  return meRoute(
    async (userId) => {
      const b = await readJson(request);
      if (typeof b.prescriptionId === "string") {
        return remindersFromPrescription(prisma, userId, b.prescriptionId);
      }
      return addReminder(prisma, userId, {
        medicineName: String(b.medicineName ?? ""),
        dosage: typeof b.dosage === "string" ? b.dosage : null,
        times: Array.isArray(b.times) ? b.times.map(String) : [],
        days: b.days == null || b.days === "" ? null : Number(b.days),
        pillsLeft: b.pillsLeft,
        refillAtPills: b.refillAtPills,
      });
    },
    { status: 201 },
  );
}
