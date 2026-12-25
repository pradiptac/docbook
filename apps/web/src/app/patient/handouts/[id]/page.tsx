import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import { getPatientHandout } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { HandoutReader } from "@/components/handouts/handout-reader";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string }>;
};

async function Content({ params, searchParams }: Props) {
  const { id } = await params;
  const { lang } = await searchParams;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/patient/handouts/${id}`);
  const h = await getPatientHandout(prisma, ctx.me.user.id, id).catch(
    () => null,
  );
  if (!h) notFound();
  return (
    <div className="flex flex-col gap-3">
      <Link
        href="/patient/handouts"
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground print:hidden"
      >
        <ArrowLeft className="size-4" aria-hidden /> All leaflets
      </Link>
      <HandoutReader h={h} initialLang={lang === "hi" ? "hi" : "en"} />
    </div>
  );
}

export default function HandoutPage(props: Props) {
  return (
    <PageShell width="md" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content {...props} />
      </Suspense>
    </PageShell>
  );
}
