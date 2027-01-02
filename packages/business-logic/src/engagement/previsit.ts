import { patientKeyOf } from "./insights";
import type { PrismaClient } from "@docbook/database";
import { campReadingsForVisit } from "./camp-after";
import { activityForVisit } from "./activity-doctor";
import { AuthorizationError } from "../authz/permissions";
import { formatIstDate } from "../utils/date-format";
import { istDateString } from "./dates";
import { labTrendsForVisit } from "./lab-values";
import { diaryForVisit } from "./diary";
import { checksForVisit } from "./health-checks";
import { questionsForVisit } from "./visit-plain";
import { adherenceForVisit } from "./medicines";
import { programsForVisit } from "./programs";
import { referralIntoVisit } from "./referrals";
import { proceduresForVisit } from "./procedure-board";
import { homePlansForVisit } from "./home-plans";
import { checkinsForVisit } from "./daily-checkin";
import { fallsForVisit } from "./falls";

/**
 * Pre-visit brief: the few things worth knowing before the patient walks in,
 * pulled from the visit history, check-in answers, safety facts, medicine
 * taps, programmes, lab values and shared reports.
 */

export type BriefKey =
  | "first"
  | "history"
  | "referral"
  | "complaint"
  | "allergy"
  | "pregnancy"
  | "feeling"
  | "followup"
  | "adherence"
  | "program"
  | "lab"
  | "records"
  | "vitals"
  | "diary"
  | "activity"
  | "checks"
  | "procedure"
  | "camp"
  | "homeplan"
  | "checkin"
  | "falls"
  | "questions";

export type BriefPoint = {
  key: BriefKey;
  tone: "info" | "warn" | "good";
  text: string;
  /** Optional link for more detail (e.g. the procedure plan). */
  href?: string;
};

export type VisitBrief = {
  appointmentId: string;
  /** Opens the patient's file: `<account>:<family member or empty>`. */
  patientKey: string;
  patient: string;
  startsAt: string;
  status: string;
  visitNumber: number;
  headline: string;
  points: BriefPoint[];
};

const DAY = 86400_000;
const days = (a: Date, b: Date) =>
  Math.round((a.getTime() - b.getTime()) / DAY);
const ago = (n: number) =>
  n <= 0
    ? "today"
    : n === 1
      ? "yesterday"
      : n < 60
        ? `${n} days ago`
        : `${Math.round(n / 30)} months ago`;

export async function visitBrief(
  db: PrismaClient,
  doctorUserId: string,
  appointmentId: string,
  now = new Date(),
): Promise<VisitBrief> {
  const appt = await db.appointment.findFirst({
    where: { id: appointmentId, doctor: { userId: doctorUserId } },
    select: {
      id: true,
      status: true,
      startsAt: true,
      doctorProfileId: true,
      patientUserId: true,
      familyMemberId: true,
      patient: { select: { name: true } },
      familyMember: { select: { fullName: true, relationship: true } },
      intake: { select: { symptoms: true, sinceWhen: true, allergies: true } },
    },
  });
  if (!appt) throw new AuthorizationError("NOT_FOUND", "Visit not found.", 404);
  const who = {
    patientUserId: appt.patientUserId,
    familyMemberId: appt.familyMemberId,
  };
  const opensFile = !["HELD", "CANCELLED", "EXPIRED"].includes(appt.status);

  const [past, facts, referral, records, bp, sugar] = await Promise.all([
    db.appointment.findMany({
      where: {
        ...who,
        doctorProfileId: appt.doctorProfileId,
        status: "COMPLETED",
        startsAt: { lt: appt.startsAt },
      },
      orderBy: { startsAt: "desc" },
      take: 20,
      select: {
        id: true,
        startsAt: true,
        feelingResponse: true,
        feelingAnsweredAt: true,
        visitNote: { select: { assessment: true } },
        prescription: {
          select: {
            diagnosis: true,
            items: { select: { medicineName: true } },
          },
        },
      },
    }),
    db.patientHealthProfile.findUnique({
      where: {
        subjectKey: `${appt.patientUserId}:${appt.familyMemberId ?? "self"}`,
      },
      select: { allergies: true, pregnancy: true },
    }),
    referralIntoVisit(db, appt.id, appt.doctorProfileId),
    opensFile
      ? db.healthRecord.findMany({
          where: {
            ownerUserId: appt.patientUserId,
            familyMemberId: appt.familyMemberId,
            sharedWithDoctors: true,
          },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: { title: true, createdAt: true },
        })
      : Promise.resolve([]),
    opensFile
      ? db.vitalReading.findFirst({
          where: {
            ownerUserId: appt.patientUserId,
            familyMemberId: appt.familyMemberId,
            type: "bp",
          },
          orderBy: { takenAt: "desc" },
        })
      : Promise.resolve(null),
    opensFile
      ? db.vitalReading.findFirst({
          where: {
            ownerUserId: appt.patientUserId,
            familyMemberId: appt.familyMemberId,
            type: "sugar",
          },
          orderBy: { takenAt: "desc" },
        })
      : Promise.resolve(null),
  ]);

  const points: BriefPoint[] = [];
  const last = past[0];
  const lastFollowUp = last
    ? await db.followUp.findFirst({
        where: { appointmentId: last.id, status: { not: "DISMISSED" } },
        select: { dueDate: true },
      })
    : null;

  if (referral) {
    points.push({
      key: "referral",
      tone: referral.urgency === "urgent" ? "warn" : "info",
      text: `Referred by ${referral.from}${referral.urgency === "routine" ? "" : ` (${referral.urgency})`}: ${referral.reason}`,
    });
  }

  if (!last) {
    points.push({ key: "first", tone: "info", text: "First visit with you" });
  } else {
    const dx = last.prescription?.diagnosis || last.visitNote?.assessment;
    points.push({
      key: "history",
      tone: "info",
      text: `Last seen ${formatIstDate(last.startsAt)} (${ago(days(now, last.startsAt))})${dx ? ` for ${dx}` : ""}${
        last.prescription?.items.length
          ? ` · ${last.prescription.items.length} medicines`
          : ""
      }`,
    });
    if (lastFollowUp) {
      const late = days(appt.startsAt, lastFollowUp.dueDate);
      if (late > 3)
        points.push({
          key: "followup",
          tone: "warn",
          text: `Follow-up was due ${formatIstDate(lastFollowUp.dueDate)}, ${late} days late`,
        });
    }
    if (last.feelingResponse) {
      const f = last.feelingResponse;
      points.push({
        key: "feeling",
        tone: f === "worse" ? "warn" : f === "better" ? "good" : "info",
        text: `After the last visit said they felt ${f === "same" ? "the same" : f}${last.feelingAnsweredAt ? ` (${formatIstDate(last.feelingAnsweredAt)})` : ""}`,
      });
    }
  }

  if (appt.intake?.symptoms) {
    points.push({
      key: "complaint",
      tone: "info",
      text: `Coming for: ${appt.intake.symptoms.trim().slice(0, 160)}${appt.intake.sinceWhen ? ` (${appt.intake.sinceWhen.replace(/_/g, " ")})` : ""}`,
    });
  }

  const allergies = [
    ...new Set(
      [
        ...(facts?.allergies ?? []),
        ...(appt.intake?.allergies ? [appt.intake.allergies.trim()] : []),
      ].filter(Boolean),
    ),
  ];
  if (allergies.length)
    points.push({
      key: "allergy",
      tone: "warn",
      text: `Allergic to ${allergies.join(", ")}`,
    });
  if (facts?.pregnancy)
    points.push({
      key: "pregnancy",
      tone: "warn",
      text: facts.pregnancy === "pregnant" ? "Pregnant" : "Breastfeeding",
    });

  if (opensFile) {
    const [adh, programs, labs] = await Promise.all([
      adherenceForVisit(db, doctorUserId, appt.id, now),
      programsForVisit(db, doctorUserId, appt.id, now),
      labTrendsForVisit(db, doctorUserId, appt.id),
    ]);
    if (adh && adh.pct30 != null) {
      const missed = adh.medicines
        .filter((m) => m.pct30 != null && m.pct30 < 60)
        .map((m) => m.name);
      points.push({
        key: "adherence",
        tone: adh.pct30 >= 80 ? "good" : adh.pct30 >= 60 ? "info" : "warn",
        text: `Took ${adh.pct30}% of doses in 30 days${missed.length ? `; often missed ${missed.slice(0, 3).join(", ")}` : ""}`,
      });
    }
    for (const p of programs) {
      if (p.status === "off_target" || p.status === "not_logging") {
        const m = p.metrics.find((x) => x.inTargetPct != null);
        points.push({
          key: "program",
          tone: "warn",
          text:
            p.status === "not_logging"
              ? `${p.label}: not logging readings${p.lastLoggedAt ? ` since ${formatIstDate(p.lastLoggedAt)}` : ""}`
              : `${p.label}: ${m ? `${m.inTargetPct}% of readings on target` : "off target"}${m?.last ? `, last ${m.last.text}` : ""}`,
        });
      } else if (p.status === "on_track") {
        points.push({
          key: "program",
          tone: "good",
          text: `${p.label}: on track`,
        });
      }
    }
    const cutoff = istDateString(new Date(now.getTime() - 180 * DAY));
    const flagged = labs.filter(
      (l) => l.latest.flag !== "normal" && l.latest.date >= cutoff,
    );
    if (flagged.length) {
      points.push({
        key: "lab",
        tone: "warn",
        text: flagged
          .slice(0, 4)
          .map(
            (l) => `${l.label} ${l.latest.value} ${l.unit} (${l.latest.flag})`,
          )
          .join(", "),
      });
    }
    const since = last?.startsAt ?? new Date(now.getTime() - 90 * DAY);
    const fresh = records.filter((r) => r.createdAt > since);
    if (fresh.length) {
      points.push({
        key: "records",
        tone: "info",
        text: `${fresh.length} new report${fresh.length > 1 ? "s" : ""} shared: ${fresh
          .slice(0, 3)
          .map((r) => r.title)
          .join(", ")}`,
      });
    }
    const v: string[] = [];
    let high = false;
    if (bp && now.getTime() - bp.takenAt.getTime() < 30 * DAY) {
      v.push(
        `BP ${bp.value}/${bp.value2 ?? "?"} on ${formatIstDate(bp.takenAt)}`,
      );
      if (bp.value >= 140 || (bp.value2 ?? 0) >= 90) high = true;
    }
    if (sugar && now.getTime() - sugar.takenAt.getTime() < 30 * DAY) {
      v.push(
        `sugar ${sugar.value} mg/dL${sugar.context ? ` ${sugar.context.replace(/_/g, " ")}` : ""} on ${formatIstDate(sugar.takenAt)}`,
      );
      if (sugar.value >= (sugar.context === "fasting" ? 126 : 200)) high = true;
    }
    // The patient's own diary for the two weeks before the visit (self visits, when shared).
    const diary = appt.familyMemberId
      ? null
      : await diaryForVisit(db, appt.patientUserId, appt.startsAt);
    if (diary) {
      const bits = [`${diary.days} day${diary.days === 1 ? "" : "s"} logged`];
      if (diary.avgMood != null) bits.push(`mood ${diary.avgMood}/5`);
      if (diary.maxPain != null && diary.maxPain > 0)
        bits.push(`pain up to ${diary.maxPain}/10`);
      if (diary.avgSleep != null) bits.push(`sleep ${diary.avgSleep} h`);
      if (diary.topSymptoms.length)
        bits.push(
          diary.topSymptoms
            .map((t) => `${t.label.toLowerCase()} ${t.days}d`)
            .join(", "),
        );
      points.push({
        key: "diary",
        tone:
          diary.redFlags.length || (diary.avgMood != null && diary.avgMood <= 2)
            ? "warn"
            : "info",
        text: `Diary, 2 weeks: ${bits.join("; ")}${
          diary.redFlags.length
            ? `. Flagged: ${diary.redFlags
                .map((r) => r.label.toLowerCase())
                .slice(0, 3)
                .join(", ")}`
            : ""
        }`,
      });
    }
    // Health tracker: the week's activity, when the patient shares it with this doctor.
    const activity = appt.familyMemberId && appt.familyMember?.relationship !== "SELF" ? null : await activityForVisit(db, appt, now);
    if (activity) points.push({ key: "activity", tone: activity.warn ? "warn" : "info", text: activity.text });
    // Plan G2: risk and mood check results the patient chose to share.
    const checks = appt.familyMemberId
      ? []
      : await checksForVisit(db, appt.patientUserId, appt.startsAt);
    if (checks.length)
      points.push({
        key: "checks",
        tone: checks.some((c) => c.warn) ? "warn" : "info",
        text: `Shared checks: ${checks.map((c) => c.text).join("; ")}`,
      });
    if (v.length)
      points.push({
        key: "vitals",
        tone: high ? "warn" : "info",
        text: `Home readings: ${v.join(", ")}`,
      });
  }

  // Plan J3: a procedure planned for, or recently done on, this patient.
  if (opensFile)
    for (const p of await proceduresForVisit(db, {
      doctorProfileId: appt.doctorProfileId,
      patientUserId: appt.patientUserId,
      familyMemberId: appt.familyMemberId,
      startsAt: appt.startsAt,
    }))
      points.push({ key: "procedure", ...p });

  // Plan K3: readings from a recent health camp.
  if (opensFile)
    for (const p of await campReadingsForVisit(db, {
      doctorProfileId: appt.doctorProfileId,
      patientUserId: appt.patientUserId,
      familyMemberId: appt.familyMemberId,
      startsAt: appt.startsAt,
    }))
      points.push({ key: "camp", ...p });

  // Plan L3: how the home exercise and diet plans went before this visit.
  if (opensFile)
    for (const p of await homePlansForVisit(db, {
      doctorProfileId: appt.doctorProfileId,
      patientUserId: appt.patientUserId,
      familyMemberId: appt.familyMemberId,
      startsAt: appt.startsAt,
    }))
      points.push({ key: "homeplan", ...p });

  // Plan M1: how the daily "I'm okay" check-ins went.
  if (opensFile)
    for (const p of await checkinsForVisit(db, appt))
      points.push({ key: "checkin", ...p });

  // Plan M2: falls in the last year and the latest fall-risk check.
  if (opensFile)
    for (const p of await fallsForVisit(db, appt))
      points.push({ key: "falls", ...p });

  // Questions the patient noted down for this doctor after an earlier visit.
  const questions = await questionsForVisit(db, {
    patientUserId: appt.patientUserId,
    doctorProfileId: appt.doctorProfileId,
    familyMemberId: appt.familyMemberId,
  });
  if (questions.length)
    points.push({
      key: "questions",
      tone: "info",
      text: `Wants to ask: ${questions
        .slice(0, 5)
        .map((q) => `"${q}"`)
        .join(
          "; ",
        )}${questions.length > 5 ? ` and ${questions.length - 5} more` : ""}`,
    });

  // Warnings first, then the rest in the order above.
  const order = { warn: 0, info: 1, good: 2 } as const;
  const lead = points.filter(
    (p) => p.key === "referral" || p.key === "history" || p.key === "first",
  );
  const rest = points
    .filter((p) => !lead.includes(p))
    .sort((a, b) => order[a.tone] - order[b.tone]);
  const visitNumber = past.length + 1;
  const name = appt.familyMember?.fullName ?? appt.patient.name;
  const warns = points.filter((p) => p.tone === "warn").length;
  return {
    appointmentId: appt.id,
    patientKey: patientKeyOf(appt.patientUserId, appt.familyMemberId),
    patient: name,
    startsAt: appt.startsAt.toISOString(),
    status: appt.status,
    visitNumber,
    headline: `${visitNumber === 1 ? "New patient" : `Visit ${visitNumber}`}${warns ? ` · ${warns} to check` : ""}`,
    points: [...lead, ...rest],
  };
}

/** Briefs for every visit on a day (IST): "today" or "tomorrow". */
export async function prepForDay(
  db: PrismaClient,
  doctorUserId: string,
  day: "today" | "tomorrow",
  now = new Date(),
) {
  const date = istDateString(now, day === "tomorrow" ? 1 : 0);
  const from = new Date(`${date}T00:00:00+05:30`);
  const to = new Date(from.getTime() + DAY);
  const visits = await db.appointment.findMany({
    where: {
      doctor: { userId: doctorUserId },
      startsAt: { gte: from, lt: to },
      status: {
        in: [
          "PENDING_CONFIRMATION",
          "CONFIRMED",
          "CHECKED_IN",
          "IN_CONSULTATION",
          "COMPLETED",
        ],
      },
    },
    orderBy: { startsAt: "asc" },
    take: 60,
    select: { id: true },
  });
  const briefs: VisitBrief[] = [];
  for (const v of visits)
    briefs.push(await visitBrief(db, doctorUserId, v.id, now));
  return { date, briefs };
}
