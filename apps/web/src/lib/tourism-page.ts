import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { AuthorizationError, getTourismConfig, type TourismPartnerRequestDto } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";

/**
 * Signed-in person on a medical tourism page. The switch comes first, so a
 * closed page looks like a missing one to everybody. `signedOut` is where a
 * visitor goes instead of the sign-in form.
 */
export async function requireTourismUser(path: string, signedOut = `/login?next=${encodeURIComponent(path)}`) {
  await connection();
  if (!(await getTourismConfig(prisma)).enabled) notFound();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(signedOut);
  return ctx;
}

/** Missing and not theirs are the same page. */
export async function orNotFound<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (error instanceof AuthorizationError && (error.status === 404 || error.status === 403)) notFound();
    throw error;
  }
}

/** Partner services an entry of the trip plan can belong to. */
export function chosenServices(requests: TourismPartnerRequestDto[]) {
  return requests
    .filter((r) => r.status === "CHOSEN" && r.progress !== "CANNOT")
    .map((r) => ({ id: r.id, service: r.service, city: r.city, dateFrom: r.quote?.dateFrom ?? r.dateFrom, dateTo: r.quote?.dateTo ?? r.dateTo, name: r.partner.name }));
}
