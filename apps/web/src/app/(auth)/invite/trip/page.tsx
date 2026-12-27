import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import { getTourismConfig } from "@docbook/business-logic";
import { getTranslator } from "@/lib/i18n/server-t";
import { getCurrentUserContext } from "@/lib/session";
import { AuthShell } from "../../auth-shell";
import { TripInvite } from "./trip-invite";

export const metadata: Metadata = {
  title: "Invitation",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * Invitation link of a medical tourism case. The token is in the address after
 * the "#", which browsers never send, so it reaches no log, Referer, analytics
 * or sign-in address. Only the browser code reads it.
 */
async function Content() {
  await connection();
  const { t } = await getTranslator();
  if (!(await getTourismConfig(prisma)).enabled) {
    return (
      <AuthShell title={t("tourism.offTitle")} support={t("tourism.offBody")}>
        <Link href="/" className="uv-btn-secondary h-11 w-full">
          {t("tourism.goHome")}
        </Link>
      </AuthShell>
    );
  }
  const ctx = await getCurrentUserContext();
  return (
    <AuthShell title={t("tourism.inviteTitle")} support={ctx ? undefined : t("tourism.inviteBody")}>
      <TripInvite signedIn={ctx !== null} />
    </AuthShell>
  );
}

export default function TripInvitePage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-canvas" />}>
      <Content />
    </Suspense>
  );
}
