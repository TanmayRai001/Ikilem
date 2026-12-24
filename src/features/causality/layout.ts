import type { CausalGraph, CausalLink, CausalNode } from '../../simulation';

export const COL = 150;
export const ROW = 58;
export const PAD = 26;

export interface GraphLayout {
  /** Nodes by column (one per age, in time order), each from top to bottom. */
  columns: { age: number; nodes: CausalNode[] }[];
  pos: Map<string, { x: number; y: number }>;
  width: number;
  height: number;
}

/** Time runs left to right: one column per age, nodes stacked in graph order. */
export function layoutGraph(graph: CausalGraph): GraphLayout {
  const ages = [...new Set(graph.nodes.map((n) => n.age))].sort((a, b) => a - b);
  const columns = ages.map((age) => ({ age, nodes: graph.nodes.filter((n) => n.age === age) }));
  const pos = new Map<string, { x: number; y: number }>();
  columns.forEach((c, i) => c.nodes.forEach((n, r) => pos.set(n.id, { x: PAD + 22 + i * COL, y: PAD + 14 + r * ROW })));
  const maxRows = Math.max(1, ...columns.map((c) => c.nodes.length));
  return { columns, pos, width: PAD * 2 + Math.max(0, ages.length - 1) * COL + COL, height: PAD * 2 + 14 + maxRows * ROW };
}

/** Containers narrower than this get rows (time runs down) instead of columns. */
export const NARROW = 480;
const LINE = 18;
const MIN_ROW = 48; // comfortably above the 44px minimum touch target
const LANE = 13;
const MAX_RAIL = 84;
const AGE_WIDTH = 28;
/** Generous average for the 14px title face, so wrapped lines never overflow. */
const CHAR = 7;

/** Breaks text into lines of at most `max` characters, at spaces where possible. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(' ')) {
    if (line && line.length + 1 + word.length <= max) {
      line += ` ${word}`;
      continue;
    }
    if (line) lines.push(line);
    while (word.length > max) {
      lines.push(word.slice(0, max));
      word = word.slice(max);
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

/** Events of one age with causes before their effects; otherwise in graph order. */
function causesFirst(nodes: CausalNode[], graph: CausalGraph): CausalNode[] {
  const left = [...nodes];
  const out: CausalNode[] = [];
  while (left.length) {
    const free = left.findIndex((n) => !graph.edges.some((e) => e.to === n.id && e.from !== n.id && left.some((m) => m.id === e.from)));
    out.push(...left.splice(Math.max(0, free), 1));
  }
  return out;
}

export interface RowLayout {
  rows: { node: CausalNode; top: number; height: number; y: number; lines: string[]; firstOfAge: boolean }[];
  pos: Map<string, { x: number; y: number }>;
  /** How far left of the nodes each link bows, by `from>to`. */
  bows: Map<string, number>;
  textX: number;
  width: number;
  height: number;
}

/**
 * Time runs top to bottom: one row per event with its full title, and links
 * bowing out to the left. Links that overlap in time get separate lanes, short
 * ones nearest the nodes.
 */
export function layoutRows(graph: CausalGraph, width: number): RowLayout {
  const nodes = layoutGraph(graph).columns.flatMap((c) => causesFirst(c.nodes, graph));
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const spans = graph.edges
    .filter((e) => index.has(e.from) && index.has(e.to))
    .map((e) => {
      const [a, b] = [index.get(e.from)!, index.get(e.to)!];
      return { key: `${e.from}>${e.to}`, lo: Math.min(a, b), hi: Math.max(a, b) };
    })
    .sort((a, b) => a.hi - a.lo - (b.hi - b.lo) || a.lo - b.lo);
  const lanes: (typeof spans)[] = [];
  const laneOf = new Map<string, number>();
  for (const s of spans) {
    let lane = lanes.findIndex((l) => l.every((o) => s.hi <= o.lo || s.lo >= o.hi));
    if (lane < 0) lane = lanes.push([]) - 1;
    lanes[lane].push(s);
    laneOf.set(s.key, lane);
  }
  const step = Math.min(LANE, MAX_RAIL / Math.max(1, lanes.length));
  const x = AGE_WIDTH + lanes.length * step + 14;
  const textX = x + 20;
  const max = Math.max(12, Math.floor((width - textX - 8) / CHAR));

  let top = 6;
  const pos = new Map<string, { x: number; y: number }>();
  const rows = nodes.map((node, i) => {
    const lines = wrapText(node.title, max);
    const height = Math.max(MIN_ROW, lines.length * LINE + 20);
    const row = { node, top, height, y: top + height / 2, lines, firstOfAge: nodes[i - 1]?.age !== node.age };
    pos.set(node.id, { x, y: row.y });
    top += height;
    return row;
  });
  return { rows, pos, bows: new Map([...laneOf].map(([k, l]) => [k, (l + 1) * step])), textX, width, height: top + 6 };
}

/** In rows, every arrow key steps through time: up and left back, down and right on. */
export function moveInRows({ rows }: Pick<RowLayout, 'rows'>, from: string, key: string): string | null {
  const i = rows.findIndex((r) => r.node.id === from);
  if (i < 0) return null;
  const to = { ArrowUp: i - 1, ArrowLeft: i - 1, ArrowDown: i + 1, ArrowRight: i + 1, Home: 0, End: rows.length - 1 }[key];
  return to === undefined ? null : rows[Math.max(0, Math.min(rows.length - 1, to))].node.id;
}

/**
 * The node a key moves to, or null if the key is not a movement key. Left and
 * right step through the ages (keeping the row where possible), up and down
 * through one age, Home and End to the first and last node. Movement stops at
 * the edges, and every node can be reached.
 */
export function moveFocus({ columns }: Pick<GraphLayout, 'columns'>, from: string, key: string): string | null {
  const c = columns.findIndex((x) => x.nodes.some((n) => n.id === from));
  if (c < 0) return null;
  const r = columns[c].nodes.findIndex((n) => n.id === from);
  const at = (col: number, row: number) => {
    const nodes = columns[Math.max(0, Math.min(columns.length - 1, col))].nodes;
    return nodes[Math.max(0, Math.min(nodes.length - 1, row))].id;
  };
  switch (key) {
    case 'ArrowLeft':
      return c === 0 ? from : at(c - 1, r);
    case 'ArrowRight':
      return c === columns.length - 1 ? from : at(c + 1, r);
    case 'ArrowUp':
      return at(c, r - 1);
    case 'ArrowDown':
      return at(c, r + 1);
    case 'Home':
      return at(0, 0);
    case 'End':
      return at(columns.length - 1, Infinity);
    default:
      return null;
  }
}

/** How a link reads from its effect ("Made likelier by …") and from its cause ("Made likelier: …"). */
const FROM_EFFECT: Record<CausalLink, string> = {
  triggered: 'Followed directly from',
  'made-likelier': 'Made likelier by',
  decision: 'Shaped by the decision',
  history: 'Partly because of',
};
const FROM_CAUSE: Record<CausalLink, string> = {
  triggered: 'Led directly to',
  'made-likelier': 'Made likelier',
  decision: 'Decision shaped',
  history: 'Cited as a reason for',
};

export interface Relation {
  id: string;
  text: string;
  title: string;
  age: number;
}

/** What the graph draws as lines into and out of a node, in words. */
export function relationsOf(graph: CausalGraph, id: string): { causes: Relation[]; effects: Relation[] } {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const relation = (other: string, text: string): Relation[] => {
    const n = byId.get(other);
    return n ? [{ id: n.id, text, title: n.title, age: n.age }] : [];
  };
  return {
    causes: graph.edges.filter((e) => e.to === id).flatMap((e) => relation(e.from, FROM_EFFECT[e.kind])),
    effects: graph.edges.filter((e) => e.from === id).flatMap((e) => relation(e.to, FROM_CAUSE[e.kind])),
  };
}

export const relationText = (r: Relation) => `${r.text}: ${r.title} (age ${r.age})`;

/** Full accessible name of a node: what and when, then its links. */
export function nodeName(graph: CausalGraph, node: CausalNode): string {
  const { causes, effects } = relationsOf(graph, node.id);
  return [`Age ${node.age}: ${node.title}`, ...(node.kind === 'decision' ? ['Decision'] : []), ...[...causes, ...effects].map(relationText)].join('. ');
}
