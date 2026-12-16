import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  listClinicInvitations,
  listClinicStaff,
} from "@docbook/business-logic";
import { jsonError, requireSessionUser } from "@/lib/api-auth";

export async function GET() {
  await connection();
  const authz = await requireSessionUser(["CLINIC_OWNER", "SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const [staff, invitations] = await Promise.all([
      listClinicStaff(prisma, authz.userId),
      listClinicInvitations(prisma, authz.userId),
    ]);
    return Response.json(
      { staff, invitations },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
