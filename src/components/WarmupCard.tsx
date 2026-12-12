import { useEffect, useState } from "react";
import type { WarmupRoutine } from "../lib/warmup";

interface Props {
  routine: WarmupRoutine;
  doneIds: string[];
  /** Open by default only while there's still warming up to do. */
  startOpen: boolean;
  onToggle: (id: string) => void;
  onTimer: (seconds: number, label: string) => void;
  onHide: () => void;
}

const fmt = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;

/** A short checklist to do before the first exercise. */
export function WarmupCard({ routine, doneIds, startOpen, onToggle, onTimer, onHide }: Props) {
  const [open, setOpen] = useState(startOpen);
  const done = routine.items.filter((i) => doneIds.includes(i.id)).length;
  const all = done === routine.items.length;
  // Fold the checklist away once the last item is ticked.
  useEffect(() => {
    if (all) setOpen(false);
  }, [all]);

  return (
    <section className={`warmup${all ? " warmup--done" : ""}`} aria-label="Warm-up">
      <button type="button" className="warmup__head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="warmup__icon" aria-hidden="true">
          {all ? "✓" : "🔥"}
        </span>
        <span className="warmup__title">
          <strong>{all ? "Warm-up done" : routine.title}</strong>
          <span className="muted small block">
            {done} of {routine.items.length} · about {routine.minutes} min
          </span>
        </span>
        <span aria-hidden="true">{open ? "▲" : "▼"}</span>
      </button>

      {open && (
        <>
          <ul className="warmup__list">
            {routine.items.map((item) => {
              const on = doneIds.includes(item.id);
              return (
                <li key={item.id} className={on ? "wuitem wuitem--on" : "wuitem"}>
                  <button type="button" className="wuitem__check" aria-pressed={on} aria-label={`${on ? "Undo" : "Done"}: ${item.name}`} onClick={() => onToggle(item.id)}>
                    ✓
                  </button>
                  <span className="wuitem__body">
                    <strong>{item.name}</strong> <span className="muted">· {item.amount}</span>
                    <span className="muted small block">{item.how}</span>
                    {item.seconds && !on && (
                      <button type="button" className="linkbtn wuitem__timer" onClick={() => onTimer(item.seconds!, item.name)}>
                        ⏱ Start {fmt(item.seconds)} timer
                      </button>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="muted tiny">
            Keep it easy: you should feel warmer, not tired. Stop any move that causes pain, tingling or a shock feeling.
          </p>
          <button type="button" className="linkbtn" onClick={onHide}>
            Skip the warm-up today
          </button>
        </>
      )}
    </section>
  );
}
