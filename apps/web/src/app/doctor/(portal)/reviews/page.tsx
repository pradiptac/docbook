import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { listOwnReviews } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { ReviewsInbox } from "@/components/engagement/reviews-inbox";

async function Content() {
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/reviews");
  const data = await listOwnReviews(prisma, ctx.me.user.id, "doctor", 1000).catch(() => null);
  if (!data) redirect("/register/doctor");
  return <ReviewsInbox {...data} />;
}

export default function DoctorReviewsPage() {
  return (
    <>
      <PageHeader
        title="Reviews"
        description="Thank patients and answer concerns. Replies show publicly under each review."
      />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content />
      </Suspense>
    </>
  );
}
