import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { prisma } from "@docbook/database";
import { listSpecialities } from "@docbook/business-logic";
import { SiteHeader } from "@/components/layout/site-header";
import { getTranslator } from "@/lib/i18n/server-t";
import { SearchClient } from "./search/search-client";

async function HomeSearch() {
  const specialities = await listSpecialities(prisma);
  return (
    <SearchClient
      variant="home"
      specialities={specialities.map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
      }))}
    />
  );
}

export default async function HomePage() {
  const { t } = await getTranslator();

  return (
    <div className="relative flex min-h-full flex-1 flex-col">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[min(72vh,40rem)] overflow-hidden">
        <Image
          src="https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?auto=format&fit=crop&w=2400&q=80"
          alt=""
          fill
          priority
          className="object-cover object-center"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/85 to-background/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
      </div>

      <SiteHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 pb-16 pt-8 sm:gap-10 sm:px-6 sm:pb-24 sm:pt-12">
        <section className="flex max-w-2xl flex-col gap-4">
          <p className="uv-fade-up font-heading text-5xl font-semibold tracking-tight text-foreground sm:text-6xl md:text-7xl">
            {t("common.brand")}
          </p>
          <h1 className="uv-fade-up-delay font-heading text-3xl font-medium tracking-tight text-balance text-foreground/90 sm:text-4xl">
            {t("home.headline")}
          </h1>
          <p className="uv-fade-up-delay max-w-lg text-lg text-pretty text-ink-soft">
            {t("home.support")}
          </p>
        </section>

        <section className="uv-fade-up-delay-2 relative z-10 w-full max-w-3xl">
          <Suspense
            fallback={
              <p className="text-sm text-muted-foreground">
                {t("home.loadingSearch")}
              </p>
            }
          >
            <HomeSearch />
          </Suspense>
        </section>

        <p className="uv-fade-up-delay-2 text-sm text-muted-foreground">
          {t("home.practitionersJoin")}{" "}
          <Link
            href="/register/doctor"
            className="underline underline-offset-4"
          >
            {t("home.doctor")}
          </Link>
          {" · "}
          <Link
            href="/register/clinic"
            className="underline underline-offset-4"
          >
            {t("home.clinic")}
          </Link>
          {" · "}
          <Link href="/assistant" className="underline underline-offset-4">
            {t("home.askAssistant")}
          </Link>
        </p>
      </main>
    </div>
  );
}
