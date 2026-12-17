import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@docbook/database";
import { getSeoPageByPath, searchDoctors } from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";

type Params = { params: Promise<{ city: string; speciality: string }> };

function titleCase(slug: string) {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { city, speciality } = await params;
  const path = `/doctors/${city}/${speciality}`;
  const seo = await getSeoPageByPath(prisma, path).catch(() => null);
  const cityLabel = titleCase(city);
  const specialityLabel = titleCase(speciality);
  return {
    title: seo?.title ?? `${specialityLabel} doctors in ${cityLabel}`,
    description:
      seo?.description ??
      `Book approved ${specialityLabel} doctors in ${cityLabel} on Docbook.`,
    robots: seo?.noIndex ? { index: false, follow: false } : undefined,
  };
}

export default function CitySpecialityPage({ params }: Params) {
  return (
    <Suspense
      fallback={
        <PageShell>
          <p className="text-muted-foreground">Loading…</p>
        </PageShell>
      }
    >
      <CitySpecialityContent params={params} />
    </Suspense>
  );
}

async function CitySpecialityContent({ params }: Params) {
  const { city, speciality } = await params;
  const cityLabel = titleCase(city);
  const specialityLabel = titleCase(speciality);
  const doctors = await searchDoctors(prisma, {
    city: cityLabel,
    speciality: specialityLabel,
    limit: 24,
  }).catch(() => []);

  return (
    <PageShell>
      <div className="uv-fade-up flex flex-col gap-3">
        <p className="uv-label">Find care</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {specialityLabel} in {cityLabel}
        </h1>
        <p className="text-muted-foreground">
          Approved doctors accepting online booking.
        </p>
      </div>
      <ul className="uv-fade-up-delay mt-8 flex flex-col gap-4">
        {doctors.length === 0 ? (
          <li className="text-muted-foreground">
            No matches yet.{" "}
            <Link href="/search" className="text-primary underline">
              Search all doctors
            </Link>
          </li>
        ) : (
          doctors.map((d) => (
            <li key={d.id} className="uv-panel flex flex-col gap-1 p-5">
              <Link
                href={`/doctor/${d.slug}`}
                className="font-heading text-xl font-medium hover:text-primary"
              >
                {d.displayName ?? d.slug}
              </Link>
              <p className="text-sm text-muted-foreground">
                {d.specialities.map((s) => s.name).join(", ")}
                {d.primaryLocation?.city ? `, ${d.primaryLocation.city}` : ""}
              </p>
              <Link
                href={`/book/${d.slug}`}
                className="mt-2 w-fit text-sm font-medium text-primary underline-offset-4 hover:underline"
              >
                Book
              </Link>
            </li>
          ))
        )}
      </ul>
    </PageShell>
  );
}
