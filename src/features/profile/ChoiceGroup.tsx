import type { ChoiceMeta } from '../../simulation';
import styles from './profile.module.css';

interface Props<T extends string> {
  label: string;
  options: ChoiceMeta<T>[];
  value: T;
  onChange: (v: T) => void;
  variant?: 'segmented' | 'tiles';
}

export function ChoiceGroup<T extends string>({ label, options, value, onChange, variant = 'segmented' }: Props<T>) {
  const selected = options.find((o) => o.value === value);
  return (
    <fieldset className={styles.choice}>
      <legend className={styles.choiceLabel}>{label}</legend>
      <div className={variant === 'tiles' ? styles.tiles : styles.segmented} role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            className={styles.option}
            onClick={() => onChange(o.value)}
          >
            <span className={styles.optionLabel}>{o.label}</span>
            {variant === 'tiles' && <span className={styles.optionDesc}>{o.description}</span>}
          </button>
        ))}
      </div>
      {variant === 'segmented' && selected && <p className={styles.choiceDesc}>{selected.description}</p>}
    </fieldset>
  );
}
