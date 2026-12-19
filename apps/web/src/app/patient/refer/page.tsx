import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getReferralSummary } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { ReferClient } from "./refer-client";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/refer");
  const data = await getReferralSummary(prisma, ctx.me.user.id);
  // Referrals off and nothing in the wallet: nothing to show.
  if (!data.enabled && data.wallet.ledger.length === 0) notFound();
  const { t } = await getTranslator();
  const origin = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "");
  return (
    <div className="flex flex-col gap-5 sm:gap-7">
      <div className="uv-fade-up flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-4xl">{t("offers.referTitle")}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground sm:text-base">
          {data.enabled ? t("offers.referIntro", { amount: `₹${Math.round(data.creditPaise / 100)}` }) : t("offers.referOff")}
        </p>
      </div>
      <ReferClient data={data} origin={origin} />
    </div>
  );
}

export default function ReferPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">…</p>}>
      <Content />
    </Suspense>
  );
}
