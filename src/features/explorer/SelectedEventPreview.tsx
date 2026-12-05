import { categoryColor, categoryLabel, ORIGIN_LABEL } from './categories';
import type { StoryItem } from './story';
import styles from './explorer.module.css';

interface Props {
  item: StoryItem;
  x: number;
  bottom: number;
  stageWidth: number;
  onOpen: () => void;
}

/** Floating preview above the selected marker, as in an exhibition label. */
export function SelectedEventPreview({ item, x, bottom, stageWidth, onOpen }: Props) {
  const width = stageWidth < 640 ? 210 : 300;
  const left = Math.max(8, Math.min(stageWidth - width - 8, x - width / 2));
  return (
    <div className={styles.preview} style={{ width, transform: `translate3d(${left}px, ${bottom}px, 0) translateY(-100%)` }}>
      <button type="button" className={styles.previewInner} onClick={onOpen} aria-label={`Open details: ${item.title}`}>
        <span key={item.key} className={styles.previewMedia}>
          <img src={item.image.url} alt="" />
          <span className={styles.previewKicker} style={{ ['--c' as string]: categoryColor(item.category) }}>
            <i />
            {categoryLabel(item.category)} · {ORIGIN_LABEL[item.origin]}
          </span>
        </span>
        <span className={styles.previewBody}>
          <span className={styles.previewTitle}>{item.title}</span>
          <span className={styles.previewMeta} data-life={item.life}>
            <b>Life {item.life}</b> · Age {item.age}
          </span>
        </span>
        <span className={styles.previewGo} aria-hidden="true">→</span>
      </button>
      <span className={styles.previewStem} style={{ left: Math.max(14, Math.min(width - 14, x - left)) }} aria-hidden="true" />
    </div>
  );
}
