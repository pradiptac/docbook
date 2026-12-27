import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { AuthorizationError, getTourismConfig } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";

/**
 * Signed-in person on a medical tourism page. The switch comes first, so a
 * closed page looks like a missing one to everybody.
 */
export async function requireTourismUser(path: string) {
  await connection();
  if (!(await getTourismConfig(prisma)).enabled) notFound();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=${encodeURIComponent(path)}`);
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
