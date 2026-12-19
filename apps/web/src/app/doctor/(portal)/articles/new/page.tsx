import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@docbook/database";
import { listArticleFormOptions, listMyArticles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { ArticleEditor } from "@/components/community/article-editor";
import { getTranslator } from "@/lib/i18n/server-t";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/articles/new");
  const [mine, options] = await Promise.all([listMyArticles(prisma, ctx.me.user.id).catch(() => null), listArticleFormOptions(prisma)]);
  if (!mine) redirect("/register/doctor");
  return <ArticleEditor mode="doctor" initial={null} options={options} verified={mine.verified} />;
}

export default async function NewDoctorArticlePage() {
  const { t } = await getTranslator();
  return (
    <>
      <PageHeader
        title={t("articles.dNew")}
        description={t("articles.dNewIntro")}
        actions={
          <Link href="/doctor/articles" className="uv-btn-secondary h-9 gap-1.5 rounded-lg px-3 text-sm">
            <ArrowLeft className="size-4" aria-hidden />
            {t("articles.back")}
          </Link>
        }
      />
      <Suspense fallback={<div className="db-shimmer h-96 rounded-2xl" aria-hidden />}>
        <Content />
      </Suspense>
    </>
  );
}
