"use client";

import { MapPin, Search } from "lucide-react";
import { useT } from "@/components/i18n/locale-provider";

type Speciality = { id: string; name: string; slug: string };

/**
 * Single hero search. Submits a plain GET to /search so it works before
 * hydration; the search page resolves speciality names and PIN codes.
 */
export function HomeSearchBar({ specialities }: { specialities: Speciality[] }) {
  const t = useT();
  return (
    <form
      action="/search"
      method="get"
      role="search"
      className="flex w-full flex-col gap-2 rounded-2xl border border-black/10 bg-white p-2 text-left shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.12)] sm:flex-row sm:items-center sm:gap-0"
    >
      <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 focus-within:bg-neutral-50 sm:py-1.5">
        <Search className="size-5 shrink-0 text-neutral-500" aria-hidden />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-xs font-medium text-neutral-600">
            {t("home.searchWhat")}
          </span>
          <input
            name="q"
            list="home-speciality-options"
            autoComplete="off"
            enterKeyHint="search"
            placeholder={t("home.searchWhatPlaceholder")}
            className="w-full bg-transparent text-[15px] text-neutral-950 placeholder:text-neutral-400 focus:outline-none"
          />
        </span>
      </label>
      <datalist id="home-speciality-options">
        {specialities.map((s) => (
          <option key={s.id} value={s.name} />
        ))}
      </datalist>
      <span aria-hidden className="mx-1 hidden h-10 w-px bg-black/10 sm:block" />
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
            className="w-full bg-transparent text-[15px] text-neutral-950 placeholder:text-neutral-400 focus:outline-none"
          />
        </span>
      </label>
      <button
        type="submit"
        className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-neutral-950 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:ml-1"
      >
        <Search className="size-4" aria-hidden />
        {t("home.searchCta")}
      </button>
    </form>
  );
}
