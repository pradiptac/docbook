import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { JsonLdScript } from "@/components/seo/json-ld";
import { breadcrumbJsonLd } from "@/lib/structured-data";

export type Crumb = { name: string; path: string };

/** Visible trail plus BreadcrumbList data. The last crumb is the current page. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <>
      <JsonLdScript data={breadcrumbJsonLd(items)} />
      <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
        <ol className="flex flex-wrap items-center gap-1">
          {items.map((c, i) => {
            const last = i === items.length - 1;
            return (
              <li key={c.path} className="inline-flex items-center gap-1">
                {last ? (
                  <span aria-current="page" className="font-medium text-foreground">
                    {c.name}
                  </span>
                ) : (
                  <Link href={c.path} className="underline-offset-4 hover:text-foreground hover:underline">
                    {c.name}
                  </Link>
                )}
                {last ? null : <ChevronRight className="size-3.5 opacity-60" aria-hidden />}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
