import { z } from "zod";

/** Shared Google Maps location fields for chambers and clinic branches. */
export const mapsLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  googleMapsUrl: z
    .string()
    .trim()
    .url()
    .max(500)
    .refine(
      (url) =>
        /google\.[^/]+\/maps/i.test(url) ||
        /maps\.app\.goo\.gl/i.test(url) ||
        /goo\.gl\/maps/i.test(url) ||
        /maps\.google\./i.test(url),
      "Paste a Google Maps link for this location",
    ),
});

export type MapsLocationInput = z.infer<typeof mapsLocationSchema>;

/**
 * Extract lat/lng from common Google Maps URL shapes.
 * Returns null when the link cannot be parsed locally (e.g. short goo.gl).
 */
export function parseGoogleMapsUrl(
  raw: string,
): { latitude: number; longitude: number } | null {
  const url = raw.trim();
  if (!url) return null;

  // https://www.google.com/maps/@12.97,77.59,17z
  // https://www.google.com/maps/place/.../@12.97,77.59,17z/...
  const at = /@(-?\d+\.?\d*),\s*(-?\d+\.?\d*)/.exec(url);
  if (at) {
    const latitude = Number(at[1]);
    const longitude = Number(at[2]);
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      return { latitude, longitude };
    }
  }

  // ?q=12.97,77.59 or !3d12.97!4d77.59
  const q = /[?&]q=(-?\d+\.?\d*),\s*(-?\d+\.?\d*)/.exec(url);
  if (q) {
    const latitude = Number(q[1]);
    const longitude = Number(q[2]);
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      return { latitude, longitude };
    }
  }

  const bang = /!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/.exec(url);
  if (bang) {
    const latitude = Number(bang[1]);
    const longitude = Number(bang[2]);
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      return { latitude, longitude };
    }
  }

  return null;
}

export function buildGoogleMapsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

export function buildDirectionsUrl(
  latitude: number,
  longitude: number,
): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}

export function hasMapsCoords(input: {
  latitude?: number | null;
  longitude?: number | null;
}): boolean {
  return (
    typeof input.latitude === "number" &&
    Number.isFinite(input.latitude) &&
    typeof input.longitude === "number" &&
    Number.isFinite(input.longitude)
  );
}
