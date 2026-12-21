"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MapPin, Search, Stethoscope } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

type Speciality = { id: string; name: string; slug: string };

/**
 * Single hero search. Submits a plain GET to /search so it works before
 * hydration; the search page resolves speciality names and PIN codes.
 */
export function HomeSearchBar({
  specialities,
}: {
  specialities: Speciality[];
}) {
  const t = useT();
  return (
    <form
      action="/search"
      method="get"
      role="search"
      className="flex w-full flex-col gap-2 rounded-2xl border border-black/10 bg-white p-2 text-left shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.12)] sm:flex-row sm:items-center sm:gap-0"
    >
      <label className="relative flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 focus-within:bg-neutral-50 sm:py-1.5">
        <Search className="size-5 shrink-0 text-neutral-500" aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs font-medium text-neutral-600">
            {t("home.searchWhat")}
          </span>
          <SpecialityInput
            specialities={specialities}
            placeholder={t("home.searchWhatPlaceholder")}
            tryTemplate={t("home.searchTry", { term: "{term}" })}
          />
        </span>
      </label>
      <span
        aria-hidden
        className="mx-1 hidden h-10 w-px bg-black/10 sm:block"
      />
      <span aria-hidden className="mx-3 h-px bg-black/10 sm:hidden" />
      <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 focus-within:bg-neutral-50 sm:max-w-[15rem] sm:py-1.5">
        <MapPin className="size-5 shrink-0 text-neutral-500" aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs font-medium text-neutral-600">
            {t("home.searchWhere")}
          </span>
          <input
            name="city"
            autoComplete="address-level2"
            enterKeyHint="search"
            placeholder={t("home.searchWherePlaceholder")}
            className="w-full bg-transparent text-[15px] text-[#11181c] placeholder:text-neutral-400 focus:outline-none"
          />
        </span>
      </label>
      <button
        type="submit"
        className="db-press inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--cms-accent,#0a0a0a)] px-6 text-[15px] font-semibold text-white hover:bg-[var(--cms-accent-hover,#262626)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:ml-1"
      >
        <Search className="size-4" aria-hidden />
        {t("home.searchCta")}
      </button>
    </form>
  );
}

const MAX_SUGGESTIONS = 8;
const MIN_QUERY = 3;

/** Rank: name starts with the text, then a word starts with it, then contains. */
function suggest(specialities: Speciality[], text: string): Speciality[] {
  const q = text.trim().toLowerCase();
  if (!q) return specialities.slice(0, MAX_SUGGESTIONS);
  const scored: Array<{ s: Speciality; score: number }> = [];
  for (const s of specialities) {
    const name = s.name.toLowerCase();
    let score = -1;
    if (name.startsWith(q)) score = 0;
    else if (name.split(/[\s/&-]+/).some((w) => w.startsWith(q))) score = 1;
    else if (name.includes(q)) score = 2;
    if (score >= 0) scored.push({ s, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.s.name.localeCompare(b.s.name))
    .slice(0, MAX_SUGGESTIONS)
    .map((x) => x.s);
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-transparent font-semibold text-[#11181c]">
        {text.slice(i, i + q.length)}
      </mark>
      {text.slice(i + q.length)}
    </>
  );
}

/**
 * Speciality/doctor text box with a short, styled suggestion list (popular
 * specialities when empty, best matches while typing). Free text still
 * submits as-is, so doctor names and symptoms keep working.
 */
/**
 * Types real speciality names into the empty search box's placeholder
 * ("Try “Cardiology”"), erases them and moves on. Stops while the box is
 * focused or filled, when the tab is hidden, and for reduced motion.
 */
function useTypewriterPlaceholder(
  terms: string[],
  base: string,
  tryTemplate: string,
  active: boolean,
): string {
  const tryLabel = (term: string) => tryTemplate.replace("{term}", term);
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    if (!active || terms.length === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: ReturnType<typeof setTimeout>;
    let term = 0;
    let chars = 0;
    let phase: "type" | "hold" | "erase" = "type";
    const tick = () => {
      if (document.hidden) {
        timer = setTimeout(tick, 500);
        return;
      }
      const word = terms[term % terms.length] ?? "";
      if (phase === "type") {
        chars += 1;
        setText(tryLabel(word.slice(0, chars)));
        if (chars >= word.length) phase = "hold";
        // Slightly uneven rhythm reads as typing rather than a ticker.
        timer = setTimeout(
          tick,
          phase === "hold" ? 1700 : 55 + Math.random() * 60,
        );
      } else if (phase === "hold") {
        phase = "erase";
        timer = setTimeout(tick, 30);
      } else {
        chars -= 1;
        setText(chars > 0 ? tryLabel(word.slice(0, chars)) : base);
        if (chars <= 0) {
          phase = "type";
          term += 1;
          timer = setTimeout(tick, 450);
        } else {
          timer = setTimeout(tick, 28);
        }
      }
    };
    timer = setTimeout(tick, 1600);
    return () => {
      clearTimeout(timer);
      setText(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tryLabel derives from tryTemplate
  }, [active, terms, base, tryTemplate]);

  return active ? (text ?? base) : base;
}

function SpecialityInput({
  specialities,
  placeholder,
  tryTemplate,
}: {
  specialities: Speciality[];
  placeholder: string;
  tryTemplate: string;
}) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const options = useMemo(
    () => suggest(specialities, value),
    [specialities, value],
  );
  // Suggestions start after 3 letters, so the box stays calm while typing begins.
  const showList =
    open && value.trim().length >= MIN_QUERY && options.length > 0;
  // The hero clips its content, so the list is drawn in a layer on top of the page.
  const [box, setBox] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  useEffect(() => {
    if (!showList) return;
    const anchor = (() => {
      let el = inputRef.current?.parentElement ?? null;
      while (el && getComputedStyle(el).position === "static")
        el = el.parentElement;
      return el ?? inputRef.current;
    })();
    if (!anchor) return;
    const place = () => {
      const r = anchor.getBoundingClientRect();
      setBox({ top: r.bottom + 8, left: r.left, width: r.width });
    };
    const frame = requestAnimationFrame(place);
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [showList]);
  const terms = useMemo(
    () => specialities.slice(0, 8).map((s) => s.name),
    [specialities],
  );
  const animatedPlaceholder = useTypewriterPlaceholder(
    terms,
    placeholder,
    tryTemplate,
    !open && value === "",
  );

  function choose(s: Speciality) {
    setValue(s.name);
    setOpen(false);
    setActive(-1);
    inputRef.current?.focus();
  }

  return (
    <>
      <input
        ref={inputRef}
        name="q"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          showList && active >= 0 ? `${listId}-${active}` : undefined
        }
        autoComplete="off"
        enterKeyHint="search"
        placeholder={animatedPlaceholder}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((i) => (i + 1) % Math.max(options.length, 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
          } else if (e.key === "Enter" && showList && active >= 0) {
            const picked = options[active];
            if (picked) {
              e.preventDefault();
              choose(picked);
            }
          } else if (e.key === "Escape") {
            setOpen(false);
            setActive(-1);
          }
        }}
        className="w-full bg-transparent text-[15px] text-[#11181c] placeholder:text-neutral-400 focus:outline-none"
      />
      {showList && box && typeof document !== "undefined"
        ? createPortal(
            <ul
              id={listId}
              role="listbox"
              aria-label="Matching specialities"
              style={{
                position: "fixed",
                top: box.top,
                left: box.left,
                width: box.width,
              }}
              className="z-[85] max-h-[min(22rem,60dvh)] overflow-y-auto rounded-2xl border border-black/10 bg-white p-1.5 shadow-[0_12px_32px_-12px_rgb(0_0_0/0.25)]"
            >
              {options.map((s, i) => (
                <li
                  key={s.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  // Keep focus in the input so blur doesn't close before click.
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(s)}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-[15px] text-neutral-700 ${
                    i === active ? "bg-neutral-100" : ""
                  }`}
                >
                  <Stethoscope
                    aria-hidden
                    className="size-4 shrink-0 text-neutral-400"
                  />
                  <span className="truncate">
                    <Highlight text={s.name} query={value} />
                  </span>
                </li>
              ))}
            </ul>,
            document.body,
          )
        : null}
    </>
  );
}
