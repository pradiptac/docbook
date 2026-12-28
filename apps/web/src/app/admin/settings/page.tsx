import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ClipboardList } from "lucide-react";
import { prisma } from "@docbook/database";
import {
  SETTINGS_DEFS,
  TOURISM_PILOT_KEYS,
  findTourismCities,
  getPlatformBranding,
  getSeoHealth,
  isSettingsCategory,
  listAdminPlans,
  listCatalog,
  listInsuranceProviders,
  listDltSmsTemplates,
  listNotificationTemplates,
  listSeoPages,
  listSettingsByCategory,
  requireRoles,
} from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { BrandAssetsCard } from "@/components/branding/brand-assets-card";
import { CatalogManager } from "@/components/admin/catalog-manager";
import { InsurerManager } from "@/components/admin/insurer-manager";
import { PlanEditor } from "../plans/plan-editor";
import { TemplateEditor } from "../templates/template-editor";
import { DltManager } from "../dlt/dlt-manager";
import { SeoManager } from "../seo/seo-manager";
import { SandboxManager } from "../sandbox/sandbox-manager";
import { SettingsShell } from "./settings-shell";
import { SettingsForm } from "./settings-form";
import { CatalogTabs } from "./catalog-tabs";
import { WhatsAppRecentMessages } from "./whatsapp-messages";
import { SeoHealth } from "./seo-health";
import { loadSeoConfig } from "@/lib/seo-config";
import {
  FORM_SECTIONS,
  parseSection,
  resolveCmsRedirect,
} from "./settings-meta";

const MASTER_CATALOGS = [
  {
    id: "specialities",
    kind: "speciality" as const,
    label: "Specialities",
    placeholder: "e.g. Neurology",
  },
  {
    id: "qualifications",
    kind: "qualification" as const,
    label: "Qualifications",
    placeholder: "e.g. MD",
  },
  {
    id: "departments",
    kind: "department" as const,
    label: "Departments",
    placeholder: "e.g. Cardiology",
  },
  {
    id: "councils",
    kind: "registration_council" as const,
    label: "Councils",
    placeholder: "e.g. MCI",
  },
];

const LOCALIZATION_CATALOGS = [
  {
    id: "languages",
    kind: "spoken_language" as const,
    label: "Spoken languages",
    placeholder: "e.g. Hindi",
  },
  {
    id: "states",
    kind: "indian_state" as const,
    label: "States",
    placeholder: "e.g. Maharashtra",
  },
];

const READONLY_ENV = [
  "DATABASE_URL",
  "REDIS_URL",
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "DOCBOOK_DATA_KEY",
  "DOCBOOK_SUPER_ADMIN_EMAIL",
  "NEXT_PUBLIC_APP_URL",
] as const;

function StorageNotes() {
  return (
    <section className="uv-panel flex flex-col gap-3 p-5 text-sm">
      <h3 className="font-semibold">How storage works</h3>
      <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
        <li>
          New uploads go to the bucket under <code>folder/patient-id/</code>. Files saved earlier stay where they
          are and still open.
        </li>
        <li>
          Keep the bucket <strong>private</strong> (block all public access). DoctorX checks who may see a file and
          streams it; it never shares a bucket link.
        </li>
        <li>
          The keys need only <code>s3:PutObject</code>, <code>s3:GetObject</code> and <code>s3:DeleteObject</code>{" "}
          on <code>arn:aws:s3:::your-bucket/*</code>. Use <strong>Test</strong> after saving: it writes, reads and
          deletes a small file in both folders.
        </li>
        <li>
          For health data, pick an Indian region (Mumbai or Hyderabad). Turn on bucket versioning and encryption
          for safety.
        </li>
      </ul>
    </section>
  );
}

async function Content({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/settings");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const sp = await searchParams;
  const sectionRaw = typeof sp.section === "string" ? sp.section : "general";
  const catalog =
    typeof sp.catalog === "string" ? sp.catalog : undefined;
  const tab = typeof sp.tab === "string" ? sp.tab : undefined;

  const cmsRedirect = resolveCmsRedirect(sectionRaw, tab);
  if (cmsRedirect) redirect(cmsRedirect);

  const section = parseSection(sp.section);

  let body: ReactNode = null;

  if (FORM_SECTIONS.has(section) && isSettingsCategory(section)) {
    const fields = await listSettingsByCategory(prisma, section, [
      ...SETTINGS_DEFS[section],
    ]);
    const branding =
      section === "general" ? await getPlatformBranding(prisma) : null;
    const tourismCities = section === "labs" ? await findTourismCities(prisma) : null;
    const seoChecks =
      section === "seo"
        ? await getPlatformBranding(prisma).then(async (b) =>
            getSeoHealth(prisma, await loadSeoConfig(), { tagline: b.tagline, ogImageUrl: b.ogImageUrl }),
          )
        : null;
    body = (
      <div className="flex flex-col gap-6">
        {branding ? (
          <BrandAssetsCard
            initial={{
              logoUrl: branding.logoUrl,
              logoDarkUrl: branding.logoDarkUrl,
              faviconUrl: branding.faviconUrl,
              ogImageUrl: branding.ogImageUrl,
            }}
          />
        ) : null}
        {seoChecks ? <SeoHealth checks={seoChecks} /> : null}
        <SettingsForm
          key={section}
          category={section}
          initial={fields}
          showTest={["email", "sms", "whatsapp", "payments", "ai", "storage"].includes(
            section,
          )}
          choices={tourismCities ? { [TOURISM_PILOT_KEYS.cities]: tourismCities } : undefined}
        />
        {section === "labs" ? (
          <Link href="/admin/travel-report" className="uv-panel flex items-center gap-3 p-4 text-sm hover:shadow-med">
            <ClipboardList className="size-5 shrink-0 text-hue-teal" aria-hidden />
            <span className="min-w-0">
              <span className="block font-medium">Medical travel report</span>
              <span className="text-muted-foreground">What is ready before you switch it on, and how trips are going.</span>
            </span>
          </Link>
        ) : null}
        {section === "storage" ? <StorageNotes /> : null}
        {section === "whatsapp" ? <WhatsAppRecentMessages /> : null}
        {section === "sms" ? (
          <>
            <CatalogTabs
              section="sms"
              param="tab"
              current={tab === "dlt-templates" || !tab ? "dlt-templates" : tab}
              tabs={[{ id: "dlt-templates", label: "DLT SMS templates" }]}
            />
            <DltEmbed key={`${section}:dlt`} />
          </>
        ) : null}
        {section === "security" ? (
          <div className="uv-panel flex flex-col gap-2 p-5 text-sm">
            <p className="font-medium">Related</p>
            <Link href="/admin/users" className="text-foreground underline-offset-2 hover:underline">
              Users & roles
            </Link>
            <Link href="/admin/audit" className="text-foreground underline-offset-2 hover:underline">
              Audit log
            </Link>
            <p className="pt-2 text-xs text-muted-foreground">
              DATABASE_URL, REDIS_URL, BETTER_AUTH_*, DOCBOOK_DATA_KEY remain
              environment-only and are not editable here.
            </p>
          </div>
        ) : null}
      </div>
    );
  } else if (section === "plans") {
    const plans = await listAdminPlans(prisma);
    body = (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          Manage subscription records at{" "}
          <Link
            href="/admin/subscriptions"
            className="underline-offset-2 hover:underline"
          >
            /admin/subscriptions
          </Link>
          .
        </p>
        <section className="flex flex-col gap-4">
          {plans.map((plan) => (
            <PlanEditor key={plan.id} plan={plan} />
          ))}
        </section>
      </div>
    );
  } else if (section === "localization") {
    const activeId =
      LOCALIZATION_CATALOGS.find((c) => c.id === catalog)?.id ?? "languages";
    const active = LOCALIZATION_CATALOGS.find((c) => c.id === activeId)!;
    const items = await listCatalog(prisma, active.kind);
    body = (
      <div className="flex flex-col gap-4">
        <CatalogTabs
          section="localization"
          param="catalog"
          current={activeId}
          tabs={LOCALIZATION_CATALOGS.map((c) => ({
            id: c.id,
            label: c.label,
          }))}
        />
        <CatalogManager
          key={`${section}:${active.id}`}
          kind={active.id as "languages" | "states"}
          title={active.label}
          placeholder={active.placeholder}
          initial={items}
        />
      </div>
    );
  } else if (section === "master-data" && catalog === "insurers") {
    const insurers = await listInsuranceProviders(prisma, { seed: true });
    body = (
      <div className="flex flex-col gap-4">
        <CatalogTabs
          section="master-data"
          param="catalog"
          current="insurers"
          tabs={[
            ...MASTER_CATALOGS.map((c) => ({ id: c.id, label: c.label })),
            { id: "insurers", label: "Insurers and TPAs" },
          ]}
        />
        <InsurerManager key="master-data:insurers" initial={insurers} />
      </div>
    );
  } else if (section === "master-data") {
    const activeId =
      MASTER_CATALOGS.find((c) => c.id === catalog)?.id ?? "specialities";
    const active = MASTER_CATALOGS.find((c) => c.id === activeId)!;
    const items = await listCatalog(prisma, active.kind);
    body = (
      <div className="flex flex-col gap-4">
        <CatalogTabs
          section="master-data"
          param="catalog"
          current={activeId}
          tabs={[
            ...MASTER_CATALOGS.map((c) => ({ id: c.id, label: c.label })),
            { id: "insurers", label: "Insurers and TPAs" },
          ]}
        />
        <CatalogManager
          key={`${section}:${active.id}`}
          kind={
            active.id as
              | "specialities"
              | "qualifications"
              | "departments"
              | "councils"
          }
          title={active.label}
          placeholder={active.placeholder}
          initial={items}
        />
      </div>
    );
  } else if (section === "templates") {
    const activeTab = tab ?? "notifications";
    body = (
      <div className="flex flex-col gap-4">
        <CatalogTabs
          section="templates"
          param="tab"
          current={activeTab}
          tabs={[
            { id: "notifications", label: "Notification templates" },
            { id: "seo", label: "SEO pages" },
          ]}
        />
        {activeTab === "seo" ? (
          <SeoEmbed key="seo" />
        ) : (
          <TemplatesEmbed key="notifications" />
        )}
      </div>
    );
  } else if (section === "integrations") {
    const activeTab = tab ?? "sandbox";
    body = (
      <div className="flex flex-col gap-4">
        <CatalogTabs
          section="integrations"
          param="tab"
          current={activeTab}
          tabs={[
            { id: "sandbox", label: "Sandbox" },
            { id: "env", label: "Protected env" },
          ]}
        />
        {activeTab === "env" ? (
          <div className="uv-panel flex flex-col gap-2 p-5 text-sm">
            <p className="text-muted-foreground">
              These stay environment-only (read-only status).
            </p>
            <ul className="flex flex-col gap-1">
              {READONLY_ENV.map((key) => (
                <li key={key} className="flex justify-between gap-4">
                  <span className="font-mono text-xs">{key}</span>
                  <span className="text-muted-foreground">
                    {process.env[key]?.trim() ? "Set" : "Not set"}
                  </span>
                </li>
              ))}
            </ul>
            <Link
              href="/admin/jobs"
              className="mt-3 w-fit underline-offset-2 hover:underline"
            >
              Jobs health →
            </Link>
          </div>
        ) : (
          <SandboxManager key="sandbox" />
        )}
      </div>
    );
  }

  return <SettingsShell section={section}>{body}</SettingsShell>;
}

async function DltEmbed() {
  const rows = await listDltSmsTemplates(prisma);
  return (
    <DltManager
      initial={rows.map((r) => ({
        id: r.id,
        key: r.key,
        bodyText: r.bodyText,
        dltHeader: r.dltHeader,
        dltTemplateId: r.dltTemplateId,
        dltStatus: r.dltStatus,
        dltRejectionReason: r.dltRejectionReason,
      }))}
    />
  );
}

async function TemplatesEmbed() {
  const rows = await listNotificationTemplates(prisma);
  return <TemplateEditor initial={rows} />;
}

async function SeoEmbed() {
  const rows = await listSeoPages(prisma);
  return <SeoManager initial={rows} />;
}

export default function AdminSettingsPage({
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
