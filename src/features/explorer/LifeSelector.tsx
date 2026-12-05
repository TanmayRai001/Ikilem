import type { LifeView } from './story';
import styles from './explorer.module.css';

const OPTIONS: { id: LifeView; label: string }[] = [
  { id: 'A', label: 'Life A' },
  { id: 'both', label: 'Both' },
  { id: 'B', label: 'Life B' },
];

export function LifeSelector({ view, onChange }: { view: LifeView; onChange: (v: LifeView) => void }) {
  return (
    <div className={styles.selector} role="radiogroup" aria-label="Lives shown">
      {OPTIONS.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={view === o.id} data-life={o.id} onClick={() => onChange(o.id)}>
          {o.id !== 'both' && <i aria-hidden="true" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}
