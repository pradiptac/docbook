import Link from "next/link";
import Image from "next/image";
import { Award, Building2, ChevronDown, Clock, GraduationCap, IndianRupee, Languages, Stethoscope, Video } from "lucide-react";
import type { DoctorProfileExtras, SimilarDoctor } from "@docbook/business-logic";
import { formatPublicFee, initialsOf } from "@/lib/format-ist";
import { ProfileSection, RatingInline } from "./profile-parts";

/** Quick facts card: experience, how to consult, fee and languages. */
export function AtAGlance({
  yearsExperience,
  video,
  inClinic,
  feePaise,
  languages,
}: {
  yearsExperience: number | null;
  video: boolean;
  inClinic: boolean;
  feePaise: number | null;
  languages: string[];
}) {
  const modes = [inClinic ? "In clinic" : null, video ? "Video" : null].filter(Boolean).join(" · ") || "In clinic";
  const fee = formatPublicFee(feePaise);
  const facts = [
    {
      icon: Clock,
      label: "Experience",
      value: yearsExperience != null && yearsExperience > 0 ? `${yearsExperience}+ years` : "New on the platform",
    },
    { icon: video ? Video : Building2, label: "Consult", value: modes },
    { icon: IndianRupee, label: "Fee", value: fee ?? "On request" },
    { icon: Languages, label: "Speaks", value: languages.length ? languages.slice(0, 3).join(", ") : "Ask at booking" },
  ];
  return (
    <section aria-label="At a glance" className="rounded-2xl border border-border bg-card p-4 sm:p-5" data-reveal>
      <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">At a glance</h2>
      <dl className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {facts.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-start gap-2.5 rounded-xl bg-muted/60 px-3 py-2.5">
            <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="flex min-w-0 flex-col-reverse">
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="text-sm font-semibold leading-snug text-foreground [overflow-wrap:anywhere]">{value}</dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}

function years(start: number | null, end: number | null, present = false) {
  if (start == null && end == null) return present ? "Present" : null;
  if (start == null) return String(end);
  return `${start} – ${end ?? (present ? "Present" : "")}`.replace(/ – $/, "");
}

function Timeline({
  items,
}: {
  items: Array<{ key: string; title: string; sub: string; when: string | null; current?: boolean }>;
}) {
  return (
    <ol className="relative flex flex-col gap-4 border-l border-border pl-5">
      {items.map((it) => (
        <li key={it.key} className="relative">
          <span
            aria-hidden
            className={`absolute top-1.5 -left-[1.6rem] size-3 rounded-full ring-4 ring-card ${
              it.current ? "bg-brand" : "bg-border"
            }`}
          />
          <p className="text-[15px] font-semibold leading-snug text-foreground">{it.title}</p>
          <p className="text-sm text-muted-foreground">
            {it.sub}
            {it.when ? <span className="whitespace-nowrap"> · {it.when}</span> : null}
          </p>
        </li>
      ))}
    </ol>
  );
}

/** Experience and education as one calm two-column timeline. */
export function CareerTimeline({ extras }: { extras: DoctorProfileExtras }) {
  if (!extras.experiences.length && !extras.educations.length) return null;
  return (
    <ProfileSection title="Experience and education" id="experience">
      <div className="grid gap-6 sm:grid-cols-2">
        {extras.experiences.length ? (
          <div className="flex flex-col gap-3">
            <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-foreground/80">
              <Stethoscope className="size-4 text-brand" aria-hidden />
              Work
            </h3>
            <Timeline
              items={extras.experiences.map((e, i) => ({
                key: `x${i}`,
                title: e.role,
                sub: [e.organisation, e.city].filter(Boolean).join(", "),
                when: years(e.startYear, e.endYear, true),
                current: e.endYear == null,
              }))}
            />
          </div>
        ) : null}
        {extras.educations.length ? (
          <div className="flex flex-col gap-3">
            <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-foreground/80">
              <GraduationCap className="size-4 text-brand" aria-hidden />
              Education
            </h3>
            <Timeline
              items={extras.educations.map((e, i) => ({
                key: `e${i}`,
                title: e.degree,
                sub: e.institution,
                when: years(e.startYear, e.endYear),
              }))}
            />
          </div>
        ) : null}
      </div>
    </ProfileSection>
  );
}

export function MembershipsAndAwards({ extras }: { extras: DoctorProfileExtras }) {
  if (!extras.memberships.length && !extras.awards.length) return null;
  return (
    <ProfileSection title={extras.awards.length ? "Memberships and awards" : "Memberships"}>
      <div className="flex flex-col gap-5">
        {extras.memberships.length ? (
          <ul className="flex flex-wrap gap-2" aria-label="Memberships">
            {extras.memberships.map((m) => (
              <li key={m} className="rounded-full bg-muted px-3 py-1.5 text-sm text-foreground/85">
                {m}
              </li>
            ))}
          </ul>
        ) : null}
        {extras.awards.length ? (
          <ul className="flex flex-col gap-3" aria-label="Awards">
            {extras.awards.map((a, i) => (
              <li key={`${a.title}-${i}`} className="flex items-start gap-3">
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-warning">
                  <Award className="size-4" aria-hidden />
                </span>
                <span className="text-[15px] text-foreground/85">
                  <span className="font-semibold text-foreground">{a.title}</span>
                  {a.awardedBy || a.year ? (
                    <span className="block text-sm text-muted-foreground">
                      {[a.awardedBy, a.year].filter(Boolean).join(", ")}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </ProfileSection>
  );
}

export function ProfileFaq({ faqs }: { faqs: DoctorProfileExtras["faqs"] }) {
  if (!faqs.length) return null;
  return (
    <ProfileSection title="Questions patients ask" id="faq">
      <div className="flex flex-col divide-y divide-border/70">
        {faqs.map((f, i) => (
          <details key={i} className="group py-3 first:pt-0 last:pb-0" open={i === 0}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-semibold text-foreground [&::-webkit-details-marker]:hidden">
              {f.question}
              <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <p className="mt-2 text-pretty text-[15px] leading-relaxed text-foreground/75">{f.answer}</p>
          </details>
        ))}
      </div>
    </ProfileSection>
  );
}

export function SimilarDoctors({ doctors, city, speciality }: { doctors: SimilarDoctor[]; city: string; speciality: string }) {
  if (!doctors.length) return null;
  return (
    <section aria-labelledby="similar" className="flex flex-col gap-3" data-reveal>
      <h2 id="similar" className="font-sans text-lg font-semibold tracking-[-0.01em] text-foreground">
        Similar doctors nearby
        <span className="block text-sm font-normal text-muted-foreground">
          {speciality} in {city}
        </span>
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {doctors.map((d) => {
          const fee = formatPublicFee(d.consultationFeePaise);
          return (
            <li key={d.slug}>
              <Link
                href={`/doctor/${d.slug}`}
                className="flex h-full items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-[border-color,box-shadow] hover:border-brand/40 hover:shadow-[0_12px_28px_-18px_rgb(15_42_40/0.45)]"
              >
                {d.hasPhoto ? (
                  <Image
                    src={`/api/v1/doctors/${encodeURIComponent(d.slug)}/photo`}
                    alt=""
                    width={48}
                    height={48}
                    unoptimized
                    className="size-12 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span aria-hidden className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand-ink">
                    {initialsOf(d.name)}
                  </span>
                )}
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-semibold text-foreground">{d.name}</span>
                  <span className="truncate text-[13px] text-muted-foreground">
                    {[d.yearsExperience ? `${d.yearsExperience}+ yrs` : null, fee ? (fee === "Free" ? "Free consult" : `${fee} fee`) : null].filter(Boolean).join(" · ") || d.speciality}
                  </span>
                  <RatingInline average={d.averageRating} count={d.reviewCount} compact />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
