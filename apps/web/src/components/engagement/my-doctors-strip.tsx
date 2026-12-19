import Link from "next/link";
import { Star } from "lucide-react";
import type { SavedDoctorDto } from "@docbook/business-logic";

function initials(name: string) {
  return name
    .replace(/^dr\.?\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

/** Horizontal "Your doctors" rail with one-tap rebooking. */
export function MyDoctorsStrip({
  doctors,
  title,
  hint,
  bookAgain,
  lastVisitLabel,
}: {
  doctors: SavedDoctorDto[];
  title: string;
  hint: string;
  bookAgain: string;
  lastVisitLabel: (date: string) => string;
}) {
  if (doctors.length === 0) return null;
  const fmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
        {doctors.map((d) => (
          <li
            key={d.doctorProfileId}
            className="uv-panel flex w-56 shrink-0 snap-start flex-col gap-3 p-4 transition-shadow hover:shadow-md"
          >
            <Link href={`/doctor/${d.slug}`} className="flex items-center gap-3">
              {d.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={d.photoUrl} alt="" className="size-11 rounded-full object-cover ring-2 ring-brand/20" />
              ) : (
                <span className="grid size-11 place-items-center rounded-full bg-gradient-to-br from-brand-soft to-emerald-400/20 text-sm font-semibold text-brand">
                  {initials(d.name)}
                </span>
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{d.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {[d.speciality, d.city].filter(Boolean).join(" · ") || "\u00a0"}
                </span>
              </span>
            </Link>
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>{d.lastVisitAt ? lastVisitLabel(fmt.format(new Date(d.lastVisitAt))) : "\u00a0"}</span>
              {d.averageRating ? (
                <span className="inline-flex items-center gap-0.5">
                  <Star className="size-3 fill-amber-400 text-amber-400" aria-hidden />
                  {d.averageRating.toFixed(1)}
                </span>
              ) : null}
            </div>
            <Link href={`/book/${d.slug}`} className="uv-btn-secondary h-9 w-full text-sm">
              {bookAgain}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
