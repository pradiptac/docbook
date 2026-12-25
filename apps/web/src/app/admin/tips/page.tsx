import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { adminTipLibrary, requireRoles } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { TipLibraryManager } from "./tip-library-manager";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/admin/tips");
  try {
    requireRoles(ctx.roles, ["SUPER_ADMIN"]);
  } catch {
    redirect("/forbidden?reason=admin");
  }
  const data = await adminTipLibrary(prisma);
  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Super Admin · Engagement</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Tips &amp; quizzes
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Patients see one tip a day on Home, matched to their age, life stage,
          care programmes and the month, and one true-or-false quiz a week that
          earns care points. Write the Hindi version too where you can; other
          languages show the English text.
        </p>
      </div>
      <section className="uv-fade-up-delay mt-6">
        <TipLibraryManager initial={data} />
      </section>
    </>
  );
}

export default function AdminTipsPage() {
  return (
    <Suspense
      fallback={<div className="h-48 animate-pulse rounded-2xl bg-muted" />}
    >
      <Content />
    </Suspense>
  );
}
