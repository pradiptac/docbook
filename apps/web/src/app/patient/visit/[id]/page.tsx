import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Award, CalendarCheck2, CalendarClock,
  CalendarPlus, ClipboardCheck, FileText, MapPin, Pill, Star } from "lucide-react";
import { prisma } from "@docbook/database";
import { currentVerifyCodes, listVisitCertificates, plainVisitSummary, visitSummary } from "@docbook/business-logic";
import { ShareRxButton } from "@/components/prescriptions/share-rx-button";
import { rxVerifyUrl } from "@/lib/rx-pdf";
import { getCurrentUserContext } from "@/lib/session";
import { getTranslator } from "@/lib/i18n/server-t";
import { patientRxInstruction } from "@docbook/validation";
import { patientRxLocale } from "@/lib/rx-language";
import { RxLanguagePicker } from "@/components/prescriptions/rx-language-picker";
import { fmtDateTime } from "@/lib/status";
import { PatientPage as PageShell } from "@/components/layout/patient-page";
import { RemindMeButton } from "@/components/engagement/remind-me-button";
import { FeelingCheck } from "@/components/engagement/feeling-check";
import { ThankYouCard } from "@/components/thanks/thank-you-card";
import { VisitMessages } from "@/components/engagement/visit-messages";
import { formatDate, formatDateKey } from "@/lib/format-ist";
import { alreadyHaveAtHome, type AlreadyHave } from "@docbook/business-logic";
import { Archive } from "lucide-react";
import { PlainSummaryCard } from "@/components/engagement/plain-summary-card";
import { VisitQuestions } from "@/components/engagement/visit-questions";
import { HandoutList } from "@/components/handouts/handout-list";
import { ReadAloud } from "@/components/accessibility/read-aloud";
import { listPatientHandouts, patientVisitVoice } from "@docbook/business-logic";
import { VoiceMessageCard } from "@/components/handouts/voice-message-card";
import { VisitStatusBadge } from "@/components/visits/visit-status-badge";
import { visitIsOver } from "@/lib/visit-time";
import { QueuePosition } from "@/components/engagement/queue-position";
import { todayIstDateString } from "@docbook/business-logic";

const VITAL_LABELS: Record<string, string> = {
  bp: "BP",
  pulse: "Pulse",
  temp: "Temp",
  spo2: "SpO2",
  weight: "Weight",
  sugar: "Sugar",
};

/** Plan E3: the prescribed medicine is already in the home cabinet. */
function AtHomeHint({ home }: { home: AlreadyHave }) {
  const expired = home.status === "expired";
  const until = home.usableUntil ? formatDateKey(home.usableUntil) : null;
  return (
    <span className={`inline-flex w-full items-start gap-1.5 text-xs font-medium ${expired ? "text-hue-rose" : "text-hue-lavender"}`}>
      <Archive className="mt-px size-3.5 shrink-0" aria-hidden />
      {expired
        ? `The ${home.name} at home expired on ${until}. Buy fresh and throw the old one away.`
        : `You may already have this at home: ${home.name}${home.quantity ? ` (${home.quantity})` : ""}${
            until ? `, use by ${until}` : ""
          }. Check before buying.`}
    </span>
  );
}

function fmtDay(iso: string) {
  const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
  return `${weekday}, ${formatDateKey(iso)}`;
}

type SP = Promise<Record<string, string | string[] | undefined>>;

async function Content({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const { id } = await params;
  const rxLang = await patientRxLocale((await searchParams).rxlang);
  const { t } = await getTranslator();
  const ctx = await getCurrentUserContext();
  if (!ctx) redirect(`/login?next=/patient/visit/${id}`);
  const v = await visitSummary(prisma, ctx.me.user.id, id).catch(() => null);
  if (!v) notFound();
  const rxMeta = v?.prescription
    ? await prisma.prescription.findUnique({ where: { id: v.prescription.id }, select: { rxNumber: true } })
    : null;
  const visitCode = v?.prescription ? (await currentVerifyCodes(prisma, [v.prescription.id])).get(v.prescription.id) : undefined;
  const done = v.status === "COMPLETED";
  const over = visitIsOver(v);
  // Plan E3: prescribed medicines the household already keeps at home.
  const atHome: Record<string, AlreadyHave> = v.prescription
    ? await alreadyHaveAtHome(prisma, ctx.me.user.id, v.prescription.items.map((i) => i.medicineName)).catch(() => ({}))
    : {};
  const certificates = await listVisitCertificates(prisma, { userId: ctx.me.user.id }, v.id);
  // Plan F3: leaflets the doctor gave at this visit.
  const { handouts } = await listPatientHandouts(prisma, ctx.me.user.id, v.id);
  // Plan G3: the doctor's voice message.
  const voice = await patientVisitVoice(prisma, ctx.me.user.id, v.id);
  const plain = done
    ? plainVisitSummary({
        note: v.note,
        items: v.prescription?.items ?? [],
        prescriptionNotes: v.prescription?.notes ?? null,
        followUp: v.followUp,
      })
    : null;
  const vitals = v.note?.vitals ? Object.entries(v.note.vitals).filter(([, val]) => val !== "" && val != null) : [];

  return (
    <div className="flex flex-col gap-4">
      <header className="uv-fade-up uv-panel flex flex-col gap-2 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="uv-label">{t("engage.visitSummary")}</p>
            <h1 className="truncate font-heading text-2xl font-semibold tracking-tight">{v.doctor.name}</h1>
            {v.doctor.speciality ? <p className="text-sm text-muted-foreground">{v.doctor.speciality}</p> : null}
          </div>
          <VisitStatusBadge status={v.status} over={over} />
        </div>
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <CalendarClock className="size-4 text-brand" aria-hidden />
            {fmtDateTime(v.startsAt)}
          </span>
          {v.place ? (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4 text-brand" aria-hidden />
              {v.place.name}, {v.place.city}
            </span>
          ) : null}
          {v.patientName ? <span>{t("engage.forName", { name: v.patientName })}</span> : null}
        </p>
      </header>

      {/* Plan G1: live place in the queue on the day of the visit. */}
      {["CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(v.status) && todayIstDateString(new Date(v.startsAt)) === todayIstDateString() ? (
        <QueuePosition appointmentId={v.id} variant="card" />
      ) : null}

      {!over && ["HELD", "PENDING_CONFIRMATION", "CONFIRMED", "CHECKED_IN", "IN_CONSULTATION"].includes(v.status) ? (
        <div className="uv-panel flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-muted-foreground">{t("engage.visitNotDone")}</p>
          <div className="flex flex-wrap gap-2">
            {["CONFIRMED", "PENDING_CONFIRMATION", "CHECKED_IN"].includes(v.status) ? (
              <a href={`/api/v1/me/visits/${v.id}/calendar`} className="uv-btn-secondary h-10" download>
                <CalendarPlus className="size-4 text-hue-sky" aria-hidden />
                Add to calendar
              </a>
            ) : null}
            <Link href={`/patient/check-in/${v.id}`} className="uv-btn-primary h-10">
              {t("engage.ciOpen")}
            </Link>
          </div>
        </div>
      ) : null}

      {plain ? <PlainSummaryCard summary={plain} listenLabel={t("engage.raSummary")} /> : null}

      {voice ? <VoiceMessageCard appointmentId={v.id} doctorName={v.doctor.name} voice={voice} /> : null}

      {handouts.length ? (
        <section className="flex flex-col gap-2" aria-labelledby="visit-handouts-h">
          <h2 id="visit-handouts-h" className="text-base font-semibold">
            Leaflets from {v.doctor.name}
          </h2>
          <HandoutList items={handouts} compact />
        </section>
      ) : null}

      {v.note && (v.note.chiefComplaint || v.note.assessment || v.note.plan || vitals.length) ? (
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="inline-flex items-center gap-2 text-base font-semibold">
            <ClipboardCheck className="size-4 text-brand" aria-hidden />
            {t("engage.visitNotes")}
          </h2>
          {vitals.length ? (
            <div className="flex flex-wrap gap-1.5">
              {vitals.map(([k, val]) => (
                <span key={k} className="rounded-full bg-muted px-2.5 py-1 text-xs">
                  <span className="text-muted-foreground">{VITAL_LABELS[k] ?? k}</span>{" "}
                  <span className="font-medium tabular-nums">{String(val)}</span>
                </span>
              ))}
            </div>
          ) : null}
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            {v.note.chiefComplaint ? (
              <div>
                <dt className="text-xs text-muted-foreground">{t("engage.visitComplaint")}</dt>
                <dd className="whitespace-pre-line">{v.note.chiefComplaint}</dd>
              </div>
            ) : null}
            {v.note.assessment ? (
              <div>
                <dt className="text-xs text-muted-foreground">{t("engage.visitAssessment")}</dt>
                <dd className="whitespace-pre-line">{v.note.assessment}</dd>
              </div>
            ) : null}
            {v.note.plan ? (
              <div>
                <dt className="text-xs text-muted-foreground">{t("engage.visitPlan")}</dt>
                <dd className="whitespace-pre-line">{v.note.plan}</dd>
              </div>
            ) : null}
          </dl>
        </section>
      ) : null}

      {v.prescription ? (
        <section className="uv-panel flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-base font-semibold">
              <Pill className="size-4 text-brand" aria-hidden />
              {t("engage.prescriptions")}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/v1/prescriptions/${v.prescription.id}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="uv-btn-secondary h-9 text-sm"
              >
                <FileText className="size-4" aria-hidden />
                PDF
              </a>
              <Link href={`/dose-chart/${v.prescription.id}`} className="uv-btn-secondary h-9 text-sm">
                <CalendarCheck2 className="size-4 text-hue-peach" aria-hidden />
                {t("engage.dcOpen")}
              </Link>
              <RemindMeButton prescriptionId={v.prescription.id} initiallyOn={v.remindersOn} />
              {visitCode ? (
                <ShareRxButton
                  prescriptionId={v.prescription.id}
                  rxNumber={rxMeta?.rxNumber ?? null}
                  verifyUrl={rxVerifyUrl(visitCode)}
                  doctorName={v.doctor.name}
                />
              ) : null}
            </div>
          </div>
          <RxLanguagePicker value={rxLang} />
          {/* Plan H2: medicines read aloud in the chosen prescription language. */}
          <ReadAloud
            lang={rxLang}
            label={t("engage.raMeds")}
            text={v.prescription.items.map(
              (i) =>
                `${i.medicineName}. ${patientRxInstruction(i, rxLang) ?? [i.dosage, i.frequency, i.timing, i.duration].filter(Boolean).join(", ")}${i.instructions ? `. ${i.instructions}` : ""}.`,
            )}
          />
          <ul className="divide-y divide-border rounded-xl border border-border">
            {v.prescription.items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-3 py-2 text-sm">
                <span className="font-medium">{i.medicineName}</span>
                <span className="text-xs text-muted-foreground">
                  {[i.dosage, i.frequency, i.timing, i.duration, i.instructions].filter(Boolean).join(" · ")}
                </span>
                {atHome[i.medicineName] ? <AtHomeHint home={atHome[i.medicineName]!} /> : null}
                {patientRxInstruction(i, rxLang) ? (
                  <span lang={rxLang} className="w-full text-sm font-medium text-hue-teal">
                    {patientRxInstruction(i, rxLang)}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          {v.prescription.notes ? <p className="text-sm text-muted-foreground">{v.prescription.notes}</p> : null}
        </section>
      ) : null}

      {v.followUp ? (
        <section className="uv-panel flex flex-wrap items-center justify-between gap-3 border-brand/30 bg-brand-soft/40 p-4">
          <div>
            <p className="text-sm font-semibold">{t("engage.followUpBy", { date: fmtDay(v.followUp.dueDate) })}</p>
            {v.followUp.note ? <p className="text-sm text-muted-foreground">{v.followUp.note}</p> : null}
          </div>
          <Link href={`/book/${v.doctor.slug}`} className="uv-btn-primary h-10">
            {t("engage.bookFollowUp")}
          </Link>
        </section>
      ) : null}

      {certificates.length ? (
        <section className="uv-panel flex flex-col gap-3 p-4">
          <h2 className="inline-flex items-center gap-2 text-base font-semibold">
            <Award className="size-4 text-hue-lavender" aria-hidden />
            Certificates
          </h2>
          <ul className="flex flex-col gap-2">
            {certificates.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-hue-lavender-soft text-hue-lavender">
                    <Award className="size-4" aria-hidden />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-sm font-medium">
                      {c.title} <span className="font-normal text-muted-foreground tabular-nums">{c.certNumber}</span>
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {c.kind === "SICK_LEAVE" && c.restFrom && c.restTo
                        ? `Rest ${formatDateKey(c.restFrom)} to ${formatDateKey(c.restTo)} · ${c.days} day${c.days === 1 ? "" : "s"}`
                        : c.fitFrom
                          ? `Fit to resume from ${formatDateKey(c.fitFrom)}`
                          : ""}
                      {c.revokedAt ? ` · Withdrawn ${formatDate(c.revokedAt)}` : ""}
                    </span>
                  </div>
                </div>
                {c.revokedAt ? null : (
                  <a href={`/api/v1/certificates/${c.id}/pdf`} target="_blank" rel="noreferrer" className="uv-btn-secondary h-9 text-sm">
                    <FileText className="size-4" aria-hidden />
                    PDF
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {v.status === "CANCELLED" || v.status === "EXPIRED" ? null : (
        <VisitQuestions appointmentId={v.id} doctorName={v.doctor.name} upcoming={!done} />
      )}
      {done ? (
        <FeelingCheck
          appointmentId={v.id}
          initial={v.feeling}
          initialNote={v.feelingNote}
          doctorSlug={v.doctor.slug}
          doctorName={v.doctor.name}
        />
      ) : null}
      {done ? <ThankYouCard appointmentId={v.id} doctorName={v.doctor.name} /> : null}
      {done ? <VisitMessages appointmentId={v.id} /> : null}

      {done && !v.reviewed ? (
        <Link
          href="/patient/reviews"
          className="uv-panel flex items-center gap-3 p-4 transition-colors hover:border-brand/40"
        >
          <Star className="size-5 text-amber-500" aria-hidden />
          <span className="text-sm">
            <span className="font-semibold">{t("engage.reviewPrompt", { doctor: v.doctor.name })}</span>{" "}
            <span className="text-muted-foreground">{t("engage.reviewPromptHint")}</span>
          </span>
        </Link>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Link href="/patient/health" className="uv-btn-ghost h-10">
          {t("engage.healthRecord")}
        </Link>
        <Link href="/patient/appointments" className="uv-btn-ghost h-10">
          {t("engage.backToVisits")}
        </Link>
      </div>
    </div>
  );
}

export default function VisitSummaryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  return (
    <PageShell width="md" chrome="app">
      <Suspense fallback={<p className="text-muted-foreground">…</p>}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </PageShell>
  );
}
