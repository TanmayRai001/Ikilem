import { memo, useEffect, useMemo, useRef } from 'react';
import { LIFE_STAGES } from '../../simulation';
import { categoryColor } from './categories';
import type { StoryItem } from './story';
import { useElementSize } from './useElementSize';
import styles from './explorer.module.css';

export interface TurningMark {
  age: number;
  key: string;
  label: string;
}

interface Props {
  items: StoryItem[];
  startAge: number;
  endAge: number;
  /** The age both lives have reached; the rest of the axis is still unwritten. */
  currentAge: number;
  selected: StoryItem | null;
  turning: TurningMark[];
  showA: boolean;
  showB: boolean;
  onSelect: (item: StoryItem) => void;
  onSelectAge: (age: number) => void;
}

const H = 118;
const AXIS = 58;
const MIN_PX_PER_YEAR = 17;
const SHORT_STAGE: Record<string, string> = { 'Early childhood': 'Early years', Childhood: 'Childhood', Adolescence: 'Teens', 'Early adulthood': 'Young adult', 'Adult life': 'Adult life', 'Middle age': 'Middle age', 'Later life': 'Later life' };
const LABELS = [6, 10, 13, 18, 22, 26, 30, 35, 41, 45, 50, 55, 61, 65, 70, 75, 80];

/**
 * The whole lifespan on one horizontal axis. Life A's events stack above the
 * line, Life B's below, so the two lives read against each other at a glance.
 * Diamonds mark the moments where their paths split.
 */
export const AgeRuler = memo(function AgeRuler({ items, startAge, endAge, currentAge, selected, turning, showA, showB, onSelect, onSelectAge }: Props) {
  const [ref, { width: outer }] = useElementSize<HTMLDivElement>({ width: 900, height: H });
  const scroller = useRef<HTMLDivElement>(null);
  const years = Math.max(1, endAge - startAge);
  const width = Math.max(outer, years * MIN_PX_PER_YEAR + 32);
  const x = (age: number) => 16 + ((age - startAge) / years) * (width - 32);

  const dots = useMemo(() => {
    const stacks = new Map<string, number>();
    return items.map((item) => {
      const k = `${item.age}|${item.life}`;
      const n = stacks.get(k) ?? 0;
      stacks.set(k, n + 1);
      const dir = item.life === 'A' ? -1 : 1;
      return { item, cy: AXIS + dir * (11 + n * 9) };
    });
  }, [items]);

  const labels = [startAge, ...LABELS.filter((a) => a > startAge + 1 && a <= endAge)];
  const selAge = selected?.age ?? currentAge;

  // Keep the selected age in view when the axis overflows (mobile).
  useEffect(() => {
    const el = scroller.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const target = x(selAge) - el.clientWidth / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [selAge, width]);

  const onAxisClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('[data-dot]')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const age = Math.round(startAge + ((e.clientX - rect.left - 16) / (width - 32)) * years);
    onSelectAge(Math.max(startAge, Math.min(currentAge, age)));
  };

  return (
    <div className={styles.ruler}>
      <div className={styles.rulerLegend} aria-hidden="true">
        <span data-life="A" style={{ opacity: showA ? 1 : 0.3 }}>A</span>
        <span data-life="B" style={{ opacity: showB ? 1 : 0.3 }}>B</span>
      </div>
      <div ref={ref} className={styles.rulerTrack}>
        <div ref={scroller} className={styles.rulerScroll}>
          <svg width={width} height={H} onClick={onAxisClick} role="group" aria-label={`Lifespan from ${startAge} to ${endAge}`}>
            {Array.from({ length: years + 1 }, (_, i) => (
              <line key={i} x1={x(startAge + i)} x2={x(startAge + i)} y1={AXIS - 2} y2={AXIS + 2} className={styles.tick} />
            ))}
            {LIFE_STAGES.map((st, i) => (
              <g key={st.label} className={styles.stageBand} data-odd={i % 2 || undefined}>
                <rect x={x(st.from) - (i ? (x(1) - x(0)) / 2 : 0)} width={x(Math.min(st.to, endAge)) - x(st.from) + (x(1) - x(0)) * (i ? 1 : 0.5)} y={0} height={H - 20} />
                <text x={x(st.from) + 4} y={11}>{SHORT_STAGE[st.label] ?? st.label}<title>{`${st.label}, ${st.from}–${st.to}`}</title></text>
              </g>
            ))}
            <line x1={x(startAge)} x2={x(endAge)} y1={AXIS} y2={AXIS} className={styles.axisFuture} />
            <line x1={x(startAge)} x2={x(Math.min(endAge, currentAge))} y1={AXIS} y2={AXIS} className={styles.axis} />
            <g className={styles.nowMark} transform={`translate(${x(currentAge)},${AXIS})`}>
              <line y1={-30} y2={30} />
            </g>
            {labels.map((a) => (
              <text key={a} x={x(a)} y={H - 6} textAnchor="middle" className={styles.tickLabel} data-active={a === selAge || undefined}>
                {a}
              </text>
            ))}
            <g className={styles.selLine} style={{ transform: `translateX(${x(selAge)}px)` }}>
              <line y1={6} y2={H - 20} />
              <circle cy={AXIS} r={3.5} />
            </g>
            {dots.map(({ item, cy }) => {
              const sel = selected?.key === item.key;
              const r = item.kind === 'decision' || item.kind === 'pending' ? 4.2 : 3;
              return (
                <g
                  key={item.key}
                  data-dot
                  className={styles.rulerDot}
                  data-life={item.life}
                  data-kind={item.kind}
                  data-origin={item.origin}
                  data-selected={sel || undefined}
                  style={{ ['--c' as string]: categoryColor(item.category) }}
                  transform={`translate(${x(item.age)},${cy})`}
                  onClick={() => onSelect(item)}
                >
                  <circle r={9} className={styles.hit} />
                  <circle r={r} />
                  <title>{`Life ${item.life}, age ${item.age}: ${item.kind === 'pending' ? 'decision required' : item.title}`}</title>
                </g>
              );
            })}
            {turning.map((t, i) => (
              <g
                key={`${t.key}-${i}`}
                data-dot
                className={styles.turn}
                transform={`translate(${x(t.age)},${AXIS})`}
                onClick={() => {
                  const it = items.find((d) => d.key === t.key);
                  if (it) onSelect(it);
                  else onSelectAge(t.age);
                }}
              >
                <rect x={-4} y={-4} width={8} height={8} transform="rotate(45)" />
                <title>{t.label}</title>
              </g>
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
});
