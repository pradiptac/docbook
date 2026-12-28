import { listManagedQueues, QUEUE_ENGAGEMENT } from "@docbook/queue";
import type { PrismaClient } from "@docbook/database";
import { AuthorizationError } from "../authz/permissions";
import { getPaymentsAvailability } from "../payments/provider";
import { getIntegrationStatus } from "../settings/integration-keys";
import { getSystemSetting } from "../settings/service";
import { getStorageConfig } from "../storage/record-store";
import { isTourismOps } from "./access";
import {
  getTourismConfig,
  getTourismFeeConfig,
  getTourismIntake,
  isTourismCityOpen,
} from "./config";
import { findTourismCities } from "./options";

/*
 * What has to be in place before patients use medical tourism. Worked out from
 * the system each time; nobody ticks a box. It looks at what the code really
 * uses, and never returns a key, an address or another secret.
 */

export type TourismReadyState = "ready" | "attention" | "optional";
export type TourismReadyItem = {
  key: string;
  state: TourismReadyState;
  title: string;
  detail: string;
  /** Where to change it. */
  href: string | null;
};

const SETTINGS = (section: string) => `/admin/settings?section=${section}`;
/** The worker runs the sweep every 5 minutes. */
const SWEEP_LATE_MS = 30 * 60_000;
const QUEUE_WAIT_MS = 2_000;

export type TourismSweepRun = { at: number | null; known: boolean };

/** The last sweep the worker finished. Unknown without Redis, or when it does not answer. */
async function lastSweep(): Promise<TourismSweepRun> {
  let timer: NodeJS.Timeout | undefined;
  try {
    const queue = listManagedQueues().find(
      (q) => q.name === QUEUE_ENGAGEMENT,
    )?.queue;
    if (!queue) return { at: null, known: false };
    const jobs = await Promise.race([
      queue.getJobs(["completed"], 0, 0, false),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), QUEUE_WAIT_MS);
      }),
    ]);
    return { at: jobs[0]?.finishedOn ?? null, known: true };
  } catch {
    return { at: null, known: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function getTourismReadiness(
  db: PrismaClient,
  viewerUserId: string,
  now = new Date(),
  /** For tests. */
  readSweep: () => Promise<TourismSweepRun> = lastSweep,
): Promise<{ enabled: boolean; items: TourismReadyItem[] }> {
  if (!(await isTourismOps(db, viewerUserId))) {
    throw new AuthorizationError("FORBIDDEN", "Super Admins only.", 403);
  }
  const seller = async (field: string, env: string) =>
    (
      await getSystemSetting(db, `payments.invoice_seller_${field}`, env)
    ).value?.trim() || null;
  const [
    { enabled },
    fee,
    intake,
    cities,
    storage,
    sellerName,
    gstin,
    coordinators,
    partners,
    failedRefunds,
    sweep,
  ] = await Promise.all([
    getTourismConfig(db),
    getTourismFeeConfig(db),
    getTourismIntake(db),
    findTourismCities(db),
    getStorageConfig(db),
    seller("name", "INVOICE_SELLER_NAME"),
    seller("gstin", "INVOICE_SELLER_GSTIN"),
    db.userRole.count({ where: { role: "TOURISM_COORDINATOR" } }),
    db.tourismPartner.count({ where: { status: "APPROVED" } }),
    db.tourismFee.count({ where: { state: "REFUND_FAILED" } }),
    readSweep(),
  ]);
  const items: TourismReadyItem[] = [];
  const add = (
    key: string,
    state: TourismReadyState,
    title: string,
    detail: string,
    href: string | null,
  ) => items.push({ key, state, title, detail, href });

  if (coordinators > 0) {
    add(
      "coordinator",
      "ready",
      "Coordinator",
      `${coordinators} ${coordinators === 1 ? "person has" : "people have"} the coordinator role.`,
      "/admin/users",
    );
  } else {
    add(
      "coordinator",
      "attention",
      "Coordinator",
      "Nobody has the coordinator role, so only Super Admins can take trips.",
      "/admin/users",
    );
  }

  const open = cities.filter((c) => isTourismCityOpen(intake, c));
  if (cities.length === 0) {
    add(
      "cities",
      "attention",
      "Cities",
      "There is no verified doctor or clinic yet, so there is no city to choose.",
      "/admin/verifications",
    );
  } else if (intake.cities === null) {
    add(
      "cities",
      "optional",
      "Cities",
      `All ${cities.length} cities are open. For a small start choose one or two.`,
      SETTINGS("labs"),
    );
  } else if (open.length === 0) {
    add(
      "cities",
      "attention",
      "Cities",
      "None of the chosen cities has a verified doctor or clinic now.",
      SETTINGS("labs"),
    );
  } else {
    add(
      "cities",
      "ready",
      "Cities",
      `Open for new requests: ${open.slice(0, 5).join(", ")}${open.length > 5 ? ` and ${open.length - 5} more` : ""}.`,
      SETTINGS("labs"),
    );
  }

  const max = intake.maxOpenCases;
  add(
    "limit",
    max === 0 ? "attention" : max === null ? "optional" : "ready",
    "Limit on open trips",
    max === 0
      ? "Set to 0: no new requests are taken now."
      : max === null
        ? "No limit. For a small start set how many trips your team can handle."
        : `At most ${max} open ${max === 1 ? "trip" : "trips"} at a time.`,
    SETTINGS("labs"),
  );

  add(
    "partners",
    partners > 0 ? "ready" : "optional",
    "Travel partners",
    partners > 0
      ? `${partners} approved.`
      : "None approved yet. Trips work without them.",
    // Closed while the switch is off.
    enabled ? "/admin/travel-partners" : null,
  );

  add(
    "fee",
    fee ? "ready" : "optional",
    "Coordination fee",
    fee
      ? "Set. Patients can choose to pay it."
      : "Not complete, so nobody is asked to pay. Fill in the amount, GST rate and all three refund shares to use it.",
    SETTINGS("labs"),
  );

  const pay = getPaymentsAvailability();
  if (!pay.available) {
    add(
      "payments",
      fee ? "attention" : "optional",
      "Online payments",
      "Not set up. Save the Razorpay key id, key secret and webhook secret together in Settings, or set all three on the server.",
      SETTINGS("payments"),
    );
  } else if (pay.provider === "sandbox") {
    add(
      "payments",
      "attention",
      "Online payments",
      "Test payments only: no real money moves.",
      SETTINGS("payments"),
    );
  } else {
    const live = pay.publicKey?.startsWith("rzp_live_");
    add(
      "payments",
      live ? "ready" : "attention",
      "Online payments",
      live
        ? "Razorpay with live keys."
        : "Razorpay with test keys: no real money moves.",
      SETTINGS("payments"),
    );
  }

  add(
    "seller",
    sellerName ? "ready" : fee ? "attention" : "optional",
    "Seller name on invoices",
    sellerName
      ? "Set."
      : "Not set. Invoices show DoctorX instead of your registered company name.",
    SETTINGS("payments"),
  );
  const taxed = fee !== null && fee.gstRateBps > 0;
  add(
    "gstin",
    gstin ? "ready" : taxed ? "attention" : "optional",
    "GSTIN on invoices",
    gstin
      ? "Set."
      : taxed
        ? "Not set, but the coordination fee has GST."
        : "Not set. Needed once you charge GST.",
    SETTINGS("payments"),
  );

  const s3 =
    storage.provider === "s3" &&
    storage.bucket &&
    storage.accessKeyId &&
    storage.secretAccessKey;
  add(
    "storage",
    s3 ? "ready" : "attention",
    "File storage",
    s3
      ? "Health records go to your storage bucket. Use Run test in Settings to check it."
      : storage.provider === "s3"
        ? "A storage bucket is chosen, but its name or keys are missing."
        : "Health records are kept on the server's own disk. Use a storage bucket, or make sure this disk is kept and backed up.",
    SETTINGS("storage"),
  );

  const mail = await getIntegrationStatus(db, "email");
  // Keys on the server can lack a sender address; saved keys always have one.
  const email = mail.source === "settings" || (mail.source === "server" && Boolean(process.env.EMAIL_FROM?.trim()));
  add(
    "email",
    email ? "ready" : "attention",
    "Email",
    email
      ? mail.message
      : "Not ready. Save the Resend API key and From address together in Settings, or set RESEND_API_KEY and EMAIL_FROM on the server. Trip notices do not use email, but sign-in and booking messages do.",
    SETTINGS("email"),
  );
  const mode = process.env.PUSH_PROVIDER?.trim().toLowerCase();
  const push = !mode || mode === "expo";
  add(
    "push",
    push ? "ready" : "attention",
    "Phone notifications",
    push
      ? "On for people who allowed them in the app."
      : "Off: PUSH_PROVIDER on the server is not expo. Trip notices still reach the inbox.",
    null,
  );

  const age = sweep.at === null ? null : now.getTime() - sweep.at;
  const running = age !== null && age <= SWEEP_LATE_MS;
  add(
    "sweep",
    running ? "ready" : "attention",
    "Reminders",
    running
      ? `The worker last ran them ${Math.max(0, Math.round(age / 60_000))} minutes ago.`
      : !sweep.known
        ? "The job queue cannot be read, so we cannot tell if reminders run. Set REDIS_URL and start the workers."
        : age === null
          ? "The worker has not run them yet. Start the workers."
          : `The worker last ran them ${Math.round(age / 3_600_000)} hours ago. It should every 5 minutes.`,
    "/admin/jobs",
  );

  if (failedRefunds > 0) {
    add(
      "refunds",
      "attention",
      "Refunds",
      `${failedRefunds} coordination fee ${failedRefunds === 1 ? "refund needs" : "refunds need"} a check.`,
      "/admin/payments",
    );
  }
  return { enabled, items };
}
