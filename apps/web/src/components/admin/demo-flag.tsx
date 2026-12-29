"use client";

import { useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { tell } from "@/components/ui/ask";

export type DemoKind = "doctors" | "clinics";

/** Small "Demo" pill for seed/QA profiles in admin tables. */
export function DemoBadge() {
  return (
    <Badge
      tone="info"
      title="Demo/QA data: hidden from public search and the sitemap"
      className="ml-1.5 align-middle"
    >
      Demo
    </Badge>
  );
}

/** Returns a function that flags/unflags rows as demo, then refreshes. */
export function useDemoFlag(kind: DemoKind) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const setDemo = useCallback(
    async (ids: string[], isDemo: boolean) => {
      const res = await fetch("/api/v1/admin/demo-data/flag", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, ids, isDemo }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        await tell(body?.message ?? "Could not update demo flag.");
        return;
      }
      startTransition(() => router.refresh());
    },
    [kind, router],
  );
  return { setDemo, pending };
}
