import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { signOutAction } from "../actions";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { getTranslator } from "@/lib/i18n/server-t";
import { NameEditor } from "./name-editor";
import { prisma } from "@docbook/database";
import { getSimpleMode } from "@docbook/business-logic";
import { ColorThemePicker } from "@/components/theme/theme-switcher";
import { SimpleModeSettings } from "@/components/engagement/simple-mode-settings";

async function Content() {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/patient/account");

  try {
    requireRoles(ctx.roles, [
      "PATIENT",
      "DOCTOR",
      "CLINIC_OWNER",
      "CLINIC_STAFF",
      "SUPER_ADMIN",
    ]);
  } catch {
    redirect("/forbidden");
  }

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-1">
        <h1 className="font-heading text-3xl font-semibold tracking-tight">
          {t("patient.accountTitle")}
        </h1>
        <p className="text-sm text-muted-foreground">{ctx.me.user.email}</p>
      </div>

      <section className="uv-fade-up-delay uv-panel overflow-hidden p-1">
        <div className="uv-list-row px-3">
          <div className="min-w-0 flex-1">
            <p className="uv-label text-muted-foreground">
              {t("patient.name")}
            </p>
            <NameEditor initialName={ctx.me.user.name} />
          </div>
        </div>
        <div className="uv-list-row px-3">
          <div className="min-w-0 flex-1">
            <p className="uv-label text-muted-foreground">
              {t("patient.roles")}
            </p>
            <p className="font-medium">
              {ctx.roles
                .map((role) => {
                  switch (role) {
                    case "PATIENT":
                      return "Patient";
                    case "DOCTOR":
                      return "Doctor";
                    case "CLINIC_OWNER":
                      return "Clinic owner";
                    case "CLINIC_STAFF":
                      return "Clinic staff";
                    case "SUPER_ADMIN":
                      return "Super admin";
                    default:
                      return role;
                  }
                })
                .join(", ")}
            </p>
          </div>
        </div>
      </section>

      {ctx.roles.includes("PATIENT") ? (
        <SimpleModeSettings {...(await getSimpleMode(prisma, ctx.me.user.id).then((s) => ({ initialOn: s.on, by: s.by })).catch(() => ({ initialOn: false, by: null })))} />
      ) : null}

      <section className="uv-fade-up-delay uv-panel flex flex-col gap-2 p-4">
        <div>
          <p className="font-heading text-lg font-semibold">
            {t("patient.language")}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("patient.languageHint")}
          </p>
        </div>
        <LanguageSwitcher />
      </section>

      <section className="uv-fade-up-delay uv-panel flex flex-col gap-3 p-4">
        <div>
          <p className="font-heading text-lg font-semibold">
            {t("theme.colourTitle")}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("theme.colourHint")}
          </p>
        </div>
        <ColorThemePicker signedIn className="max-w-md sm:grid-cols-7 sm:max-w-none" />
      </section>

      <section className="uv-fade-up-delay flex flex-col gap-2">
        <Link href="/patient/privacy" className="uv-tile">
          <span className="font-heading text-lg font-semibold">
            Privacy & data
          </span>
          <span className="text-sm text-muted-foreground">
            Data export and erasure requests
          </span>
        </Link>
        <Link href="/patient/family" className="uv-tile">
          <span className="font-heading text-lg font-semibold">
            {t("patient.familyMembers")}
          </span>
          <span className="text-sm text-muted-foreground">
            {t("patient.familyMembersHint")}
          </span>
        </Link>
        <Link href="/patient/abha" className="uv-tile">
          <span className="font-heading text-lg font-semibold">
            ABHA / ABDM
          </span>
          <span className="text-sm text-muted-foreground">
            Link ABHA, care contexts, and consents
          </span>
        </Link>
        {ctx.roles.includes("DOCTOR") ? (
          <Link href="/doctor" className="uv-tile">
            <span className="font-heading text-lg font-semibold">
              {t("patient.doctorDashboard")}
            </span>
            <span className="text-sm text-muted-foreground">
              {t("patient.doctorDashboardHint")}
            </span>
          </Link>
        ) : (
          <Link href="/register/doctor" className="uv-tile">
            <span className="font-heading text-lg font-semibold">
              {t("patient.becomeDoctor")}
            </span>
            <span className="text-sm text-muted-foreground">
              {t("patient.becomeDoctorHint")}
            </span>
          </Link>
        )}
        {ctx.roles.includes("CLINIC_OWNER") ||
        ctx.roles.includes("CLINIC_STAFF") ? (
          <Link href="/clinic" className="uv-tile">
            <span className="font-heading text-lg font-semibold">
              Clinic dashboard
            </span>
            <span className="text-sm text-muted-foreground">
              Branches and associations
            </span>
          </Link>
        ) : (
          <Link href="/register/clinic" className="uv-tile">
            <span className="font-heading text-lg font-semibold">
              Register a clinic
            </span>
            <span className="text-sm text-muted-foreground">
              Organization onboarding
            </span>
          </Link>
        )}
        {ctx.roles.includes("SUPER_ADMIN") ? (
          <Link href="/admin" className="uv-tile">
            <span className="font-heading text-lg font-semibold">
              Admin panel
            </span>
            <span className="text-sm text-muted-foreground">
              Verification and plans
            </span>
          </Link>
        ) : null}
      </section>

      <form action={signOutAction} className="uv-fade-up-delay-2">
        <button type="submit" className="uv-btn-ghost h-12 w-full">
          {t("patient.signOut")}
        </button>
      </form>
    </>
  );
}

export default function PatientAccountPage() {
  return (
    <PageShell width="lg" chrome="app" title="Account">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
    </PageShell>
  );
}
