import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { getClinicLetterhead, getClinicVisitPolicy, getOwnedClinic, listInsuranceProviders, nextSlugChangeAt, requireRoles } from "@docbook/business-logic";
import { AcceptedInsurersCard } from "@/components/settings/accepted-insurers-card";
import { VisitPolicyCard } from "@/components/visits/visit-policy-card";
import { getCurrentUserContext, isClinicStaffOnly } from "@/lib/session";
import { clinicPortalGate } from "@/lib/clinic-portal";
import { redirectIfClinicPortalBlocked } from "@/lib/clinic-portal-redirect";
import { getTranslator } from "@/lib/i18n/server-t";
import { SectionSelect } from "@/components/settings/section-select";
import { ProfileImageCard } from "@/components/media/profile-image-card";
import { LetterheadCard } from "@/components/prescriptions/letterhead-card";
import { PublicAddressCard } from "@/components/settings/public-address-card";
import { initialsOf } from "@/lib/format-ist";
import { ApiKeysManager } from "../api-keys/api-keys-manager";
import { OauthClientsManager } from "../oauth-clients/oauth-clients-manager";
import { WebhooksManager } from "../webhooks/webhooks-manager";

const SECTIONS = [
  {
    id: "profile",
    label: "Clinic profile",
    description: "Organization details, branches, and onboarding.",
  },
  {
    id: "prescriptions",
    label: "Prescription letterhead",
    description: "How prescriptions written at your clinic look when printed or shared.",
  },
  {
    id: "opd",
    label: "OPD counters",
    description: "Front-desk counter configuration.",
  },
  {
    id: "staff",
    label: "Staff & roles",
    description: "Invite clinic staff and manage access.",
  },
  {
    id: "insurance",
    label: "Insurance accepted",
    description: "Insurers, TPAs and government schemes the clinic accepts.",
  },
  {
    id: "visits",
    label: "Payments & changes",
    description: "One policy for every doctor at the clinic, or each doctor's own.",
  },
  {
    id: "billing",
    label: "Billing",
    description: "Plan entitlements and subscription checkout.",
  },
  {
    id: "developers",
    label: "Developers",
    description: "API keys, OAuth clients, and webhooks.",
  },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

function parseSection(raw: string | string[] | undefined): SectionId {
  const v = typeof raw === "string" ? raw : "profile";
  return SECTIONS.find((s) => s.id === v)?.id ?? "profile";
}

async function Content({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/clinic/settings");

  try {
    requireRoles(ctx.roles, ["CLINIC_OWNER", "SUPER_ADMIN"]);
  } catch {
    redirect(
      isClinicStaffOnly(ctx.roles)
        ? "/forbidden?reason=clinic-staff"
        : "/forbidden",
    );
  }

  const clinic = await getOwnedClinic(prisma, ctx.me.user.id);
  const gate = clinicPortalGate({
    roles: ctx.roles,
    hasClinic: clinic != null,
    branchCount: clinic?.branches.length ?? 0,
  });
  redirectIfClinicPortalBlocked(gate);
  if (!clinic) redirect("/forbidden");

  const sp = await searchParams;
  const section = parseSection(sp.section);
  const tab = typeof sp.tab === "string" ? sp.tab : "api-keys";
  const meta = SECTIONS.find((s) => s.id === section)!;

  let body: ReactNode = null;
  if (section === "profile") {
    body = (
      <div className="flex flex-col gap-4">
        <div className="uv-panel p-5">
          <ProfileImageCard
            endpoint="/api/v1/clinics/me/logo"
            label="Logo"
            description="Shown on your clinic page, in search and on booking pages. A square logo on a plain background works best."
            initials={initialsOf(clinic.name, "Cl")}
            hasImage={Boolean(clinic.logoObjectKey)}
            shape="square"
            aspectPresets={[
              { id: "1:1", label: "1:1", aspect: 1 },
              { id: "3:1", label: "3:1", aspect: 3 },
              { id: "free", label: "Free", aspect: null },
            ]}
          />
        </div>
        <div className="uv-panel p-5">
          <PublicAddressCard
            kind="clinic"
            currentSlug={clinic.slug}
            nextChangeAt={nextSlugChangeAt(clinic.slugChangedAt)?.toISOString() ?? null}
            baseUrl={(process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "")}
          />
        </div>
        <div className="uv-panel flex flex-col gap-3 p-5">
          <p className="text-sm text-muted-foreground">
            Update clinic organization, branding, and branches in onboarding.
          </p>
          <Link href="/register/clinic" className="uv-btn-primary h-10 w-fit">
            Open clinic profile
          </Link>
        </div>
      </div>
    );
  } else if (section === "prescriptions") {
    body = (
      <div className="uv-panel p-5">
        <LetterheadCard initial={await getClinicLetterhead(prisma, ctx.me.user.id)} />
      </div>
    );
  } else if (section === "opd") {
    body = (
      <div className="uv-panel flex flex-col gap-3 p-5">
        <p className="text-sm text-muted-foreground">
          Manage OPD counters used at the front desk.
        </p>
        <Link href="/clinic/opd-counters" className="uv-btn-primary h-10 w-fit">
          Open OPD counters
        </Link>
      </div>
    );
  } else if (section === "staff") {
    body = (
      <div className="uv-panel flex flex-col gap-3 p-5">
        <p className="text-sm text-muted-foreground">
          Invite staff and review clinic memberships.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link href="/clinic/staff" className="uv-btn-primary h-10">
            Staff
          </Link>
          <Link href="/clinic/associations" className="uv-btn-secondary h-10">
            Doctor associations
          </Link>
        </div>
      </div>
    );
  } else if (section === "insurance") {
    const insurers = await listInsuranceProviders(prisma, { activeOnly: true, seed: true });
    body = (
      <AcceptedInsurersCard
        endpoint="/api/v1/clinics/me/accepted-insurers"
        insurers={insurers.map((i) => ({ id: i.id, name: i.name, kind: i.kind }))}
        initialIds={clinic.acceptedInsurerIds ?? []}
        who="clinic"
      />
    );
  } else if (section === "visits") {
    body = (
      <VisitPolicyCard
        endpoint="/api/v1/clinics/me/visit-policy"
        initial={await getClinicVisitPolicy(prisma, ctx.me.user.id)}
        clinic
      />
    );
  } else if (section === "billing") {
    body = (
      <div className="uv-panel flex flex-col gap-3 p-5">
        <p className="text-sm text-muted-foreground">
          View entitlements and upgrade the clinic plan.
        </p>
        <Link href="/clinic/subscription" className="uv-btn-primary h-10 w-fit">
          Open billing
        </Link>
      </div>
    );
  } else {
    const tabs = [
      { id: "api-keys", label: "API keys" },
      { id: "oauth", label: "OAuth clients" },
      { id: "webhooks", label: "Webhooks" },
    ];
    const active = tabs.some((x) => x.id === tab) ? tab : "api-keys";
    body = (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1 border-b border-border pb-2">
          {tabs.map((x) => (
            <Link
              key={x.id}
              href={`/clinic/settings?section=developers&tab=${x.id}`}
              className={`rounded-md px-3 py-1.5 text-sm ${
                active === x.id
                  ? "bg-foreground/5 font-medium"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {x.label}
            </Link>
          ))}
        </div>
        {active === "oauth" ? (
          <OauthClientsManager listPath="/api/v1/clinics/me/oauth-clients" />
        ) : active === "webhooks" ? (
          <WebhooksManager basePath="/api/v1/clinics/me/webhooks" />
        ) : (
          <ApiKeysManager listPath="/api/v1/clinics/me/api-keys" />
        )}
      </div>
    );
  }

  return (
    <div className="uv-fade-up flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="uv-label">{clinic.name}</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Settings
        </h1>
        <p className="text-muted-foreground">
          Clinic configuration in one place.
        </p>
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-8">
        <nav
          className="hidden flex-col gap-0.5 lg:flex"
          aria-label="Clinic settings"
        >
          {SECTIONS.map((s) => (
            <Link
              key={s.id}
              href={`/clinic/settings?section=${s.id}`}
              className={`rounded-md px-3 py-2 text-sm ${
                s.id === section
                  ? "bg-foreground/5 font-medium"
                  : "text-muted-foreground hover:bg-foreground/[0.03] hover:text-foreground"
              }`}
            >
              {s.label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-col gap-4">
          <SectionSelect
            basePath="/clinic/settings"
            value={section}
            options={SECTIONS.map((s) => ({ id: s.id, label: s.label }))}
          />
          <div>
            <h2 className="font-heading text-2xl font-semibold tracking-tight">
              {meta.label}
            </h2>
            <p className="text-sm text-muted-foreground">{meta.description}</p>
          </div>
          {body}
          <Link
            href="/clinic"
            className="text-sm underline-offset-4 hover:underline"
          >
            {t("portal.backToClinicDashboard")}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ClinicSettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <p className="min-h-[60vh] text-muted-foreground">Loading settings…</p>
      }
    >
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
