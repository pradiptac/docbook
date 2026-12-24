"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/ui/confirm-dialog";

export function OpinionCancel({ id, paid }: { id: string; paid: boolean }) {
  const router = useRouter();
  const [confirm, dialog] = useConfirm();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function go() {
    const ok = await confirm({
      title: "Withdraw this question?",
      description: paid
        ? "The doctor won't answer it, and you get a full refund."
        : "The doctor won't see it.",
      confirmLabel: "Withdraw",
      cancelLabel: "Keep it",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    const r = await fetch(`/api/v1/me/opinions/${id}/cancel`, {
      method: "POST",
    }).catch(() => null);
    const j = await r?.json().catch(() => null);
    setBusy(false);
    if (!r?.ok) return setErr(j?.message ?? "Could not withdraw.");
    router.refresh();
  }
  return (
    <>
      {dialog}
      <button
        type="button"
        className="uv-btn-ghost h-9 text-sm text-destructive"
        disabled={busy}
        onClick={() => void go()}
      >
        Withdraw question
      </button>
      {err ? (
        <p role="alert" className="text-sm text-destructive">
          {err}
        </p>
      ) : null}
    </>
  );
}
