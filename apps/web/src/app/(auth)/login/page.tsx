import { Suspense } from "react";
import Link from "next/link";
import { Translated } from "@/components/i18n/translated";
import { safeCallbackPath } from "@/lib/role-home";
import { AuthShell } from "../auth-shell";
import { LoginForm } from "./login-form";
import { OtpLoginForm } from "./otp-form";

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
      <div className="flex items-center gap-3 text-xs text-neutral-500" aria-hidden>
        <span className="h-px flex-1 bg-black/10" />
        or
        <span className="h-px flex-1 bg-black/10" />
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
          <Link
            href="/register"
            className="font-semibold text-neutral-950 underline-offset-4 hover:underline"
          >
            <Translated id="auth.createOne" />
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <Suspense
          fallback={
            <p className="text-sm text-neutral-600">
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
