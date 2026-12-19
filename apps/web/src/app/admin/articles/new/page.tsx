import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import { listArticleFormOptions, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { ArticleEditor } from "@/components/community/article-editor";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/articles/new");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const options = await listArticleFormOptions(prisma, { doctors: true });
  return <ArticleEditor mode="editor" initial={null} options={options} />;
}

export default function NewAdminArticlePage() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Super Admin · Content"
        title="New article"
        description="Write as the editorial team or on behalf of a doctor. Add a verified doctor as medical reviewer before publishing."
        actions={
          <Link href="/admin/articles" className="uv-btn-secondary h-9 gap-1.5 text-sm">
            <ArrowLeft className="size-4" aria-hidden />
            All articles
          </Link>
        }
      />
      <Suspense fallback={<div className="db-shimmer h-96 rounded-2xl" aria-hidden />}>
        <Content />
      </Suspense>
    </div>
  );
}
