import { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@docbook/database";
import { getPublicDoctorBySlug } from "@docbook/business-logic";

type Props = { params: Promise<{ slug: string }> };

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
        <h1 className="text-4xl font-semibold tracking-tight">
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
    </div>
  );
}

export default function PublicDoctorPage({ params }: Props) {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-16">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}
