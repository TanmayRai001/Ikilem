import { memo, useRef } from 'react';
import { categoryColor, categoryLabel } from './categories';
import type { StoryItem } from './story';
import styles from './explorer.module.css';

interface Props {
  items: StoryItem[];
  onSelect: (item: StoryItem) => void;
}

/** "Other moments that shaped this life": a horizontal shelf of photographic cards. */
export const RelatedEvents = memo(function RelatedEvents({ items, onSelect }: Props) {
  const shelf = useRef<HTMLUListElement>(null);
  const scroll = (dir: 1 | -1) => {
    const el = shelf.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };
  if (!items.length) return null;
  return (
    <section className={styles.related} aria-labelledby="related-title">
      <header>
        <h2 id="related-title">Other moments that shaped this life</h2>
        <div className={styles.shelfNav}>
          <button type="button" onClick={() => scroll(-1)} aria-label="Previous moments">←</button>
          <button type="button" onClick={() => scroll(1)} aria-label="More moments">→</button>
        </div>
      </header>
      <ul ref={shelf} className={styles.shelf}>
        {items.map((item) => (
          <li key={item.key}>
            <button type="button" className={styles.card} onClick={() => onSelect(item)}>
              <span className={styles.cardMedia}>
                <img src={item.image.url} alt="" loading="lazy" decoding="async" />
              </span>
              <span className={styles.cardBody}>
                <span className={styles.cardKicker} style={{ ['--c' as string]: categoryColor(item.category) }}>
                  <i />
                  <b data-life={item.life}>Life {item.life}</b> · Age {item.age} · {categoryLabel(item.category)}
                </span>
                <span className={styles.cardTitle}>{item.title}</span>
                <span className={styles.cardDesc}>{item.detail}</span>
              </span>
              <span className={styles.cardPlus} aria-hidden="true">+</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
});
