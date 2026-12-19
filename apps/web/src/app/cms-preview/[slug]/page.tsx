import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@docbook/database";
import {
  CITY_TEMPLATE_SLUG,
  CLINIC_TEMPLATE_SLUG,
  DOCTOR_TEMPLATE_SLUG,
  fillTemplateVars,
  getBuilderPage,
  requireRoles,
  verifyPreviewToken,
} from "@docbook/business-logic";
import { resolveLocale } from "@docbook/i18n";
import { LocaleProvider } from "@/components/i18n/locale-provider";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooterServer } from "@/components/marketing/site-footer-server";
import { CmsPageRenderer } from "@/components/cms/page-renderer";
import { PreviewBridge } from "@/components/cms/preview-bridge";
import { getCurrentUserContext } from "@/lib/session";

export const metadata: Metadata = {
  title: "Preview",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** Draft preview: for admins (and the builder iframe) or anyone with a valid share link. */
export default async function CmsPreviewPage({ params, searchParams }: Props) {
  await connection();
  const { slug } = await params;
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const secret = process.env.BETTER_AUTH_SECRET ?? "";
  const viaToken = Boolean(token && secret && verifyPreviewToken(slug, token, secret));
  if (!viaToken) {
    const ctx = await getCurrentUserContext();
    if (!ctx) redirect(`/login?next=${encodeURIComponent(`/cms-preview/${slug}`)}`);
    try {
      requireRoles(ctx.roles, ["SUPER_ADMIN"]);
    } catch {
      notFound();
    }
  }

  let state;
  try {
    state = await getBuilderPage(prisma, slug);
  } catch {
    notFound();
  }
  const embed = sp.embed === "1" && !viaToken;
  const locale = typeof sp.locale === "string" ? resolveLocale(sp.locale) : null;

  // Template pages preview with sample values.
  const samples: Record<string, Record<string, string>> = {
    [CITY_TEMPLATE_SLUG]: { city: "Pune", speciality: "Dermatology", citySlug: "pune", specialitySlug: "dermatology" },
    [DOCTOR_TEMPLATE_SLUG]: { doctor: "Dr. Asha Rao", city: "Pune", speciality: "Dermatology" },
    [CLINIC_TEMPLATE_SLUG]: { clinic: "Sunrise Family Clinic", city: "Pune" },
  };
  const sample = samples[slug];
  const page = (
    <CmsPageRenderer
      doc={sample ? fillTemplateVars(state.draft, sample) : state.draft}
      preview={embed}
      variant={sp.variant === "b" ? "b" : "a"}
      slug={slug}
      vars={sample}
      before={
        <>
          {!embed ? (
            <div className="sticky top-0 z-50 flex items-center justify-center gap-2 bg-[#0f2e2c] px-4 py-2 text-center text-[13px] text-white">
              <span className="inline-block size-2 rounded-full bg-amber-300" aria-hidden />
              Preview of unpublished changes to “{state.page.title}”. Visitors don’t see this yet.
            </div>
          ) : null}
          <div className={embed ? "pointer-events-none" : undefined}>
            <SiteHeader />
          </div>
        </>
      }
      after={<SiteFooterServer />}
    />
  );

  return (
    <>
      {embed ? <PreviewBridge /> : null}
      {locale ? (
        <LocaleProvider initialLocale={locale} persistInitial={false}>
          {page}
        </LocaleProvider>
      ) : (
        page
      )}
    </>
  );
}
