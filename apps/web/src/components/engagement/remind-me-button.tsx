"use client";

import { useState } from "react";
import Link from "next/link";
import { BellPlus, Check } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

/** One tap: a reminder for every medicine on the prescription. */
export function RemindMeButton({ prescriptionId, initiallyOn = false }: { prescriptionId: string; initiallyOn?: boolean }) {
  const t = useT();
  const [state, setState] = useState<"idle" | "busy" | "on" | "error">(initiallyOn ? "on" : "idle");

  async function run() {
    setState("busy");
    const res = await fetch("/api/v1/me/medicines", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prescriptionId }),
    }).catch(() => null);
    setState(res?.ok ? "on" : "error");
  }

  if (state === "on") {
    return (
      <Link href="/patient/medicines" className="db-pop-in inline-flex h-9 w-fit items-center gap-1.5 rounded-full bg-brand-soft px-3 text-sm font-medium text-brand">
        <Check className="size-4" aria-hidden />
        {t("engage.mRemindersOn")}
      </Link>
    );
  }
  return (
    <button type="button" onClick={() => void run()} disabled={state === "busy"} className="uv-btn-secondary h-9 w-fit">
      <BellPlus className="size-4" aria-hidden />
      {state === "error" ? t("engage.saveFailed") : t("engage.mRemindMe")}
    </button>
  );
}
