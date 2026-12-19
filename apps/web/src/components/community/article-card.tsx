import Link from "next/link";
import { BadgeCheck, BookOpenText, Clock3 } from "lucide-react";
import type { PublicArticleCard } from "@docbook/business-logic";
import { shortDate } from "@/components/community/format";

/** Health library card: cover, speciality, title, summary, reading time and review badge. */
export function ArticleCard({
  a,
  minRead,
  reviewedLabel,
  index = 0,
  compact = false,
}: {
  a: PublicArticleCard;
  minRead: string;
  reviewedLabel: string;
  index?: number;
  compact?: boolean;
}) {
  return (
    <Link
      href={`/health/${a.slug}`}
      style={{ ["--i" as string]: Math.min(index, 8) }}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[0_16px_34px_-22px_rgb(15_42_40/0.55)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:hover:translate-y-0"
    >
      <span className="relative block aspect-[16/9] overflow-hidden bg-gradient-to-br from-brand-soft via-info-soft to-success-soft">
        {a.coverImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={a.coverImageUrl}
            alt={a.coverAlt ?? ""}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:group-hover:scale-100"
          />
        ) : (
          <span className="flex size-full items-center justify-center">
            <BookOpenText className="size-10 text-brand/60" aria-hidden />
          </span>
        )}
        {a.speciality ? (
          <span className="absolute top-3 left-3 rounded-full bg-card/90 px-2.5 py-0.5 text-[11px] font-semibold text-brand-ink shadow-sm backdrop-blur">
            {a.speciality.name}
          </span>
        ) : null}
      </span>
      <span className={compact ? "flex flex-1 flex-col gap-1.5 p-3.5" : "flex flex-1 flex-col gap-2 p-4"}>
        <span className={compact ? "line-clamp-2 text-[15px] font-semibold leading-snug text-foreground group-hover:text-brand" : "line-clamp-2 text-[17px] font-semibold leading-snug text-foreground group-hover:text-brand"}>
          {a.title}
        </span>
        {compact ? null : <span className="line-clamp-2 text-sm text-muted-foreground">{a.summary}</span>}
        <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-3.5" aria-hidden />
            {minRead}
          </span>
          {a.reviewed ? (
            <span className="inline-flex items-center gap-1 font-medium text-success">
              <BadgeCheck className="size-3.5" aria-hidden />
              {reviewedLabel}
            </span>
          ) : null}
          {!compact && a.publishedAt ? <span>{shortDate(a.publishedAt)}</span> : null}
        </span>
      </span>
    </Link>
  );
}
