import { getDetails } from "@devzoy/indian-pincode";

export type IndianPincodeLookup = {
  pinCode: string;
  city: string;
  state: string;
};

function titleCaseWords(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

/** Normalize for catalog matching (case/punctuation/"the" insensitive). */
export function normalizeStateKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replace(/[^a-z0-9]+/g, "");
}

export function matchCatalogState(
  libraryState: string,
  catalogStates: Array<{ name: string }>,
): string | null {
  if (!libraryState || catalogStates.length === 0) return null;
  const key = normalizeStateKey(libraryState);
  const exact = catalogStates.find((s) => normalizeStateKey(s.name) === key);
  if (exact) return exact.name;

  // Loose: catalog name contains library key or vice versa (Dadra UT naming).
  const loose = catalogStates.find((s) => {
    const catalogKey = normalizeStateKey(s.name);
    return catalogKey.includes(key) || key.includes(catalogKey);
  });
  return loose?.name ?? null;
}

/**
 * Offline lookup via `@devzoy/indian-pincode`.
 * City = first district entry; state matched to catalog when provided.
 * Returns null when the PIN is incomplete or unknown.
 */
export function lookupIndianPincode(
  pinCode: string,
  catalogStates: Array<{ name: string }> = [],
): IndianPincodeLookup | null {
  const digits = String(pinCode ?? "").replace(/\D/g, "");
  if (digits.length !== 6) return null;

  const details = getDetails(digits);
  if (!details?.state) return null;

  const cityRaw = details.districts?.[0] ?? "";
  const city = cityRaw ? titleCaseWords(cityRaw) : "";
  const matched =
    matchCatalogState(details.state, catalogStates) ??
    titleCaseWords(details.state);

  return {
    pinCode: digits,
    city,
    state: matched,
  };
}
