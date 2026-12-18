import { Suspense } from "react";
import Link from "next/link";
import { Translated } from "@/components/i18n/translated";
import { PageShell } from "@/components/layout/page-shell";
import { safeCallbackPath } from "@/lib/role-home";
import { RegisterForm } from "./register-form";

async function RegisterFormWithNext({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  return <RegisterForm nextPath={safeCallbackPath(raw, "") || null} />;
}

export default function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  return (
    <PageShell width="sm" chrome="auth">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          <Translated id="auth.patientAccount" />
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          <Translated id="auth.registerTitle" />
        </h1>
        <p className="text-muted-foreground">
          <Translated id="auth.registerSupport" />
        </p>
      </div>
      <div className="uv-fade-up-delay uv-panel p-6 sm:p-8">
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">
              <Translated id="common.loading" />
            </p>
          }
        >
          <RegisterFormWithNext searchParams={searchParams} />
        </Suspense>
      </div>
      <p className="uv-fade-up-delay-2 text-sm text-muted-foreground">
        <Translated id="auth.alreadyRegistered" />{" "}
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          <Translated id="auth.signInTitle" />
        </Link>
      </p>
    </PageShell>
  );
}
