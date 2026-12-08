import { useEffect, useRef, useState } from "react";
import { parseRepRange } from "../lib/progression";
import { beep, unlockAudio } from "./RestTimer";
import { Sheet } from "./Sheet";

interface Props {
  exerciseName: string;
  setNumber: number;
  /** The slot's target in seconds, e.g. "15–30". */
  target: string;
  sound: boolean;
  onUse: (seconds: number) => void;
  onClose: () => void;
}

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
const READY_SECONDS = 3;

/** A stopwatch for timed exercises (planks, carries): get-ready countdown, then counts up and beeps at the target. */
export function CounterSheet({ exerciseName, setNumber, target, sound, onUse, onClose }: Props) {
  const range = parseRepRange(target);
  const goal = range && range[1] >= 15 ? range[1] : null;

  const [phase, setPhase] = useState<"idle" | "ready" | "running" | "paused">("idle");
  const [readyLeft, setReadyLeft] = useState(READY_SECONDS);
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0);
  const carried = useRef(0);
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
      if (goal && sec >= goal && !beeped.current) {
        beeped.current = true;
        navigator.vibrate?.([200, 100, 200]);
        if (sound) beep();
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [phase, goal, sound]);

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

  const done = goal != null && elapsed >= goal;

  return (
    <Sheet title="Timer" subtitle={`${exerciseName} · set ${setNumber}`} onClose={onClose}>
      <div className={`counter${done ? " counter--done" : ""}`} aria-live="polite">
        {phase === "ready" ? (
          <>
            <div className="counter__big">{readyLeft}</div>
            <p className="muted">Get ready…</p>
          </>
        ) : (
          <>
            <div className="counter__big">{fmt(elapsed)}</div>
            <p className="muted">
              {goal ? `Target ${target} seconds` : "Hold as long as you can with good form"}
              {done ? " · target reached ✓" : ""}
            </p>
          </>
        )}
      </div>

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

      <button
        type="button"
        className="btn btn--block counter__use"
        disabled={elapsed === 0 || phase === "ready" || phase === "running"}
        onClick={() => (onUse(elapsed), onClose())}
      >
        {phase === "running" ? "Pause to log this set" : `Log set: ${elapsed} s`}
      </button>
    </Sheet>
  );
}
