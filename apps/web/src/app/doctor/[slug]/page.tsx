import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@docbook/database";
import { getPublicDoctorBySlug } from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const doctor = await getPublicDoctorBySlug(prisma, slug);
  if (!doctor) return { title: "Doctor" };
  const specialities = doctor.specialities
    .map((s) => s.speciality.name)
    .filter(Boolean)
    .join(", ");
  const title = doctor.displayName ?? "Doctor";
  const description = [
    specialities || "Doctor",
    doctor.yearsExperience != null
      ? `${doctor.yearsExperience} years experience`
      : null,
    doctor.bio?.slice(0, 140) || "Book an appointment on Docbook",
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    title,
    description,
    openGraph: { title, description },
  };
}

async function Content({ params }: Props) {
  const { slug } = await params;
  const doctor = await getPublicDoctorBySlug(prisma, slug);
  if (!doctor) notFound();

  const fee =
    doctor.consultationFeePaise != null
      ? `₹${(doctor.consultationFeePaise / 100).toFixed(0)}`
      : "—";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          {doctor.specialities.map((s) => s.speciality.name).join(" · ") ||
            "Doctor"}
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          {doctor.displayName}
        </h1>
        <p className="text-muted-foreground">
          {doctor.yearsExperience ?? "—"} years experience · Consultation {fee}
        </p>
      </div>
      {doctor.bio ? <p className="max-w-2xl text-pretty">{doctor.bio}</p> : null}
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Qualifications</h2>
        <ul className="text-muted-foreground">
          {doctor.qualifications.map((q) => (
            <li key={q.id}>
              {q.degree} — {q.institution}
              {q.year ? ` (${q.year})` : ""}
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Clinic / chamber</h2>
        <ul className="text-muted-foreground">
          {doctor.locations.map((l) => (
            <li key={l.id}>
              <strong className="text-foreground">{l.name}</strong>
              <br />
              {l.addressLine1}
              {l.addressLine2 ? `, ${l.addressLine2}` : ""}
              <br />
              {l.city}, {l.state} {l.pinCode}
            </li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-muted-foreground">
        Languages: {doctor.languages.join(", ") || "—"}
      </p>
      <Link href={`/book/${doctor.slug}`} className="uv-btn-primary h-10 w-fit">
        Book appointment
      </Link>
    </div>
  );
}

export default function PublicDoctorPage({ params }: Props) {
  return (
    <PageShell width="lg" chrome="app" title="Doctor" backHref="/search">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content params={params} />
      </Suspense>
    </PageShell>
  );
}
