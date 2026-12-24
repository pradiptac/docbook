import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { WeeklyHoursEditor } from "@/components/schedule/weekly-hours-editor";
import { SignatureCard } from "@/components/prescriptions/signature-card";
import { cleanSlots } from "@/lib/schedule";
import { getDoctorByUserId, getDoctorProfileExtras, getDoctorVisitPolicy, listInsuranceProviders, nextSlugChangeAt, requireRoles } from "@docbook/business-logic";
import { AcceptedInsurersCard } from "@/components/settings/accepted-insurers-card";
import { HomeVisitsCard } from "@/components/settings/home-visits-card";
import { ProfileDetailsEditor } from "@/components/doctor/profile-details-editor";
import { VisitPolicyCard } from "@/components/visits/visit-policy-card";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { SectionSelect } from "@/components/settings/section-select";
import { ApiKeysManager } from "@/app/clinic/(portal)/api-keys/api-keys-manager";
import { OauthClientsManager } from "@/app/clinic/(portal)/oauth-clients/oauth-clients-manager";
import { WebhooksManager } from "@/app/clinic/(portal)/webhooks/webhooks-manager";
import { LanguageSwitcher } from "@/components/i18n/language-switcher";
import { ProfileImageCard } from "@/components/media/profile-image-card";
import { PublicAddressCard } from "@/components/settings/public-address-card";
import { initialsOf } from "@/lib/format-ist";

const SECTIONS = [
  {
    id: "profile",
    label: "Profile",
    description: "Professional profile and onboarding.",
  },
  {
    id: "details",
    label: "Profile details",
    description: "Education, experience, memberships, awards and questions patients ask, shown on your public page.",
  },
  {
    id: "prescriptions",
    label: "Prescriptions",
    description: "Your signature and how your prescriptions look when printed or shared.",
  },
  {
    id: "insurance",
    label: "Insurance accepted",
    description: "Insurers, TPAs and government schemes you accept.",
  },
  {
    id: "home-visits",
    label: "Home visits",
    description: "Whether you visit patients at home, your fee and the PIN codes you cover.",
  },
  {
    id: "schedule",
    label: "Schedule & exceptions",
    description: "Time-off and one-off schedule changes.",
  },
  {
    id: "visits",
    label: "Payments & changes",
    description: "How patients pay, what they may change online, and refunds.",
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
  {
    id: "appearance",
    label: "Language & appearance",
    description: "UI language preference.",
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
  if (!ctx) redirect("/login?next=/doctor/settings");

  try {
    requireRoles(ctx.roles, ["DOCTOR", "SUPER_ADMIN"]);
  } catch {
    redirect("/register/doctor");
  }

  const doctor = await getDoctorByUserId(prisma, ctx.me.user.id);
  if (!doctor) redirect("/register/doctor");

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
            endpoint="/api/v1/doctors/me/photo"
            label="Profile photo"
            description="Shown on your public profile, in search and on booking pages. A square, well-lit head-and-shoulders photo works best."
            initials={initialsOf(doctor.displayName ?? ctx.me.user.name)}
            hasImage={Boolean(doctor.photoObjectKey)}
          />
        </div>
        <div className="uv-panel p-5">
          <PublicAddressCard
            kind="doctor"
            currentSlug={doctor.slug}
            nextChangeAt={nextSlugChangeAt(doctor.slugChangedAt)?.toISOString() ?? null}
            baseUrl={(process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/$/, "")}
          />
        </div>
        <div className="uv-panel flex flex-col gap-3 p-5">
          <p className="text-sm text-muted-foreground">
            Edit display name, credentials, and practice details.
          </p>
          <Link href="/register/doctor" className="uv-btn-primary h-10 w-fit">
            Open doctor profile
          </Link>
        </div>
      </div>
    );
  } else if (section === "details") {
    body = (
      <ProfileDetailsEditor
        endpoint="/api/v1/me/profile-details"
        initial={await getDoctorProfileExtras(prisma, doctor.id)}
      />
    );
  } else if (section === "prescriptions") {
    body = (
      <div className="uv-panel p-5">
        <SignatureCard hasSignature={Boolean(doctor.signatureObjectKey)} />
      </div>
    );
  } else if (section === "insurance") {
    const insurers = await listInsuranceProviders(prisma, { activeOnly: true, seed: true });
    body = (
      <AcceptedInsurersCard
        endpoint="/api/v1/me/accepted-insurers"
        insurers={insurers.map((i) => ({ id: i.id, name: i.name, kind: i.kind }))}
        initialIds={doctor.acceptedInsurerIds ?? []}
      />
    );
  } else if (section === "home-visits") {
    body = (
      <HomeVisitsCard
        endpoint="/api/v1/me/home-visits"
        initial={{
          offersHomeVisits: doctor.offersHomeVisits,
          homeVisitFeePaise: doctor.homeVisitFeePaise,
          homeVisitPincodes: doctor.homeVisitPincodes,
          consultationFeePaise: doctor.consultationFeePaise,
        }}
      />
    );
  } else if (section === "schedule") {
    const links = await prisma.clinicDoctorAssociation.findMany({
      where: { doctorProfileId: doctor.id, status: "ACTIVE" },
      select: {
        id: true,
        clinic: { select: { name: true } },
        branch: { select: { name: true } },
        schedules: { where: { isActive: true }, take: 1, select: { weeklyAvailability: true } },
      },
    });
    const clinicSeries = links
      .map((a) => ({ id: a.id, label: `${a.clinic.name} · ${a.branch.name}`, slots: cleanSlots(a.schedules[0]?.weeklyAvailability) }))
      .filter((x) => x.slots.length > 0);
    body = (
      <div className="flex flex-col gap-4">
        <div className="uv-panel flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1">
            <h2 className="font-heading text-lg font-medium">Weekly hours at your chamber</h2>
            <p className="text-sm text-muted-foreground">
              When patients can book you at your own chamber. Split a day into morning and evening with Add hours.
              {clinicSeries.length
                ? " Hours at clinics you are linked to are set by each clinic and shown in the preview for reference."
                : null}
            </p>
          </div>
          <WeeklyHoursEditor
            endpoint="/api/v1/me/weekly-hours"
            initial={cleanSlots(doctor.weeklyAvailability)}
            clinicSeries={clinicSeries}
          />
        </div>
        <div className="uv-panel flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm text-muted-foreground">Away on some dates, or different hours for one day? Add a schedule exception.</p>
          <Link href="/doctor/schedule-exceptions" className="uv-btn-secondary h-10 w-fit px-4">
            Schedule exceptions
          </Link>
        </div>
      </div>
    );
  } else if (section === "visits") {
    body = <VisitPolicyCard endpoint="/api/v1/me/visit-policy" initial={await getDoctorVisitPolicy(prisma, ctx.me.user.id)} />;
  } else if (section === "billing") {
    body = (
      <div className="uv-panel flex flex-col gap-3 p-5">
        <p className="text-sm text-muted-foreground">
          View entitlements and upgrade your plan.
        </p>
        <Link href="/doctor/subscription" className="uv-btn-primary h-10 w-fit">
          Open billing
        </Link>
      </div>
    );
  } else if (section === "appearance") {
    body = (
      <div className="uv-panel flex flex-col gap-3 p-5">
        <p className="text-sm text-muted-foreground">
          Choose the language used across the doctor portal.
        </p>
        <LanguageSwitcher />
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
              href={`/doctor/settings?section=developers&tab=${x.id}`}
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
          <OauthClientsManager listPath="/api/v1/doctors/me/oauth-clients" />
        ) : active === "webhooks" ? (
          <WebhooksManager basePath="/api/v1/doctors/me/webhooks" />
        ) : (
          <ApiKeysManager listPath="/api/v1/doctors/me/api-keys" />
        )}
      </div>
    );
  }

  return (
    <div className="uv-fade-up flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="uv-label">{doctor.displayName}</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Settings
        </h1>
        <p className="text-muted-foreground">
          Doctor configuration in one place.
        </p>
      </div>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-8">
        <nav
          className="hidden flex-col gap-0.5 lg:flex"
          aria-label="Doctor settings"
        >
          {SECTIONS.map((s) => (
            <Link
              key={s.id}
              href={`/doctor/settings?section=${s.id}`}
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
            basePath="/doctor/settings"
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
            href="/doctor"
            className="text-sm underline-offset-4 hover:underline"
          >
            {t("portal.backToDoctorDashboard")}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function DoctorSettingsPage({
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
