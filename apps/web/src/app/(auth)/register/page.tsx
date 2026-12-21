import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Translated } from "@/components/i18n/translated";
import { BrandedTranslated } from "@/components/i18n/branded-translated";
import { safeCallbackPath } from "@/lib/role-home";
import { AuthShell } from "../auth-shell";
import { RegisterForm } from "./register-form";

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
  return <RegisterForm nextPath={safeCallbackPath(raw, "") || null} referralCode={referralCode} />;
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
          <Link
            href="/login"
            className="font-semibold text-foreground underline-offset-4 hover:underline"
          >
            <Translated id="auth.signInTitle" />
          </Link>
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
