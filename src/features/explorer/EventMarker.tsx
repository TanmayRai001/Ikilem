import { memo } from 'react';
import { categoryColor, ORIGIN_LABEL } from './categories';
import type { StoryItem } from './story';
import styles from './explorer.module.css';

interface Props {
  item: StoryItem;
  x: number;
  y: number;
  size: number;
  opacity: number;
  selected: boolean;
  interactive: boolean;
  onSelect: (item: StoryItem) => void;
}

/**
 * One event on the stage. Colour = category; treatment = life (A solid,
 * B ring); decisions carry an outer ring, unexpected events a broken one.
 */
export const EventMarker = memo(function EventMarker({ item, x, y, size, opacity, selected, interactive, onSelect }: Props) {
  return (
    <button
      type="button"
      className={styles.marker}
      data-life={item.life}
      data-kind={item.kind}
      data-origin={item.origin}
      data-selected={selected || undefined}
      tabIndex={interactive ? 0 : -1}
      aria-hidden={!interactive || undefined}
      aria-label={`Life ${item.life}, age ${item.age}, ${ORIGIN_LABEL[item.origin]}: ${item.title}`}
      aria-pressed={selected}
      style={{
        width: size,
        height: size,
        transform: `translate3d(${x - size / 2}px, ${y - size / 2}px, 0)`,
        opacity,
        pointerEvents: interactive ? 'auto' : 'none',
        ['--c' as string]: categoryColor(item.category),
      }}
      onClick={() => onSelect(item)}
    >
      <span className={styles.dot}>{item.kind === 'pending' ? '?' : ''}</span>
    </button>
  );
});
