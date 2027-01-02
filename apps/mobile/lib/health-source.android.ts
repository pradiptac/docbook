import { Linking } from "react-native";
import {
  aggregateGroupByDuration,
  ExerciseType,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  readRecords,
  RelationToMeal,
  requestPermission,
  SdkAvailabilityStatus,
  SleepStageType,
  type AggregateResultRecordType,
  type RecordResult,
  type RecordType,
} from "react-native-health-connect";
import { istDayOf, istDayStart, shiftDay, type PhoneKind, type PhoneRaw } from "@docbook/validation";
import type { HealthSource } from "./health-source";

/** Health Connect (Android). Read only: no write permission is ever asked for. */

const RECORD = {
  steps: "Steps",
  distance: "Distance",
  calories: "ActiveCaloriesBurned",
  workouts: "ExerciseSession",
  heart: "HeartRate",
  resting: "RestingHeartRate",
  sleep: "SleepSession",
  weight: "Weight",
  bp: "BloodPressure",
  sugar: "BloodGlucose",
} as const satisfies Record<PhoneKind, RecordType>;

const T = ExerciseType;
const WORKOUT: Record<number, string> = Object.fromEntries([
  ...[T.WALKING, T.HIKING].map((k) => [k, "Walk"]),
  ...[T.RUNNING, T.RUNNING_TREADMILL].map((k) => [k, "Run"]),
  ...[T.BIKING, T.BIKING_STATIONARY].map((k) => [k, "Cycle"]),
  ...[T.YOGA, T.PILATES, T.STRETCHING].map((k) => [k, "Yoga"]),
  ...[T.STRENGTH_TRAINING, T.WEIGHTLIFTING, T.CALISTHENICS, T.ELLIPTICAL, T.ROWING_MACHINE, T.HIGH_INTENSITY_INTERVAL_TRAINING].map((k) => [
    k,
    "Gym",
  ]),
  ...[T.SWIMMING_POOL, T.SWIMMING_OPEN_WATER].map((k) => [k, "Swim"]),
  [T.DANCING, "Dance"],
  ...[T.BADMINTON, T.BASKETBALL, T.CRICKET, T.SOCCER, T.TABLE_TENNIS, T.TENNIS, T.VOLLEYBALL].map((k) => [k, "Sport"]),
]);
const ASLEEP: number[] = [SleepStageType.SLEEPING, SleepStageType.LIGHT, SleepStageType.DEEP, SleepStageType.REM];
const HOUR = 3_600_000;
const iso = (d: Date) => d.toISOString();

async function all<K extends RecordType>(type: K, start: Date, end: Date): Promise<RecordResult<K>[]> {
  const out: RecordResult<K>[] = [];
  let pageToken: string | undefined;
  do {
    const page = await readRecords(type, {
      timeRangeFilter: { operator: "between", startTime: iso(start), endTime: iso(end) },
      pageSize: 1000,
      pageToken,
    });
    out.push(...page.records);
    pageToken = page.pageToken || undefined;
  } while (pageToken);
  return out;
}

/** Totals in blocks that start at midnight in India, whatever time zone the phone is in. Health Connect itself counts a phone and a watch once. */
function grouped<K extends AggregateResultRecordType>(recordType: K, start: Date, end: Date, hours: number) {
  return aggregateGroupByDuration<K>({
    recordType,
    timeRangeFilter: { operator: "between", startTime: iso(start), endTime: iso(end) },
    timeRangeSlicer: { duration: "HOURS", length: hours },
  });
}

async function read(kinds: PhoneKind[], from: string, to: string): Promise<PhoneRaw> {
  await initialize();
  const start = istDayStart(from);
  const end = new Date(Math.min(istDayStart(shiftDay(to, 1)).getTime(), Date.now()));
  const raw: PhoneRaw = {};
  /** One kind that fails (its permission was taken back, say) does not stop the others. */
  const when = async (kind: PhoneKind, work: () => Promise<void>) => {
    if (kinds.includes(kind)) await work().catch(() => undefined);
  };
  await when("steps", async () => {
    raw.steps = (await grouped("Steps", start, end, 24)).map((g) => ({ date: istDayOf(g.startTime), value: g.result.COUNT_TOTAL }));
  });
  await when("distance", async () => {
    raw.distanceKm = (await grouped("Distance", start, end, 24)).map((g) => ({
      date: istDayOf(g.startTime),
      value: g.result.DISTANCE.inKilometers,
    }));
  });
  await when("calories", async () => {
    raw.calories = (await grouped("ActiveCaloriesBurned", start, end, 24)).map((g) => ({
      date: istDayOf(g.startTime),
      value: g.result.ACTIVE_CALORIES_TOTAL.inKilocalories,
    }));
  });
  await when("resting", async () => {
    raw.resting = (await grouped("RestingHeartRate", start, end, 24)).map((g) => ({
      date: istDayOf(g.startTime),
      value: g.result.BPM_AVG,
    }));
  });
  await when("heart", async () => {
    // Blocks start on the hour in India, because `start` is midnight there.
    raw.heart = (await grouped("HeartRate", start, end, 1))
      .filter((g) => g.result.MEASUREMENTS_COUNT > 0)
      .map((g) => ({ start: g.startTime, low: g.result.BPM_MIN, avg: g.result.BPM_AVG, high: g.result.BPM_MAX }));
  });
  await when("sleep", async () => {
    raw.sleep = (await all("SleepSession", new Date(start.getTime() - 24 * HOUR), end)).flatMap((s) => {
      const stages = (s.stages ?? []).filter((x) => ASLEEP.includes(x.stage));
      return stages.length ? stages.map((x) => ({ start: x.startTime, end: x.endTime })) : [{ start: s.startTime, end: s.endTime }];
    });
  });
  await when("workouts", async () => {
    raw.workouts = (await all("ExerciseSession", start, end)).flatMap((w) =>
      w.metadata?.id ? [{ id: w.metadata.id, start: w.startTime, end: w.endTime, kind: WORKOUT[w.exerciseType] ?? "Workout" }] : [],
    );
  });

  const readings: NonNullable<PhoneRaw["readings"]> = [];
  let whole = true;
  const reading = async (kind: PhoneKind, work: () => Promise<void>) => {
    if (kinds.includes(kind)) await work().catch(() => void (whole = false));
  };
  await reading("weight", async () => {
    for (const r of await all("Weight", start, end))
      if (r.metadata?.id) readings.push({ id: r.metadata.id, type: "weight", value: r.weight.inKilograms, takenAt: r.time });
  });
  await reading("bp", async () => {
    for (const r of await all("BloodPressure", start, end))
      if (r.metadata?.id)
        readings.push({
          id: r.metadata.id,
          type: "bp",
          value: r.systolic.inMillimetersOfMercury,
          value2: r.diastolic.inMillimetersOfMercury,
          takenAt: r.time,
        });
  });
  await reading("sugar", async () => {
    for (const r of await all("BloodGlucose", start, end))
      if (r.metadata?.id)
        readings.push({
          id: r.metadata.id,
          type: "sugar",
          value: r.level.inMilligramsPerDeciliter,
          context:
            r.relationToMeal === RelationToMeal.FASTING ? "fasting" : r.relationToMeal === RelationToMeal.AFTER_MEAL ? "after_meal" : null,
          takenAt: r.time,
        });
  });
  // The server takes a list as complete, so a list with a gap is not sent.
  if (whole && kinds.some((k) => k === "weight" || k === "bp" || k === "sugar")) raw.readings = readings;
  return raw;
}

export const healthSource: HealthSource | null = {
  platform: "health_connect",
  async status() {
    const s = await getSdkStatus().catch(() => SdkAvailabilityStatus.SDK_UNAVAILABLE);
    if (s === SdkAvailabilityStatus.SDK_AVAILABLE) return "ready";
    return s === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED ? "install" : "none";
  },
  async ask(kinds) {
    await initialize();
    await requestPermission(kinds.map((k) => ({ accessType: "read" as const, recordType: RECORD[k] })));
    const granted = await getGrantedPermissions();
    return kinds.filter((k) => granted.some((g) => g.accessType === "read" && g.recordType === RECORD[k]));
  },
  read,
  openStore: () => Linking.openURL("market://details?id=com.google.android.apps.healthdata"),
  openSettings: openHealthConnectSettings,
};
