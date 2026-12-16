import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";
import { getTranslator } from "@/lib/i18n/server-t";
import { RegisterForm } from "./register-form";

export default async function RegisterPage() {
  const { t } = await getTranslator();

  return (
    <PageShell width="sm" chrome="auth">
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">{t("auth.patientAccount")}</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          {t("auth.registerTitle")}
        </h1>
        <p className="text-muted-foreground">{t("auth.registerSupport")}</p>
      </div>
      <div className="uv-fade-up-delay uv-panel p-6 sm:p-8">
        <RegisterForm />
      </div>
      <p className="uv-fade-up-delay-2 text-sm text-muted-foreground">
        {t("auth.alreadyRegistered")}{" "}
        <Link
          href="/login"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          {t("auth.signInTitle")}
        </Link>
      </p>
    </PageShell>
  );
}
