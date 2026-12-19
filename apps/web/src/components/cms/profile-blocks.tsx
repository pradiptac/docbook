import { Suspense } from "react";
import { prisma } from "@docbook/database";
import { fillTemplateVars, getPublishedBuilderDoc } from "@docbook/business-logic";
import { CmsPageRenderer } from "./page-renderer";

async function Blocks({ templateSlug, vars }: { templateSlug: string; vars: Record<string, string> }) {
  const live = await getPublishedBuilderDoc(prisma, templateSlug).catch(() => null);
  if (!live || !live.doc.sections.length) return null;
  return (
    <div className="mt-10 overflow-hidden rounded-3xl ring-1 ring-black/5">
      <CmsPageRenderer doc={fillTemplateVars(live.doc, vars)} slug={templateSlug} vars={vars} embedded />
    </div>
  );
}

/** Sections designed once in the page builder and shown on every doctor or clinic profile. */
export function ProfileBlocks(props: { templateSlug: string; vars: Record<string, string> }) {
  return (
    <Suspense fallback={null}>
      <Blocks {...props} />
    </Suspense>
  );
}
