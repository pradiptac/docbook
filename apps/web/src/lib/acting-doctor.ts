import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { resolveActingDoctor, type ActingDoctor, type AssistantPermission } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { requireSessionUser } from "@/lib/api-auth";

/**
 * Doctor portal pages that a PA or assistant can also open. Returns whose
 * practice the page shows: the doctor's own, or the doctor they assist.
 * Anyone else goes to sign-in or to the doctor sign-up page.
 */
export async function requireActingDoctorPage(
  nextPath: string,
  need?: AssistantPermission,
): Promise<ActingDoctor & { actorUserId: string }> {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  const acting = await resolveActingDoctor(prisma, ctx.me.user.id, need);
  if (acting) return { ...acting, actorUserId: ctx.me.user.id };
  // An assistant without this permission goes back to their day queue.
  if (ctx.roles.includes("DOCTOR_ASSISTANT")) redirect("/doctor/appointments");
  redirect("/register/doctor");
}

/** True when the signed-in user is an assistant, not the doctor. */
export async function isAssistantSession(): Promise<boolean> {
  const ctx = await getCurrentUserContext();
  if (!ctx || ctx.roles.includes("DOCTOR")) return false;
  return ctx.roles.includes("DOCTOR_ASSISTANT");
}

/**
 * API routes that a doctor or their assistant may call. `actorUserId` is who
 * is signed in (for audit); `doctorUserId` is whose practice is changed.
 */
export async function requireActingDoctorApi(
  need: AssistantPermission,
): Promise<{ actorUserId: string; acting: ActingDoctor } | Response> {
  const authz = await requireSessionUser();
  if (authz instanceof Response) return authz;
  const acting = await resolveActingDoctor(prisma, authz.userId, need);
  if (!acting) {
    return Response.json(
      { code: "FORBIDDEN", message: "Only the doctor or their assistant can do this." },
      { status: 403, headers: { "cache-control": "private, no-store" } },
    );
  }
  return { actorUserId: authz.userId, acting };
}

/** Assistant changes made through doctor functions are also logged under the assistant. */
export async function logAssistantAction(
  actorUserId: string,
  acting: ActingDoctor,
  action: string,
  entity: { type: string; id: string },
) {
  if (acting.as !== "assistant") return;
  await prisma.auditLog
    .create({
      data: {
        actorId: actorUserId,
        action: `assistant.${action}`,
        entityType: entity.type,
        entityId: entity.id,
        metadata: { doctorProfileId: acting.doctorProfileId },
      },
    })
    .catch(() => undefined);
}
