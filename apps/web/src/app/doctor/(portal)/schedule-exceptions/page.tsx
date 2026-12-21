import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@docbook/database";
import { listScheduleExceptions } from "@docbook/business-logic";
import { requireActingDoctorPage } from "@/lib/acting-doctor";
import { ExceptionsClient } from "./exceptions-client";

async function Content() {
  const acting = await requireActingDoctorPage("/doctor/schedule-exceptions", "schedule");
  const exceptions = await listScheduleExceptions(prisma, acting.doctorUserId);

  return (
    <>
      <div className="uv-fade-up flex flex-col gap-2">
        <p className="uv-label">Doctor</p>
        <h1 className="font-heading text-4xl font-semibold tracking-tight">
          Schedule exceptions
        </h1>
        <p className="text-muted-foreground">
          Block holidays or leave so patients cannot book those days.
        </p>
      </div>
      <Link
        href="/doctor"
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Back to doctor dashboard
      </Link>
      <div className="uv-fade-up-delay uv-panel p-6">
        <ExceptionsClient initialExceptions={exceptions} />
      </div>
    </>
  );
}

export default function DoctorScheduleExceptionsPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <Content />
      </Suspense>
  );
}
