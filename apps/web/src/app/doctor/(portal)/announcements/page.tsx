import { Suspense } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@docbook/database";
import { announcementOverview } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { PageHeader } from "@/components/ui/page-header";
import { AnnouncementComposer } from "@/components/engagement/announcement-composer";

async function Content({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  const tag = (await searchParams).tag?.slice(0, 40) ?? null;
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect("/login?next=/doctor/announcements");
  const data = await announcementOverview(prisma, ctx.me.user.id, "doctor", undefined, 500).catch(() => null);
  if (!data) redirect("/register/doctor");
  return <AnnouncementComposer scope="doctor" data={data} initialAudience={tag ? `tag:${tag}` : undefined} />;
}

export default function DoctorAnnouncementsPage({ searchParams }: { searchParams: Promise<{ tag?: string }> }) {
  return (
    <>
      <PageHeader title="Announcements" description="Tell your past patients about camps, new timings or holidays." />
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-muted" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
