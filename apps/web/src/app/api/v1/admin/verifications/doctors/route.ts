import { connection } from "next/server";
import type { VerificationStatus } from "@docbook/database";
import { prisma } from "@docbook/database";
import { listDoctorVerificationQueue } from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const STATUSES = new Set([
  "DRAFT",
  "PENDING",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
]);

export async function GET(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const statusParam = new URL(request.url).searchParams.get("status");
    const status =
      statusParam && STATUSES.has(statusParam)
        ? (statusParam as VerificationStatus)
        : undefined;
    const doctors = await listDoctorVerificationQueue(prisma, status);
    return Response.json({ doctors }, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return jsonError(error);
  }
}
