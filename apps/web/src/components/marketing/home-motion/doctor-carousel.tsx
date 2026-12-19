"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LazyMotion, domAnimation, m } from "motion/react";
import { useReducedMotionSafe } from "./use-reduced-motion";
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Star,
} from "lucide-react";
import { formatInr, type Locale } from "@docbook/i18n";
import { useLocale, useT } from "@/components/i18n/locale-provider";
import type { HomeShowcaseDoctor } from "@docbook/business-logic";

function initials(name: string): string {
  return name
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Swipeable row of doctor cards. Native scroll-snap does touch and trackpad
 * swiping; mouse users can drag, use the arrow buttons or arrow keys. Cards
 * rise in on first view (CSS stagger, works before hydration) and lift on
 * hover with a spring (off for reduced motion).
 */
export function DoctorCarousel({ doctors }: { doctors: HomeShowcaseDoctor[] }) {
  const t = useT();
  const { locale } = useLocale();
  const reduced = useReducedMotionSafe();
  const trackRef = useRef<HTMLUListElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [dragging, setDragging] = useState(false);

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setAtStart(el.scrollLeft <= 4);
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [update]);

  function page(dir: 1 | -1) {
    const el = trackRef.current;
    if (!el) return;
    const card = el.querySelector("li");
    const step = card
      ? card.getBoundingClientRect().width + 16
      : el.clientWidth * 0.8;
    const perView = Math.max(1, Math.floor(el.clientWidth / step));
    el.scrollBy({
      left: dir * step * perView,
      behavior: !reduced ? "smooth" : "auto",
    });
  }

  const animate = !reduced;
  const arrow =
    "inline-flex size-10 items-center justify-center rounded-full border border-black/10 bg-white text-neutral-800 transition-colors hover:border-black/25 disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950";

  return (
    <LazyMotion features={domAnimation} strict>
      <div className="flex flex-col gap-4">
        <div className="flex justify-end gap-2">
          <button
            type="button"
            className={arrow}
            onClick={() => page(-1)}
            disabled={atStart}
            aria-label={t("home.prevDoctors")}
          >
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <button
            type="button"
            className={arrow}
            onClick={() => page(1)}
            disabled={atEnd}
            aria-label={t("home.nextDoctors")}
          >
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
        <ul
          ref={trackRef}
          tabIndex={0}
          aria-label={t("home.meetDoctors")}
          onScroll={update}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === "ArrowRight") {
              e.preventDefault();
              page(1);
            } else if (e.key === "ArrowLeft") {
              e.preventDefault();
              page(-1);
            }
          }}
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse" || e.button !== 0) return;
            drag.current = {
              x: e.clientX,
              left: e.currentTarget.scrollLeft,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d) return;
            const dx = e.clientX - d.x;
            if (!d.moved && Math.abs(dx) > 5) {
              d.moved = true;
              setDragging(true);
              e.currentTarget.setPointerCapture(e.pointerId);
            }
            if (d.moved) e.currentTarget.scrollLeft = d.left - dx;
          }}
          onPointerUp={() => {
            drag.current = null;
            // Let the click that ends a drag be swallowed, then re-enable snap.
            requestAnimationFrame(() => setDragging(false));
          }}
          onClickCapture={(e) => {
            if (dragging) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          className={`db-stagger -mx-4 flex scroll-px-4 gap-4 overflow-x-auto px-4 pb-4 sm:scroll-px-6 [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:-mx-6 sm:px-6 [&::-webkit-scrollbar]:hidden ${
            dragging
              ? "cursor-grabbing select-none"
              : "snap-x snap-mandatory md:cursor-grab"
          }`}
        >
          {doctors.map((d, i) => (
            <li
              key={d.slug}
              style={{ ["--i" as string]: Math.min(i, 5) }}
              className="w-[78%] shrink-0 snap-start sm:w-[45%] lg:w-[calc((100%-3rem)/4)]"
            >
              <m.article
                whileHover={animate ? { y: -4 } : undefined}
                transition={{ type: "spring", stiffness: 400, damping: 28 }}
                className="relative flex h-full flex-col gap-4 rounded-2xl border border-black/10 bg-white p-4 shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-shadow hover:shadow-[0_14px_30px_-14px_rgb(0_0_0/0.25)]"
              >
                <div className="flex items-start gap-3">
                  <DoctorAvatar doctor={d} />
                  <div className="flex min-w-0 flex-col">
                    <h3 className="truncate text-[15px] font-semibold text-neutral-950">
                      <Link
                        href={`/doctor/${d.slug}`}
                        draggable={false}
                        className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none"
                      >
                        {d.name}
                      </Link>
                    </h3>
                    {d.speciality ? (
                      <p className="truncate text-sm text-neutral-600">
                        {d.speciality}
                      </p>
                    ) : null}
                    {d.isFeatured ? (
                      <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-[var(--cms-accent-soft,#E6F0FF)] px-2 py-0.5 text-xs font-medium text-[var(--cms-accent,#1F4FB8)]">
                        <BadgeCheck aria-hidden className="size-3.5" />{" "}
                        {t("home.featured")}
                      </span>
                    ) : null}
                  </div>
                </div>
                <ul className="flex flex-col gap-1.5 text-sm text-neutral-700">
                  {d.city ? (
                    <li className="flex items-center gap-2">
                      <MapPin aria-hidden className="size-4 text-neutral-400" />{" "}
                      {d.city}
                    </li>
                  ) : null}
                  {d.averageRating != null ? (
                    <li className="flex items-center gap-2">
                      <Star
                        aria-hidden
                        className="size-4 fill-amber-400 text-amber-400"
                      />
                      {d.averageRating.toFixed(1)}
                      <span className="text-neutral-500">
                        · {t("home.reviewsCount", { n: d.reviewCount })}
                      </span>
                    </li>
                  ) : null}
                  {d.yearsExperience ? (
                    <li>
                      {t("home.yearsExperience", { n: d.yearsExperience })}
                    </li>
                  ) : null}
                </ul>
                <div className="mt-auto flex items-center justify-between gap-3 border-t border-black/5 pt-3">
                  <span className="text-sm font-semibold text-neutral-950">
                    {d.consultationFeePaise != null &&
                    d.consultationFeePaise > 0
                      ? formatInr(d.consultationFeePaise, locale as Locale)
                      : null}
                  </span>
                  <Link
                    href={`/book/${d.slug}`}
                    draggable={false}
                    className="relative z-10 inline-flex h-9 items-center rounded-full bg-neutral-950 px-4 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
                  >
                    {t("home.bookNow")}
                  </Link>
                </div>
              </m.article>
            </li>
          ))}
        </ul>
      </div>
    </LazyMotion>
  );
}

function DoctorAvatar({ doctor }: { doctor: HomeShowcaseDoctor }) {
  const [failed, setFailed] = useState(false);
  if (doctor.hasPhoto && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- served by our own photo route
      <img
        src={`/api/v1/doctors/${encodeURIComponent(doctor.slug)}/photo`}
        alt=""
        width={56}
        height={56}
        loading="lazy"
        draggable={false}
        onError={() => setFailed(true)}
        className="size-14 shrink-0 rounded-full object-cover ring-1 ring-black/5"
      />
    );
  }
  return (
    <span
      aria-hidden
      className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-[var(--cms-accent-soft,#E6F0FF)] text-base font-semibold text-[var(--cms-accent,#1F4FB8)]"
    >
      {initials(doctor.name)}
    </span>
  );
}
