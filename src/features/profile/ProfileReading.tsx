import { ATTRIBUTES, type Profile } from '../../simulation';
import { profileReading } from './narrative';
import styles from './profile.module.css';

/** Live summary: editorial reading + an attribute signature against the median. */
export function ProfileReading({ profile }: { profile: Profile }) {
  const paragraphs = profileReading(profile);
  return (
    <div className={styles.reading}>
      <p className="caps" style={{ color: 'var(--ivory-3)' }}>Reading</p>
      <h2 className={styles.readingName}>{profile.name || 'Unnamed'}</h2>
      <div className={styles.readingText}>
        {paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
      <figure className={styles.signature} aria-label="Attribute signature relative to the population median">
        {ATTRIBUTES.filter((a) => a.group !== 'internal').map((a) => {
          const v = profile.attributes[a.key];
          const left = Math.min(v, 50);
          const width = Math.abs(v - 50);
          return (
            <div key={a.key} className={styles.sigRow}>
              <span className={styles.sigLabel}>{a.label}</span>
              <span className={styles.sigTrack}>
                <span className={styles.sigBar} style={{ left: `${left}%`, width: `${width}%` }} />
                <span className={styles.sigDot} style={{ left: `${v}%` }} />
              </span>
            </div>
          );
        })}
        <figcaption className={styles.sigCaption}>
          <span>0</span>
          <span>Median</span>
          <span>100</span>
        </figcaption>
      </figure>
    </div>
  );
}
