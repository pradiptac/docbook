"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type DoctorResult = {
  id: string;
  slug: string;
  displayName: string | null;
  yearsExperience: number | null;
  consultationFeePaise: number | null;
  specialities: Array<{ id: string; name: string; slug: string }>;
  primaryLocation: { id: string; name: string; city: string; state: string } | null;
  nextAvailableAt: string | null;
};

type ClinicResult = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  primaryBranch: { id: string; name: string; city: string; state: string } | null;
  branchCount: number;
};

type Speciality = { id: string; name: string; slug: string };

function formatIst(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function formatFee(paise: number | null) {
  if (paise == null) return "Fee on request";
  return `₹${(paise / 100).toFixed(0)}`;
}

export function SearchClient({
  specialities,
  initialTab = "doctors",
  variant = "page",
}: {
  specialities: Speciality[];
  initialTab?: "doctors" | "clinics";
  /** `home` embeds search on the marketing front page */
  variant?: "page" | "home";
}) {
  const embedded = variant === "home";
  const [tab, setTab] = useState<"doctors" | "clinics">(initialTab);
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [speciality, setSpeciality] = useState("");
  const [doctors, setDoctors] = useState<DoctorResult[] | null>(null);
  const [clinics, setClinics] = useState<ClinicResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const emptyHint = useMemo(() => {
    if (!searched) return "Search by name, city, or speciality.";
    return tab === "doctors"
      ? "No approved doctors matched these filters."
      : "No approved clinics matched these filters.";
  }, [searched, tab]);

  async function runSearch() {
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      if (tab === "doctors") {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (city.trim()) params.set("city", city.trim());
        if (speciality) params.set("speciality", speciality);
        const res = await fetch(`/api/v1/doctors?${params}`);
        const body = (await res.json().catch(() => null)) as
          | { results?: DoctorResult[]; message?: string }
          | null;
        if (!res.ok) {
          setDoctors([]);
          setError(body?.message ?? "Doctor search failed.");
          return;
        }
        setDoctors(body?.results ?? []);
      } else {
        const params = new URLSearchParams();
        if (q.trim()) params.set("q", q.trim());
        if (city.trim()) params.set("city", city.trim());
        const res = await fetch(`/api/v1/clinics?${params}`);
        const body = (await res.json().catch(() => null)) as
          | { results?: ClinicResult[]; message?: string }
          | null;
        if (!res.ok) {
          setClinics([]);
          setError(body?.message ?? "Clinic search failed.");
          return;
        }
        setClinics(body?.results ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      id={embedded ? "search" : undefined}
      className={`flex flex-col ${embedded ? "gap-4" : "gap-5 sm:gap-8"}`}
    >
      {!embedded ? (
        <div className="uv-fade-up flex flex-col gap-1 sm:gap-2">
          <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-5xl">
            Find care
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Browse approved profiles. Sign in only when you book.
          </p>
        </div>
      ) : null}

      <div
        className={`${embedded ? "uv-fade-up-delay" : "uv-fade-up-delay"} flex gap-2 overflow-x-auto pb-1`}
      >
        <button
          type="button"
          className={`uv-chip shrink-0 ${tab === "doctors" ? "is-active" : ""}`}
          onClick={() => setTab("doctors")}
        >
          Doctors
        </button>
        <button
          type="button"
          className={`uv-chip shrink-0 ${tab === "clinics" ? "is-active" : ""}`}
          onClick={() => setTab("clinics")}
        >
          Clinics
        </button>
      </div>

      <div className={embedded ? "uv-fade-up-delay" : "uv-sticky-search uv-fade-up-delay"}>
        <div className="uv-panel flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end sm:p-5">
          <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium">
            Name
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="uv-field"
              placeholder={tab === "doctors" ? "Doctor name" : "Clinic name"}
              enterKeyHint="search"
              onKeyDown={(e) => {
                if (e.key === "Enter") void runSearch();
              }}
            />
          </label>
          <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium">
            City
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="uv-field"
              placeholder="Bengaluru"
              enterKeyHint="search"
              onKeyDown={(e) => {
                if (e.key === "Enter") void runSearch();
              }}
            />
          </label>
          {tab === "doctors" ? (
            <label className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm font-medium">
              Speciality
              <select
                value={speciality}
                onChange={(e) => setSpeciality(e.target.value)}
                className="uv-field"
              >
                <option value="">Any</option>
                {specialities.map((s) => (
                  <option key={s.id} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <button
            type="button"
            className="uv-btn-primary h-11 w-full sm:w-auto"
            disabled={loading}
            onClick={() => void runSearch()}
          >
            {loading ? "Searching…" : "Search"}
          </button>
        </div>
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {tab === "doctors" ? (
        <section className="uv-fade-up-delay-2">
          {!loading && doctors && doctors.length === 0 ? (
            <p className="text-muted-foreground">{emptyHint}</p>
          ) : null}
          {!searched && !doctors ? (
            <p className="text-muted-foreground">{emptyHint}</p>
          ) : null}
          <ul className="uv-panel uv-stagger overflow-hidden p-1">
            {(doctors ?? []).map((d) => (
              <li key={d.id} className="uv-list-row px-3">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/doctor/${d.slug}`}
                    className="font-heading text-lg font-medium"
                  >
                    {d.displayName ?? d.slug}
                  </Link>
                  <p className="truncate text-sm text-muted-foreground">
                    {d.specialities.map((s) => s.name).join(", ") || "Doctor"}
                    {d.primaryLocation
                      ? `, ${d.primaryLocation.city}`
                      : ""}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {formatFee(d.consultationFeePaise)}
                    {d.nextAvailableAt
                      ? `, Next ${formatIst(d.nextAvailableAt)}`
                      : ""}
                  </p>
                </div>
                <Link
                  href={`/book/${d.slug}`}
                  className="uv-btn-primary h-10 shrink-0 px-4 text-xs"
                >
                  Book
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className="uv-fade-up-delay-2">
          {!loading && clinics && clinics.length === 0 ? (
            <p className="text-muted-foreground">{emptyHint}</p>
          ) : null}
          {!searched && !clinics ? (
            <p className="text-muted-foreground">{emptyHint}</p>
          ) : null}
          <ul className="uv-panel uv-stagger overflow-hidden p-1">
            {(clinics ?? []).map((c) => (
              <li key={c.id} className="uv-list-row px-3">
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/clinic/${c.slug}`}
                    className="font-heading text-lg font-medium"
                  >
                    {c.name}
                  </Link>
                  <p className="truncate text-sm text-muted-foreground">
                    {c.primaryBranch
                      ? `${c.primaryBranch.city}, ${c.primaryBranch.state}`
                      : "Location on request"}
                    {`, ${c.branchCount} branch${c.branchCount === 1 ? "" : "es"}`}
                  </p>
                </div>
                <Link
                  href={`/clinic/${c.slug}`}
                  className="uv-btn-ghost h-10 shrink-0 px-4 text-xs"
                >
                  View
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
