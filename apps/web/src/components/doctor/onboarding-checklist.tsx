import Link from "next/link";
import { CheckCircle2, Circle, ChevronRight } from "lucide-react";

export type ChecklistDoctor = {
  displayName: string | null;
  registrationNumber: string | null;
  registrationCouncil: string | null;
  consultationFeePaise: number | null;
  weeklyAvailability: unknown;
  verificationStatus: string;
  rejectionReason: string | null;
  specialities: unknown[];
  locations: unknown[];
  documents: unknown[];
};

type Item = { id: string; label: string; hint: string; done: boolean };

export function onboardingItems(doctor: ChecklistDoctor): Item[] {
  const hasSchedule =
    Array.isArray(doctor.weeklyAvailability) &&
    doctor.weeklyAvailability.length > 0;
  return [
    {
      id: "professional",
      label: "Professional details",
      hint: "Name and medical registration",
      done: Boolean(
        doctor.displayName?.trim() &&
          doctor.registrationNumber?.trim() &&
          doctor.registrationCouncil?.trim(),
      ),
    },
    {
      id: "speciality",
      label: "Speciality",
      hint: "How patients find you in search",
      done: doctor.specialities.length > 0,
    },
    {
      id: "location",
      label: "Practice location",
      hint: "Where patients visit you",
      done: doctor.locations.length > 0,
    },
    {
      id: "fee",
      label: "Consultation fee",
      hint: "Set ₹0 for free consultations",
      done: doctor.consultationFeePaise != null,
    },
    {
      id: "schedule",
      label: "Weekly hours",
      hint: "Opens bookable slots",
      done: hasSchedule,
    },
    {
      id: "documents",
      label: "Verification documents",
      hint: "Registration certificate or ID",
      done: doctor.documents.length > 0,
    },
    {
      id: "submitted",
      label: "Submit for review",
      hint: "An admin verifies your profile",
      done: doctor.verificationStatus !== "DRAFT",
    },
  ];
}

/** Whether the dashboard should show the checklist at all. */
export function needsOnboardingChecklist(doctor: ChecklistDoctor): boolean {
  if (doctor.verificationStatus === "REJECTED") return true;
  if (doctor.verificationStatus === "SUSPENDED") return false;
  return onboardingItems(doctor).some((item) => !item.done);
}

function ProgressRing({ value }: { value: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 56 56" className="size-14 shrink-0 -rotate-90" aria-hidden>
      <circle cx="28" cy="28" r={r} fill="none" strokeWidth="6" className="stroke-foreground/10" />
      <circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - value)}
        className="stroke-brand transition-[stroke-dashoffset] duration-700"
      />
    </svg>
  );
}

export function OnboardingChecklist({
  doctor,
  editHref = "/register/doctor",
}: {
  doctor: ChecklistDoctor;
  editHref?: string;
}) {
  const items = onboardingItems(doctor);
  const done = items.filter((i) => i.done).length;
  const pct = Math.round((done / items.length) * 100);
  const awaiting =
    doctor.verificationStatus === "PENDING" ||
    doctor.verificationStatus === "UNDER_REVIEW";

  return (
    <section
      aria-labelledby="onboarding-checklist-title"
      className="uv-panel flex flex-col gap-4 p-4 sm:p-5"
    >
      <div className="flex items-center gap-4">
        <div className="relative">
          <ProgressRing value={done / items.length} />
          <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold tabular-nums">
            {pct}%
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="onboarding-checklist-title" className="text-base font-semibold">
            {doctor.verificationStatus === "REJECTED"
              ? "Update your profile and resubmit"
              : awaiting
                ? "Profile submitted — awaiting verification"
                : "Finish setting up your profile"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {done} of {items.length} steps done.{" "}
            {awaiting
              ? "You'll appear in search once an admin approves you."
              : "Patients can book you once you're verified."}
          </p>
          {doctor.verificationStatus === "REJECTED" && doctor.rejectionReason ? (
            <p className="mt-1 text-sm text-destructive">
              Reason: {doctor.rejectionReason}
            </p>
          ) : null}
        </div>
        <Link href={editHref} className="uv-btn-primary hidden h-10 sm:inline-flex">
          Continue setup
        </Link>
      </div>
      <ol className="grid gap-1 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              href={editHref}
              className="group flex items-center gap-3 rounded-[10px] px-2 py-2 hover:bg-foreground/[.04]"
            >
              {item.done ? (
                <CheckCircle2 className="size-5 shrink-0 text-emerald-600" aria-hidden />
              ) : (
                <Circle className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              )}
              <span className="min-w-0 flex-1">
                <span
                  className={
                    item.done
                      ? "block text-sm text-muted-foreground line-through decoration-foreground/20"
                      : "block text-sm font-medium"
                  }
                >
                  {item.label}
                  <span className="sr-only">{item.done ? " (done)" : " (to do)"}</span>
                </span>
                {!item.done ? (
                  <span className="block text-xs text-muted-foreground">{item.hint}</span>
                ) : null}
              </span>
              {!item.done ? (
                <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
              ) : null}
            </Link>
          </li>
        ))}
      </ol>
      <Link href={editHref} className="uv-btn-primary h-11 sm:hidden">
        Continue setup
      </Link>
    </section>
  );
}
