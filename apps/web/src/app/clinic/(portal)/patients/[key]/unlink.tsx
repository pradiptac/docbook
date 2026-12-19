"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function UnlinkButton({ aliasKey }: { aliasKey: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function unlink() {
    setBusy(true);
    await fetch("/api/v1/clinics/me/registry/link", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ aliasKey }),
    }).catch(() => null);
    setBusy(false);
    router.push("/clinic/patients");
    router.refresh();
  }
  return (
    <button type="button" disabled={busy} onClick={() => void unlink()} className="text-xs text-muted-foreground hover:text-destructive">
      Separate again
    </button>
  );
}
