import { useMemo } from 'react';
import type { CausalGraph, CausalLink } from '../../simulation';
import styles from './causality.module.css';

interface Props {
  graph: CausalGraph;
  selected?: string;
  onSelect?: (id: string) => void;
  /** Accent colour for this life. */
  accent?: string;
  label: string;
}

const LINK_LABEL: Record<CausalLink, string> = {
  triggered: 'Led directly to',
  'made-likelier': 'Made likelier',
  decision: 'Decision shaped',
  history: 'Cited as a reason',
};

const COL = 150;
const ROW = 58;
const PAD = 26;

/**
 * Branching graph of recorded causes. Time runs left to right; each column
 * is an age. Only links the simulation recorded are drawn.
 */
export function CausalGraphView({ graph, selected, onSelect, accent = 'var(--ivory)', label }: Props) {
  const layout = useMemo(() => {
    const ages = [...new Set(graph.nodes.map((n) => n.age))].sort((a, b) => a - b);
    const col = new Map(ages.map((a, i) => [a, i]));
    const rows = new Map<number, number>();
    const pos = new Map<string, { x: number; y: number }>();
    for (const n of graph.nodes) {
      const c = col.get(n.age)!;
      const r = rows.get(c) ?? 0;
      rows.set(c, r + 1);
      pos.set(n.id, { x: PAD + 22 + c * COL, y: PAD + 14 + r * ROW });
    }
    const maxRows = Math.max(1, ...rows.values());
    return { ages, col, pos, width: PAD * 2 + Math.max(0, ages.length - 1) * COL + COL, height: PAD * 2 + 14 + maxRows * ROW };
  }, [graph]);

  if (!graph.edges.length) return <p className={styles.empty}>No recorded links connect this moment to others yet.</p>;

  return (
    <figure className={styles.figure} style={{ ['--accent' as string]: accent }}>
      <div className={styles.scroll}>
        <svg width={layout.width} height={layout.height} role="img" aria-label={label}>
          {layout.ages.map((a) => (
            <text key={a} x={PAD + 16 + layout.col.get(a)! * COL} y={14} className={styles.age}>{a}</text>
          ))}
          {graph.edges.map((e) => {
            const a = layout.pos.get(e.from);
            const b = layout.pos.get(e.to);
            if (!a || !b) return null;
            const mx = (a.x + b.x) / 2;
            const hot = selected && (e.from === selected || e.to === selected);
            // Links within the same age bow out to the left so they never cross the labels under the nodes.
            const bow = Math.min(22, 10 + Math.abs(b.y - a.y) / 12);
            const d = a.x === b.x ? `M${a.x},${a.y} C${a.x - bow},${a.y} ${b.x - bow},${b.y} ${b.x},${b.y}` : `M${a.x},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`;
            return (
              <path key={`${e.from}>${e.to}`} d={d} className={styles.edge} data-kind={e.kind} data-hot={hot || undefined}>
                <title>{`${LINK_LABEL[e.kind]}: ${e.label}`}</title>
              </path>
            );
          })}
          {graph.nodes.map((n) => {
            const p = layout.pos.get(n.id)!;
            const sel = n.id === selected;
            return (
              <g key={n.id} transform={`translate(${p.x},${p.y})`} className={styles.node} data-kind={n.kind} data-tone={n.tone} data-selected={sel || undefined} onClick={() => onSelect?.(n.id)} role="button" tabIndex={0} onKeyDown={(ev) => ev.key === 'Enter' && onSelect?.(n.id)}>
                <circle r={n.kind === 'decision' ? 7 : 5 + n.weight * 2} />
                <text x={-8} y={21}>{n.title.length > 23 ? `${n.title.slice(0, 22)}…` : n.title}</text>
                <title>{`Age ${n.age}: ${n.title}`}</title>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className={styles.legend}>
        <span><i data-kind="triggered" />Led directly to</span>
        <span><i data-kind="made-likelier" />Made likelier</span>
        <span><i data-kind="decision" />Decision shaped</span>
        <span><i data-kind="history" />Cited as a reason</span>
        <span className={styles.note}>Only links the simulation recorded are drawn.</span>
      </figcaption>
    </figure>
  );
}
