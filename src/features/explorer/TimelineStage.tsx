import { memo, useMemo } from 'react';
import { CATEGORIES, CATEGORY_INDEX } from './categories';
import { EventMarker } from './EventMarker';
import { SelectedEventPreview } from './SelectedEventPreview';
import type { LifeView, StoryItem } from './story';
import { useElementSize } from './useElementSize';
import styles from './explorer.module.css';

interface Props {
  items: StoryItem[]; // visible major items (plus the selection)
  selected: StoryItem | null;
  view: LifeView;
  onSelect: (item: StoryItem) => void;
  onOpen: () => void;
}

const MAX_DEPTH = 4;

/**
 * Perspective "floor": the selected age sits at the front and earlier ages
 * recede into depth. Columns are categories; Life A and Life B share each
 * column in two lanes. Everything is generated from simulation data and
 * moves with CSS transitions when the selected age changes.
 */
export const TimelineStage = memo(function TimelineStage({ items, selected, view, onSelect, onOpen }: Props) {
  const [ref, { width: W, height: H }] = useElementSize<HTMLDivElement>();
  const compact = W < 640;

  const geo = useMemo(() => {
    const horizon = H * (compact ? 0.2 : 0.24);
    const front = H * (compact ? 0.74 : 0.76);
    const halfW = W * (compact ? 0.4 : 0.34);
    const scaleAt = (d: number) => (d >= 0 ? 1 / (1 + 0.5 * d) : 1 + 0.9 * -d);
    const y = (d: number) => horizon + (front - horizon) * scaleAt(d);
    const x = (offset: number, d: number) => W / 2 + offset * halfW * scaleAt(d);
    return { horizon, front, halfW, scaleAt, y, x };
  }, [W, H, compact]);

  const ages = useMemo(() => [...new Set(items.map((i) => i.age))].sort((a, b) => a - b), [items]);
  const selIdx = selected ? ages.indexOf(selected.age) : ages.length - 1;
  const depthOf = (age: number) => {
    const d = selIdx - ages.indexOf(age);
    return Math.max(-1, Math.min(MAX_DEPTH + 1, d));
  };
  const opacityAt = (d: number) => (d < 0 || d > MAX_DEPTH ? 0 : [1, 0.72, 0.5, 0.34, 0.22][d]);

  // Stack markers that share an age, category and life.
  const placed = useMemo(() => {
    const counts = new Map<string, number>();
    return items.map((item) => {
      const k = `${item.age}|${item.category}|${item.life}`;
      const n = counts.get(k) ?? 0;
      counts.set(k, n + 1);
      return { item, stack: n };
    });
  }, [items]);

  const base = compact ? 20 : 30;
  const lane = view === 'both' ? (compact ? 0.12 : 0.075) : 0;
  let preview: { x: number; bottom: number } | null = null;
  const points: { item: StoryItem; x: number; y: number; d: number }[] = [];

  const markers = placed.map(({ item, stack }) => {
    const d = depthOf(item.age);
    const s = geo.scaleAt(d);
    const size = base * (0.7 + item.weight * 0.6) * s;
    const col = (CATEGORY_INDEX[item.category] - 2) / 2;
    const offset = col + (item.life === 'A' ? -lane : lane);
    const x = geo.x(offset, d);
    const y = geo.y(d) - stack * size * 0.95;
    const isSel = selected?.key === item.key;
    if (isSel) preview = { x, bottom: y - size / 2 - 18 };
    points.push({ item, x, y, d });
    return (
      <EventMarker key={item.key} item={item} x={x} y={y} size={size} opacity={opacityAt(d)} selected={isSel} interactive={d >= 0 && d <= MAX_DEPTH} onSelect={onSelect} />
    );
  });

  // Life threads (after reference 03): each life's moments joined in age
  // order, as one continuous path through the categories. Drawn as rotated
  // hairlines so they animate in step with the markers.
  const threads = (['A', 'B'] as const).flatMap((life) => {
    const chain = points.filter((pt) => pt.item.life === life && pt.d >= 0 && pt.d <= MAX_DEPTH + 1).sort((a, b) => a.item.age - b.item.age);
    return chain.slice(1).map((to, i) => {
      const from = chain[i];
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const len = Math.hypot(dx, dy);
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      const op = Math.min(opacityAt(Math.min(from.d, MAX_DEPTH)), opacityAt(Math.min(to.d, MAX_DEPTH))) * (to.d > MAX_DEPTH || from.d > MAX_DEPTH ? 0 : 1);
      return (
        <span
          key={`${from.item.key}>${to.item.key}`}
          className={styles.thread}
          data-life={life}
          style={{ width: len, opacity: op * 0.7, transform: `translate3d(${from.x}px, ${from.y}px, 0) rotate(${angle}deg)` }}
        />
      );
    });
  });

  const back = geo.scaleAt(9);
  const floorEdge = 1.3;
  const floor = [
    [W / 2 - geo.halfW * floorEdge, geo.front + H * 0.08],
    [W / 2 + geo.halfW * floorEdge, geo.front + H * 0.08],
    [W / 2 + geo.halfW * floorEdge * back, geo.horizon],
    [W / 2 - geo.halfW * floorEdge * back, geo.horizon],
  ]
    .map((p) => p.join(','))
    .join(' ');
  const barY = geo.front + H * 0.08;
  const segW = (geo.halfW * floorEdge * 2) / CATEGORIES.length;
  const p = preview as { x: number; bottom: number } | null;

  // Age labels sit on the side away from the preview card.
  const labelsRight = !!p && p.x < W / 2;

  return (
    <div ref={ref} className={styles.stage}>
      <svg className={styles.floor} width={W} height={H} aria-hidden="true">
        <defs>
          <linearGradient id="floor-fill" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={floor} fill="url(#floor-fill)" />
        {CATEGORIES.map((_, i) => {
          const off = -floorEdge + ((i + 0.5) * 2 * floorEdge) / CATEGORIES.length;
          return <line key={i} x1={W / 2 + off * geo.halfW} y1={barY} x2={W / 2 + off * geo.halfW * back} y2={geo.horizon} className={styles.floorLine} />;
        })}
      </svg>

      {ages.map((age) => {
        const d = depthOf(age);
        const s = geo.scaleAt(d);
        const y = geo.y(d);
        const xl = geo.x(-floorEdge, d);
        const xr = geo.x(floorEdge, d);
        return (
          <div key={age} className={styles.row} style={{ opacity: opacityAt(d), transform: `translate3d(0, ${y}px, 0)` }} aria-hidden="true">
            <span className={styles.rowLine} style={{ left: xl, width: xr - xl }} />
            <span
              className={styles.rowAge}
              data-front={d === 0 || undefined}
              style={{
                ...(labelsRight ? { left: xr + 16 * s } : { right: W - xl + 16 * s }),
                fontSize: Math.max(11, (compact ? 26 : 44) * s),
              }}
            >
              {d === 0 && <small>Age</small>}
              {age}
            </span>
          </div>
        );
      })}

      <div className={styles.threads} aria-hidden="true">{threads}</div>
      <div className={styles.markers}>{markers}</div>

      <div className={styles.catBar} style={{ top: barY, left: W / 2 - geo.halfW * floorEdge, width: geo.halfW * floorEdge * 2 }} aria-hidden="true">
        {CATEGORIES.map((c) => (
          <span key={c.id} style={{ width: segW, ['--c' as string]: c.color }}>
            <i />
            <em>{c.label}</em>
          </span>
        ))}
      </div>

      {selected && p && <SelectedEventPreview item={selected} x={p.x} bottom={p.bottom} stageWidth={W} onOpen={onOpen} />}
    </div>
  );
});
