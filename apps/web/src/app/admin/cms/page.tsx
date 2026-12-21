import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import {
  ensureTemplatePages,
  getFrontpageCms,
  listCmsLeads,
  listCmsPages,
  listLandingTemplates,
  listSettingsByCategory,
  requireRoles,
  SETTINGS_DEFS,
} from "@docbook/business-logic";
import { SettingsForm } from "../settings/settings-form";
import { getCurrentUserContext } from "@/lib/session";
import { CmsSubTabs, CmsTabs } from "./cms-tabs";
import { FrontpageCmsEditor } from "./frontpage-cms-editor";
import { GeneralPagesManager } from "./general-pages-manager";
import { LandingTemplatesManager } from "./landing-templates-manager";
import { BuilderPages } from "./builder-pages";
import { LeadsManager } from "./leads-manager";
import { MediaLibrary } from "@/components/cms/media-library";

const CATEGORIES = [
  { id: "builder", label: "Page builder" },
  { id: "landing", label: "Landing" },
  { id: "home", label: "Home" },
  { id: "join", label: "Join pages" },
  { id: "general", label: "General" },
  { id: "media", label: "Media" },
  { id: "leads", label: "Leads" },
] as const;

type CategoryId = (typeof CATEGORIES)[number]["id"];

function parseCategory(raw: string | string[] | undefined): CategoryId {
  const v = typeof raw === "string" ? raw : "builder";
  return CATEGORIES.find((c) => c.id === v)?.id ?? "builder";
}

function usageCount(
  targetType: "DOCTOR" | "CLINIC" | "HOME" | "GENERAL",
  counts: { doctors: number; clinics: number; cmsPages: number },
): number {
  if (targetType === "DOCTOR") return counts.doctors;
  if (targetType === "CLINIC") return counts.clinics;
  return counts.cmsPages;
}

async function Content({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/cms");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }

  const sp = await searchParams;
  const category = parseCategory(sp.category);
  const tab =
    typeof sp.tab === "string"
      ? sp.tab
      : category === "landing"
        ? "doctor"
        : category === "home"
          ? "content"
          : "pages";

  let body: React.ReactNode = null;

  if (category === "builder") {
    await getFrontpageCms(prisma); // make sure the home page exists
    await ensureTemplatePages(prisma); // and the reusable template pages
    const pages = await listCmsPages(prisma);
    body = (
      <BuilderPages
        pages={pages
          .map((p) => ({
            slug: p.slug,
            title: p.title,
            category: p.category,
            status: p.status,
            version: p.version,
            isPublished: p.publishedData != null,
            usesBuilder: Boolean((p.draftData as { builder?: unknown } | null)?.builder),
            updatedAt: p.updatedAt.toISOString(),
            scheduledAt: p.scheduledAt ? p.scheduledAt.toISOString() : null,
          }))
          .sort((a, b) => {
            const rank = (c: string) => (c === "home" ? 0 : c === "template" ? 1 : 2);
            return rank(a.category) - rank(b.category) || b.updatedAt.localeCompare(a.updatedAt);
          })}
      />
    );
  } else if (category === "media") {
    body = (
      <div className="rounded-2xl border border-border bg-card p-4">
        <MediaLibrary className="h-[min(720px,75vh)]" />
      </div>
    );
  } else if (category === "leads") {
    const status = typeof sp.status === "string" && ["new", "contacted", "closed"].includes(sp.status) ? sp.status : null;
    const leads = await listCmsLeads(prisma, { status, take: 200 });
    body = (
      <LeadsManager
        key={status ?? "all"}
        filter={status}
        initial={leads.map((l) => ({ ...l, createdAt: l.createdAt.toISOString() }))}
      />
    );
  } else if (category === "landing") {
    const landingTab = tab === "clinic" ? "clinic" : "doctor";
    const targetType = landingTab === "clinic" ? "CLINIC" : "DOCTOR";
    const templates = await listLandingTemplates(prisma, targetType);
    body = (
      <div className="flex flex-col gap-4">
        <CmsSubTabs
          category="landing"
          current={landingTab}
          tabs={[
            { id: "doctor", label: "Doctor templates" },
            { id: "clinic", label: "Clinic templates" },
          ]}
        />
        <LandingTemplatesManager
          targetType={targetType}
          templates={templates.map((t) => ({
            id: t.id,
            key: t.key,
            name: t.name,
            description: t.description,
            isEnabled: t.isEnabled,
            isDefault: t.isDefault,
            sortOrder: t.sortOrder,
            targetType: t.targetType,
            usageCount: usageCount(t.targetType, t._count),
          }))}
        />
      </div>
    );
  } else if (category === "join") {
    const joinTab = tab === "clinic" ? "clinic" : "doctor";
    const cat = joinTab === "clinic" ? "join_clinic" : "join_doctor";
    body = (
      <div className="flex flex-col gap-4">
        <CmsSubTabs
          category="join"
          current={joinTab}
          tabs={[
            { id: "doctor", label: "For doctors page" },
            { id: "clinic", label: "For clinics page" },
          ]}
        />
        <p className="max-w-2xl text-sm text-muted-foreground">
          The top of{" "}
          <a href={joinTab === "clinic" ? "/for-clinics" : "/for-doctors"} target="_blank" rel="noreferrer" className="font-medium text-foreground underline underline-offset-4">
            {joinTab === "clinic" ? "/for-clinics" : "/for-doctors"}
          </a>
          . Leave a field empty to keep the built-in text shown in grey.
        </p>
        <SettingsForm
          key={cat}
          category={cat}
          saveLabel={joinTab === "clinic" ? "Save clinic page" : "Save doctor page"}
          initial={await listSettingsByCategory(prisma, cat, [...SETTINGS_DEFS[cat]])}
        />
      </div>
    );
  } else if (category === "home") {
    const homeTab = tab === "templates" ? "templates" : "content";
    const templates = await listLandingTemplates(prisma, "HOME");
    const frontpage =
      homeTab === "content" ? await getFrontpageCms(prisma) : null;
    body = (
      <div className="flex flex-col gap-4">
        <CmsSubTabs
          category="home"
          current={homeTab}
          tabs={[
            { id: "content", label: "Homepage CMS" },
            { id: "templates", label: "Home templates" },
          ]}
        />
        {homeTab === "content" ? (
          <Link
            href="/cms-builder/frontpage"
            className="flex items-center justify-between gap-3 rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-ink ring-1 ring-brand/20 hover:bg-teal-100/70"
          >
            <span>
              <strong>New:</strong> design the home page visually with sections, live preview and scheduling.
              The classic editor below only edits the old text block.
            </span>
            <span className="shrink-0 font-semibold">Open page builder →</span>
          </Link>
        ) : null}
        {homeTab === "content" && frontpage ? (
          <FrontpageCmsEditor
            initialDraft={(frontpage.draftData as never) ?? {}}
            initialBodyHtml={frontpage.bodyHtml}
            initialTemplateId={frontpage.landingTemplateId}
            initialSeoTitle={frontpage.seoTitle}
            initialSeoDescription={frontpage.seoDescription}
            initialOgImageUrl={frontpage.ogImageUrl}
            templates={templates
              .filter((t) => t.isEnabled)
              .map((t) => ({
                id: t.id,
                key: t.key,
                name: t.name,
                isDefault: t.isDefault,
              }))}
            status={frontpage.status}
            version={frontpage.version}
            publishedAt={frontpage.publishedAt}
          />
        ) : (
          <LandingTemplatesManager
            targetType="HOME"
            templates={templates.map((t) => ({
              id: t.id,
              key: t.key,
              name: t.name,
              description: t.description,
              isEnabled: t.isEnabled,
              isDefault: t.isDefault,
              sortOrder: t.sortOrder,
              targetType: t.targetType,
              usageCount: usageCount(t.targetType, t._count),
            }))}
          />
        )}
      </div>
    );
  } else {
    const generalTab = tab === "templates" ? "templates" : tab === "site" ? "site" : "pages";
    const templates = await listLandingTemplates(prisma, "GENERAL");
    const pages =
      generalTab === "pages" ? await listCmsPages(prisma, "general") : [];
    body = (
      <div className="flex flex-col gap-4">
        <CmsSubTabs
          category="general"
          current={generalTab}
          tabs={[
            { id: "pages", label: "Pages" },
            { id: "templates", label: "General templates" },
            { id: "site", label: "Site options" },
          ]}
        />
        {generalTab === "site" ? (
          <SettingsForm
            key="site"
            category="site"
            initial={await listSettingsByCategory(prisma, "site", [...SETTINGS_DEFS.site])}
          />
        ) : null}
        {generalTab === "pages" ? (
          <GeneralPagesManager
            pages={pages.map((p) => ({
              id: p.id,
              slug: p.slug,
              title: p.title,
              category: p.category,
              status: p.status,
              version: p.version,
              bodyHtml: p.bodyHtml,
              landingTemplateId: p.landingTemplateId,
              seoTitle: p.seoTitle,
              seoDescription: p.seoDescription,
              ogImageUrl: p.ogImageUrl,
              publishedAt: p.publishedAt,
              draftData: p.draftData,
            }))}
            templates={templates
              .filter((t) => t.isEnabled)
              .map((t) => ({
                id: t.id,
                key: t.key,
                name: t.name,
                isDefault: t.isDefault,
              }))}
          />
        ) : generalTab === "templates" ? (
          <LandingTemplatesManager
            targetType="GENERAL"
            templates={templates.map((t) => ({
              id: t.id,
              key: t.key,
              name: t.name,
              description: t.description,
              isEnabled: t.isEnabled,
              isDefault: t.isDefault,
              sortOrder: t.sortOrder,
              targetType: t.targetType,
              usageCount: usageCount(t.targetType, t._count),
            }))}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div className="uv-fade-up flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="uv-label">Super Admin</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          CMS Pages
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Landing, home, and general page templates plus rich content editing.
        </p>
      </div>

      <CmsTabs current={category} tabs={[...CATEGORIES]} />
      {body}
    </div>
  );
}

export default function AdminCmsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="uv-fade-up p-6 text-sm text-muted-foreground">
          Loading CMS…
        </div>
      }
    >
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
