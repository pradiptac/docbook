import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Translated } from "@/components/i18n/translated";
import { BrandedTranslated } from "@/components/i18n/branded-translated";
import { safeCallbackPath } from "@/lib/role-home";
import { AuthShell } from "../auth-shell";
import { AuthSwitchLink } from "../switch-link";
import { RegisterForm } from "./register-form";
import { cookies } from "next/headers";
import { prisma } from "@docbook/database";
import { previewDoctorAssistantInvitation } from "@docbook/business-logic";
import { parseRegisterPrefill, REGISTER_PREFILL_COOKIE } from "@/lib/register-prefill";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: true } };

async function RegisterFormWithNext({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; ref?: string | string[] }>;
}) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const refRaw = (Array.isArray(sp.ref) ? sp.ref[0] : sp.ref)?.trim().toUpperCase() ?? "";
  // Invite links carry ?ref=CODE; anything odd is ignored.
  const referralCode = /^[A-Z0-9]{4,16}$/.test(refRaw) ? refRaw : null;
  const nextPath = safeCallbackPath(raw, "") || null;
  // The email comes from the sign-in form (short-lived cookie) or from an
  // assistant invite being accepted; it is never read from the address bar.
  const prefill = parseRegisterPrefill((await cookies()).get(REGISTER_PREFILL_COOKIE)?.value);
  let prefillEmail = prefill?.email ?? "";
  const invite = /^\/invite\/assistant\/([a-f0-9]{48})$/.exec(nextPath ?? "");
  if (!prefillEmail && invite) {
    const preview = await previewDoctorAssistantInvitation(prisma, invite[1]!).catch(() => null);
    if (preview?.status === "PENDING") prefillEmail = preview.email;
  }
  return (
    <RegisterForm
      nextPath={nextPath}
      referralCode={referralCode}
      prefillEmail={prefillEmail}
      prefillPhone={prefill?.phone ?? ""}
      fromLogin={prefill?.from === "login"}
      clearPrefill={Boolean(prefill)}
    />
  );
}

export default function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; ref?: string | string[] }>;
}) {
  return (
    <AuthShell
      title={<BrandedTranslated id="auth.registerTitle" />}
      support={<Translated id="auth.registerSupport" />}
      footer={
        <>
          <Translated id="auth.alreadyRegistered" />{" "}
          <Suspense
            fallback={
              <Link href="/login" className="font-semibold text-foreground underline-offset-4 hover:underline">
                <Translated id="auth.signInTitle" />
              </Link>
            }
          >
            <AuthSwitchLink to="/login" searchParams={searchParams}>
              <Translated id="auth.signInTitle" />
            </AuthSwitchLink>
          </Suspense>
          <span className="mt-3 block">
            <Translated id="nav.forProviders" />:{" "}
            <Link href="/for-doctors" className="font-semibold text-foreground underline-offset-4 hover:underline">
              <Translated id="home.doctor" />
            </Link>
            {" · "}
            <Link href="/for-clinics" className="font-semibold text-foreground underline-offset-4 hover:underline">
              <Translated id="home.clinic" />
            </Link>
          </span>
        </>
      }
    >
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">
            <Translated id="common.loading" />
          </p>
        }
      >
        <RegisterFormWithNext searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
