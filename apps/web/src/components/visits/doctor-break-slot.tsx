import { prisma } from "@docbook/database";
import { activeBreak } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { BreakControl } from "./break-control";

/** "Take a break" / "I'm back" at the top of every doctor portal page. */
export async function DoctorBreakSlot() {
  const ctx = await getCurrentUserContext();
  if (!ctx || !ctx.roles.includes("DOCTOR")) return null;
  const doctor = await prisma.doctorProfile.findUnique({
    where: { userId: ctx.session.user.id },
    select: { breakStartedAt: true, breakUntil: true, breakReason: true },
  });
  if (!doctor) return null;
  return <BreakControl initial={activeBreak(doctor)} />;
}
