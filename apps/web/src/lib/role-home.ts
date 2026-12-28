import type { UserRole } from "@docbook/shared-types";

export function homePathForRoles(
  roles: readonly UserRole[] | readonly string[] | null | undefined,
): string {
  const set = new Set<string>(roles ?? []);
  if (set.has("SUPER_ADMIN")) return "/admin";
  if (set.has("DOCTOR")) return "/doctor";
  if (set.has("CLINIC_OWNER") || set.has("CLINIC_STAFF")) return "/clinic";
  // A PA or assistant works in the doctor portal, starting at the day queue.
  if (set.has("DOCTOR_ASSISTANT")) return "/doctor/appointments";
  // Last, and only without a patient account: everyone who already had a home
  // keeps it and opens the desk from the menu. /coordinator itself decides what
  // to show, as the desk can be switched off.
  if (set.has("TOURISM_COORDINATOR") && !set.has("PATIENT")) return "/coordinator";
  if (set.has("TOURISM_PARTNER") && !set.has("PATIENT")) return "/partner";
  return "/patient";
}

/** The account page inside the portal a home path belongs to. */
export function accountPathForHome(homeHref: string): string {
  if (homeHref.startsWith("/admin")) return "/admin/account";
  if (homeHref.startsWith("/doctor")) return "/doctor/account";
  if (homeHref.startsWith("/clinic")) return "/clinic/account";
  if (homeHref.startsWith("/coordinator")) return "/coordinator/account";
  if (homeHref.startsWith("/partner")) return "/partner/account";
  return "/patient/account";
}

/** Same-origin relative path only (open-redirect safe). */
export function safeCallbackPath(
  raw: string | null | undefined,
  fallback: string,
): string {
  if (!raw) return fallback;
  const value = raw.trim();
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  if (value.includes("\\") || value.includes("://")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  return value;
}

/** Resolves the signed-in user's role home from `/api/v1/me` (client only). */
export async function fetchRoleHome(fallback = "/patient"): Promise<string> {
  try {
    const res = await fetch("/api/v1/me", {
      credentials: "include",
      cache: "no-store",
    });
    if (!res.ok) return fallback;
    const me = (await res.json()) as { roles?: string[] };
    return homePathForRoles(me.roles);
  } catch {
    return fallback;
  }
}
