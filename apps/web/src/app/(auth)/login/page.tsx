import { Suspense } from "react";
import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";
import { getTranslator } from "@/lib/i18n/server-t";
import { LoginForm } from "./login-form";
import { OtpLoginForm } from "./otp-form";

export default async function LoginPage() {
  const { t } = await getTranslator();

  return (
    <PageShell width="sm" chrome="auth">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">{t("auth.welcomeBack")}</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {t("auth.signInTitle")}
        </h1>
        <p className="text-muted-foreground">{t("auth.signInSupport")}</p>
      </div>
      <div className="uv-fade-up-delay uv-panel flex flex-col gap-6 p-6 sm:p-8">
        <Suspense
          fallback={
            <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
          }
        >
          <LoginForm />
        </Suspense>
        <div className="border-t border-border/60 pt-6">
          <OtpLoginForm />
        </div>
      </div>
      <p className="uv-fade-up-delay-2 text-sm text-muted-foreground">
        {t("auth.noAccount")}{" "}
        <Link
          href="/register"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {t("auth.createOne")}
        </Link>
      </p>
    </PageShell>
  );
}
