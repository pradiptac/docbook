/**
 * Medical tourism case lifecycle: the only place that says which status can
 * follow which, and who may do it. Pure, no database. Web and mobile read
 * `nextStatuses` from the case instead of repeating these rules.
 */
export const TOURISM_CASE_STATUSES = [
  "SUBMITTED",
  "TRIAGE",
  "PROVIDER_MATCHING",
  "OPTIONS_READY",
  "CONFIRMED",
  "IN_PROGRESS",
  "CLOSED",
  "PAUSED",
  "CANCELLED",
] as const;

export type TourismStatus = (typeof TOURISM_CASE_STATUSES)[number];
export type TourismActor = "patient" | "staff";

/** Nothing follows these. */
export const TOURISM_TERMINAL_STATUSES = [
  "CLOSED",
  "CANCELLED",
] as const satisfies readonly TourismStatus[];

const STAFF: readonly TourismActor[] = ["staff"];
const BOTH: readonly TourismActor[] = ["patient", "staff"];

/** Pause and cancel are open to both sides from every open status. */
const SIDE = { PAUSED: BOTH, CANCELLED: BOTH };

const MOVES: Record<
  TourismStatus,
  Partial<Record<TourismStatus, readonly TourismActor[]>>
> = {
  SUBMITTED: { TRIAGE: STAFF, ...SIDE },
  TRIAGE: { PROVIDER_MATCHING: STAFF, ...SIDE },
  PROVIDER_MATCHING: { OPTIONS_READY: STAFF, ...SIDE },
  // The patient picks an option; staff may record that choice for them.
  OPTIONS_READY: { CONFIRMED: BOTH, PROVIDER_MATCHING: STAFF, ...SIDE },
  CONFIRMED: { IN_PROGRESS: STAFF, ...SIDE },
  IN_PROGRESS: { CLOSED: STAFF, ...SIDE },
  // Resuming goes back to `pausedFrom` only; see canMoveTourismCase.
  PAUSED: { CANCELLED: BOTH },
  CLOSED: {},
  CANCELLED: {},
};
const RESUME = BOTH;

export type TourismStage = {
  status: TourismStatus;
  /** Only for PAUSED: where the case was before. */
  pausedFrom?: TourismStatus | null;
};

export function isTourismStatus(v: unknown): v is TourismStatus {
  return (TOURISM_CASE_STATUSES as readonly unknown[]).includes(v);
}

export function isTourismCaseOpen(status: TourismStatus): boolean {
  return !(TOURISM_TERMINAL_STATUSES as readonly TourismStatus[]).includes(
    status,
  );
}

export function canMoveTourismCase(
  from: TourismStage,
  to: TourismStatus,
  actor: TourismActor,
): boolean {
  if (from.status === "PAUSED" && from.pausedFrom === to) {
    return to in MOVES && "PAUSED" in MOVES[to] && RESUME.includes(actor);
  }
  return MOVES[from.status][to]?.includes(actor) ?? false;
}

/** Statuses this person may pick next, in lifecycle order. */
export function nextTourismStatuses(
  from: TourismStage,
  actor: TourismActor,
): TourismStatus[] {
  return TOURISM_CASE_STATUSES.filter((to) =>
    canMoveTourismCase(from, to, actor),
  );
}
