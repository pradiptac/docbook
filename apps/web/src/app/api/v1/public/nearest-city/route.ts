import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { nearestCity } from "@docbook/business-logic";

/**
 * GET /api/v1/public/nearest-city?lat=12.97&lng=77.59 → { city } or { city: null }.
 * Turns the visitor's browser location into a city for the home search.
 * Coordinates are rounded to ~1 km and never stored or logged.
 */
export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const lat = Math.round(Number(url.searchParams.get("lat")) * 100) / 100;
  const lng = Math.round(Number(url.searchParams.get("lng")) * 100) / 100;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || url.searchParams.get("lat") === null) {
    return Response.json({ code: "BAD_REQUEST", message: "lat and lng are required." }, { status: 400 });
  }
  const found = await nearestCity(prisma, lat, lng).catch(() => null);
  return Response.json(
    { city: found?.city ?? null },
    { headers: { "cache-control": "private, max-age=300" } },
  );
}
