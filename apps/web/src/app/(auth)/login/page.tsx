import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Translated } from "@/components/i18n/translated";
import { safeCallbackPath } from "@/lib/role-home";
import { AuthShell } from "../auth-shell";
import { AuthSwitchLink } from "../switch-link";
import { LoginForm } from "./login-form";
import { OtpLoginForm } from "./otp-form";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: true } };

async function LoginForms({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const nextPath = safeCallbackPath(raw, "") || null;
  return (
    <>
      <LoginForm nextPath={nextPath} />
      <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden>
        <span className="h-px flex-1 bg-foreground/10" />
        or
        <span className="h-px flex-1 bg-foreground/10" />
      </div>
      <OtpLoginForm nextPath={nextPath} />
    </>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <AuthShell
      title={<Translated id="auth.welcomeBack" />}
      support={<Translated id="auth.signInSupport" />}
      footer={
        <>
          <Translated id="auth.noAccount" />{" "}
          <Suspense
            fallback={
              <Link href="/register" className="font-semibold text-foreground underline-offset-4 hover:underline">
                <Translated id="auth.createOne" />
              </Link>
            }
          >
            <AuthSwitchLink to="/register" searchParams={searchParams}>
              <Translated id="auth.createOne" />
            </AuthSwitchLink>
          </Suspense>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">
              <Translated id="common.loading" />
            </p>
          }
        >
          <LoginForms searchParams={searchParams} />
        </Suspense>
      </div>
    </AuthShell>
  );
}
