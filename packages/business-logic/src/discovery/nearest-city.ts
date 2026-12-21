import type { PrismaClient } from "@docbook/database";

/**
 * Approximate centres of large Indian cities. Used to turn a visitor's
 * coordinates into a city name without sending them to a map service.
 */
export const CITY_CENTRES: Array<{ city: string; lat: number; lng: number }> = [
  { city: "Mumbai", lat: 19.076, lng: 72.8777 },
  { city: "Delhi", lat: 28.6139, lng: 77.209 },
  { city: "Bengaluru", lat: 12.9716, lng: 77.5946 },
  { city: "Hyderabad", lat: 17.385, lng: 78.4867 },
  { city: "Ahmedabad", lat: 23.0225, lng: 72.5714 },
  { city: "Chennai", lat: 13.0827, lng: 80.2707 },
  { city: "Kolkata", lat: 22.5726, lng: 88.3639 },
  { city: "Pune", lat: 18.5204, lng: 73.8567 },
  { city: "Jaipur", lat: 26.9124, lng: 75.7873 },
  { city: "Surat", lat: 21.1702, lng: 72.8311 },
  { city: "Lucknow", lat: 26.8467, lng: 80.9462 },
  { city: "Kanpur", lat: 26.4499, lng: 80.3319 },
  { city: "Nagpur", lat: 21.1458, lng: 79.0882 },
  { city: "Indore", lat: 22.7196, lng: 75.8577 },
  { city: "Bhopal", lat: 23.2599, lng: 77.4126 },
  { city: "Patna", lat: 25.5941, lng: 85.1376 },
  { city: "Vadodara", lat: 22.3072, lng: 73.1812 },
  { city: "Ludhiana", lat: 30.901, lng: 75.8573 },
  { city: "Agra", lat: 27.1767, lng: 78.0081 },
  { city: "Nashik", lat: 19.9975, lng: 73.7898 },
  { city: "Noida", lat: 28.5355, lng: 77.391 },
  { city: "Gurugram", lat: 28.4595, lng: 77.0266 },
  { city: "Chandigarh", lat: 30.7333, lng: 76.7794 },
  { city: "Coimbatore", lat: 11.0168, lng: 76.9558 },
  { city: "Kochi", lat: 9.9312, lng: 76.2673 },
  { city: "Thiruvananthapuram", lat: 8.5241, lng: 76.9366 },
  { city: "Visakhapatnam", lat: 17.6868, lng: 83.2185 },
  { city: "Vijayawada", lat: 16.5062, lng: 80.648 },
  { city: "Bhubaneswar", lat: 20.2961, lng: 85.8245 },
  { city: "Guwahati", lat: 26.1445, lng: 91.7362 },
  { city: "Ranchi", lat: 23.3441, lng: 85.3096 },
  { city: "Raipur", lat: 21.2514, lng: 81.6296 },
  { city: "Dehradun", lat: 30.3165, lng: 78.0322 },
  { city: "Mysuru", lat: 12.2958, lng: 76.6394 },
  { city: "Madurai", lat: 9.9252, lng: 78.1198 },
  { city: "Varanasi", lat: 25.3176, lng: 82.9739 },
  { city: "Amritsar", lat: 31.634, lng: 74.8723 },
  { city: "Siliguri", lat: 26.7271, lng: 88.3953 },
  { city: "Durgapur", lat: 23.5204, lng: 87.3119 },
  { city: "Howrah", lat: 22.5958, lng: 88.2636 },
  { city: "Mangaluru", lat: 12.9141, lng: 74.856 },
  { city: "Goa", lat: 15.4909, lng: 73.8278 },
];

/** Distance in km between two points (haversine). */
export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(bLat - aLat);
  const dLng = r(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export type NearestCity = { city: string; distanceKm: number };

/** The closest city to a point among fixed centres, or null when farther than `maxKm`. */
export function nearestKnownCity(lat: number, lng: number, maxKm = 80): NearestCity | null {
  let best: NearestCity | null = null;
  for (const c of CITY_CENTRES) {
    const d = distanceKm(lat, lng, c.lat, c.lng);
    if (!best || d < best.distanceKm) best = { city: c.city, distanceKm: d };
  }
  return best && best.distanceKm <= maxKm ? best : null;
}

/**
 * City for a visitor's coordinates: the nearest practice or clinic branch with
 * a pinned location (so the answer is a city with doctors), else the nearest
 * large city. Coordinates are only used for this lookup and never stored.
 */
export async function nearestCity(db: PrismaClient, lat: number, lng: number): Promise<NearestCity | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  // A ~1° box (about 110 km) keeps the query small.
  const box = { latitude: { gte: lat - 1, lte: lat + 1 }, longitude: { gte: lng - 1, lte: lng + 1 } };
  const [practices, branches] = await Promise.all([
    db.doctorPracticeLocation
      .findMany({ where: box, select: { city: true, latitude: true, longitude: true }, take: 500 })
      .catch(() => []),
    db.clinicBranch
      .findMany({ where: box, select: { city: true, latitude: true, longitude: true }, take: 500 })
      .catch(() => []),
  ]);
  let best: NearestCity | null = null;
  for (const p of [...practices, ...branches]) {
    if (p.latitude == null || p.longitude == null || !p.city.trim()) continue;
    const d = distanceKm(lat, lng, p.latitude, p.longitude);
    if (d <= 40 && (!best || d < best.distanceKm)) best = { city: p.city.trim(), distanceKm: d };
  }
  return best ?? nearestKnownCity(lat, lng);
}
