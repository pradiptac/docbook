import { prisma } from "@docbook/database";
import { getEmbedSettings, updateEmbedSettings } from "@docbook/business-logic";
import { meRoute, readJson } from "@/lib/me-route";
import { publicBaseUrl } from "@/lib/share-qr";

function kindOf(request: Request): "doctor" | "clinic" {
  return new URL(request.url).searchParams.get("kind") === "clinic" ? "clinic" : "doctor";
}

/** Booking widget: the embed snippet and the sites allowed to show it (`kind=doctor|clinic`). */
export async function GET(request: Request) {
  return meRoute((userId) => getEmbedSettings(prisma, userId, kindOf(request), publicBaseUrl()));
}

/** Set the sites allowed to show the booking widget `{ domains }`. */
export async function PUT(request: Request) {
  return meRoute(async (userId) => updateEmbedSettings(prisma, userId, kindOf(request), await readJson(request), publicBaseUrl()));
}
