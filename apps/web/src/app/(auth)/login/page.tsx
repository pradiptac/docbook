import { Suspense } from "react";
import Link from "next/link";
import { Translated } from "@/components/i18n/translated";
import { PageShell } from "@/components/layout/page-shell";
import { LoginForm } from "./login-form";
import { OtpLoginForm } from "./otp-form";

export default function LoginPage() {
  return (
    <PageShell width="sm" chrome="auth">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">
          <Translated id="auth.welcomeBack" />
        </p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          <Translated id="auth.signInTitle" />
        </h1>
        <p className="text-muted-foreground">
          <Translated id="auth.signInSupport" />
        </p>
      </div>
      <div className="uv-fade-up-delay uv-panel flex flex-col gap-6 p-6 sm:p-8">
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">
              <Translated id="common.loading" />
            </p>
          }
        >
          <LoginForm />
        </Suspense>
        <div className="border-t border-border/60 pt-6">
          <OtpLoginForm />
        </div>
      </div>
      <p className="uv-fade-up-delay-2 text-sm text-muted-foreground">
        <Translated id="auth.noAccount" />{" "}
        <Link
          href="/register"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          <Translated id="auth.createOne" />
        </Link>
      </p>
    </PageShell>
  );
}
