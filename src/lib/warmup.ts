import { EXERCISES_BY_ID } from "../data/exercises";
import { parseRepRange } from "./progression";
import type { Inventory } from "./resolve";
import type { Exercise, MuscleGroup, Session, Slot } from "./types";

// ── General warm-up ────────────────────────────────────────────────────

export interface WarmupItem {
  id: string;
  name: string;
  /** How much to do, e.g. "10 each way". */
  amount: string;
  /** One line on how to do it. */
  how: string;
  /** Items with a duration get a "start timer" button. */
  seconds?: number;
}

export interface WarmupRoutine {
  title: string;
  items: WarmupItem[];
  /** Roughly how long the whole thing takes, in minutes. */
  minutes: number;
}

const LEG_GROUPS: MuscleGroup[] = ["Quads", "Hamstrings & Glutes", "Calves & Shins"];
const ARM_GROUPS: MuscleGroup[] = ["Biceps", "Triceps", "Forearms"];

/** Easy cardio: the machine version if the gym has one, otherwise something that needs no equipment. */
function cardio(inventory: Inventory): WarmupItem {
  return inventory.cardio === "available"
    ? {
        id: "cardio",
        name: "Easy cardio",
        amount: "3 minutes",
        how: "Bike, treadmill or rower at an easy pace. You should be able to talk the whole time.",
        seconds: 180,
      }
    : {
        id: "cardio",
        name: "Easy cardio",
        amount: "3 minutes",
        how: "Walk briskly, march on the spot, or do slow jumping jacks. Easy pace, just warm.",
        seconds: 180,
      };
}

const UPPER: WarmupItem[] = [
  { id: "arm-circles", name: "Arm circles", amount: "10 forward, 10 back", how: "Big, slow circles with straight arms. Make them a little bigger each time." },
  { id: "arm-swings", name: "Open-and-hug arm swings", amount: "10", how: "Swing both arms wide open, then cross them in front like a hug. Loose and easy." },
  { id: "scap-pushups", name: "Shoulder-blade push-ups", amount: "8", how: "In a push-up position (hands on a bench is fine), keep the arms straight and let the chest sink, then push the floor away." },
  { id: "cat-cow", name: "Cat-cow", amount: "8 slow", how: "On hands and knees, round your back up, then let it dip down. Breathe out as you round." },
];

const ARMS: WarmupItem[] = [
  { id: "wrist-circles", name: "Wrist circles", amount: "10 each way", how: "Make loose fists and draw slow circles with both wrists." },
  { id: "elbow-bends", name: "Slow elbow bends", amount: "10", how: "Arms by your sides: bend and straighten the elbows slowly with no weight. Stop if you feel tingling or a shock feeling." },
];

const LOWER: WarmupItem[] = [
  { id: "leg-swings", name: "Leg swings", amount: "10 front-to-back, 10 side-to-side, each leg", how: "Hold something for balance and swing the leg loosely. Keep your body tall." },
  { id: "bw-squats", name: "Bodyweight squats", amount: "10 slow", how: "Feet shoulder-width, sit down between your heels, pause for a second, stand up." },
  { id: "hip-hinge", name: "Hip hinges", amount: "10", how: "Hands on hips, push your hips back with a flat back and soft knees, then stand tall." },
  { id: "glute-bridges", name: "Glute bridges", amount: "10", how: "Lie on your back, knees bent, lift your hips and squeeze your glutes for 2 seconds." },
  { id: "ankle-calf", name: "Ankle circles and calf raises", amount: "10 each way, then 10 raises", how: "Draw circles with each foot, then rise slowly onto your toes and lower." },
];

/** Whether a session is mostly legs, and whether it trains the arms. Taken from its main (non-optional) exercises. */
export function sessionKind(session: Session): { lower: boolean; arms: boolean } {
  const groups: MuscleGroup[] = [];
  for (const slot of session.slots) {
    if (slot.optional) continue;
    const ex = EXERCISES_BY_ID.get(slot.options[0]);
    if (ex) groups.push(ex.muscleGroup);
  }
  const legs = groups.filter((g) => LEG_GROUPS.includes(g)).length;
  return { lower: legs * 2 > groups.length, arms: groups.some((g) => ARM_GROUPS.includes(g)) };
}

export function warmupFor(session: Session, inventory: Inventory): WarmupRoutine {
  const { lower, arms } = sessionKind(session);
  const items = lower ? [cardio(inventory), ...LOWER] : [cardio(inventory), ...UPPER, ...(arms ? ARMS : [])];
  return { title: lower ? "Legs warm-up" : "Upper-body warm-up", items, minutes: lower ? 6 : arms ? 6 : 5 };
}

// ── Ramp-up sets before heavy lifts ────────────────────────────────────

export interface RampSet {
  /** null when there's no history yet to base it on. */
  weight: number | null;
  reps: number;
}

export interface RampUp {
  sets: RampSet[];
  note?: string;
}

/** Big muscle groups: only these get ramp-up sets, one exercise per group. */
const RAMP_GROUPS: MuscleGroup[] = ["Chest", "Back", "Shoulders", "Quads", "Hamstrings & Glutes"];

const roundTo = (w: number, step: number) => Math.round(w / step) * step;

/**
 * Lighter sets before the working weight: about half for 8 reps, then about 70% for 4.
 * Returns null when a ramp-up isn't needed (very light weights).
 */
export function rampSetsFor(workingWeight: number | null, step = 2.5): RampUp | null {
  if (workingWeight == null) {
    return {
      sets: [
        { weight: null, reps: 8 },
        { weight: null, reps: 4 },
      ],
      note: "First time on this exercise: do 1–2 light sets first, around half the weight you expect to use.",
    };
  }
  if (workingWeight < 10) return null;
  const unit = Math.max(0.5, Math.min(step, 2.5));
  const a = roundTo(workingWeight * 0.5, unit);
  const b = roundTo(workingWeight * 0.7, unit);
  const sets: RampSet[] = [{ weight: a, reps: 8 }];
  if (b > a && b < workingWeight) sets.push({ weight: b, reps: 4 });
  return { sets };
}

export interface RampCandidate {
  slot: Slot;
  exercise: Exercise | null;
  skipped: boolean;
  /** What today's first working set is set to (suggestion or last time). */
  workingWeight: number | null;
}

/** Slot id → ramp-up, for the first main weighted lift of each big muscle group. */
export function planRampUps(rows: RampCandidate[]): Map<string, RampUp> {
  const out = new Map<string, RampUp>();
  const seen = new Set<MuscleGroup>();
  for (const { slot, exercise, skipped, workingWeight } of rows) {
    if (!exercise || skipped || slot.optional) continue;
    if (!RAMP_GROUPS.includes(exercise.muscleGroup) || seen.has(exercise.muscleGroup)) continue;
    seen.add(exercise.muscleGroup);
    if ((exercise.load ?? "weight") !== "weight") continue;
    const low = parseRepRange(slot.reps)?.[0] ?? 10;
    if (low > 10) continue;
    const ramp = rampSetsFor(workingWeight, exercise.increment);
    if (ramp) out.set(slot.id, ramp);
  }
  return out;
}
