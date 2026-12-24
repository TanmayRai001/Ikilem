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
