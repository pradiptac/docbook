import Image from "next/image";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/site-header";

export default function HomePage() {
  return (
    <div className="relative flex min-h-full flex-1 flex-col overflow-hidden">
      <div className="absolute inset-0 -z-10">
        <Image
          src="https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?auto=format&fit=crop&w=2400&q=80"
          alt=""
          fill
          priority
          className="object-cover object-center"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/80 to-background/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
      </div>

      <SiteHeader />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 py-16 sm:py-24">
        <div className="flex max-w-xl flex-col gap-5">
          <p className="uv-fade-up font-heading text-5xl font-semibold tracking-tight text-foreground sm:text-6xl md:text-7xl">
            Docbook
          </p>
          <h1 className="uv-fade-up-delay font-heading text-3xl font-medium tracking-tight text-balance text-foreground/90 sm:text-4xl">
            Book care with calm confidence
          </h1>
          <p className="uv-fade-up-delay max-w-md text-lg text-pretty text-ink-soft">
            Discover doctors and clinics across India — clear availability,
            appointments you can trust.
          </p>
          <div className="uv-fade-up-delay-2 flex flex-wrap gap-3 pt-1">
            <Link href="/search" className="uv-btn-primary">
              Find a doctor
            </Link>
            <Link href="/assistant" className="uv-btn-ghost">
              Ask assistant
            </Link>
          </div>
          <p className="uv-fade-up-delay-2 text-sm text-muted-foreground">
            New here?{" "}
            <Link href="/register" className="underline underline-offset-4">
              Start as patient
            </Link>
            ,{" "}
            <Link href="/register/doctor" className="underline underline-offset-4">
              doctor
            </Link>
            , or{" "}
            <Link href="/register/clinic" className="underline underline-offset-4">
              clinic
            </Link>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
