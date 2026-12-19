import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import { getArticleForEditor, listArticleFormOptions, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { ArticleEditor } from "@/components/community/article-editor";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/admin/articles/${encodeURIComponent(id)}`);
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const [article, options] = await Promise.all([
    getArticleForEditor(prisma, id).catch(() => null),
    listArticleFormOptions(prisma, { doctors: true }),
  ]);
  if (!article) notFound();
  return <ArticleEditor key={article.id} mode="editor" initial={article} options={options} />;
}

export default function EditAdminArticlePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Super Admin · Content"
        title="Edit article"
        actions={
          <Link href="/admin/articles" className="uv-btn-secondary h-9 gap-1.5 text-sm">
            <ArrowLeft className="size-4" aria-hidden />
            All articles
          </Link>
        }
      />
      <Suspense fallback={<div className="db-shimmer h-96 rounded-2xl" aria-hidden />}>
        <Content params={params} />
      </Suspense>
    </div>
  );
}
