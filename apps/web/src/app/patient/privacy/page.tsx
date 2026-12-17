import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { listPrivacyRequests } from "@docbook/business-logic";
import { PageShell } from "@/components/layout/page-shell";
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
  if (authed instanceof Response) {
    return (
      <PageShell>
        <p className="text-sm text-muted-foreground">
          <Link href="/login?next=/patient/privacy" className="underline">
            Sign in
          </Link>{" "}
          to manage privacy requests.
        </p>
      </PageShell>
    );
  }

  const requests = await listPrivacyRequests(prisma, authed.userId);

  return (
    <PageShell>
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-3xl font-semibold tracking-tight">
            Privacy
          </h1>
          <p className="text-sm text-muted-foreground">
            Request a copy of your data or ask us to erase personal information
            (DPDP).
          </p>
        </div>
        <Link
          href="/patient/account"
          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Back to account
        </Link>
        <PrivacyClient initialRequests={requests} />
      </div>
    </PageShell>
  );
}
