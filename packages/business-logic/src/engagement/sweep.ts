import { sendYearInReview } from "./year";
import { clearExpiredDataCopies } from "../privacy/service";
import { sendCarePoints } from "./care-points";
import { sendNoShowGuard } from "./no-show";
import { sendReferralNudges } from "./referrals";
import type { PrismaClient } from "@docbook/database";
import { sendDueAppointmentReminders } from "../notifications/reminders";
import { sendDueFollowUpReminders } from "./follow-ups";
import { sendMedicineReminders } from "./medicines";
import { sendCabinetExpiryAlerts } from "./home-cabinet";
import { sendCaregiverDoseAlerts } from "./caregivers";
import { sendBackupAlerts } from "../administration/backups";
import { clearOldErrors, reportError } from "../administration/errors";
import { sendPulseNotes } from "./activity-doctor";
import { sendDoctorMorningBriefs } from "./doctor-tools";
import { sendLowStockNudges } from "../refills/refills";
import { sendVisitNudges } from "./visits";
import { sendVaccineReminders } from "./vaccines";
import { sendPregnancyReminders } from "./pregnancy";
import { sendDoctorWeekly, sendFeedbackRequests, sendInventoryAlerts, sendOwnerSummaries } from "./digests";
import { runNewsletterStep } from "../community/newsletter";
import { sendWellnessReminders } from "../wellness/reminders";
import { sendMonthlyReachReports } from "../reach/report";
import { sendProfileNudges } from "./profile-strength";
import { sendAdminDigests } from "../analytics/admin-digest";
import { sendProgramNudges } from "./programs";
import { sendMoments } from "./moments";
import { sendWeekSummaries } from "./your-week";
import { sendCheckReminders } from "./health-checks";
import { sendProcedureReminders } from "./procedures";
import { sendRecoveryReminders } from "./procedure-recovery";
import { sendHealthEventReminders } from "./health-events";
import { sweepSecondOpinions } from "../opinions/service";
import { sendHomePlanNudges } from "./home-plans";
import { sendCheckinNudges } from "./daily-checkin";
import { sendFallRiskReminders } from "./falls";
import { sendFamilySummaries } from "./older-care";
import { sendQuitNotes } from "./quit";
import { sendBreatheNotes } from "./breathe";
import { sendMindNotes } from "./mind";
import { sendSugarNotes } from "./sugar";
import { sendJointNotes } from "./joints";
import { sweepTourismFeeRefunds } from "../tourism/fee";
import { sendTourismNotes } from "../tourism/reminders";

export type SweepStep = (db: PrismaClient, now: Date) => Promise<Record<string, number>>;

const extraSteps: SweepStep[] = [];

/** Later phases register more periodic steps (medicine reminders, digests, …). */
export function registerSweepStep(step: SweepStep) {
  extraSteps.push(step);
}

/**
 * Periodic engagement sweep: appointment reminders, follow-up nudges and any
 * registered steps. Each step is isolated so one failure doesn't stop the rest.
 */
export async function runEngagementSweep(
  db: PrismaClient,
  now = new Date(),
): Promise<Record<string, number | string>> {
  const out: Record<string, number | string> = {};
  const steps: [string, SweepStep][] = [
    ["appointments", async (d, n) => sendDueAppointmentReminders(d, n)],
    ["followUps", async (d, n) => sendDueFollowUpReminders(d, n)],
    ["medicines", async (d, n) => sendMedicineReminders(d, n)],
    // Plan E3: medicines at home that expire within 30 days (once per expiry date).
    ["cabinetExpiry", async (d, n) => sendCabinetExpiryAlerts(d, n)],
    // Plan D2: once a day, tell caregivers who asked about doses a parent missed.
    ["caregiverDoses", async (d, n) => sendCaregiverDoseAlerts(d, n)],
    // Plan D3: the doctor's 7 am "your day" notice.
    ["doctorMorning", async (d, n) => sendDoctorMorningBriefs(d, n)],
    // Medicine stock at or below the reorder point (once per low spell).
    ["lowStock", async (d, n) => sendLowStockNudges(d, n)],
    ["visits", async (d, n) => sendVisitNudges(d, n)],
    ["feedback", async (d, n) => sendFeedbackRequests(d, n)],
    ["inventory", async (d, n) => sendInventoryAlerts(d, n)],
    ["ownerSummaries", async (d, n) => sendOwnerSummaries(d, n)],
    ["doctorWeekly", async (d, n) => sendDoctorWeekly(d, n)],
    ["vaccines", async (d, n) => sendVaccineReminders(d, n)],
    // Plan F2: a pregnancy check-up, scan, test or vaccine window opens (each once).
    ["pregnancy", async (d, n) => sendPregnancyReminders(d, n)],
    // Monthly patient digest and queued newsletter sends (batched).
    ["newsletter", async (d, n) => runNewsletterStep(d, n)],
    // Phase C: water / movement / checkup reminders and the monthly reach report.
    ["wellness", async (d, n) => sendWellnessReminders(d, n)],
    ["reachReports", async (d, n) => sendMonthlyReachReports(d, n)],
    // Thursday "finish your profile" nudge for doctors and clinic owners below 80%.
    ["profileNudges", async (d, n) => sendProfileNudges(d, n)],
    // Monday weekly digest and alerts for Super Admins.
    ["adminDigest", async (d, n) => sendAdminDigests(d, n)],
    // No good backup for 30 hours, or a failed test restore: tell Super Admins once a day.
    ["backupAlerts", async (d, n) => sendBackupAlerts(d, n)],
    ["oldErrors", async (d, n) => clearOldErrors(d, n)],
    ["referrals", async (d, n) => sendReferralNudges(d, n)],
    ["noShowGuard", async (d, n) => sendNoShowGuard(d, n)],
    ["carePoints", async (d, n) => sendCarePoints(d, n)],
    ["yearInReview", async (d, n) => sendYearInReview(d, n)],
    ["secondOpinions", async (d, n) => ({ closed: await sweepSecondOpinions(d, n) })],
    // Health programmes due a reading (once a day after 9 am IST).
    ["programs", async (d, n) => sendProgramNudges(d, n)],
    // Plan I3: birthdays, "one year with Dr X" and "take care now" alerts.
    ["moments", async (d, n) => sendMoments(d, n)],
    // Plan I4: Sunday 6 pm "Your week" for patients who did something this week.
    ["weekSummaries", async (d, n) => sendWeekSummaries(d, n)],
    // Health tracker: a gentle note when the resting heart rate is above the person's usual.
    ["pulseNotes", async (d, n) => sendPulseNotes(d, n)],
    // Plan G2: "time to check again" for risk and mood checks, daytime only.
    ["checkReminders", async (d, n) => sendCheckReminders(d, n)],
    // Plan J1: procedure preparation reminders (stop eating, the evening before).
    ["procedureReminders", async (d, n) => sendProcedureReminders(d, n)],
    // Plan J2: daily recovery check-in and review/stitch-removal reminders.
    ["recoveryReminders", async (d, n) => sendRecoveryReminders(d, n)],
    // Plan K1: health camp and class reminders (evening before, 2 hours before).
    ["eventReminders", async (d, n) => sendHealthEventReminders(d, n)],
    // Plan L3: home plans quiet for two days, and "well done" when one is finished.
    ["homePlans", async (d, n) => sendHomePlanNudges(d, n)],
    ["checkins", async (d, n) => sendCheckinNudges(d, n)],
    ["fallRisk", async (d, n) => sendFallRiskReminders(d, n)],
    ["familySummaries", async (d, n) => sendFamilySummaries(d, n)],
    ["quitNotes", async (d, n) => sendQuitNotes(d, n)],
    ["breatheNotes", async (d, n) => sendBreatheNotes(d, n)],
    ["mindNotes", async (d, n) => sendMindNotes(d, n)],
    ["sugarNotes", async (d, n) => sendSugarNotes(d, n)],
    ["jointNotes", async (d, n) => sendJointNotes(d, n)],
    // Coordination fee money that is due back, also while medical tourism is off.
    ["tourismFeeRefunds", async (d, n) => ({ tourismFeeRefunds: await sweepTourismFeeRefunds(d, n) })],
    // Medical tourism: open requests, trip dates, plan and booking changes. Nothing while it is off.
    ["tourismNotes", async (d, n) => sendTourismNotes(d, n)],
    // Prepared data copies nobody can download any more. Never erases an account.
    ["dataCopies", async (d, n) => ({ dataCopiesCleared: await clearExpiredDataCopies(d, n) })],
    ...extraSteps.map((s, i) => [`step${i}`, s] as [string, SweepStep]),
  ];
  for (const [name, step] of steps) {
    try {
      Object.assign(out, await step(db, now));
    } catch (err) {
      reportError(db, { source: "jobs", place: `sweep: ${name}`, error: err });
      out[`${name}Error`] = err instanceof Error ? err.message : "failed";
    }
  }
  return out;
}
