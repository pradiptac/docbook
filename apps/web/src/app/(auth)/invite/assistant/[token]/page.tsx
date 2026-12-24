import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { CalendarClock, CalendarX2, HeartPulse, ListOrdered, Users, type LucideIcon } from "lucide-react";
import { prisma } from "@docbook/database";
import { ASSISTANT_PERMISSION_LABEL, previewDoctorAssistantInvitation, type AssistantPermission } from "@docbook/business-logic";
import { getCurrentUserContext } from "@/lib/session";
import { AuthShell } from "../../../auth-shell";
import { AcceptInvite } from "./accept";

export const metadata: Metadata = { title: "Assistant invitation", robots: { index: false, follow: false } };

const LOOK: Record<AssistantPermission, { icon: LucideIcon; tone: string }> = {
  queue: { icon: ListOrdered, tone: "bg-hue-teal-soft text-hue-teal" },
  booking: { icon: CalendarClock, tone: "bg-hue-lavender-soft text-hue-lavender" },
  schedule: { icon: CalendarX2, tone: "bg-hue-amber-soft text-hue-amber" },
  patients: { icon: Users, tone: "bg-hue-sky-soft text-hue-sky" },
  intake: { icon: HeartPulse, tone: "bg-hue-peach-soft text-hue-peach" },
};

async function Content({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = /^[a-f0-9]{48}$/.test(token) ? await previewDoctorAssistantInvitation(prisma, token) : null;
  if (!invite || invite.status !== "PENDING") {
    const why =
      invite?.status === "ACCEPTED"
        ? "This invitation has already been accepted."
        : invite?.status === "EXPIRED"
          ? "This invitation has expired. Ask the doctor to send a new one."
          : "This invitation link is not valid any more. Ask the doctor to send a new one.";
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{why}</p>
        <Link href="/login" className="uv-btn-secondary h-11">
          Go to sign in
        </Link>
      </div>
    );
  }

  const here = `/invite/assistant/${token}`;
  const ctx = await getCurrentUserContext();
  const signedInEmail = ctx?.me.user.email.toLowerCase() ?? null;

  return (
    <div className="flex flex-col gap-5">
      <p className="text-sm">
        <span className="font-semibold">{invite.doctorName}</span> invited{" "}
        <span className="font-semibold">{invite.email}</span> to help run their practice. You will be able to:
      </p>
      <ul className="flex flex-col gap-2">
        {invite.permissions.map((p) => {
          const look = LOOK[p];
          const Icon = look.icon;
          return (
            <li key={p} className="flex items-start gap-3">
              <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-lg ${look.tone}`}>
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="text-sm">
                <span className="block font-medium">{ASSISTANT_PERMISSION_LABEL[p].label}</span>
                <span className="block text-xs text-muted-foreground">{ASSISTANT_PERMISSION_LABEL[p].hint}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
        Assistants never see the doctor&apos;s clinical notes or prescriptions.
      </p>

      {signedInEmail === invite.email.toLowerCase() ? (
        <AcceptInvite token={token} doctorName={invite.doctorName} />
      ) : signedInEmail ? (
        <div className="flex flex-col gap-3">
          <p className="rounded-lg bg-hue-amber-soft px-3 py-2 text-sm text-foreground">
            You are signed in as {ctx!.me.user.email}. Sign in with {invite.email} to accept.
          </p>
          <Link href={`/login?next=${encodeURIComponent(here)}`} className="uv-btn-primary h-11">
            Sign in with {invite.email}
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <Link
            href={`/register?next=${encodeURIComponent(here)}`}
            className="uv-btn-primary h-11"
          >
            Create my account
          </Link>
          <Link href={`/login?next=${encodeURIComponent(here)}`} className="uv-btn-secondary h-11">
            I already have an account
          </Link>
        </div>
      )}
    </div>
  );
}

export default function AssistantInvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <AuthShell title="Join as an assistant" support="Accept to work on this doctor's queue and bookings from your own account.">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
        <Content params={params} />
      </Suspense>
    </AuthShell>
  );
}
