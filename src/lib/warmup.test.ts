import { describe, expect, it } from "vitest";
import { EXERCISES_BY_ID } from "../data/exercises";
import { PLANS } from "../data/plans";
import { backupDue, weekSummary } from "./summary";
import { exerciseHistory, personalBest, previousPerformance, sessionVolume, suggest } from "./progression";
import { defaultEquipment, defaultState, sanitize, type WorkoutLog } from "./storage";
import { planRampUps, rampSetsFor, sessionKind, warmupFor } from "./warmup";
import type { Slot } from "./types";

const inventory = defaultEquipment();
const sessions = PLANS.flatMap((p) => p.sessions.map((s) => ({ plan: p.id, session: s })));

describe("general warm-up", () => {
  it("every session in every plan gets a routine with a cardio start and at least 4 moves", () => {
    for (const { plan, session } of sessions) {
      const r = warmupFor(session, inventory);
      expect(r.items[0].id, `${plan}/${session.id}`).toBe("cardio");
      expect(r.items.length, `${plan}/${session.id}`).toBeGreaterThanOrEqual(5);
      expect(new Set(r.items.map((i) => i.id)).size).toBe(r.items.length);
      expect(r.minutes).toBeGreaterThanOrEqual(5);
    }
  });

  it("leg sessions get the legs routine, everything else the upper-body routine", () => {
    const kind = (id: string) => sessionKind(sessions.find((s) => s.session.id === id)!.session);
    for (const legs of ["legs-a", "legs-b", "legs", "u5-lower", "u5-legs"]) expect(kind(legs).lower, legs).toBe(true);
    for (const upper of ["shoulders-arms", "chest-triceps", "back-biceps", "push", "pull", "u5-upper", "u5-push", "u5-pull"]) expect(kind(upper).lower, upper).toBe(false);
    const names = (id: string) => warmupFor(sessions.find((s) => s.session.id === id)!.session, inventory).items.map((i) => i.id);
    expect(names("legs-a")).toContain("bw-squats");
    expect(names("legs-a")).not.toContain("arm-circles");
    expect(names("push")).toContain("arm-circles");
    expect(names("push")).not.toContain("bw-squats");
  });

  it("adds gentle wrist and elbow moves only on days that train the arms", () => {
    const has = (id: string) => warmupFor(sessions.find((s) => s.session.id === id)!.session, inventory).items.some((i) => i.id === "elbow-bends");
    expect(has("shoulders-arms")).toBe(true);
    expect(has("back-biceps")).toBe(true);
    expect(has("u5-upper")).toBe(true);
    expect(has("legs-a")).toBe(false);
  });

  it("the elbow move tells you to stop at tingling", () => {
    const item = warmupFor(sessions.find((s) => s.session.id === "shoulders-arms")!.session, inventory).items.find((i) => i.id === "elbow-bends")!;
    expect(item.how.toLowerCase()).toContain("stop");
  });

  it("cardio uses a machine only when the gym has one", () => {
    const session = sessions[0].session;
    expect(warmupFor(session, inventory).items[0].how).toMatch(/jumping jacks/i);
    expect(warmupFor(session, { ...inventory, cardio: "available" }).items[0].how).toMatch(/treadmill/i);
    expect(warmupFor(session, { ...inventory, cardio: "unavailable" }).items[0].how).toMatch(/jumping jacks/i);
  });
});

describe("ramp-up sets", () => {
  it("builds about 50% for 8 and 70% for 4, rounded to usable weights", () => {
    expect(rampSetsFor(100)?.sets).toEqual([{ weight: 50, reps: 8 }, { weight: 70, reps: 4 }]);
    expect(rampSetsFor(60)?.sets).toEqual([{ weight: 30, reps: 8 }, { weight: 42.5, reps: 4 }]);
    expect(rampSetsFor(27.5, 2.5)?.sets).toEqual([{ weight: 15, reps: 8 }, { weight: 20, reps: 4 }]);
  });

  it("always goes lighter than the working weight and never repeats a weight", () => {
    for (let w = 10; w <= 250; w += 2.5) {
      const r = rampSetsFor(w)!;
      let last = 0;
      for (const s of r.sets) {
        expect(s.weight!, `${w}`).toBeLessThan(w);
        expect(s.weight!, `${w}`).toBeGreaterThan(last);
        last = s.weight!;
      }
    }
  });

  it("skips very light weights, and says 'start light' with no history", () => {
    expect(rampSetsFor(8)).toBeNull();
    const first = rampSetsFor(null)!;
    expect(first.sets.every((s) => s.weight === null)).toBe(true);
    expect(first.note).toMatch(/first time/i);
  });

  const slot = (id: string, reps: string, optional = false): Slot => ({ id, options: [], sets: 3, reps, restSec: 90, optional });
  const row = (id: string, exerciseId: string, reps: string, weight: number | null, opts: { optional?: boolean; skipped?: boolean } = {}) => ({
    slot: slot(id, reps, opts.optional),
    exercise: EXERCISES_BY_ID.get(exerciseId) ?? null,
    skipped: !!opts.skipped,
    workingWeight: weight,
  });

  it("gives only the first heavy lift of each big muscle a ramp-up", () => {
    const plan = planRampUps([
      row("a", "chest-press-machine", "8–12", 40),
      row("b", "plate-incline-press", "8–12", 30), // second chest lift: no ramp
      row("c", "lat-pulldown", "8–12", 50),
      row("d", "db-lateral-raise", "12–15", 10), // light isolation work
      row("e", "ez-preacher-curl", "8–12", 20), // arms are not ramped
      row("f", "plate-machine-squat", "8–12", 60),
    ]);
    expect([...plan.keys()].sort()).toEqual(["a", "c", "f"]);
  });

  it("ignores optional, skipped, bodyweight and timed exercises", () => {
    const plan = planRampUps([
      row("a", "chest-press-machine", "8–12", 40, { skipped: true }),
      row("b", "plate-incline-press", "8–12", 30, { optional: true }),
      row("c", "push-up", "10–15", null),
      row("d", "lat-pulldown", "8–12", 50),
    ]);
    // chest's first non-skipped, non-optional exercise is the push-up (bodyweight): no ramp for chest.
    expect([...plan.keys()]).toEqual(["d"]);
  });

  it("covers the first lift of the day for every default session", () => {
    for (const { plan, session } of sessions) {
      const rows = session.slots.map((sl) => ({ slot: sl, exercise: EXERCISES_BY_ID.get(sl.options[0]) ?? null, skipped: false, workingWeight: 40 }));
      const ramps = planRampUps(rows);
      expect(ramps.size, `${plan}/${session.id}`).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("warm-up sets never count as training", () => {
  const withWarmups = (): WorkoutLog => ({
    date: "2026-10-01",
    planId: "current-split",
    sessionId: "chest-triceps",
    entries: {
      s: {
        exerciseId: "chest-press-machine",
        sets: [{ weight: 40, reps: 10, done: true }],
        warmupSets: [
          { weight: 500, reps: 99, done: true },
          { weight: 600, reps: 99, done: true },
        ],
      },
    },
  });

  it("is ignored by volume, history, personal bests, last-time and the next-weight suggestion", () => {
    const log = withWarmups();
    expect(sessionVolume(log)).toEqual({ sets: 1, volume: 400 });
    const logs = { [log.date]: log };
    expect(exerciseHistory(logs, "chest-press-machine", "2026-10-09")[0]).toMatchObject({ topWeight: 40, volume: 400 });
    expect(personalBest(logs, "chest-press-machine", "2026-10-09")).toMatchObject({ weight: 40, reps: 10 });
    const prev = previousPerformance(logs, "chest-press-machine", "2026-10-09")!;
    expect(prev.log.sets).toHaveLength(1);
    const slot: Slot = { id: "s", options: [], sets: 1, reps: "8–10", restSec: 90 };
    expect(suggest(EXERCISES_BY_ID.get("chest-press-machine")!, slot, prev).weight).toBe(42.5);
  });

  it("is ignored by the weekly summary", () => {
    const state = defaultState();
    state.logs = { "2026-10-26": { ...withWarmups(), date: "2026-10-26" } };
    const w = weekSummary(state, new Date(2026, 9, 28));
    expect(w.sets).toBe(1);
    expect(w.volume).toBe(400);
    expect(backupDue(state, new Date(2026, 10, 15))).toBe(false);
  });

  it("a workout with only warm-up sets isn't counted as a workout", () => {
    const state = defaultState();
    const log = withWarmups();
    log.entries.s.sets = [];
    state.logs = { [log.date]: log };
    expect(weekSummary(state, new Date(2026, 9, 1)).done).toBe(0);
  });
});

describe("saving warm-ups", () => {
  it("round-trips ticked items, hidden warm-ups and ramp-up sets, dropping junk", () => {
    const s = sanitize({
      version: 2,
      settings: { warmups: false },
      logs: {
        "2026-10-24": {
          planId: "current-split",
          sessionId: "legs-a",
          entries: { a: { exerciseId: "leg-press", sets: [], warmupSets: [{ weight: 50, reps: 8, done: true }, "x", { weight: -1, reps: 4, done: false }] } },
          warmup: ["cardio", "bw-squats", 5],
          warmupOff: true,
        },
      },
    });
    expect(s.settings.warmups).toBe(false);
    const day = s.logs["2026-10-24"];
    expect(day.warmup).toEqual(["cardio", "bw-squats"]);
    expect(day.warmupOff).toBe(true);
    expect(day.entries.a.warmupSets).toEqual([
      { weight: 50, reps: 8, done: true },
      { weight: null, reps: null, done: false },
      { weight: null, reps: 4, done: false },
    ]);
  });

  it("existing data gets warm-ups switched on by default", () => {
    expect(sanitize({ version: 2, settings: {} }).settings.warmups).toBe(true);
    expect(defaultState().settings.warmups).toBe(true);
  });
});
