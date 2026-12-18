import { connection } from "next/server";
import type {
  AppointmentPaymentStatus,
  AppointmentStatus,
} from "@docbook/database";
import { prisma } from "@docbook/database";
import {
  listAdminAppointments,
  type AdminAppointmentView,
} from "@docbook/business-logic";
import { jsonError, requireAuthedUser } from "@/lib/api-auth";

const VIEWS = new Set<AdminAppointmentView>([
  "upcoming",
  "completed",
  "cancelled",
  "noshow",
]);

const STATUSES = new Set<string>([
  "HELD",
  "PENDING_CONFIRMATION",
  "CONFIRMED",
  "CHECKED_IN",
  "IN_CONSULTATION",
  "CANCELLED",
  "EXPIRED",
  "COMPLETED",
  "NO_SHOW",
]);

const PAYMENTS = new Set<string>([
  "NOT_REQUIRED",
  "PENDING",
  "PAID",
  "FAILED",
  "REFUND_PENDING",
  "PARTIALLY_REFUNDED",
  "REFUNDED",
]);

function parseDate(value: string | null): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export async function GET(request: Request) {
  await connection();
  const authz = await requireAuthedUser(["SUPER_ADMIN"]);
  if (authz instanceof Response) return authz;

  try {
    const url = new URL(request.url);
    const sp = url.searchParams;
    const q = sp.get("q") ?? undefined;
    const doctorId = sp.get("doctorId") ?? undefined;
    const clinicId = sp.get("clinicId") ?? undefined;
    const branchId = sp.get("branchId") ?? undefined;
    const statusRaw = sp.get("status");
    const status =
      statusRaw && STATUSES.has(statusRaw)
        ? (statusRaw as AppointmentStatus)
        : undefined;
    const viewRaw = sp.get("view");
    const view =
      viewRaw && VIEWS.has(viewRaw as AdminAppointmentView)
        ? (viewRaw as AdminAppointmentView)
        : undefined;
    const paymentRaw = sp.get("payment");
    const payment =
      paymentRaw && PAYMENTS.has(paymentRaw)
        ? (paymentRaw as AppointmentPaymentStatus)
        : undefined;
    const from = parseDate(sp.get("from"));
    const to = parseDate(sp.get("to"));
    const sortRaw = sp.get("sort");
    const sort =
      sortRaw === "startsAt" ||
      sortRaw === "createdAt" ||
      sortRaw === "status"
        ? sortRaw
        : undefined;
    const dirRaw = sp.get("dir");
    const dir = dirRaw === "asc" || dirRaw === "desc" ? dirRaw : undefined;
    const pageParam = Number(sp.get("page") ?? "1");
    const pageSizeParam = Number(sp.get("pageSize") ?? "25");
    const page = Number.isFinite(pageParam) && pageParam > 0 ? pageParam : 1;
    const pageSize = [10, 25, 50, 100].includes(pageSizeParam)
      ? pageSizeParam
      : 25;

    const result = await listAdminAppointments(prisma, {
      q,
      doctorId,
      clinicId,
      branchId,
      status,
      view,
      payment,
      from,
      to,
      sort,
      dir,
      take: pageSize,
      skip: (page - 1) * pageSize,
    });

    return Response.json(
      {
        appointments: result.appointments,
        total: result.total,
        viewCounts: result.viewCounts,
        page,
        pageSize,
      },
      {
        headers: { "cache-control": "private, no-store" },
      },
    );
  } catch (error) {
    return jsonError(error);
  }
}
