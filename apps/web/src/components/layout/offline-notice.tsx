"use client";

import { useEffect, useState } from "react";
import { Wifi, WifiOff } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

/**
 * Plan H3: a plain notice when the browser loses its connection, saying what
 * still works, and a short "back online" when it returns.
 */
export function OfflineNotice() {
  const t = useT();
  const [state, setState] = useState<"online" | "offline" | "back">("online");

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = () => {
      clearTimeout(timer);
      setState("offline");
    };
    const on = () => {
      setState((s) => (s === "offline" ? "back" : s));
      clearTimeout(timer);
      timer = setTimeout(() => setState("online"), 4000);
    };
    if (!navigator.onLine) off();
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("offline", off);
      window.removeEventListener("online", on);
    };
  }, []);

  if (state === "online") return null;
  const offline = state === "offline";
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-border bg-background px-4 py-3 shadow-lg print:hidden md:bottom-5"
    >
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-xl ${offline ? "bg-hue-amber-soft text-hue-amber" : "bg-hue-mint-soft text-hue-mint"}`}
      >
        {offline ? (
          <WifiOff className="size-4" aria-hidden />
        ) : (
          <Wifi className="size-4" aria-hidden />
        )}
      </span>
      <div className="min-w-0 text-sm">
        <p className="font-medium">
          {offline ? t("engage.offTitle") : t("engage.offBack")}
        </p>
        {offline ? (
          <p className="text-muted-foreground">{t("engage.offBody")}</p>
        ) : null}
      </div>
    </div>
  );
}
