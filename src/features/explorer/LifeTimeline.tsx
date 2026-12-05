import { LifeSelector } from './LifeSelector';
import { PlaybackControls } from './PlaybackControls';
import { TimelineStage } from './TimelineStage';
import { AgeRuler, type TurningMark } from './AgeRuler';
import type { ReactNode } from 'react';
import type { LifeView, StoryItem } from './story';
import styles from './explorer.module.css';

interface Props {
  name: string;
  seed: string;
  birthYear: number;
  startAge: number;
  endAge: number;
  currentAge: number;
  progression: ReactNode;
  saved: boolean;
  onSave: () => void;
  view: LifeView;
  items: StoryItem[];
  /** Every moment, including minor ones, for the lifespan ruler. */
  rulerItems: StoryItem[];
  selected: StoryItem | null;
  turning: TurningMark[];
  playing: boolean;
  canPrev: boolean;
  canNext: boolean;
  onView: (v: LifeView) => void;
  onSelect: (item: StoryItem) => void;
  onSelectAge: (age: number) => void;
  onPrevAge: () => void;
  onNextAge: () => void;
  onTogglePlay: () => void;
  onReplay: () => void;
  onAnother: () => void;
  onReplay2: () => void;
  onNewSimulation: () => void;
  onOpen: () => void;
}

/** Upper panel: header controls, perspective stage and the lifespan ruler. */
export function LifeTimeline(p: Props) {
  return (
    <section className={styles.timelinePanel} aria-label="Life timeline">
      <header className={styles.panelHead}>
        <div className={styles.headLeft}>
          <a href="#profile" className={styles.pill}>← Profile</a>
          <span className={styles.subject}>{p.name} · born {p.birthYear}</span>
        </div>
        <LifeSelector view={p.view} onChange={p.onView} />
        <div className={styles.headRight}>
          <span className={styles.seed} title="The same character, seed and decisions always reproduce these lives">Seed {p.seed}</span>
          <button type="button" className={styles.another} onClick={p.onSave}>{p.saved ? 'Saved ✓' : 'Save'}</button>
          <button type="button" className={styles.another} onClick={p.onReplay2} title="Rewind to birth with the same seed and decisions; every event will happen exactly as before">
            Replay
          </button>
          <button type="button" className={styles.another} onClick={p.onAnother} title="Same character, a new seed: a different possible life, from birth">
            ↻ Another possibility
          </button>
          <button type="button" className={styles.another} onClick={p.onNewSimulation} title="Start over with a new character and a new seed">
            New simulation
          </button>
        </div>
      </header>

      <div className={styles.stageWrap}>
        <TimelineStage items={p.items} selected={p.selected} view={p.view} onSelect={p.onSelect} onOpen={p.onOpen} />
        <PlaybackControls
          playing={p.playing}
          onToggle={p.onTogglePlay}
          onReplay={p.onReplay}
          onPrevAge={p.onPrevAge}
          onNextAge={p.onNextAge}
          canPrev={p.canPrev}
          canNext={p.canNext}
          progressKey={p.selected?.key ?? ''}
        />
        <p className={styles.legend} aria-hidden="true">
          <span><i className={styles.lgA} />Life A</span>
          <span><i className={styles.lgB} />Life B</span>
          <span><i className={styles.lgDecision} />Decision</span>
          <span><i className={styles.lgChance} />Random</span>
          <span><i className={styles.lgCircumstance} />Consequence</span>
          <span><i className={styles.lgExternal} />External</span>
        </p>
      </div>

      {p.progression}

      <AgeRuler
        items={p.rulerItems}
        startAge={p.startAge}
        endAge={p.endAge}
        currentAge={p.currentAge}
        selected={p.selected}
        turning={p.turning}
        showA={p.view !== 'B'}
        showB={p.view !== 'A'}
        onSelect={p.onSelect}
        onSelectAge={p.onSelectAge}
      />
    </section>
  );
}
