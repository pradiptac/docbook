import Link from "next/link";
import { safeCallbackPath } from "@/lib/role-home";

/**
 * "Create one" / "Sign in" link between the two auth pages that keeps
 * `?next=` (for example the slot being booked), so switching pages does
 * not lose where the person was going.
 */
export async function AuthSwitchLink({
  to,
  searchParams,
  children,
}: {
  to: "/login" | "/register";
  searchParams: Promise<{ next?: string | string[] }>;
  children: React.ReactNode;
}) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const next = safeCallbackPath(raw, "");
  return (
    <Link
      href={next ? `${to}?next=${encodeURIComponent(next)}` : to}
      className="font-semibold text-foreground underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  );
}
