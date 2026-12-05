import { stageOf, type LifeId } from '../../simulation';
import styles from './explorer.module.css';

interface Props {
  age: number;
  birthYear: number;
  pending: LifeId[];
  complete: boolean;
  live: boolean;
  auto: Record<LifeId, boolean>;
  onAdvance: (years: number) => void;
  onToNextDecision: () => void;
  onToggleLive: () => void;
  onAuto: (life: LifeId, on: boolean) => void;
  speed: 'slow' | 'normal' | 'fast';
  onSpeed: (s: 'slow' | 'normal' | 'fast') => void;
}

/** Annual progression: both lives advance together, one year at a time. */
export function ProgressionBar({ age, birthYear, pending, complete, live, auto, onAdvance, onToNextDecision, onToggleLive, onAuto, speed, onSpeed }: Props) {
  const blocked = pending.length > 0 || complete;
  const status = complete
    ? null
    : pending.length
      ? `${pending.map((l) => `Life ${l}`).join(' and ')} must decide before age ${age + 1}. ${pending.length === 1 ? `Life ${pending[0] === 'A' ? 'B' : 'A'} waits at ${age}.` : ''}`
      : null;
  return (
    <div className={styles.progression} role="group" aria-label="Annual progression">
      <div className={styles.progAge} aria-live="polite">
        <strong>Age {age}</strong>
        <span>{birthYear + age} · {stageOf(age)}</span>
      </div>
      <div className={styles.progAuto}>
        {(['A', 'B'] as const).map((l) => (
          <label key={l} data-life={l} title="The character makes every decision in this life themselves, in character">
            <input type="checkbox" checked={auto[l]} onChange={(e) => onAuto(l, e.target.checked)} />
            <i aria-hidden="true" />
            Life {l}: character decides
          </label>
        ))}
      </div>
      <div className={styles.progActions}>
        {complete ? (
          <a className={styles.progBtn} data-primary href="#retrospective">Read both lives at 80 →</a>
        ) : (
          <>
            <button type="button" className={styles.progBtn} data-primary onClick={() => onAdvance(1)} disabled={blocked}>Next year</button>
            <button type="button" className={styles.progBtn} onClick={() => onAdvance(5)} disabled={blocked}>+5 years</button>
            <button type="button" className={styles.progBtn} onClick={onToNextDecision} disabled={blocked}>To next decision</button>
            <button type="button" className={styles.progBtn} onClick={onToggleLive} disabled={blocked && !live} aria-pressed={live}>
              {live ? 'Pause' : 'Play years'}
            </button>
            <label className={styles.speed}>
              <span className="visually-hidden">Simulation speed</span>
              <select value={speed} onChange={(e) => onSpeed(e.target.value as Props['speed'])} aria-label="Simulation speed">
                <option value="slow">Slow pace</option>
                <option value="normal">Normal pace</option>
                <option value="fast">Fast pace</option>
              </select>
            </label>
          </>
        )}
      </div>
      {status && <p className={styles.progStatus}>{status}</p>}
    </div>
  );
}
