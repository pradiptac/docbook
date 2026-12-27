"use client";

import { trackEvent } from "@/lib/track";
import { MedicalArt } from "@/components/illustrations/medical-art";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { BriefcaseMedical, Building2, CalendarClock, CalendarPlus, HeartHandshake, House, MapPin, Search, SlidersHorizontal, UserRound, X } from "lucide-react";
import { HUE_TILE, hueFor } from "@/lib/hues";
import { formatPublicFee, formatIstDateTime, initialsOf } from "@/lib/format-ist";
import { RatingInline } from "@/components/profile/profile-parts";
import { useT } from "@/components/i18n/locale-provider";
import { trackListingClick, useListingImpression } from "@/components/reach/listing-tracker";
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
  placeCount?: number;
  nextAvailableAt: string | null;
  /** Paid promotion that is active now; always labelled on the card. */
  isFeatured?: boolean;
  /** "sponsored" (a bought views package) or "featured"; both always labelled. */
  placement?: "sponsored" | "featured" | null;
  campaignId?: string | null;
  /** Real counts only; null below 5 so small numbers are never shown. */
  consultsDone?: number | null;
  responseMin?: number | null;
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
export type InsurerOption = { id: string; name: string };
type Tab = "doctors" | "clinics";
/** Default is `relevance` ("Recommended") — API featured / promote order. */
type Sort = "relevance" | "rating" | "soonest" | "fee";

type Filters = {
  tab: Tab;
  q: string;
  city: string;
  speciality: string;
  /** Problem or body area the speciality came from (slug), shown as a note. */
  concern: string;
} & DoctorFilters;

/** Problem or body area read from the typed words or a /find-by-problem tile. */
export type SearchConcern = {
  slug: string;
  /** "tooth pain" */
  label: string;
  /** "dentists" */
  noun: string;
  speciality: string;
};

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
  if (f.speciality && f.concern) params.set("concern", f.concern);
  if (f.available) params.set("available", f.available);
  if (f.maxFeePaise) params.set("maxFeePaise", f.maxFeePaise);
  if (f.minRating) params.set("minRating", f.minRating);
  if (f.gender) params.set("gender", f.gender);
  if (f.language) params.set("language", f.language);
  if (f.video) params.set("video", "1");
  if (f.homeVisit) params.set("homeVisit", "1");
  if (f.insurer) params.set("insurer", f.insurer);
}

function doctorFilterCount(f: Filters): number {
  return (
    (f.available ? 1 : 0) +
    (f.maxFeePaise ? 1 : 0) +
    (f.minRating ? 1 : 0) +
    (f.gender ? 1 : 0) +
    (f.language ? 1 : 0) +
    (f.video ? 1 : 0) +
    (f.homeVisit ? 1 : 0) +
    (f.insurer ? 1 : 0)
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
  initialConcern = null,
  insurers = [],
  myInsurers = [],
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
  initialConcern?: SearchConcern | null;
  /** Active insurers and TPAs for the Insurance filter. */
  insurers?: InsurerOption[];
  /** Insurers on the signed-in patient's saved policies (hint only). */
  myInsurers?: InsurerOption[];
}) {
  const [filters, setFilters] = useState<Filters>({
    tab: initialTab,
    q: initialQuery,
    city: initialCity,
    speciality: initialSpeciality,
    concern: initialConcern?.slug ?? "",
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
  const lastTracked = useRef("");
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
      // One "search" event per distinct search, for Admin → Analytics (what people look for, what finds nothing).
      const term = (next.q.trim() || next.speciality.replace(/-/g, " ") || "").toLowerCase();
      const sig = `${next.tab}|${term}|${next.city.trim().toLowerCase()}`;
      if (term && sig !== lastTracked.current) {
        lastTracked.current = sig;
        trackEvent("search", { q: term, city: next.city.trim() || null, tab: next.tab, results: body?.total ?? results.length });
      }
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
    apply({ q: "", city: "", speciality: "", concern: "", ...EMPTY_DOCTOR_FILTERS });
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
  const concernActive = Boolean(
    initialConcern &&
      filters.tab === "doctors" &&
      filters.concern === initialConcern.slug &&
      filters.speciality === initialConcern.speciality,
  );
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
      onSpeciality={(speciality) => apply({ speciality, concern: "" })}
      languages={languages}
      insurers={insurers}
      myInsurers={myInsurers}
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
        <h1 className="font-sans text-[26px] font-semibold tracking-[-0.02em] text-foreground sm:text-[32px]">
          {filters.tab === "doctors" ? "Find a doctor" : "Find a clinic"}
        </h1>
        <p className="text-sm text-muted-foreground sm:text-[15px]" aria-live="polite">
          {loading ? "Searching…" : summary}
          {pinNote && !loading ? ` (PIN ${pinNote})` : ""}
        </p>
      </header>

      <form
        role="search"
        className="uv-fade-up-delay flex flex-col gap-2 rounded-[28px] border border-card-line bg-card p-2 shadow-card sm:flex-row sm:items-center sm:gap-0"
        onSubmit={(e) => {
          e.preventDefault();
          apply({});
        }}
      >
        <label className="flex min-w-0 flex-1 items-center gap-3 rounded-full px-4 py-2.5 focus-within:bg-muted">
          <Search className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="sr-only">
            {filters.tab === "doctors" ? "Doctor, speciality or symptom" : "Clinic name"}
          </span>
          <input
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
            placeholder={filters.tab === "doctors" ? "Doctor, speciality or symptom" : "Clinic name"}
            enterKeyHint="search"
            className="w-full bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </label>
        <span aria-hidden className="mx-1 hidden h-8 w-px bg-border sm:block" />
        <label className="flex min-w-0 flex-1 items-center gap-3 rounded-full px-4 py-2.5 focus-within:bg-muted sm:max-w-[16rem]">
          <MapPin className="size-5 shrink-0 text-muted-foreground" aria-hidden />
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
            className="w-full bg-transparent text-[15px] text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="uv-btn-primary h-11 shrink-0 px-6 text-[15px] font-semibold disabled:opacity-60 sm:ml-1"
        >
          Search
        </button>
      </form>

      <div className="grid items-start gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8">
        <aside className="sticky top-24 hidden lg:block" aria-label="Filters">
          {panel}
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <div className="sticky top-[3.6rem] z-30 -mx-4 flex items-center justify-between gap-3 border-b border-border/60 bg-background/90 px-4 py-2.5 backdrop-blur-md md:top-[3.9rem] lg:hidden">
            <button
              type="button"
              onClick={() => sheetRef.current?.showModal()}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <SlidersHorizontal className="size-4" aria-hidden />
              Filters &amp; sort
              {activeFilterCount > 0 ? (
                <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                  {activeFilterCount}
                </span>
              ) : null}
            </button>
            {specialityName && filters.tab === "doctors" ? (
              <button
                type="button"
                onClick={() => apply({ speciality: "", concern: "" })}
                className="inline-flex h-9 min-w-0 items-center gap-1.5 rounded-full bg-brand-soft px-3 text-sm font-medium text-brand-ink"
              >
                <span className="truncate">{specialityName}</span>
                <X className="size-3.5 shrink-0" aria-hidden />
                <span className="sr-only">Remove speciality filter</span>
              </button>
            ) : null}
          </div>

          {concernActive && initialConcern ? (
            <p
              className="db-fade-in flex items-center gap-2.5 rounded-2xl bg-brand-soft px-4 py-2.5 text-sm text-brand-ink"
              role="status"
            >
              <HeartHandshake className="size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">
                Showing <strong className="font-semibold">{initialConcern.noun}</strong> for{" "}
                <strong className="font-semibold">{initialConcern.label}</strong>
              </span>
              <button
                type="button"
                onClick={() => apply({ speciality: "", concern: "" })}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold hover:bg-brand/10 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="size-3.5" aria-hidden />
                Show all doctors
              </button>
            </p>
          ) : null}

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
                    className="uv-btn-primary db-press h-10 rounded-full px-5 text-sm font-semibold"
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
        className="db-sheet-bottom fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border-0 bg-card p-0 text-foreground shadow-2xl lg:hidden"
      >
        <div className="flex flex-col gap-4 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <p className="text-lg font-semibold">Filters &amp; sort</p>
            <button
              type="button"
              onClick={() => sheetRef.current?.close()}
              className="inline-flex size-10 items-center justify-center rounded-full hover:bg-foreground/8 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X className="size-5" aria-hidden />
              <span className="sr-only">Close</span>
            </button>
          </div>
          {panel}
          <button
            type="button"
            onClick={() => sheetRef.current?.close()}
            className="uv-btn-primary h-12 text-[15px] font-semibold"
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
  insurers,
  myInsurers,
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
  insurers: InsurerOption[];
  myInsurers: InsurerOption[];
  onDoctorFilters: (patch: Partial<DoctorFilters>) => void;
  onSort: (sort: Sort) => void;
  onClear: () => void;
  canClear: boolean;
}) {
  return (
    <div className="flex flex-col gap-5 rounded-card border border-card-line bg-card p-5 shadow-card">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold text-foreground">Looking for</legend>
        <div className="grid grid-cols-2 gap-1 rounded-full border border-border bg-card p-1">
          {(["doctors", "clinics"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={filters.tab === tab}
              onClick={() => onTab(tab)}
              className={`db-press h-9 rounded-full text-sm font-semibold focus-visible:outline-2 focus-visible:outline-ring ${
                filters.tab === tab
                  ? "bg-brand text-on-brand shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab === "doctors" ? "Doctors" : "Clinics"}
            </button>
          ))}
        </div>
      </fieldset>

      {filters.tab === "doctors" ? (
        <label className="flex flex-col gap-2 text-sm font-semibold text-foreground">
          Speciality
          <select
            value={filters.speciality}
            onChange={(e) => onSpeciality(e.target.value)}
            className="h-11 w-full rounded-xl border border-border bg-card px-3 text-[15px] font-normal text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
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
          {insurers.length ? (
            <div className="flex flex-col gap-1.5">
              <FilterSelect
                label="Insurance"
                value={filters.insurer}
                options={[
                  { value: "", label: "Any insurance" },
                  ...insurers.map((i) => ({ value: i.id, label: i.name })),
                ]}
                onChange={(insurer) => onDoctorFilters({ insurer })}
              />
              {!filters.insurer
                ? myInsurers
                    .filter((m) => insurers.some((i) => i.id === m.id))
                    .slice(0, 2)
                    .map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onDoctorFilters({ insurer: m.id })}
                        className="self-start rounded-lg bg-hue-mint-soft px-2.5 py-1 text-left text-xs font-medium text-hue-mint hover:opacity-90"
                      >
                        Filter by your insurer: {m.name}
                      </button>
                    ))
                : null}
            </div>
          ) : null}
          <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 text-[15px] text-foreground/85 hover:bg-muted">
            <input
              type="checkbox"
              checked={filters.video}
              onChange={(e) => onDoctorFilters({ video: e.target.checked })}
              className="size-4 shrink-0 accent-primary"
            />
            Offers video consult
          </label>
          <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 text-[15px] text-foreground/85 hover:bg-muted">
            <input
              type="checkbox"
              checked={filters.homeVisit}
              onChange={(e) => onDoctorFilters({ homeVisit: e.target.checked })}
              className="size-4 shrink-0 accent-primary"
            />
            <House className="size-4 shrink-0 text-hue-peach" aria-hidden />
            Home visit
          </label>
        </>
      ) : null}

      <fieldset className="flex flex-col gap-1">
        <legend className="mb-2 text-sm font-semibold text-foreground">
          Sort by
        </legend>
        <p className="mb-1 px-2 text-xs font-normal text-muted-foreground">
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
              className={`flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2 text-[15px] hover:bg-muted ${
                selected
                  ? "bg-muted font-semibold text-foreground"
                  : "font-normal text-foreground/85"
              }`}
            >
              <input
                type="radio"
                name="search-sort"
                value={opt.value}
                checked={selected}
                onChange={() => onSort(opt.value)}
                className="size-4 shrink-0 border border-foreground/30 text-foreground accent-primary"
              />
              {opt.label}
              {opt.value === "relevance" ? (
                <span className="text-xs font-normal text-muted-foreground">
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
        className="h-10 rounded-xl border border-border text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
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
    <label className="flex flex-col gap-2 text-sm font-semibold text-foreground">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-border bg-card px-3 text-[15px] font-normal text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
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
            className={`db-press inline-flex h-9 items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
              selected
                ? "border-brand bg-brand text-on-brand"
                : "border-border bg-card text-foreground/85 hover:border-foreground/30"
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
      className={`inline-flex size-16 shrink-0 items-center justify-center text-lg font-semibold ${HUE_TILE[hueFor(label)]} ${
        square ? "rounded-2xl" : "rounded-full"
      }`}
    >
      {label}
    </span>
  );
}

const cardClass =
  "group relative flex flex-wrap items-center gap-4 rounded-card border border-card-line bg-card p-4 shadow-card transition-[border-color,box-shadow] duration-200 hover:border-brand/25 hover:shadow-med focus-within:border-brand/30 sm:flex-nowrap sm:p-5";
const stretchedLink =
  "after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ring";
const ghostBtn =
  "relative z-10 inline-flex h-10 flex-1 items-center justify-center rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground transition-colors hover:border-brand/30 hover:bg-brand-soft hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:flex-none";
const solidBtn =
  "uv-btn-primary relative z-10 h-10 flex-1 px-5 text-sm font-semibold sm:flex-none";

function DoctorCard({ doctor: d }: { doctor: DoctorResult }) {
  const t = useT();
  const fee = formatPublicFee(d.consultationFeePaise);
  const speciality = d.specialities.map((s) => s.name).join(", ") || "Doctor";
  const morePlaces = (d.placeCount ?? 0) > 1 ? ` · +${(d.placeCount ?? 0) - 1} more ${(d.placeCount ?? 0) > 2 ? "places" : "place"}` : "";
  const location = d.primaryLocation
    ? `${d.primaryLocation.name}, ${d.primaryLocation.city}${morePlaces}`
    : null;
  const placement = d.placement ?? (d.isFeatured ? "featured" : null);
  const seenRef = useListingImpression(d.id, placement, d.campaignId);
  return (
    <li
      ref={seenRef}
      className={cardClass}
      onClickCapture={placement ? () => trackListingClick(d.id, placement, d.campaignId) : undefined}
    >
      <Avatar label={initialsOf(d.displayName)} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 className="font-sans text-[17px] font-semibold leading-snug tracking-normal text-foreground">
          <Link href={`/doctor/${d.slug}`} className={stretchedLink}>
            {d.displayName ?? d.slug}
          </Link>
          {placement === "sponsored" ? (
            <span
              className="ml-2 inline-flex translate-y-[-2px] items-center rounded-full border border-border bg-muted px-2 py-0.5 align-middle text-[11px] font-semibold text-muted-foreground"
              title={t("labs.sponsoredTitle")}
            >
              {t("labs.sponsored")}
            </span>
          ) : d.isFeatured ? (
            <span
              className="ml-2 inline-flex translate-y-[-2px] items-center rounded-full bg-info-soft px-2 py-0.5 align-middle text-[11px] font-semibold text-info"
              title={t("labs.featuredTitle")}
            >
              {t("labs.featured")}
            </span>
          ) : null}
        </h2>
        <p className="text-sm text-muted-foreground">{speciality}</p>
        {d.yearsExperience != null ? (
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <BriefcaseMedical className="size-3.5 shrink-0 text-hue-lavender" aria-hidden />
            {d.yearsExperience}+ years experience
          </p>
        ) : null}
        <RatingInline
          average={d.averageRating}
          count={d.reviewCount}
          compact
        />
        {location ? (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{location}</span>
          </p>
        ) : null}
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-foreground">
            {fee ? (fee === "Free" ? "Free consultation" : `${fee} fee`) : "Fee on request"}
          </span>
          {d.nextAvailableAt ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-ink">
              <CalendarClock className="size-3.5" aria-hidden />
              Next {formatIstDateTime(d.nextAvailableAt)}
            </span>
          ) : null}
          {d.consultsDone ? (
            <span className="inline-flex items-center rounded-full bg-hue-sky-soft px-2.5 py-1 text-xs font-medium text-hue-sky">
              {t("consult.consultsDone", { n: d.consultsDone })}
            </span>
          ) : null}
          {d.responseMin != null ? (
            <span className="inline-flex items-center rounded-full bg-hue-mint-soft px-2.5 py-1 text-xs font-medium text-hue-mint">
              {t("consult.respondsIn", { n: Math.max(1, d.responseMin) })}
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex w-full gap-2 sm:w-auto sm:flex-col sm:justify-center">
        <Link href={`/doctor/${d.slug}`} className={ghostBtn} tabIndex={-1}>
          <UserRound className="size-4" aria-hidden />
          View profile
        </Link>
        <Link href={`/book/${d.slug}`} className={solidBtn}>
          <CalendarPlus className="size-4" aria-hidden />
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
        <h2 className="font-sans text-[17px] font-semibold leading-snug tracking-normal text-foreground">
          <Link href={`/clinic/${c.slug}`} className={stretchedLink}>
            {c.name}
          </Link>
        </h2>
        <RatingInline
          average={c.averageRating}
          count={c.reviewCount}
          compact
        />
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          {c.primaryBranch
            ? `${c.primaryBranch.city}, ${c.primaryBranch.state}`
            : "Location on request"}
        </p>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Building2 className="size-3.5 shrink-0" aria-hidden />
          {`${c.branchCount} branch${c.branchCount === 1 ? "" : "es"}`}
        </p>
        {c.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.description}</p>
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
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border bg-card/80 px-6 py-12 text-center">
      <MedicalArt name="find" className="w-36" />
      <p className="text-lg font-semibold text-foreground">{title}</p>
      <p className="max-w-sm text-sm text-muted-foreground">{body}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function SearchResultsSkeleton({ bare = false }: { bare?: boolean }) {
  const cards = (
    <ul className="flex flex-col gap-3" aria-hidden>
      {Array.from({ length: 3 }, (_, i) => (
        <li key={i} className="flex gap-4 rounded-card border border-card-line bg-card p-4 shadow-card">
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
