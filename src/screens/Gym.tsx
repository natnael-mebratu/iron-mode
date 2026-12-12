import { EQUIPMENT } from "../data/equipment";
import { PRESETS } from "../data/presets";
import { defaultEquipment, type AppState, type Settings } from "../lib/storage";
import type { Availability } from "../lib/types";

interface Props {
  state: AppState;
  setState: React.Dispatch<React.SetStateAction<AppState>>;
}

const OPTIONS: { value: Availability; label: string }[] = [
  { value: "available", label: "Have it" },
  { value: "unknown", label: "Not sure" },
  { value: "unavailable", label: "Don't have" },
];

const base = import.meta.env.BASE_URL;

export function Gym({ state, setState }: Props) {
  const set = (id: string, value: Availability) =>
    setState((s) => ({ ...s, equipment: { ...s.equipment, [id]: value } }));
  const setSetting = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    setState((s) => ({ ...s, settings: { ...s.settings, [key]: value } }));

  const applyPreset = (id: string) => {
    const preset = PRESETS.find((p) => p.id === id);
    if (!preset) return;
    if (!confirm(`Set your equipment to "${preset.name}"? Your workout history, ratings and notes are kept. You can change any item afterwards.`)) return;
    setState((s) => ({ ...s, equipment: preset.build(), settings: { ...s.settings, newGymPrompt: false } }));
  };

  return (
    <section>
      <h2>My gym</h2>

      <details className="panel switchgym" open={state.settings.newGymPrompt}>
        <summary>
          <strong>Switched gyms?</strong>
          <span className="muted small block">Start your equipment list again. Your history stays.</span>
        </summary>
        <ul className="presetlist">
          {PRESETS.filter((p) => p.id !== "original").map((p) => (
            <li key={p.id}>
              <button type="button" className="swap__pick" onClick={() => applyPreset(p.id)}>
                <strong>{p.name}</strong>
                <span className="muted small block">{p.description}</span>
              </button>
            </li>
          ))}
        </ul>
        {state.settings.newGymPrompt && (
          <button type="button" className="linkbtn" onClick={() => setSetting("newGymPrompt", false)}>
            Keep my equipment as it is
          </button>
        )}
      </details>

      <p className="muted">
        Workouts only use equipment marked <strong>Have it</strong>. "Not sure" is treated as not available. Changes
        rebuild your workouts straight away; if a better exercise becomes possible, you'll see it on the Workout tab.
      </p>

      <ul className="equipment">
        {EQUIPMENT.map((e) => (
          <li key={e.id}>
            <div className="equipment__top">
              {state.settings.ownGymPhotos && e.photos?.[0] && <img className="equipment__photo" src={base + e.photos[0]} alt={`${e.name} at your gym`} loading="lazy" />}
              <div className="equipment__name">
                {e.name}
                {state.settings.ownGymPhotos && e.notes && <span className="muted small block">{e.notes}</span>}
              </div>
            </div>
            <div className="segmented" role="radiogroup" aria-label={e.name}>
              {OPTIONS.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={state.equipment[e.id] === o.value}
                  className={`segmented__opt segmented__opt--${o.value}`}
                  onClick={() => set(e.id, o.value)}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="btn btn--ghost btn--small"
        onClick={() => {
          if (confirm("Reset equipment to the original list?")) setState((s) => ({ ...s, equipment: defaultEquipment() }));
        }}
      >
        Reset equipment list
      </button>

      <h2 className="spaced">Settings</h2>
      <ul className="settings">
        <li>
          <label className="toggle">
            <input type="checkbox" checked={state.settings.elbowFriendly} onChange={(e) => setSetting("elbowFriendly", e.target.checked)} />
            <span>
              <strong>Elbow-friendly mode</strong>
              <span className="muted small block">
                Leaves out exercises that bend the elbow deeply under load (e.g. overhead triceps extensions), which can
                irritate the nerve behind the elbow.
              </span>
            </span>
          </label>
        </li>
        <li>
          <label className="toggle">
            <input type="checkbox" checked={state.settings.showDemoPhotos} onChange={(e) => setSetting("showDemoPhotos", e.target.checked)} />
            <span>
              <strong>Show exercise photos (stock images)</strong>
              <span className="muted small block">
                Start/finish photos from the free Free Exercise DB project, loaded from GitHub when you open an
                exercise. The project marks them public domain, but many appear to come from an older commercial
                site, so they aren't stored in this app. Photos you've viewed stay available offline.
              </span>
            </span>
          </label>
        </li>
        <li>
          <label className="toggle">
            <input type="checkbox" checked={state.settings.warmups} onChange={(e) => setSetting("warmups", e.target.checked)} />
            <span>
              <strong>Warm-ups</strong>
              <span className="muted small block">
                A short checklist before each workout, plus lighter ramp-up sets before your heavy lifts. They never count
                towards your progress.
              </span>
            </span>
          </label>
        </li>
        <li>
          <label className="toggle">
            <input type="checkbox" checked={state.settings.timerSound} onChange={(e) => setSetting("timerSound", e.target.checked)} />
            <span>
              <strong>Rest timer sound</strong>
              <span className="muted small block">The phone also vibrates where supported.</span>
            </span>
          </label>
        </li>
        {state.settings.safetyNoteDismissed && (
          <li>
            <button type="button" className="linkbtn" onClick={() => setSetting("safetyNoteDismissed", false)}>
              Show the safety note again
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}
