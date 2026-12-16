import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  createSubscriptionCheckout,
  getDoctorByUserId,
  getOwnedClinic,
  toPaymentDto,
} from "@docbook/business-logic";
import { subscriptionCheckoutSchema } from "@docbook/validation";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

export async function POST(request: Request) {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) return authed;

  const body = await request.json().catch(() => null);
  const parsed = subscriptionCheckoutSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid subscription checkout payload.",
        details: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  try {
    const doctor = await getDoctorByUserId(prisma, authed.userId);
    const clinic = doctor
      ? null
      : await getOwnedClinic(prisma, authed.userId);

    if (doctor) {
      const result = await createSubscriptionCheckout(
        prisma,
        authed.userId,
        parsed.data,
        { kind: "doctor", doctorProfileId: doctor.id },
      );
      return Response.json(
        { payment: toPaymentDto(result.payment), order: result.order },
        { status: 201, headers: { "cache-control": "private, no-store" } },
      );
    }

    if (clinic) {
      const result = await createSubscriptionCheckout(
        prisma,
        authed.userId,
        parsed.data,
        { kind: "clinic", clinicId: clinic.id },
      );
      return Response.json(
        { payment: toPaymentDto(result.payment), order: result.order },
        { status: 201, headers: { "cache-control": "private, no-store" } },
      );
    }

    return Response.json(
      {
        code: "OWNER_REQUIRED",
        message: "Doctor or clinic owner profile required for checkout.",
      },
      { status: 403 },
    );
  } catch (error) {
    return jsonError(error);
  }
}
