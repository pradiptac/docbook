import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";

export function ProfileAvatar({
  initials,
  photoUrl,
  square = false,
}: {
  initials: string;
  photoUrl?: string | null;
  square?: boolean;
}) {
  const shape = square ? "rounded-2xl" : "rounded-full";
  if (photoUrl) {
    return (
      <Image
        src={photoUrl}
        alt=""
        width={96}
        height={96}
        unoptimized
        className={`size-20 shrink-0 object-cover sm:size-24 ${shape}`}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={`inline-flex size-20 shrink-0 items-center justify-center bg-[#E6F0FF] text-2xl font-semibold text-[#1F4FB8] sm:size-24 sm:text-[28px] ${shape}`}
    >
      {initials}
    </span>
  );
}

export function ProfileBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "brand";
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
        tone === "brand"
          ? "bg-primary/10 text-primary"
          : "bg-neutral-100 text-neutral-700"
      }`}
    >
      {children}
    </span>
  );
}

export function RatingInline({
  average,
  count,
  compact = false,
}: {
  average: number | null;
  count: number;
  /** Smaller chip for search/list cards. */
  compact?: boolean;
}) {
  if (!count || average == null) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 text-neutral-700 ${
        compact ? "text-xs" : "text-sm"
      }`}
    >
      <Star
        className={`${compact ? "size-3.5" : "size-4"} fill-amber-400 text-amber-400`}
        aria-hidden
      />
      <span className="font-semibold text-neutral-950">
        {average.toFixed(1)}
      </span>
      <span className={compact ? "text-neutral-600" : undefined}>
        ({count} review{count === 1 ? "" : "s"})
      </span>
    </span>
  );
}

export function ProfileSection({
  title,
  id,
  children,
}: {
  title: string;
  id?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-2xl border border-black/10 bg-white p-5 sm:p-6"
      data-reveal
    >
      <h2 className="mb-4 font-sans text-lg font-semibold tracking-[-0.01em] text-neutral-950">
        {title}
      </h2>
      {children}
    </section>
  );
}

export const bookButtonClass =
  "inline-flex h-12 items-center justify-center rounded-xl bg-neutral-950 px-6 text-[15px] font-semibold text-white transition-colors hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950";

export function StickyBookBar({
  primary,
  secondary,
  href,
  label,
}: {
  primary: string;
  secondary?: string | null;
  href: string;
  label: string;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-black/10 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-neutral-950">{primary}</p>
          {secondary ? (
            <p className="truncate text-xs text-neutral-600">{secondary}</p>
          ) : null}
        </div>
        <Link href={href} className={`${bookButtonClass} shrink-0 px-8`}>
          {label}
        </Link>
      </div>
    </div>
  );
}

export function ReviewList({
  reviews,
  renderReport,
}: {
  reviews: Array<{
    id: string;
    rating: number;
    patientName: string;
    comment: string | null;
    replyText?: string | null;
    replyFrom?: string;
  }>;
  renderReport: (id: string) => ReactNode;
}) {
  return (
    <ul className="flex flex-col divide-y divide-black/5">
      {reviews.map((r) => (
        <li key={r.id} className="py-4 first:pt-0 last:pb-0">
          <div className="flex items-start justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-neutral-950">
              <span className="inline-flex items-center gap-1">
                <Star className="size-3.5 fill-amber-400 text-amber-400" aria-hidden />
                {r.rating}
              </span>
              <span>{r.patientName}</span>
            </p>
            {renderReport(r.id)}
          </div>
          {r.comment ? (
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-700">{r.comment}</p>
          ) : null}
          {r.replyText ? (
            <div className="mt-3 rounded-xl border-l-2 border-[var(--db-brand,#0F6E6A)] bg-[var(--db-brand-soft,#E7F1F0)]/60 px-3.5 py-2.5">
              <p className="text-xs font-semibold text-[var(--db-brand-ink,#0A4F4C)]">
                {r.replyFrom ? `Reply from ${r.replyFrom}` : "Reply"}
              </p>
              <p className="mt-0.5 text-sm leading-relaxed text-neutral-700">{r.replyText}</p>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
