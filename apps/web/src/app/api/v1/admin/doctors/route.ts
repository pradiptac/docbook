import { connection } from "next/server";
import type { VerificationStatus } from "@docbook/database";
import { prisma } from "@docbook/database";
import {
  createAdminDoctor,
  listAdminDoctors,
} from "@docbook/business-logic";
import { adminDoctorCreateSchema } from "@docbook/validation";
import {
  jsonError,
  requireAuthedUser,
  requireSessionUser,
} from "@/lib/api-auth";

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
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? undefined;
    const statusParam = url.searchParams.get("status");
    const status =
      statusParam && STATUSES.has(statusParam)
        ? (statusParam as VerificationStatus)
        : undefined;
    const specialityId = url.searchParams.get("speciality") ?? undefined;
    const clinicId = url.searchParams.get("clinicId") ?? undefined;
    const sortParam = url.searchParams.get("sort");
    const sort =
      sortParam === "name" ||
      sortParam === "created" ||
      sortParam === "clinics" ||
      sortParam === "appointments"
        ? sortParam
        : undefined;
    const dir = url.searchParams.get("dir") === "desc" ? "desc" : "asc";
    const pageParam = Number(url.searchParams.get("page") ?? "1");
    const pageSizeParam = Number(url.searchParams.get("pageSize") ?? "25");
    const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
    const pageSize = [10, 25, 50, 100].includes(pageSizeParam)
      ? pageSizeParam
      : 25;

    const result = await listAdminDoctors(prisma, {
      q,
      status,
      specialityId,
      clinicId,
      sort,
      dir,
      take: pageSize,
      skip: (page - 1) * pageSize,
    });

    return Response.json(
      { ...result, page, pageSize },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: Request) {
  await connection();
  const authz = await requireSessionUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  const body = await request.json().catch(() => null);
  const parsed = adminDoctorCreateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid doctor payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const data = parsed.data;
    const doctor = await createAdminDoctor(prisma, {
      userId: "userId" in data.user ? data.user.userId : undefined,
      invite:
        "email" in data.user
          ? {
              email: data.user.email,
              name: data.user.name,
              phone: data.user.phone,
            }
          : undefined,
      professional: {
        displayName: data.professional.displayName!,
        gender: data.professional.gender,
        bio: data.professional.bio,
        specialityIds: data.professional.specialityIds,
        registrationCouncil: data.professional.registrationCouncil,
        registrationNumber: data.professional.registrationNumber,
        registrationYear: data.professional.registrationYear,
        yearsExperience: data.professional.yearsExperience,
        languages: data.professional.languages,
      },
      approveImmediately: data.approveImmediately,
      actorId: authz.userId,
    });
    return Response.json(
      { doctor },
      { status: 201, headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
