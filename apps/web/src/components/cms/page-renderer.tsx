import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { pickVariant } from "@docbook/business-logic";
import { isSectionLive, type PageDoc, type Section } from "@docbook/business-logic/page-builder";
import { loadPlatformBranding } from "@/lib/platform-branding";
import { getCurrentUserContext } from "@/lib/session";
import { cn } from "@/lib/utils";
import { SECTION_RENDERERS } from "./sections";
import { CmsTracker } from "./cms-tracker";
import type { RenderCtx } from "./section-shell";

function plain(v: unknown): string {
  if (!v || typeof v !== "object") return "";
  const o = v as Record<string, unknown>;
  return typeof o.en === "string" ? o.en.replace(/\*+/g, "").trim() : "";
}

/** FAQPage structured data for FAQ sections that ask for it (English copy). */
function faqJsonLd(sections: Section[], extra: Array<{ question: string; answer: string }> = []) {
  const fromSections = sections
    .filter((s) => s.type === "faq" && s.props.schema !== false)
    .flatMap((s) => (Array.isArray(s.props.items) ? (s.props.items as Array<Record<string, unknown>>) : []))
    .map((it) => ({ q: plain(it.q), a: plain(it.a) }))
    .filter((x) => x.q && x.a);
  // Admin → Settings → SEO FAQ joins the page's own FAQ in one FAQPage.
  const seen = new Set(fromSections.map((x) => x.q.toLowerCase()));
  const qa = [...fromSections, ...extra.map((f) => ({ q: f.question, a: f.answer })).filter((x) => !seen.has(x.q.toLowerCase()))];
  if (!qa.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: qa.slice(0, 50).map((x) => ({
      "@type": "Question",
      name: x.q,
      acceptedAnswer: { "@type": "Answer", text: x.a },
    })),
  };
}

/**
 * Draws a page-builder document. In preview every section is drawn (hidden
 * or out-of-schedule ones are dimmed) and carries data-section-id so the
 * builder can select it.
 */
export async function CmsPageRenderer({
  doc,
  preview = false,
  slug,
  vars,
  variant: forcedVariant,
  embedded = false,
  before,
  after,
  extraFaq,
}: {
  doc: PageDoc;
  preview?: boolean;
  slug?: string;
  vars?: RenderCtx["vars"];
  /** Preview only: which A/B variant to draw. */
  variant?: "a" | "b";
  /** Drawn inside another page (profile blocks): no <main>, no full height. */
  embedded?: boolean;
  /** More FAQ entries for the page's FAQPage markup (the home page's SEO FAQ). */
  extraFaq?: Array<{ question: string; answer: string }>;
  /** Rendered inside the themed wrapper before the sections (e.g. the header). */
  before?: ReactNode;
  /** Rendered after the sections (e.g. the footer). */
  after?: ReactNode;
}) {
  const branding = await loadPlatformBranding();
  const brand = branding.platformName?.trim() || "Docbook";
  const now = new Date();

  // A/B test: visitors keep their variant via a cookie; preview picks explicitly.
  const exp = doc.experiment;
  const testing = !preview && Boolean(slug && exp?.enabled && exp.variantB.length);
  let variant: "a" | "b" = "a";
  if (preview) variant = forcedVariant === "b" && exp ? "b" : "a";
  else if (testing && slug && exp) {
    const jar = await cookies();
    variant = pickVariant(jar.get(`cms_ab_${slug}`)?.value, exp.split);
  }
  const sections = variant === "b" && exp ? exp.variantB : doc.sections;

  let signedIn: boolean | null = null;
  if (!preview && sections.some((s) => s.visibility.audience !== "all")) {
    try {
      signedIn = Boolean(await getCurrentUserContext());
    } catch {
      signedIn = false;
    }
  }

  const inactive = new Set<string>();
  const shown = sections.filter((s) => {
    const live = isSectionLive(s, now);
    if (!live) inactive.add(s.id);
    if (preview) return true;
    if (!live) return false;
    if (s.visibility.audience === "guests" && signedIn) return false;
    if (s.visibility.audience === "signedIn" && !signedIn) return false;
    return true;
  });

  const Main = embedded ? "div" : "main";
  const ctx: RenderCtx = { brand, preview, inactive, slug, vars };
  const faq = preview ? null : faqJsonLd(shown.filter((s) => !inactive.has(s.id)), extraFaq);

  return (
    <div
      className={cn("cms-page relative flex flex-col", !embedded && "min-h-full flex-1", preview && "cms-preview")}
      data-canvas={doc.theme.canvas}
      data-accent={doc.theme.accent}
      data-radius={doc.theme.radius}
    >
      {before}
      {faq ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faq).replace(/</g, "\\u003c") }} />
      ) : null}
      {!preview && slug ? <CmsTracker slug={slug} variant={variant} remember={testing} /> : null}
      <Main className="flex flex-1 flex-col">
        {shown.map((s) => {
          const Render = SECTION_RENDERERS[s.type];
          if (!Render) return null;
          return <Render key={s.id} s={s} ctx={ctx} />;
        })}
        {preview && shown.length === 0 ? (
          <div className="mx-auto my-24 max-w-md rounded-2xl border border-dashed border-black/15 bg-white/70 p-10 text-center text-sm text-neutral-600">
            This page has no sections yet. Add one from the left panel.
          </div>
        ) : null}
      </Main>
      {after}
    </div>
  );
}
