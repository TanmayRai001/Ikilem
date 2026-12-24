import { useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { CausalGraph, CausalLink } from '../../simulation';
import { COL, NARROW, PAD, layoutGraph, layoutRows, moveFocus, moveInRows, nodeName, relationText, relationsOf } from './layout';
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

/**
 * Branching graph of recorded causes. Time runs left to right; each column
 * is an age. In a narrow container time runs top to bottom instead, one event
 * per row. Only links the simulation recorded are drawn.
 *
 * Keyboard: the graph is one tab stop; arrow keys, Home and End move between
 * nodes, Enter or Space selects. Each node's name states its links, since the
 * lines are visual only, and the same graph is available as a list below it.
 */
export function CausalGraphView(props: Props) {
  if (!props.graph.edges.length) return <p className={styles.empty}>No recorded links connect this moment to others yet.</p>;
  return <Graph {...props} />;
}

function Graph({ graph, selected, onSelect, accent = 'var(--ivory)', label }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // Measured before the first paint, so a phone never flashes the wide layout.
  useLayoutEffect(() => {
    const el = scroller.current!;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const columns = useMemo(() => layoutGraph(graph), [graph]);
  const rows = useMemo(() => (width > 0 && width < NARROW ? layoutRows(graph, width) : null), [graph, width]);
  const layout = rows ?? columns;
  // Reading order matches what is on screen, in the graph and in the list.
  const nodes = useMemo(() => (rows ? rows.rows.map((r) => r.node) : columns.columns.flatMap((c) => c.nodes)), [rows, columns]);
  const rowOf = useMemo(() => new Map(rows?.rows.map((r) => [r.node.id, r])), [rows]);
  const [focused, setFocused] = useState<string | null>(null);
  const nodeRefs = useRef(new Map<string, SVGGElement>());
  const hintId = useId();
  // The one node in the tab order: the last focused, else the selected, else the first.
  const has = (id: string | null | undefined) => !!id && layout.pos.has(id);
  const tabStop = has(focused) ? focused : has(selected) ? selected : nodes[0]?.id;

  const onKeyDown = (ev: KeyboardEvent, id: string) => {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    if (onSelect && (ev.key === 'Enter' || ev.key === ' ')) {
      ev.preventDefault();
      onSelect(id);
      return;
    }
    const to = rows ? moveInRows(rows, id, ev.key) : moveFocus(columns, id, ev.key);
    if (to === null) return;
    ev.preventDefault(); // no scrolling
    ev.stopPropagation(); // the timeline also uses the arrow keys, on window
    nodeRefs.current.get(to)?.focus();
  };

  return (
    <figure className={styles.figure} style={{ ['--accent' as string]: accent }}>
      <div ref={scroller} className={styles.scroll}>
        <svg width={layout.width} height={layout.height} role="group" aria-label={label} aria-describedby={hintId}>
          {rows
            ? rows.rows.filter((r) => r.firstOfAge).map((r) => (
                <text key={r.node.age} x={10} y={r.y + 4} className={styles.age} aria-hidden="true">{r.node.age}</text>
              ))
            : columns.columns.map((c, i) => (
                <text key={c.age} x={PAD + 16 + i * COL} y={14} className={styles.age} aria-hidden="true">{c.age}</text>
              ))}
          {graph.edges.map((e) => {
            const a = layout.pos.get(e.from);
            const b = layout.pos.get(e.to);
            if (!a || !b) return null;
            const mx = (a.x + b.x) / 2;
            const hot = selected && (e.from === selected || e.to === selected);
            // Links within the same age bow out to the left so they never cross the labels under the nodes.
            // A cubic reaches three quarters of the way to its control points, hence the 4/3 for rows.
            const bow = rows ? (rows.bows.get(`${e.from}>${e.to}`)! * 4) / 3 : Math.min(22, 10 + Math.abs(b.y - a.y) / 12);
            const d = a.x === b.x ? `M${a.x},${a.y} C${a.x - bow},${a.y} ${b.x - bow},${b.y} ${b.x},${b.y}` : `M${a.x},${a.y} C${mx},${a.y} ${mx},${b.y} ${b.x},${b.y}`;
            return (
              <path key={`${e.from}>${e.to}`} d={d} className={styles.edge} data-kind={e.kind} data-hot={hot || undefined} aria-hidden="true">
                <title>{`${LINK_LABEL[e.kind]}: ${e.label}`}</title>
              </path>
            );
          })}
          {nodes.map((n) => {
            const p = layout.pos.get(n.id)!;
            const sel = n.id === selected;
            const row = rowOf.get(n.id);
            return (
              <g
                key={n.id}
                ref={(el) => {
                  if (el) nodeRefs.current.set(n.id, el);
                  else nodeRefs.current.delete(n.id);
                }}
                transform={`translate(${p.x},${p.y})`}
                className={styles.node}
                data-kind={n.kind}
                data-tone={n.tone}
                data-selected={sel || undefined}
                data-static={!onSelect || undefined}
                role={onSelect ? 'button' : 'img'}
                aria-label={nodeName(graph, n)}
                aria-current={sel || undefined}
                tabIndex={n.id === tabStop ? 0 : -1}
                onClick={() => onSelect?.(n.id)}
                onFocus={() => setFocused(n.id)}
                onKeyDown={(ev) => onKeyDown(ev, n.id)}
              >
                {row && <rect className={styles.hit} x={-p.x} y={row.top - p.y} width={layout.width} height={row.height} />}
                <circle className={styles.ring} r={11} />
                <circle r={n.kind === 'decision' ? 7 : 5 + n.weight * 2} />
                {rows && row ? (
                  <text className={styles.rowTitle}>
                    {row.lines.map((line, i) => (
                      <tspan key={i} x={rows.textX - p.x} y={5 + (i - (row.lines.length - 1) / 2) * 18}>{line}</tspan>
                    ))}
                  </text>
                ) : (
                  <text x={-8} y={21}>{n.title.length > 23 ? `${n.title.slice(0, 22)}…` : n.title}</text>
                )}
                <title>{`Age ${n.age}: ${n.title}`}</title>
              </g>
            );
          })}
        </svg>
      </div>
      <p id={hintId} className="visually-hidden">
        Use the arrow keys to move between events, Home and End for the first and last{onSelect ? ', and Enter to open one' : ''}. The same links are listed below.
      </p>
      <figcaption className={styles.legend}>
        <span><i data-kind="triggered" />Led directly to</span>
        <span><i data-kind="made-likelier" />Made likelier</span>
        <span><i data-kind="decision" />Decision shaped</span>
        <span><i data-kind="history" />Cited as a reason</span>
        <span className={styles.note}>Only links the simulation recorded are drawn.</span>
      </figcaption>
      <details className={styles.list}>
        <summary>Read as a list</summary>
        <ol>
          {nodes.map((n) => {
            const { causes, effects } = relationsOf(graph, n.id);
            const name = `Age ${n.age}: ${n.title}`;
            return (
              <li key={n.id} aria-current={n.id === selected || undefined}>
                {onSelect ? <button type="button" onClick={() => onSelect(n.id)}>{name}</button> : <b>{name}</b>}
                <ul>
                  {[...causes, ...effects].map((r, i) => <li key={i}>{relationText(r)}</li>)}
                </ul>
              </li>
            );
          })}
        </ol>
      </details>
    </figure>
  );
}
