import styles from './explorer.module.css';

interface Props {
  playing: boolean;
  onToggle: () => void;
  onReplay: () => void;
  onPrevAge: () => void;
  onNextAge: () => void;
  canPrev: boolean;
  canNext: boolean;
  progressKey: string;
}

/** Vertical control cluster beside the stage: move through ages, play, replay. */
export function PlaybackControls({ playing, onToggle, onReplay, onPrevAge, onNextAge, canPrev, canNext, progressKey }: Props) {
  return (
    <div className={styles.cluster}>
      <button type="button" onClick={onPrevAge} disabled={!canPrev} aria-label="Earlier age" title="Earlier age (↑)">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 10l4-4 4 4" /></svg>
      </button>
      <button type="button" onClick={onNextAge} disabled={!canNext} aria-label="Later age" title="Later age (↓)">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6l4 4 4-4" /></svg>
      </button>
      <span className={styles.clusterRule} />
      <button type="button" onClick={onToggle} aria-label={playing ? 'Pause' : 'Play through the timeline'} title={playing ? 'Pause' : 'Play'} className={playing ? styles.isPlaying : ''}>
        {playing && <span key={progressKey} className={styles.progress} />}
        <svg viewBox="0 0 16 16" aria-hidden="true">
          {playing ? <path d="M5.5 4v8M10.5 4v8" /> : <path d="M5.5 3.8l6.5 4.2-6.5 4.2z" className={styles.fill} />}
        </svg>
      </button>
      <button type="button" onClick={onReplay} aria-label="Replay from the beginning" title="Replay from the beginning">
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8a4.5 4.5 0 1 0 1.4-3.3M3.5 2.8v2.4h2.4" /></svg>
      </button>
    </div>
  );
}
