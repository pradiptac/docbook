import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import { listPrivacyRequests } from "@docbook/business-logic";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { PageHeader } from "@/components/ui/page-header";
import { getTranslator } from "@/lib/i18n/server-t";
import { requireAuthedUser } from "@/lib/api-auth";
import { PrivacyClient } from "./privacy-client";

export default function PatientPrivacyPage() {
  return (
    <Suspense
      fallback={
        <PageShell>
          <p className="text-sm text-muted-foreground">Loading…</p>
        </PageShell>
      }
    >
      <PrivacyContent />
    </Suspense>
  );
}

async function PrivacyContent() {
  await connection();
  const authed = await requireAuthedUser();
  if (authed instanceof Response) redirect("/login?next=/patient/privacy");

  const requests = await listPrivacyRequests(prisma, authed.userId);

  const { t } = await getTranslator();

  return (
    <PageShell>
      <div className="flex flex-col gap-5">
        <PageHeader title={t("privacyPage.title")} description={t("privacyPage.intro")} />
        <Link href="/patient/account" className="inline-flex items-center gap-1.5 self-start text-sm font-medium text-primary underline-offset-4 hover:underline max-md:min-h-11">
          <ArrowLeft className="size-4" aria-hidden />
          {t("privacyPage.back")}
        </Link>
        <PrivacyClient initialRequests={requests} />
      </div>
    </PageShell>
  );
}
