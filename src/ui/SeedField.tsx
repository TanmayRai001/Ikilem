import { useEffect, useState } from 'react';
import styles from './ui.module.css';

interface Props {
  seed: string;
  onChange: (seed: string) => void;
  onReroll: () => void;
}

/** Editable seed; commits on blur / Enter so typing doesn't rerun the simulation per key. */
export function SeedField({ seed, onChange, onReroll }: Props) {
  const [draft, setDraft] = useState(seed);
  useEffect(() => setDraft(seed), [seed]);
  const commit = () => {
    const v = draft.trim().toUpperCase();
    if (v && v !== seed) onChange(v);
    else setDraft(seed);
  };
  return (
    <span className={styles.seed}>
      <label className="visually-hidden" htmlFor="seed-input">Random seed</label>
      <input
        id="seed-input"
        value={draft}
        spellCheck={false}
        maxLength={24}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
      />
      <button type="button" onClick={onReroll} title="New random seed" aria-label="New random seed">↻</button>
    </span>
  );
}
