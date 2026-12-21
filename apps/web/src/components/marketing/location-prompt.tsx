"use client";

import { trackEvent } from "@/lib/track";
import { useEffect, useState } from "react";
import { Loader2, LocateFixed, MapPin, X } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";

const CITY_KEY = "docbook_city";
const DISMISS_KEY = "docbook_location_dismissed";

type State = { kind: "idle" } | { kind: "finding" } | { kind: "found"; city: string } | { kind: "denied" } | { kind: "hidden" };

/** Puts the city into the hero search's "Where" box, if it is still empty or ours. */
function fillCity(city: string) {
  const input = document.querySelector<HTMLInputElement>("[data-hero-search] input[name=city]");
  if (input && (!input.value || input.dataset.fromLocation === "1")) {
    input.value = city;
    input.dataset.fromLocation = "1";
  }
}

/**
 * A soft ask under the hero search: the browser's own permission prompt only
 * opens when the visitor taps "Use my location". The city is kept on this
 * device so the next visit fills it straight away.
 */
export function LocationPrompt({ dark }: { dark?: boolean }) {
  const t = useT();
  const [state, setState] = useState<State>({ kind: "hidden" });

  useEffect(() => {
    let saved: string | null = null;
    let dismissed = false;
    try {
      saved = localStorage.getItem(CITY_KEY);
      dismissed = localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      // Storage blocked: just ask.
    }
    if (saved) {
      fillCity(saved);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reads localStorage and navigator after mount (none on the server)
      setState({ kind: "found", city: saved });
    } else if (!dismissed && "geolocation" in navigator) {
      setState({ kind: "idle" });
    }
  }, []);

  function locate() {
    setState({ kind: "finding" });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const qs = new URLSearchParams({
            lat: pos.coords.latitude.toFixed(2),
            lng: pos.coords.longitude.toFixed(2),
          });
          const res = await fetch(`/api/v1/public/nearest-city?${qs}`);
          const data = (await res.json()) as { city?: string | null };
          if (!data.city) throw new Error("no city");
          try {
            localStorage.setItem(CITY_KEY, data.city);
          } catch {
            // Not kept; fine for this visit.
          }
          fillCity(data.city);
          trackEvent("location_shared", { city: data.city });
          setState({ kind: "found", city: data.city });
        } catch {
          setState({ kind: "denied" });
        }
      },
      () => setState({ kind: "denied" }),
      { timeout: 10000, maximumAge: 600000 },
    );
  }

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
    setState({ kind: "hidden" });
  }

  function change() {
    try {
      localStorage.removeItem(CITY_KEY);
    } catch {
      // ignore
    }
    const input = document.querySelector<HTMLInputElement>("[data-hero-search] input[name=city]");
    if (input) {
      input.value = "";
      delete input.dataset.fromLocation;
      input.focus();
    }
    setState({ kind: "idle" });
  }

  if (state.kind === "hidden") return null;

  const muted = dark ? "text-white/80" : "text-[var(--cms-muted)]";
  const accent = dark ? "text-white" : "text-[var(--cms-accent-ink)]";

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "db-hero-in-d2 flex w-full max-w-3xl flex-wrap items-center gap-x-3 gap-y-2 rounded-xl px-3 py-2.5 text-sm",
        dark ? "bg-white/10 ring-1 ring-white/15" : "bg-[var(--cms-accent-soft)]/70 ring-1 ring-[var(--cms-accent)]/15",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "relative inline-flex size-8 shrink-0 items-center justify-center rounded-full",
          dark ? "bg-white/15 text-white" : "bg-[var(--cms-accent-soft)] text-[var(--cms-accent)]",
        )}
      >
        {state.kind === "idle" ? <span className="cms-loc-ping absolute inset-0 rounded-full" /> : null}
        <MapPin className="size-4" />
      </span>

      {state.kind === "idle" ? (
        <>
          <span className="flex min-w-[12rem] flex-1 flex-col">
            <span className={cn("font-medium", accent)}>{t("home.locTitle")}</span>
            <span className={cn("text-[13px]", muted)}>{t("home.locBody")}</span>
          </span>
          <span className="flex items-center gap-2 max-sm:w-full max-sm:pl-11">
            <button
              type="button"
              onClick={locate}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2",
                dark
                  ? "bg-white text-[#0f2e2c] hover:bg-white/90"
                  : "bg-[var(--cms-accent)] text-white hover:bg-[var(--cms-accent-ink)] focus-visible:outline-[var(--cms-accent)]",
              )}
            >
              <LocateFixed className="size-4" aria-hidden />
              {t("home.locUse")}
            </button>
            <button
              type="button"
              onClick={dismiss}
              className={cn("inline-flex h-9 items-center gap-1 rounded-lg px-2 transition-colors", muted, "hover:opacity-80")}
            >
              <X className="size-4" aria-hidden />
              {t("home.locNotNow")}
            </button>
          </span>
        </>
      ) : null}

      {state.kind === "finding" ? (
        <span className={cn("inline-flex items-center gap-2", muted)}>
          <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
          {t("home.locFinding")}
        </span>
      ) : null}

      {state.kind === "found" ? (
        <>
          <span className={cn("min-w-0 flex-1 font-medium", accent)}>{t("home.locFound", { city: state.city })}</span>
          <button type="button" onClick={change} className={cn("h-8 rounded-lg px-2 underline-offset-4 hover:underline", muted)}>
            {t("home.locChange")}
          </button>
        </>
      ) : null}

      {state.kind === "denied" ? (
        <>
          <span className={cn("min-w-0 flex-1", muted)}>{t("home.locDenied")}</span>
          <button type="button" onClick={dismiss} aria-label={t("home.locNotNow")} className={cn("size-8 rounded-lg", muted)}>
            <X className="mx-auto size-4" aria-hidden />
          </button>
        </>
      ) : null}
    </div>
  );
}
