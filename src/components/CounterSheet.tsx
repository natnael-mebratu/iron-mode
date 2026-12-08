import { useEffect, useRef, useState } from "react";
import { parseRepRange } from "../lib/progression";
import { beep, unlockAudio } from "./RestTimer";
import { Sheet } from "./Sheet";

interface Props {
  /** "time" = stopwatch for holds, "reps" = tap counter. */
  mode: "time" | "reps";
  exerciseName: string;
  setNumber: number;
  /** The slot's target, e.g. "15–30" or "8–12". */
  target: string;
  sound: boolean;
  onUse: (value: number) => void;
  onClose: () => void;
}

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
const READY_SECONDS = 3;

/** Counts a hold with a stopwatch, or reps with big taps, then logs the set. */
export function CounterSheet({ mode, exerciseName, setNumber, target, sound, onUse, onClose }: Props) {
  const range = parseRepRange(target);
  const goal = range ? range[1] : null;
  // Holds shorter than 15 seconds are really rep counts typed into a timed slot: no goal beep for those.
  const timedGoal = mode === "time" && goal && goal >= 15 ? goal : null;

  const [count, setCount] = useState(0);
  const [phase, setPhase] = useState<"idle" | "ready" | "running" | "paused">("idle");
  const [readyLeft, setReadyLeft] = useState(READY_SECONDS);
  const [elapsed, setElapsed] = useState(0); // whole seconds
  const startedAt = useRef(0);
  const carried = useRef(0); // seconds counted before the last pause
  const beeped = useRef(false);

  // Keep the screen on while timing, so the phone doesn't lock mid-plank.
  useEffect(() => {
    if (phase !== "running" && phase !== "ready") return;
    let lock: { release(): Promise<void> } | null = null;
    (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock
      ?.request("screen")
      .then((l) => (lock = l))
      .catch(() => undefined);
    return () => void lock?.release().catch(() => undefined);
  }, [phase]);

  useEffect(() => {
    if (phase !== "ready") return;
    setReadyLeft(READY_SECONDS);
    const t0 = Date.now();
    const id = window.setInterval(() => {
      const left = READY_SECONDS - Math.floor((Date.now() - t0) / 1000);
      if (left <= 0) {
        window.clearInterval(id);
        startedAt.current = Date.now();
        setPhase("running");
      } else {
        setReadyLeft(left);
      }
    }, 150);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== "running") return;
    const id = window.setInterval(() => {
      const sec = carried.current + Math.floor((Date.now() - startedAt.current) / 1000);
      setElapsed(sec);
      if (timedGoal && sec >= timedGoal && !beeped.current) {
        beeped.current = true;
        navigator.vibrate?.([200, 100, 200]);
        if (sound) beep();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [phase, timedGoal, sound]);

  const start = () => {
    unlockAudio();
    setPhase("ready");
  };
  const pause = () => {
    carried.current += Math.floor((Date.now() - startedAt.current) / 1000);
    setPhase("paused");
  };
  const resume = () => {
    startedAt.current = Date.now();
    setPhase("running");
  };
  const reset = () => {
    carried.current = 0;
    beeped.current = false;
    setElapsed(0);
    setPhase("idle");
  };
  const tap = (n: number) => {
    unlockAudio();
    navigator.vibrate?.(15);
    setCount((c) => {
      const next = Math.max(0, c + n);
      if (goal && next === goal && n > 0) {
        navigator.vibrate?.([100, 60, 100]);
        if (sound) beep();
      }
      return next;
    });
  };

  const value = mode === "time" ? elapsed : count;
  const done = goal != null && value >= goal;

  return (
    <Sheet title={mode === "time" ? "Hold timer" : "Rep counter"} subtitle={`${exerciseName} · set ${setNumber}`} onClose={onClose}>
      <div className={`counter${done ? " counter--done" : ""}`} aria-live="polite">
        {mode === "time" && phase === "ready" ? (
          <>
            <div className="counter__big">{readyLeft}</div>
            <p className="muted">Get ready…</p>
          </>
        ) : (
          <>
            <div className="counter__big">{mode === "time" ? fmt(elapsed) : count}</div>
            <p className="muted">
              {goal ? `Target ${target}${mode === "time" ? " seconds" : " reps"}` : "Count as you go"}
              {done ? " · target reached ✓" : ""}
            </p>
          </>
        )}
      </div>

      {mode === "time" ? (
        <div className="counter__actions">
          {phase === "idle" && (
            <button type="button" className="btn btn--block counter__main" onClick={start}>
              ▶ Start
            </button>
          )}
          {phase === "ready" && (
            <button type="button" className="btn btn--block btn--ghost counter__main" onClick={reset}>
              Cancel
            </button>
          )}
          {phase === "running" && (
            <button type="button" className="btn btn--block counter__main" onClick={pause}>
              ❚❚ Pause
            </button>
          )}
          {phase === "paused" && (
            <div className="btnrow btnrow--split">
              <button type="button" className="btn counter__main" onClick={resume}>
                ▶ Resume
              </button>
              <button type="button" className="btn btn--ghost counter__main" onClick={reset}>
                Reset
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="counter__actions">
          <button type="button" className="counter__tap" onClick={() => tap(1)} aria-label="Add one rep">
            +1
          </button>
          <div className="btnrow btnrow--split">
            <button type="button" className="btn btn--ghost" onClick={() => tap(-1)} disabled={count === 0}>
              − 1
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setCount(0)} disabled={count === 0}>
              Reset
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        className="btn btn--block counter__use"
        disabled={value === 0 || phase === "ready" || phase === "running"}
        onClick={() => (onUse(value), onClose())}
      >
        {mode === "time" && phase === "running" ? "Pause to log this set" : `Log set: ${mode === "time" ? `${value} s` : `${value} reps`}`}
      </button>
    </Sheet>
  );
}
