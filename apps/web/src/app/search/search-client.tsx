"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Building2, MapPin, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { formatPublicFee, formatIstDateTime, initialsOf } from "@/lib/format-ist";
import { RatingInline } from "@/components/profile/profile-parts";
import {
  EMPTY_DOCTOR_FILTERS,
  type Available,
  type DoctorFilters,
} from "./doctor-filters";

type DoctorResult = {
  id: string;
  slug: string;
  displayName: string | null;
  yearsExperience: number | null;
  consultationFeePaise: number | null;
  averageRating: number | null;
  reviewCount: number;
  specialities: Array<{ id: string; name: string; slug: string }>;
  primaryLocation: { id: string; name: string; city: string; state: string } | null;
  nextAvailableAt: string | null;
};

type ClinicResult = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  averageRating: number | null;
  reviewCount: number;
  primaryBranch: { id: string; name: string; city: string; state: string } | null;
  branchCount: number;
};

type Speciality = { id: string; name: string; slug: string };
type Tab = "doctors" | "clinics";
/** Default is `relevance` ("Recommended") — API featured / promote order. */
type Sort = "relevance" | "rating" | "soonest" | "fee";

type Filters = {
  tab: Tab;
  q: string;
  city: string;
  speciality: string;
} & DoctorFilters;

const AVAILABLE_OPTIONS: Array<{ value: Available; label: string }> = [
  { value: "", label: "Any time" },
  { value: "today", label: "Today" },
  { value: "tomorrow", label: "By tomorrow" },
  { value: "week", label: "This week" },
];

const FEE_OPTIONS = [
  { value: "", label: "Any fee" },
  { value: "0", label: "Free only" },
  { value: "30000", label: "Up to ₹300" },
  { value: "50000", label: "Up to ₹500" },
  { value: "100000", label: "Up to ₹1,000" },
];

const RATING_OPTIONS = [
  { value: "", label: "Any rating" },
  { value: "4", label: "4★ and up" },
  { value: "3", label: "3★ and up" },
];

function setDoctorParams(params: URLSearchParams, f: Filters) {
  if (f.tab !== "doctors") return;
  if (f.speciality) params.set("speciality", f.speciality);
  if (f.available) params.set("available", f.available);
  if (f.maxFeePaise) params.set("maxFeePaise", f.maxFeePaise);
  if (f.minRating) params.set("minRating", f.minRating);
  if (f.gender) params.set("gender", f.gender);
  if (f.language) params.set("language", f.language);
  if (f.video) params.set("video", "1");
}

function doctorFilterCount(f: Filters): number {
  return (
    (f.available ? 1 : 0) +
    (f.maxFeePaise ? 1 : 0) +
    (f.minRating ? 1 : 0) +
    (f.gender ? 1 : 0) +
    (f.language ? 1 : 0) +
    (f.video ? 1 : 0)
  );
}

const DOCTOR_SORT_OPTIONS: Array<{ value: Sort; label: string }> = [
  { value: "relevance", label: "Recommended" },
  { value: "rating", label: "Highest rated" },
  { value: "soonest", label: "Earliest available" },
  { value: "fee", label: "Fee: low to high" },
];

const CLINIC_SORT_OPTIONS: Array<{ value: Sort; label: string }> = [
  { value: "relevance", label: "Recommended" },
  { value: "rating", label: "Highest rated" },
];

function syncUrl(filters: Filters) {
  const params = new URLSearchParams();
  if (filters.tab === "clinics") params.set("tab", "clinics");
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.city.trim()) params.set("city", filters.city.trim());
  setDoctorParams(params, filters);
  const qs = params.toString();
  window.history.replaceState(null, "", `/search${qs ? `?${qs}` : ""}`);
}

function sortDoctors(rows: DoctorResult[], sort: Sort): DoctorResult[] {
  if (sort === "relevance") return rows;
  const copy = [...rows];
  if (sort === "soonest") {
    copy.sort((a, b) => {
      if (!a.nextAvailableAt) return b.nextAvailableAt ? 1 : 0;
      if (!b.nextAvailableAt) return -1;
      return a.nextAvailableAt.localeCompare(b.nextAvailableAt);
    });
  } else if (sort === "rating") {
    copy.sort((a, b) => {
      const ar = a.reviewCount > 0 ? (a.averageRating ?? 0) : -1;
      const br = b.reviewCount > 0 ? (b.averageRating ?? 0) : -1;
      if (br !== ar) return br - ar;
      return b.reviewCount - a.reviewCount;
    });
  } else {
    copy.sort(
      (a, b) =>
        (a.consultationFeePaise ?? Number.MAX_SAFE_INTEGER) -
        (b.consultationFeePaise ?? Number.MAX_SAFE_INTEGER),
    );
  }
  return copy;
}

function sortClinics(rows: ClinicResult[], sort: Sort): ClinicResult[] {
  if (sort === "relevance") return rows;
  const copy = [...rows];
  if (sort === "rating") {
    copy.sort((a, b) => {
      const ar = a.reviewCount > 0 ? (a.averageRating ?? 0) : -1;
      const br = b.reviewCount > 0 ? (b.averageRating ?? 0) : -1;
      if (br !== ar) return br - ar;
      return b.reviewCount - a.reviewCount;
    });
  }
  return copy;
}

export function SearchClient({
  specialities,
  initialTab = "doctors",
  initialQuery = "",
  initialCity = "",
  initialSpeciality = "",
  pinCode = null,
  languages = [],
  initialDoctorFilters = EMPTY_DOCTOR_FILTERS,
}: {
  specialities: Speciality[];
  initialTab?: Tab;
  initialQuery?: string;
  initialCity?: string;
  initialSpeciality?: string;
  /** Set when the city came from a PIN lookup. */
  pinCode?: string | null;
  languages?: string[];
  initialDoctorFilters?: DoctorFilters;
}) {
  const [filters, setFilters] = useState<Filters>({
    tab: initialTab,
    q: initialQuery,
    city: initialCity,
    speciality: initialSpeciality,
    ...initialDoctorFilters,
  });
  const [sort, setSort] = useState<Sort>("relevance");
  const [doctors, setDoctors] = useState<DoctorResult[] | null>(null);
  const [clinics, setClinics] = useState<ClinicResult[] | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pinNote, setPinNote] = useState(pinCode);
  const requestId = useRef(0);
  const sheetRef = useRef<HTMLDialogElement>(null);

  const fetchResults = useCallback(async (next: Filters) => {
    const id = ++requestId.current;
    syncUrl(next);
    const params = new URLSearchParams();
    if (next.q.trim()) params.set("q", next.q.trim());
    if (next.city.trim()) params.set("city", next.city.trim());
    setDoctorParams(params, next);
    try {
      const res = await fetch(
        `/api/v1/${next.tab === "doctors" ? "doctors" : "clinics"}?${params}`,
      );
      const body = (await res.json().catch(() => null)) as {
        results?: Array<DoctorResult | ClinicResult>;
        total?: number;
        message?: string;
      } | null;
      if (id !== requestId.current) return;
      if (!res.ok) {
        setError(body?.message ?? "Search failed. Try again.");
        setDoctors(next.tab === "doctors" ? [] : null);
        setClinics(next.tab === "clinics" ? [] : null);
        setTotal(0);
        return;
      }
      const results = body?.results ?? [];
      if (next.tab === "doctors") {
        setDoctors(results as DoctorResult[]);
      } else {
        setClinics(results as ClinicResult[]);
      }
      setTotal(body?.total ?? results.length);
    } catch {
      if (id !== requestId.current) return;
      setError("Search failed. Check your connection and try again.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one search from the URL after mount
    void fetchResults(filters);
    // Initial search from URL params only; later searches are user-driven.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function runSearch(next: Filters) {
    setLoading(true);
    setError(null);
    // Keep prior results visible at reduced opacity while refetching.
    return fetchResults(next);
  }

  function apply(patch: Partial<Filters>) {
    const next = { ...filters, ...patch };
    setFilters(next);
    void runSearch(next);
  }

  function clearFilters() {
    setSort("relevance");
    setPinNote(null);
    apply({ q: "", city: "", speciality: "", ...EMPTY_DOCTOR_FILTERS });
  }

  const sortedDoctors = useMemo(
    () => (doctors ? sortDoctors(doctors, sort) : null),
    [doctors, sort],
  );
  const sortedClinics = useMemo(
    () => (clinics ? sortClinics(clinics, sort) : null),
    [clinics, sort],
  );

  const specialityName =
    specialities.find((s) => s.slug === filters.speciality)?.name ?? null;
  const hasFilters = Boolean(
    filters.q || filters.city || filters.speciality || doctorFilterCount(filters),
  );
  const noun = filters.tab === "doctors" ? "doctor" : "clinic";
  const summary =
    total == null
      ? null
      : [
          `${total} ${noun}${total === 1 ? "" : "s"}`,
          specialityName ? `in ${specialityName}` : null,
          filters.city ? `near ${filters.city}` : null,
        ]
          .filter(Boolean)
          .join(" ");
  const activeFilterCount =
    (filters.speciality && filters.tab === "doctors" ? 1 : 0) +
    (filters.tab === "doctors" ? doctorFilterCount(filters) : 0) +
    (sort !== "relevance" ? 1 : 0) +
    (filters.tab === "clinics" ? 1 : 0);

  const panel = (
    <FilterPanel
      filters={filters}
      sort={sort}
      specialities={specialities}
      onTab={(tab) => {
        if (tab === "clinics" && (sort === "soonest" || sort === "fee")) {
          setSort("relevance");
        }
        apply({ tab });
      }}
      onSpeciality={(speciality) => apply({ speciality })}
      languages={languages}
      onDoctorFilters={(patch) => apply(patch)}
      onSort={setSort}
      onClear={clearFilters}
      canClear={hasFilters || sort !== "relevance"}
    />
  );

  const results =
    filters.tab === "doctors" ? sortedDoctors : sortedClinics;
  const showEmpty = !loading && !error && results != null && results.length === 0;

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <header className="uv-fade-up flex flex-col gap-1">
        <h1 className="font-sans text-[26px] font-semibold tracking-[-0.02em] text-neutral-950 sm:text-[32px]">
          {filters.tab === "doctors" ? "Find a doctor" : "Find a clinic"}
        </h1>
        <p className="text-sm text-neutral-600 sm:text-[15px]" aria-live="polite">
          {loading ? "Searching…" : summary}
          {pinNote && !loading ? ` (PIN ${pinNote})` : ""}
        </p>
      </header>

      <form
        role="search"
        className="uv-fade-up-delay flex flex-col gap-2 rounded-2xl border border-black/10 bg-white p-2 sm:flex-row sm:items-center sm:gap-0"
        onSubmit={(e) => {
          e.preventDefault();
          apply({});
        }}
      >
        <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 focus-within:bg-neutral-50">
          <Search className="size-5 shrink-0 text-neutral-500" aria-hidden />
          <span className="sr-only">
            {filters.tab === "doctors" ? "Doctor, speciality or symptom" : "Clinic name"}
          </span>
          <input
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            placeholder={filters.tab === "doctors" ? "Doctor, speciality or symptom" : "Clinic name"}
            enterKeyHint="search"
            className="w-full bg-transparent text-[15px] text-neutral-950 placeholder:text-neutral-400 focus:outline-none"
          />
        </label>
        <span aria-hidden className="mx-1 hidden h-8 w-px bg-black/10 sm:block" />
        <label className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 focus-within:bg-neutral-50 sm:max-w-[16rem]">
          <MapPin className="size-5 shrink-0 text-neutral-500" aria-hidden />
          <span className="sr-only">City</span>
          <input
            value={filters.city}
            onChange={(e) => {
              setPinNote(null);
              setFilters((f) => ({ ...f, city: e.target.value }));
            }}
            placeholder="City"
            autoComplete="address-level2"
            enterKeyHint="search"
            className="w-full bg-transparent text-[15px] text-neutral-950 placeholder:text-neutral-400 focus:outline-none"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-neutral-950 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 disabled:opacity-60 sm:ml-1"
        >
          Search
        </button>
      </form>

      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8">
        <aside className="sticky top-24 hidden lg:block" aria-label="Filters">
          {panel}
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="sticky top-[3.6rem] z-30 -mx-4 flex items-center justify-between gap-3 border-b border-black/5 bg-[#F6F7F8]/95 px-4 py-2.5 backdrop-blur-md md:top-[3.9rem] lg:hidden">
            <button
              type="button"
              onClick={() => sheetRef.current?.showModal()}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-black/15 bg-white px-4 text-sm font-semibold text-neutral-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
            >
              <SlidersHorizontal className="size-4" aria-hidden />
              Filters &amp; sort
              {activeFilterCount > 0 ? (
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-neutral-950 text-[11px] text-white">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
            {specialityName && filters.tab === "doctors" ? (
              <button
                type="button"
                onClick={() => apply({ speciality: "" })}
                className="inline-flex h-9 min-w-0 items-center gap-1.5 rounded-full bg-[#E6F0FF] px-3 text-sm font-medium text-[#1F4FB8]"
              >
                <span className="truncate">{specialityName}</span>
                <X className="size-3.5 shrink-0" aria-hidden />
                <span className="sr-only">Remove speciality filter</span>
              </button>
            ) : null}
          </div>

          {filters.tab === "doctors" ? (
            <AvailabilityChips
              value={filters.available}
              onChange={(available) => apply({ available })}
            />
          ) : null}

          {error ? (
            <p
              className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          {loading && results == null ? <SearchResultsSkeleton bare /> : null}

          {showEmpty ? (
            <EmptyState
              title={
                filters.tab === "doctors"
                  ? "No doctors match these filters"
                  : "No clinics match these filters"
              }
              body={
                hasFilters
                  ? "Try a nearby city, a broader speciality, or clear filters to see everyone available."
                  : "Approved profiles will appear here as they join."
              }
              action={
                hasFilters ? (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="db-press inline-flex h-10 items-center rounded-full bg-neutral-950 px-5 text-sm font-semibold text-white hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950"
                  >
                    Clear filters
                  </button>
                ) : null
              }
            />
          ) : null}

          {filters.tab === "doctors" && sortedDoctors && sortedDoctors.length > 0 ? (
            <ul
              className={`uv-stagger flex flex-col gap-3 ${loading ? "db-loading-hold" : "db-fade-in"}`}
            >
              {sortedDoctors.map((d) => (
                <DoctorCard key={d.id} doctor={d} />
              ))}
            </ul>
          ) : null}

          {filters.tab === "clinics" && clinics && clinics.length > 0 ? (
            <ul
              className={`uv-stagger flex flex-col gap-3 ${loading ? "db-loading-hold" : "db-fade-in"}`}
            >
              {clinics.map((c) => (
                <ClinicCard key={c.id} clinic={c} />
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <dialog
        ref={sheetRef}
        aria-label="Filters and sort"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="db-sheet-bottom fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border-0 bg-white p-0 text-neutral-950 shadow-2xl lg:hidden"
      >
        <div className="flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <p className="text-lg font-semibold">Filters &amp; sort</p>
            <button
              type="button"
              onClick={() => sheetRef.current?.close()}
              className="inline-flex size-10 items-center justify-center rounded-full hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-neutral-950"
            >
              <X className="size-5" aria-hidden />
              <span className="sr-only">Close</span>
            </button>
          </div>
          {panel}
          <button
            type="button"
            onClick={() => sheetRef.current?.close()}
            className="inline-flex h-12 items-center justify-center rounded-xl bg-neutral-950 text-[15px] font-semibold text-white"
          >
            {loading ? "Searching…" : `Show ${summary ?? "results"}`}
          </button>
        </div>
      </dialog>
    </div>
  );
}

function FilterPanel({
  filters,
  sort,
  specialities,
  onTab,
  onSpeciality,
  languages,
  onDoctorFilters,
  onSort,
  onClear,
  canClear,
}: {
  filters: Filters;
  sort: Sort;
  specialities: Speciality[];
  onTab: (tab: Tab) => void;
  onSpeciality: (slug: string) => void;
  languages: string[];
  onDoctorFilters: (patch: Partial<DoctorFilters>) => void;
  onSort: (sort: Sort) => void;
  onClear: () => void;
  canClear: boolean;
}) {
  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-black/10 bg-white p-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold text-neutral-950">Looking for</legend>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1">
          {(["doctors", "clinics"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={filters.tab === tab}
              onClick={() => onTab(tab)}
              className={`db-press h-9 rounded-lg text-sm font-semibold focus-visible:outline-2 focus-visible:outline-neutral-950 ${
                filters.tab === tab
                  ? "bg-white text-neutral-950 shadow-sm"
                  : "text-neutral-600 hover:text-neutral-950"
              }`}
            >
              {tab === "doctors" ? "Doctors" : "Clinics"}
            </button>
          ))}
        </div>
      </fieldset>

      {filters.tab === "doctors" ? (
        <label className="flex flex-col gap-2 text-sm font-semibold text-neutral-950">
          Speciality
          <select
            value={filters.speciality}
            onChange={(e) => onSpeciality(e.target.value)}
            className="h-11 w-full rounded-xl border border-black/15 bg-white px-3 text-[15px] font-normal text-neutral-950 focus-visible:border-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/15"
          >
            <option value="">All specialities</option>
            {specialities.map((s) => (
              <option key={s.id} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      {filters.tab === "doctors" ? (
        <>
          <FilterSelect
            label="Fee"
            value={filters.maxFeePaise}
            options={FEE_OPTIONS}
            onChange={(maxFeePaise) => onDoctorFilters({ maxFeePaise })}
          />
          <FilterSelect
            label="Rating"
            value={filters.minRating}
            options={RATING_OPTIONS}
            onChange={(minRating) => onDoctorFilters({ minRating })}
          />
          <FilterSelect
            label="Doctor"
            value={filters.gender}
            options={[
              { value: "", label: "Any gender" },
              { value: "FEMALE", label: "Female doctor" },
              { value: "MALE", label: "Male doctor" },
            ]}
            onChange={(gender) =>
              onDoctorFilters({ gender: gender as DoctorFilters["gender"] })
            }
          />
          {languages.length ? (
            <FilterSelect
              label="Speaks"
              value={filters.language}
              options={[
                { value: "", label: "Any language" },
                ...languages.map((l) => ({ value: l, label: l })),
              ]}
              onChange={(language) => onDoctorFilters({ language })}
            />
          ) : null}
          <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 text-[15px] text-neutral-800 hover:bg-neutral-50">
            <input
              type="checkbox"
              checked={filters.video}
              onChange={(e) => onDoctorFilters({ video: e.target.checked })}
              className="size-4 shrink-0 accent-neutral-950"
            />
            Offers video consult
          </label>
        </>
      ) : null}

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 text-sm font-semibold text-neutral-950">
          Sort by
        </legend>
        <p className="mb-1 px-2 text-xs font-normal text-neutral-500">
          Default: Recommended
        </p>
        {(filters.tab === "doctors"
          ? DOCTOR_SORT_OPTIONS
          : CLINIC_SORT_OPTIONS
        ).map((opt) => {
          const selected = sort === opt.value;
          return (
            <label
              key={opt.value}
              className={`flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 text-[15px] hover:bg-neutral-50 ${
                selected
                  ? "bg-neutral-50 font-semibold text-neutral-950"
                  : "font-normal text-neutral-800"
              }`}
            >
              <input
                type="radio"
                name="search-sort"
                value={opt.value}
                checked={selected}
                onChange={() => onSort(opt.value)}
                className="size-4 shrink-0 border border-neutral-400 text-neutral-950 accent-neutral-950"
              />
              {opt.label}
              {opt.value === "relevance" ? (
                <span className="text-xs font-normal text-neutral-500">
                  (default)
                </span>
              ) : null}
            </label>
          );
        })}
      </fieldset>

      <button
        type="button"
        onClick={onClear}
        disabled={!canClear}
        className="h-10 rounded-xl border border-black/15 text-sm font-semibold text-neutral-950 transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-neutral-950 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Clear filters
      </button>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-2 text-sm font-semibold text-neutral-950">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-black/15 bg-white px-3 text-[15px] font-normal text-neutral-950 focus-visible:border-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-950/15"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** "Next available" chips shown above doctor results. */
function AvailabilityChips({
  value,
  onChange,
}: {
  value: Available;
  onChange: (value: Available) => void;
}) {
  return (
    <div role="group" aria-label="Next available" className="flex flex-wrap gap-2">
      {AVAILABLE_OPTIONS.map((opt) => {
        const selected = value === opt.value;
        return (
          <button
            key={opt.value || "any"}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(opt.value)}
            className={`db-press inline-flex h-9 items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 ${
              selected
                ? "border-neutral-950 bg-neutral-950 text-white"
                : "border-black/15 bg-white text-neutral-800 hover:border-black/30"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

function Avatar({ label, square = false }: { label: string; square?: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-flex size-16 shrink-0 items-center justify-center bg-[#E6F0FF] text-lg font-semibold text-[#1F4FB8] ${
        square ? "rounded-2xl" : "rounded-full"
      }`}
    >
      {label}
    </span>
  );
}

const cardClass =
  "group relative flex flex-wrap gap-4 rounded-xl border border-black/10 bg-white p-4 transition-[border-color,box-shadow] duration-200 hover:border-black/20 hover:shadow-[0_8px_24px_-12px_rgb(0_0_0/0.18)] focus-within:border-black/25 sm:flex-nowrap";
const stretchedLink =
  "after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-neutral-950";
const ghostBtn =
  "relative z-10 inline-flex h-10 flex-1 items-center justify-center rounded-lg border border-black/15 bg-white px-4 text-sm font-semibold text-neutral-950 transition-colors hover:bg-neutral-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:flex-none";
const solidBtn =
  "relative z-10 inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-neutral-950 px-5 text-sm font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 sm:flex-none";

function DoctorCard({ doctor: d }: { doctor: DoctorResult }) {
  const fee = formatPublicFee(d.consultationFeePaise);
  const speciality = d.specialities.map((s) => s.name).join(", ") || "Doctor";
  const location = d.primaryLocation
    ? `${d.primaryLocation.name}, ${d.primaryLocation.city}`
    : null;
  return (
    <li className={cardClass}>
      <Avatar label={initialsOf(d.displayName)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="font-sans text-[17px] font-semibold leading-snug tracking-normal text-neutral-950">
          <Link href={`/doctor/${d.slug}`} className={stretchedLink}>
            {d.displayName ?? d.slug}
          </Link>
        </h2>
        <p className="text-sm text-neutral-600">
          {speciality}
          {d.yearsExperience != null ? `, ${d.yearsExperience} yrs experience` : ""}
        </p>
        <RatingInline
          average={d.averageRating}
          count={d.reviewCount}
          compact
        />
        {location ? (
          <p className="flex items-center gap-1.5 text-sm text-neutral-600">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{location}</span>
          </p>
        ) : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-neutral-950">
            {fee ? (fee === "Free" ? "Free consultation" : `${fee} fee`) : "Fee on request"}
          </span>
          {d.nextAvailableAt ? (
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
              Next {formatIstDateTime(d.nextAvailableAt)}
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex w-full gap-2 sm:w-auto sm:flex-col sm:justify-center">
        <Link href={`/doctor/${d.slug}`} className={ghostBtn} tabIndex={-1}>
          View profile
        </Link>
        <Link href={`/book/${d.slug}`} className={solidBtn}>
          Book
        </Link>
      </div>
    </li>
  );
}

function ClinicCard({ clinic: c }: { clinic: ClinicResult }) {
  return (
    <li className={cardClass}>
      <Avatar label={initialsOf(c.name, "Cl")} square />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="font-sans text-[17px] font-semibold leading-snug tracking-normal text-neutral-950">
          <Link href={`/clinic/${c.slug}`} className={stretchedLink}>
            {c.name}
          </Link>
        </h2>
        <RatingInline
          average={c.averageRating}
          count={c.reviewCount}
          compact
        />
        <p className="flex items-center gap-1.5 text-sm text-neutral-600">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          {c.primaryBranch
            ? `${c.primaryBranch.city}, ${c.primaryBranch.state}`
            : "Location on request"}
        </p>
        <p className="flex items-center gap-1.5 text-sm text-neutral-600">
          <Building2 className="size-3.5 shrink-0" aria-hidden />
          {`${c.branchCount} branch${c.branchCount === 1 ? "" : "es"}`}
        </p>
        {c.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-neutral-600">{c.description}</p>
        ) : null}
      </div>
      <div className="flex w-full gap-2 sm:w-auto sm:flex-col sm:justify-center">
        <Link href={`/clinic/${c.slug}`} className={solidBtn} tabIndex={-1}>
          View clinic
        </Link>
      </div>
    </li>
  );
}

function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-black/15 bg-white px-6 py-12 text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-600">
        <SearchX className="size-6" aria-hidden />
      </span>
      <p className="text-lg font-semibold text-neutral-950">{title}</p>
      <p className="max-w-sm text-sm text-neutral-600">{body}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function SearchResultsSkeleton({ bare = false }: { bare?: boolean }) {
  const cards = (
    <ul className="flex flex-col gap-3" aria-hidden>
      {Array.from({ length: 3 }, (_, i) => (
        <li key={i} className="flex gap-4 rounded-xl border border-black/5 bg-white p-4">
          <span className="db-shimmer size-16 shrink-0 rounded-full" />
          <span className="flex flex-1 flex-col gap-2 pt-1">
            <span className="db-shimmer h-4 w-1/2 rounded" />
            <span className="db-shimmer h-3 w-1/3 rounded" />
            <span className="db-shimmer h-3 w-2/5 rounded" />
          </span>
        </li>
      ))}
    </ul>
  );
  if (bare) return cards;
  return (
    <div className="flex flex-col gap-6">
      <span className="db-shimmer h-9 w-56 rounded-lg" />
      <span className="db-shimmer h-14 w-full rounded-2xl" />
      {cards}
    </div>
  );
}
