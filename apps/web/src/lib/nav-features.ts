import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getOffersConfig } from "@docbook/business-logic";
import type { NavFeature } from "@/components/layout/nav-config";

/** Feature-flagged patient nav entries that are switched on in Settings. */
export async function loadNavFeatures(): Promise<NavFeature[]> {
  // Settings are read per request (callers sit inside a Suspense boundary).
  await connection();
  const c = await getOffersConfig(prisma).catch(() => null);
  if (!c) return [];
  const on: NavFeature[] = [];
  if (c.carePlansEnabled) on.push("carePlans");
  if (c.referralEnabled) on.push("referrals");
  return on;
}
