import { memo, useId } from 'react';
import { bandFor, type AttributeMeta } from '../../simulation';
import styles from './profile.module.css';

interface Props {
  meta: AttributeMeta;
  value: number;
  onChange: (key: AttributeMeta['key'], value: number) => void;
}

/** A research-instrument style slider: hairline scale, median tick, qualitative band. */
export const AttributeSlider = memo(function AttributeSlider({ meta, value, onChange }: Props) {
  const id = useId();
  return (
    <div className={styles.attribute}>
      <div className={styles.attrHead}>
        <label htmlFor={id} className={styles.attrLabel}>{meta.label}</label>
        <span className={styles.attrBand}>{bandFor(meta, value)}</span>
        <output htmlFor={id} className={styles.attrValue}>{String(value).padStart(2, '0')}</output>
      </div>
      <div className={styles.scale} style={{ ['--v' as string]: `${value}%` }}>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          step={1}
          value={value}
          onChange={(e) => onChange(meta.key, Number(e.target.value))}
          aria-describedby={`${id}-desc`}
        />
        <span className={styles.median} aria-hidden="true" />
      </div>
      <div className={styles.poles} aria-hidden="true">
        <span>{meta.poles[0]}</span>
        <span>{meta.poles[1]}</span>
      </div>
      <p id={`${id}-desc`} className={styles.attrDesc}>{meta.description}</p>
    </div>
  );
});
