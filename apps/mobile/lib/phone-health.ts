import * as SecureStore from "expo-secure-store";
import { buildPhoneDays, istDayOf, shiftDay, type PhoneKind } from "@docbook/validation";
import { api } from "@/lib/api";
import { healthSource } from "@/lib/health-source";

/**
 * Phone sync for the health tracker. Runs when the app opens, on pull to
 * refresh and on "Update now"; never in the background. Only the phone that
 * connected an account syncs it, so a shared phone never mixes two people.
 */

const KEY = "docbook.phone-health";
/** The first sync goes back this far: Health Connect gives no more than 30 days. */
const FIRST_DAYS = 30;
/** Later ones read the last days again, because watches hand data over late. */
const AGAIN_DAYS = 3;
const BATCH = 7;
const QUIET_MS = 15 * 60_000;

type Local = { userId: string; deviceId: string };
async function local(userId: string): Promise<string | null> {
  const raw = await SecureStore.getItemAsync(KEY).catch(() => null);
  try {
    const v = raw ? (JSON.parse(raw) as Local) : null;
    return v?.userId === userId ? v.deviceId : null;
  } catch {
    return null;
  }
}

/** True when this phone is the one that connected the account. */
export const isThisPhone = async (userId: string) => (await local(userId)) != null;

/** Asks for the kinds and connects. Gives back what was allowed; an empty list means nothing was. */
export async function connectThisPhone(userId: string, kinds: PhoneKind[]): Promise<PhoneKind[]> {
  if (!healthSource) return [];
  const allowed = await healthSource.ask(kinds);
  if (!allowed.length) return [];
  const deviceId =
    (await local(userId)) ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  await api.connectPhoneHealth({ platform: healthSource.platform, deviceId, kinds: allowed });
  await SecureStore.setItemAsync(KEY, JSON.stringify({ userId, deviceId } satisfies Local));
  return allowed;
}

export async function disconnectThisPhone(deleteData: boolean) {
  await api.disconnectPhoneHealth(deleteData);
  await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
}

let running: Promise<boolean> | null = null;
let lastRun = 0;

/** Reads the phone and sends whole days. `all` reads the first 30 days again. Gives false when there was nothing to do. */
export function syncThisPhone(userId: string, all = false): Promise<boolean> {
  running ??= run(userId, all).finally(() => {
    running = null;
  });
  return running;
}

/** For when the app opens: quiet, and at most every 15 minutes. */
export async function syncOnOpen(userId: string) {
  if (!healthSource || Date.now() - lastRun < QUIET_MS) return;
  await syncThisPhone(userId).catch(() => undefined);
}

async function run(userId: string, all: boolean): Promise<boolean> {
  const deviceId = await local(userId);
  if (!healthSource || !deviceId) return false;
  const { enabled, link } = await api.getPhoneHealth();
  if (!enabled || !link || (await healthSource.status()) !== "ready") return false;
  lastRun = Date.now();
  const today = istDayOf(new Date());
  const oldest = shiftDay(today, -(FIRST_DAYS - 1));
  const again = link.lastSyncAt && !all ? shiftDay(istDayOf(link.lastSyncAt), -AGAIN_DAYS) : oldest;
  // Oldest first, a week at a time: the server calls a sync finished only when today arrives, so one that stops half way runs again.
  for (let from = again < oldest ? oldest : again; from <= today; from = shiftDay(from, BATCH)) {
    const end = shiftDay(from, BATCH - 1);
    const to = end > today ? today : end;
    const raw = await healthSource.read(link.kinds, from, to);
    await api.syncPhoneHealth({ deviceId, days: buildPhoneDays(raw, from, to) });
  }
  return true;
}
