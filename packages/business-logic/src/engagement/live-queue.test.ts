import { describe, expect, it } from "vitest";
import { buildQueueLine, medianOf, type QueueRow } from "./live-queue";

const now = new Date("2026-12-25T05:00:00Z"); // 10:30 IST
const at = (minFromNow: number) =>
  new Date(now.getTime() + minFromNow * 60_000);
const row = (
  id: string,
  status: QueueRow["status"],
  startMin: number,
  extra: Partial<QueueRow> = {},
): QueueRow => ({
  id,
  status,
  modality: "IN_PERSON",
  startsAt: at(startMin),
  tokenNumber: null,
  ...extra,
});
const byId = (places: ReturnType<typeof buildQueueLine>) =>
  Object.fromEntries(places.map((p) => [p.id, p]));

describe("live queue line", () => {
  it("orders by slot time and counts people ahead", () => {
    const line = byId(
      buildQueueLine(
        [
          row("c", "CHECKED_IN", -5, { tokenNumber: 3 }),
          row("a", "IN_CONSULTATION", -20, {
            consultStartedAt: at(-4),
            tokenNumber: 1,
          }),
          row("b", "CHECKED_IN", -10, { tokenNumber: 2 }),
          row("d", "CONFIRMED", 15),
        ],
        { now, consultMinutes: 10 },
      ),
    );
    expect(line.a!.state).toBe("with_doctor");
    expect([line.b!.position, line.c!.position, line.d!.position]).toEqual([
      1, 2, 3,
    ]);
    expect(line.d!.ahead).toBe(2);
    expect(line.d!.state).toBe("not_arrived");
    // b: 6 min left with "a"; c: 6 + 10; d: 6 + 20 = 26 → rounded up to 30.
    expect(line.b!.waitMinutes).toBe(10);
    expect(line.c!.waitMinutes).toBe(20);
    expect(line.d!.waitMinutes).toBe(30);
  });

  it("never expects a booked patient before their slot", () => {
    const line = byId(
      buildQueueLine([row("x", "CONFIRMED", 90)], { now, consultMinutes: 10 }),
    );
    expect(line.x!.expectedAt.getTime()).toBe(at(90).getTime());
    expect(line.x!.waitMinutes).toBe(90);
  });

  it("doesn't hold walk-ins back to the slot time they were given", () => {
    const line = byId(
      buildQueueLine(
        [
          row("w", "CHECKED_IN", 60, { walkIn: true }),
          row("w2", "CHECKED_IN", 90, { walkIn: true }),
        ],
        { now, consultMinutes: 10 },
      ),
    );
    expect(line.w!.waitMinutes).toBe(0);
    expect(line.w2!.waitMinutes).toBe(10);
    const late = byId(
      buildQueueLine([row("w", "CHECKED_IN", 60, { walkIn: true })], {
        now,
        consultMinutes: 10,
        late: { minutes: 30 },
      }),
    );
    expect(late.w!.waitMinutes).toBe(30);
  });

  it("leaves very late arrivals out of the count, at the back of the line", () => {
    const line = byId(
      buildQueueLine(
        [row("late", "CONFIRMED", -40), row("here", "CHECKED_IN", -10)],
        { now, consultMinutes: 10 },
      ),
    );
    expect(line.here!.ahead).toBe(0);
    expect(line.late!.state).toBe("late_not_arrived");
    expect(line.late!.ahead).toBe(1);
  });

  it("moves estimates for running late and for a timed break", () => {
    const late = byId(
      buildQueueLine([row("p", "CHECKED_IN", 0)], {
        now,
        consultMinutes: 10,
        late: { minutes: 30 },
      }),
    );
    expect(late.p!.waitMinutes).toBe(30);
    const brk = byId(
      buildQueueLine([row("p", "CHECKED_IN", 0), row("q", "CHECKED_IN", 1)], {
        now,
        consultMinutes: 10,
        onBreak: true,
        breakUntil: at(15),
      }),
    );
    expect(brk.p!.waitMinutes).toBe(15);
    expect(brk.q!.waitMinutes).toBe(25);
  });

  it("ignores home visits and finished visits; video visits need no check-in", () => {
    const line = buildQueueLine(
      [
        row("home", "CONFIRMED", 5, { modality: "HOME_VISIT" }),
        row("done", "COMPLETED", -30),
        row("video", "CONFIRMED", -30, { modality: "TELEMEDICINE" }),
      ],
      { now, consultMinutes: 10 },
    );
    expect(line.map((p) => p.id)).toEqual(["video"]);
    expect(line[0]!.state).toBe("waiting");
  });

  it("median", () => {
    expect(medianOf([])).toBeNull();
    expect(medianOf([9, 1, 5])).toBe(5);
    expect(medianOf([4, 8, 1, 10])).toBe(6);
  });
});
