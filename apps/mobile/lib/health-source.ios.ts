import { Linking } from "react-native";
import {
  isHealthDataAvailable,
  queryCategorySamples,
  queryCorrelationSamples,
  queryQuantitySamples,
  queryStatisticsCollectionForQuantity,
  queryWorkoutSamples,
  requestAuthorization,
  WorkoutActivityType,
  type ObjectTypeIdentifier,
} from "@kingstinct/react-native-healthkit";
import { istDayOf, istDayStart, shiftDay, type PhoneKind, type PhoneRaw } from "@docbook/validation";
import type { HealthSource } from "./health-source";

/** Apple Health (iPhone). Read only: nothing is ever written. */

const TYPES: Record<PhoneKind, ObjectTypeIdentifier[]> = {
  steps: ["HKQuantityTypeIdentifierStepCount"],
  distance: ["HKQuantityTypeIdentifierDistanceWalkingRunning"],
  calories: ["HKQuantityTypeIdentifierActiveEnergyBurned"],
  workouts: ["HKWorkoutTypeIdentifier"],
  heart: ["HKQuantityTypeIdentifierHeartRate"],
  resting: ["HKQuantityTypeIdentifierRestingHeartRate"],
  sleep: ["HKCategoryTypeIdentifierSleepAnalysis"],
  weight: ["HKQuantityTypeIdentifierBodyMass"],
  // Apple asks for the two numbers, never for the pair.
  bp: ["HKQuantityTypeIdentifierBloodPressureSystolic", "HKQuantityTypeIdentifierBloodPressureDiastolic"],
  sugar: ["HKQuantityTypeIdentifierBloodGlucose"],
};

const A = WorkoutActivityType;
const WORKOUT: Record<number, string> = Object.fromEntries([
  ...[A.walking, A.hiking].map((k) => [k, "Walk"]),
  [A.running, "Run"],
  [A.cycling, "Cycle"],
  ...[A.yoga, A.pilates, A.flexibility].map((k) => [k, "Yoga"]),
  ...[
    A.traditionalStrengthTraining,
    A.functionalStrengthTraining,
    A.coreTraining,
    A.highIntensityIntervalTraining,
    A.elliptical,
    A.rowing,
  ].map((k) => [k, "Gym"]),
  [A.swimming, "Swim"],
  ...[A.cardioDance, A.socialDance, A.dance].map((k) => [k, "Dance"]),
  ...[A.badminton, A.basketball, A.cricket, A.soccer, A.tableTennis, A.tennis, A.volleyball].map((k) => [k, "Sport"]),
]);
/** HKCategoryValueSleepAnalysis: asleep, core, deep and REM. In bed (0) and awake (2) are not sleep. */
const ASLEEP: number[] = [1, 3, 4, 5];
const HOUR = 3_600_000;
/** No limit on the number of samples. */
const ALL = 0;

async function read(kinds: PhoneKind[], from: string, to: string): Promise<PhoneRaw> {
  const start = istDayStart(from);
  const end = new Date(Math.min(istDayStart(shiftDay(to, 1)).getTime(), Date.now()));
  const date = { startDate: start, endDate: end, strictStartDate: true };
  const raw: PhoneRaw = {};
  const when = async (kind: PhoneKind, work: () => Promise<void>) => {
    if (kinds.includes(kind)) await work().catch(() => undefined);
  };
  /** Sums in 24 hour blocks from midnight in India. Apple Health itself counts a phone and a watch once. */
  const sums = async (
    id:
      "HKQuantityTypeIdentifierStepCount" | "HKQuantityTypeIdentifierDistanceWalkingRunning" | "HKQuantityTypeIdentifierActiveEnergyBurned",
    unit: "count" | "km" | "kcal",
  ) =>
    (await queryStatisticsCollectionForQuantity(id, ["cumulativeSum"], start, { hour: 24 }, { filter: { date }, unit })).flatMap((s) =>
      s.startDate && s.sumQuantity ? [{ date: istDayOf(s.startDate), value: s.sumQuantity.quantity }] : [],
    );
  await when("steps", async () => void (raw.steps = await sums("HKQuantityTypeIdentifierStepCount", "count")));
  await when("distance", async () => void (raw.distanceKm = await sums("HKQuantityTypeIdentifierDistanceWalkingRunning", "km")));
  await when("calories", async () => void (raw.calories = await sums("HKQuantityTypeIdentifierActiveEnergyBurned", "kcal")));
  await when("resting", async () => {
    const list = await queryStatisticsCollectionForQuantity(
      "HKQuantityTypeIdentifierRestingHeartRate",
      ["discreteAverage"],
      start,
      { hour: 24 },
      { filter: { date }, unit: "count/min" },
    );
    raw.resting = list.flatMap((s) =>
      s.startDate && s.averageQuantity ? [{ date: istDayOf(s.startDate), value: s.averageQuantity.quantity }] : [],
    );
  });
  await when("heart", async () => {
    const list = await queryStatisticsCollectionForQuantity(
      "HKQuantityTypeIdentifierHeartRate",
      ["discreteMin", "discreteAverage", "discreteMax"],
      start,
      { hour: 1 },
      { filter: { date }, unit: "count/min" },
    );
    raw.heart = list.flatMap((s) =>
      s.startDate && s.minimumQuantity && s.averageQuantity && s.maximumQuantity
        ? [
            {
              start: s.startDate.toISOString(),
              low: s.minimumQuantity.quantity,
              avg: s.averageQuantity.quantity,
              high: s.maximumQuantity.quantity,
            },
          ]
        : [],
    );
  });
  await when("sleep", async () => {
    const list = await queryCategorySamples("HKCategoryTypeIdentifierSleepAnalysis", {
      limit: ALL,
      filter: { date: { startDate: new Date(start.getTime() - 24 * HOUR), endDate: end } },
    });
    raw.sleep = list
      .filter((s) => ASLEEP.includes(Number(s.value)))
      .map((s) => ({ start: s.startDate.toISOString(), end: s.endDate.toISOString() }));
  });
  await when("workouts", async () => {
    raw.workouts = (await queryWorkoutSamples({ limit: ALL, filter: { date } })).map((w) => ({
      id: w.uuid,
      start: w.startDate.toISOString(),
      end: w.endDate.toISOString(),
      kind: WORKOUT[w.workoutActivityType] ?? "Workout",
    }));
  });

  const readings: NonNullable<PhoneRaw["readings"]> = [];
  let whole = true;
  const reading = async (kind: PhoneKind, work: () => Promise<void>) => {
    if (kinds.includes(kind)) await work().catch(() => void (whole = false));
  };
  await reading("weight", async () => {
    for (const s of await queryQuantitySamples("HKQuantityTypeIdentifierBodyMass", { limit: ALL, filter: { date }, unit: "kg" }))
      readings.push({ id: s.uuid, type: "weight", value: s.quantity, takenAt: s.startDate.toISOString() });
  });
  await reading("bp", async () => {
    for (const c of await queryCorrelationSamples("HKCorrelationTypeIdentifierBloodPressure", { limit: ALL, filter: { date } })) {
      const part = (id: string) => c.objects.find((o) => "quantityType" in o && o.quantityType === id);
      const top = part("HKQuantityTypeIdentifierBloodPressureSystolic");
      const bottom = part("HKQuantityTypeIdentifierBloodPressureDiastolic");
      if (top && bottom && "quantity" in top && "quantity" in bottom)
        readings.push({ id: c.uuid, type: "bp", value: top.quantity, value2: bottom.quantity, takenAt: c.startDate.toISOString() });
    }
  });
  await reading("sugar", async () => {
    for (const s of await queryQuantitySamples("HKQuantityTypeIdentifierBloodGlucose", { limit: ALL, filter: { date }, unit: "mg/dL" }))
      readings.push({
        id: s.uuid,
        type: "sugar",
        value: s.quantity,
        context: Number((s.metadata as Record<string, unknown> | undefined)?.HKBloodGlucoseMealTime) === 2 ? "after_meal" : null,
        takenAt: s.startDate.toISOString(),
      });
  });
  // The server takes a list as complete, so a list with a gap is not sent.
  if (whole && kinds.some((k) => k === "weight" || k === "bp" || k === "sugar")) raw.readings = readings;
  return raw;
}

export const healthSource: HealthSource | null = {
  platform: "apple_health",
  status: async () => (isHealthDataAvailable() ? "ready" : "none"),
  async ask(kinds) {
    await requestAuthorization({ toRead: kinds.flatMap((k) => TYPES[k]) });
    // Apple never says what was refused: those kinds simply read as empty.
    return kinds;
  },
  read,
  openSettings: () => void Linking.openURL("x-apple-health://").catch(() => undefined),
};
