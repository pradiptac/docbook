"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

/** Heart toggle on a public doctor page. Signed-out visitors go to sign in. */
export function SaveDoctorButton({ slug }: { slug: string }) {
  const t = useT();
  const router = useRouter();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [signedIn, setSignedIn] = useState(true);
  const [pop, setPop] = useState(0);
  const url = `/api/v1/me/saved-doctors/${encodeURIComponent(slug)}`;

  useEffect(() => {
    let alive = true;
    const ctrl = new AbortController();
    void fetch(url, { cache: "no-store", signal: ctrl.signal })
      .then(async (res) => {
        if (!alive) return;
        if (res.status === 401) {
          setSignedIn(false);
          setSaved(false);
          return;
        }
        const body = (await res.json().catch(() => ({ saved: false }))) as { saved: boolean; signedIn?: boolean };
        if (body.signedIn === false) setSignedIn(false);
        setSaved(Boolean(body.saved));
      })
      .catch(() => alive && setSaved(false));
    return () => {
      alive = false;
      ctrl.abort();
    };
  }, [url]);

  async function toggle() {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    const next = !saved;
    setSaved(next);
    if (next) setPop(Date.now());
    const res = await fetch(url, { method: next ? "PUT" : "DELETE" }).catch(() => null);
    if (!res?.ok) setSaved(!next);
  }

  const label = saved ? t("engage.doctorSaved") : t("engage.saveDoctor");
  return (
    <button
      type="button"
      onClick={() => void toggle()}
      aria-pressed={Boolean(saved)}
      aria-label={label}
      title={label}
      disabled={saved === null}
      className={cn(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors",
        saved
          ? "border-brand/30 bg-brand-soft text-brand-ink"
          : "border-border bg-card text-foreground/75 hover:border-brand/40 hover:text-brand",
      )}
    >
      <Heart
        key={pop}
        aria-hidden
        className={cn("size-4", saved ? "db-heart-pop fill-brand text-brand" : "")}
      />
      <span className="hidden sm:inline">{saved ? t("engage.doctorSaved") : t("engage.saveDoctor")}</span>
    </button>
  );
}
