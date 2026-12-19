import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import { getMyArticle, listArticleFormOptions, listMyArticles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { ArticleEditor } from "@/components/community/article-editor";
import { getTranslator } from "@/lib/i18n/server-t";

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/doctor/articles/${encodeURIComponent(id)}`);
  const [mine, article, options] = await Promise.all([
    listMyArticles(prisma, ctx.me.user.id).catch(() => null),
    getMyArticle(prisma, ctx.me.user.id, id).catch(() => null),
    listArticleFormOptions(prisma),
  ]);
  if (!mine) redirect("/register/doctor");
  if (!article) notFound();
  return <ArticleEditor key={article.id} mode="doctor" initial={article} options={options} verified={mine.verified} />;
}

export default async function EditDoctorArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { t } = await getTranslator();
  return (
    <>
      <PageHeader
        title={t("articles.dEditTitle")}
        actions={
          <Link href="/doctor/articles" className="uv-btn-secondary h-9 gap-1.5 rounded-lg px-3 text-sm">
            <ArrowLeft className="size-4" aria-hidden />
            {t("articles.back")}
          </Link>
        }
      />
      <Suspense fallback={<div className="db-shimmer h-96 rounded-2xl" aria-hidden />}>
        <Content params={params} />
      </Suspense>
    </>
  );
}
