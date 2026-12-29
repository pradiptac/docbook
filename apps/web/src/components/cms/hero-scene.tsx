"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Pause, Play } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";
import { cn } from "@/lib/utils";
import { HeroObjects, type HeroObject } from "./hero-objects";

type Photo = { url: string; alt: string; width: number; height: number; focalX?: number; focalY?: number };

const CLINIC: Photo = { url: "/cms/hero-clinic.webp", alt: "", width: 1920, height: 1086, focalX: 100, focalY: 50 };
const CLINIC_VIDEO = "/cms/hero-clinic.mp4";

/**
 * The photo behind the "moving photo" hero. Computers play a quiet loop of the
 * same scene; phones, and photos without a video, get a slow drift. It stays
 * still with reduced motion or data saver, and the visitor can pause it.
 */
export function HeroScene({
  photo,
  video,
  motion,
  card,
  objects,
}: {
  photo?: Photo;
  video?: string;
  motion: boolean;
  card: boolean;
  objects: HeroObject[];
}) {
  const t = useT();
  const pic = photo ?? CLINIC;
  const src = video ?? (photo ? undefined : CLINIC_VIDEO);
  const ref = useRef<HTMLVideoElement>(null);
  const [allowed, setAllowed] = useState(false);
  const [wide, setWide] = useState(false);
  const [paused, setPaused] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const large = window.matchMedia("(min-width: 1280px)");
    const sync = () => {
      setAllowed(motion && !still.matches && document.documentElement.dataset.lite !== "1");
      setWide(large.matches);
    };
    sync();
    still.addEventListener("change", sync);
    large.addEventListener("change", sync);
    return () => {
      still.removeEventListener("change", sync);
      large.removeEventListener("change", sync);
    };
  }, [motion]);

  const showVideo = Boolean(src) && allowed && wide;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (paused) el.pause();
    else void el.play().catch(() => null);
  }, [paused, showVideo]);

  const position = { objectPosition: `${pic.focalX ?? 50}% ${pic.focalY ?? 50}%` };
  return (
    <>
      <div aria-hidden={pic.alt ? undefined : true} className="cms-scene absolute -z-10 overflow-hidden">
        {/* Already a resized WebP from our own store. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={pic.url}
          alt={pic.alt}
          width={pic.width || undefined}
          height={pic.height || undefined}
          fetchPriority="high"
          decoding="async"
          style={position}
          className={cn("size-full object-cover", allowed && !showVideo && "cms-scene-drift", paused && "[animation-play-state:paused]")}
        />
        {showVideo ? (
          <video
            ref={ref}
            aria-hidden
            src={src}
            muted
            loop
            playsInline
            preload="auto"
            onPlaying={() => setPlaying(true)}
            style={position}
            className={cn("absolute inset-0 size-full object-cover transition-opacity duration-700", playing ? "opacity-100" : "opacity-0")}
          />
        ) : null}
      </div>
      <HeroObjects items={objects} move={allowed} paused={paused} />
      {card ? <BookedCard /> : null}
      {allowed ? (
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? t("home.playScene") : t("home.pauseScene")}
          className="absolute right-3 top-3 z-10 inline-flex size-11 items-center justify-center rounded-full bg-white/85 text-[var(--cms-ink)] shadow-sm ring-1 ring-black/5 transition-colors hover:bg-white sm:right-5 sm:top-5"
        >
          {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
        </button>
      ) : null}
    </>
  );
}

/** What booking looks like: a small example card on the photo, computers only. */
function BookedCard() {
  const t = useT();
  return (
    <div aria-hidden className="cms-scene-card absolute bottom-8 right-8 hidden items-center gap-3 rounded-[20px] bg-white py-3 pl-3 pr-5 text-left shadow-[0_20px_40px_-20px_rgb(15_42_40/0.45)] xl:flex">
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#0f7a72] text-white">
        <Check className="size-5" strokeWidth={2.5} />
      </span>
      <span className="flex flex-col">
        <span className="text-[15px] font-medium text-[var(--cms-ink)]">{t("home.previewBooked")}</span>
        <span className="text-[13px] text-[var(--cms-muted)]">{t("home.previewBookedBody")}</span>
      </span>
    </div>
  );
}
