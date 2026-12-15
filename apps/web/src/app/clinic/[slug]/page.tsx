import { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@docbook/database";
import { getPublicClinicBySlug } from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";

type Props = { params: Promise<{ slug: string }> };

async function Content({ params }: Props) {
  const { slug } = await params;
  const clinic = await getPublicClinicBySlug(prisma, slug);
  if (!clinic) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          Clinic
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
          {clinic.name}
        </h1>
        {clinic.legalName ? (
          <p className="text-muted-foreground">{clinic.legalName}</p>
        ) : null}
      </div>
      {clinic.description ? (
        <p className="max-w-2xl text-pretty">{clinic.description}</p>
      ) : null}
      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Branches</h2>
        <ul className="text-muted-foreground">
          {clinic.branches
            .filter((b) => b.isActive)
            .map((b) => (
              <li key={b.id}>
                <strong className="text-foreground">{b.name}</strong>
                {b.isPrimary ? " · Primary" : ""}
                <br />
                {b.addressLine1}
                {b.addressLine2 ? `, ${b.addressLine2}` : ""}
                <br />
                {b.city}, {b.state} {b.pinCode}
                {b.contactPhone ? (
                  <>
                    <br />
                    {b.contactPhone}
                  </>
                ) : null}
              </li>
            ))}
        </ul>
      </section>
      <p className="text-sm text-muted-foreground">
        Contact: {clinic.contactPhone || clinic.contactEmail || "—"}
        {clinic.websiteUrl ? (
          <>
            {" "}
            ·{" "}
            <a href={clinic.websiteUrl} className="underline">
              Website
            </a>
          </>
        ) : null}
      </p>
    </div>
  );
}

export default function PublicClinicPage({ params }: Props) {
  return (
    <PageShell width="lg">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content params={params} />
      </Suspense>
    </PageShell>
  );
}
