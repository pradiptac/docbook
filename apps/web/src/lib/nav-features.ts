import { cache } from "react";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getLabsConfig, getOffersConfig, getSimpleMode, getTourismConfig, canBeTourismCoordinator, hasTourismRecords, hasTourismRequests, isLabStaff } from "@docbook/business-logic";
import type { NavArea, NavFeature } from "@/components/layout/nav-config";

/** One lookup per request: the header and the side menu both ask. */
const sharesTourismRecords = cache((userId: string) => hasTourismRecords(prisma, userId).catch(() => false));
const hasTravelRequests = cache((userId: string, area: "doctor" | "clinic") => hasTourismRequests(prisma, userId, area).catch(() => false));

/** Feature-flagged nav entries that are switched on in Settings (and apply to this user). */
export async function loadNavFeatures(area: NavArea = "patient", userId: string | null = null): Promise<NavFeature[]> {
  // Settings are read per request (callers sit inside a Suspense boundary).
  await connection();
  const on: NavFeature[] = [];
  const tourism = (await getTourismConfig(prisma).catch(() => null))?.enabled ?? false;
  if (tourism && (area === "patient" || area === "coordinator")) on.push("tourism");
  // The desk link, in whichever portal the coordinator or Super Admin works.
  if (tourism && area !== "coordinator" && userId && (await canBeTourismCoordinator(prisma, userId).catch(() => false))) {
    on.push("tourismDesk");
  }
  if (area === "admin" || area === "coordinator") return on;
  const [labs, sharedRecords, travelRequests] = await Promise.all([
    getLabsConfig(prisma).catch(() => null),
    tourism && area === "doctor" && userId ? sharesTourismRecords(userId) : false,
    tourism && (area === "doctor" || area === "clinic") && userId ? hasTravelRequests(userId, area) : false,
  ]);
  if (area === "patient") {
    const c = await getOffersConfig(prisma).catch(() => null);
    if (c?.carePlansEnabled) on.push("carePlans");
    if (c?.referralEnabled) on.push("referrals");
    if (labs?.labsEnabled) on.push("labs");
    if (labs?.wellnessEnabled) on.push("wellness");
    if (userId && (await getSimpleMode(prisma, userId).catch(() => null))?.on) on.push("simple");
  } else if (area === "doctor") {
    if (labs?.reachEnabled) on.push("reach");
    if (sharedRecords) on.push("tourismRecords");
  } else if (area === "clinic") {
    if (labs?.labsEnabled && userId && (await isLabStaff(prisma, userId).catch(() => false))) on.push("labPortal");
  }
  if (travelRequests) on.push("tourismRequests");
  return on;
}
