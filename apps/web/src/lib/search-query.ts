import { lookupIndianPincode } from "@/lib/indian-pincode";

type Speciality = { name: string; slug: string };

/**
 * Map free text from the home search ("dermatologist", "ENT", "cardio") to a
 * catalogue speciality. Returns null when the text reads like a doctor name.
 */
export function matchSpeciality<T extends Speciality>(
  raw: string,
  specialities: T[],
): T | null {
  const q = raw.trim().toLowerCase();
  if (q.length < 2) return null;
  const exact = specialities.find(
    (s) => s.name.toLowerCase() === q || s.slug === q,
  );
  if (exact) return exact;
  if (q.length < 4) return null;
  return (
    specialities.find((s) => {
      const name = s.name.toLowerCase();
      return name.startsWith(q) || (name.length >= 7 && q.startsWith(name.slice(0, 7)));
    }) ?? null
  );
}

/** Resolve a 6-digit PIN to the city name used on practice locations. */
export function cityFromPin(raw: string): { city: string; pinCode: string } | null {
  const hit = lookupIndianPincode(raw);
  if (!hit?.city) return null;
  return {
    city: hit.city.replace(/\s+(urban|rural)$/i, ""),
    pinCode: hit.pinCode,
  };
}
