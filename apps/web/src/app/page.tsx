import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Docbook
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Book care with confidence
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground text-pretty">
          Register as a patient, doctor, or clinic. Discovery and booking land
          next.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/register"
          className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground"
        >
          Patient account
        </Link>
        <Link
          href="/register/doctor"
          className="inline-flex h-9 items-center rounded-lg border border-border bg-background px-3 text-sm font-medium"
        >
          Doctor onboarding
        </Link>
        <Link
          href="/register/clinic"
          className="inline-flex h-9 items-center rounded-lg border border-border bg-background px-3 text-sm font-medium"
        >
          Clinic onboarding
        </Link>
        <Link
          href="/login"
          className="inline-flex h-9 items-center rounded-lg border border-border bg-background px-3 text-sm font-medium"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
