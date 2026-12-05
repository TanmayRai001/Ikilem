import { GalleryCanvas } from '../gallery/GalleryCanvas';
import { landingContent } from '../../config/landing';
import styles from './landing.module.css';

/**
 * Opening screen: the continuously moving photographic gallery.
 * Scroll-driven sections that follow are reserved for a later phase.
 */
export function LandingPage() {
  const { heading, entry } = landingContent;
  return (
    <main className={styles.landing} data-section="landing">
      <GalleryCanvas className={styles.stage} />
      <div className={styles.overlay}>
        <h1 className={styles.heading}>
          {heading.map((line) => (
            <span key={line.text} className={styles.line} style={line.indent ? { paddingLeft: `${line.indent}ch` } : undefined}>
              {line.text}
            </span>
          ))}
        </h1>
        <a className={`${styles.entry} hairline-link`} href={entry.href}>
          {entry.label}
          <span aria-hidden="true"> →</span>
        </a>
      </div>
    </main>
  );
}
