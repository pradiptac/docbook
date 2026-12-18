import { connection } from "next/server";
import type { FacilityType, VerificationStatus } from "@docbook/database";
import { prisma } from "@docbook/database";
import {
  createAdminClinic,
  listAdminClinics,
} from "@docbook/business-logic";
import { adminClinicCreateSchema } from "@docbook/validation";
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
const FACILITY = new Set([
  "CLINIC",
  "HOSPITAL",
  "DIAGNOSTIC_CENTRE",
  "POLYCLINIC",
  "OTHER",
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
    const typeParam = url.searchParams.get("type");
    const facilityType =
      typeParam && FACILITY.has(typeParam)
        ? (typeParam as FacilityType)
        : undefined;
    const state = url.searchParams.get("state") ?? undefined;
    const city = url.searchParams.get("city") ?? undefined;
    const showSandbox = url.searchParams.get("sandbox") === "1";
    const sortParam = url.searchParams.get("sort");
    const sort =
      sortParam === "name" ||
      sortParam === "created" ||
      sortParam === "doctors" ||
      sortParam === "branches"
        ? sortParam
        : undefined;
    const dir = url.searchParams.get("dir") === "desc" ? "desc" : "asc";
    const pageParam = Number(url.searchParams.get("page") ?? "1");
    const pageSizeParam = Number(url.searchParams.get("pageSize") ?? "25");
    const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
    const pageSize = [10, 25, 50, 100].includes(pageSizeParam)
      ? pageSizeParam
      : 25;

    const result = await listAdminClinics(prisma, {
      q,
      status,
      facilityType,
      state,
      city,
      showSandbox,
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
  const parsed = adminClinicCreateSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid clinic payload.",
        details: parsed.error.flatten(),
      },
      { status: 400, headers: { "cache-control": "private, no-store" } },
    );
  }

  try {
    const clinic = await createAdminClinic(prisma, {
      ...parsed.data,
      actorId: authz.userId,
    });
    return Response.json(
      { clinic },
      { status: 201, headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    return jsonError(error);
  }
}
