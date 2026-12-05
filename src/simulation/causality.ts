import type { LifeEvent, LifeResult } from './types';

/**
 * Butterfly-effect engine. Builds the causal graph of a life strictly from
 * links the simulation recorded while it ran:
 *
 *   triggered     an event's `cause` (a decision raised by a situation, an outcome of a decision, a reaction)
 *   made-likelier a lasting modifier from an earlier event raised the odds of this one (factor ref)
 *   decision      an earlier decision put them on the path this event belongs to (factor ref)
 *   history       an earlier event cited as a reason (factor ref)
 *
 * Nothing is inferred from timing or similarity: if the engine did not record
 * a link, the graph does not draw one.
 */
export type CausalLink = 'triggered' | 'made-likelier' | 'decision' | 'history';

export interface CausalEdge {
  from: string;
  to: string;
  kind: CausalLink;
  /** The recorded reason, as the engine wrote it. */
  label: string;
}

export interface CausalNode {
  id: string;
  age: number;
  title: string;
  kind: LifeEvent['kind'];
  tone: LifeEvent['tone'];
  weight: number;
}

export interface CausalGraph {
  nodes: CausalNode[];
  edges: CausalEdge[];
}

export interface CausalProfile {
  event: LifeEvent;
  origins: CausalEdge[];
  immediate: CausalEdge[];
  delayed: CausalEdge[];
  /** Attribute and state changes the event itself recorded. */
  influenced: string[];
  /** Events it made likelier, and whether they then happened. */
  opportunities: { label: string; happened: string | null }[];
}

export function causalEdges(life: LifeResult): CausalEdge[] {
  const ids = new Set(life.events.map((e) => e.id));
  const edges: CausalEdge[] = [];
  const seen = new Set<string>();
  const add = (from: string, to: string, kind: CausalLink, label: string) => {
    const k = `${from}>${to}`;
    if (from === to || !ids.has(from) || seen.has(k)) return;
    seen.add(k);
    edges.push({ from, to, kind, label });
  };
  for (const e of life.events) {
    if (e.cause) add(e.cause, e.id, 'triggered', e.kind === 'decision' ? 'Raised this decision' : e.kind === 'reaction' ? 'Their response' : 'Direct consequence');
    for (const f of e.factors ?? []) {
      if (!f.ref) continue;
      const kind: CausalLink = f.label.startsWith('Made likelier by') ? 'made-likelier' : f.kind === 'decision' ? 'decision' : 'history';
      add(f.ref, e.id, kind, f.label);
    }
  }
  return edges;
}

const node = (e: LifeEvent): CausalNode => ({ id: e.id, age: e.age, title: e.title, kind: e.kind, tone: e.tone, weight: e.weight });

export function causalGraph(life: LifeResult): CausalGraph {
  const edges = causalEdges(life);
  const used = new Set(edges.flatMap((x) => [x.from, x.to]));
  return { nodes: life.events.filter((e) => used.has(e.id)).map(node), edges };
}

/** Everything upstream (what led here) and downstream (what followed) of one event. */
export function chainFor(life: LifeResult, eventId: string, up = 4, down = 3): CausalGraph {
  const edges = causalEdges(life);
  const keep = new Set<string>([eventId]);
  const walk = (frontier: string[], depth: number, dir: 'up' | 'down') => {
    for (let d = 0; d < depth && frontier.length; d++) {
      const next: string[] = [];
      for (const id of frontier)
        for (const x of edges)
          if ((dir === 'up' ? x.to : x.from) === id) {
            const other = dir === 'up' ? x.from : x.to;
            if (!keep.has(other)) {
              keep.add(other);
              next.push(other);
            }
          }
      frontier = next;
    }
  };
  walk([eventId], up, 'up');
  walk([eventId], down, 'down');
  const byId = new Map(life.events.map((e) => [e.id, e]));
  return {
    nodes: [...keep].map((id) => byId.get(id)!).filter(Boolean).sort((a, b) => a.age - b.age).map(node),
    edges: edges.filter((x) => keep.has(x.from) && keep.has(x.to)),
  };
}

/** The recorded causal profile of one event. */
export function causalProfile(life: LifeResult, eventId: string): CausalProfile | null {
  const event = life.events.find((e) => e.id === eventId);
  if (!event) return null;
  const edges = causalEdges(life);
  const out = edges.filter((x) => x.from === eventId);
  const age = (id: string) => life.events.find((e) => e.id === id)?.age ?? event.age;
  const opportunities = (event.raises ?? []).filter((r) => r.factor > 1).map((r) => {
    const happened = life.events.find((e) => e.defId === r.id && e.age > event.age && e.age <= r.until && e.factors?.some((f) => f.ref === eventId));
    return { label: r.label, happened: happened ? `${happened.title} (age ${happened.age})` : null };
  });
  return {
    event,
    origins: edges.filter((x) => x.to === eventId),
    immediate: out.filter((x) => age(x.to) === event.age),
    delayed: out.filter((x) => age(x.to) > event.age),
    influenced: [...(event.effects ?? []), ...(event.lasting ?? [])],
    opportunities,
  };
}

/**
 * What shaped where they are now: the recorded ancestry of the events that
 * define their current circumstances (their current path, and the most
 * consequential recent events).
 */
export function shapingChain(life: LifeResult, depth = 5): CausalGraph {
  const last = life.years.at(-1)?.state;
  const edges = causalEdges(life);
  const outDegree = new Map<string, number>();
  for (const x of edges) outDegree.set(x.from, (outDegree.get(x.from) ?? 0) + 1);
  const anchors = new Set<string>();
  if (last?.trackOrigin) anchors.add(last.trackOrigin);
  life.events
    .filter((e) => e.kind !== 'reaction' && (outDegree.get(e.id) ?? 0) > 0)
    .sort((a, b) => (outDegree.get(b.id) ?? 0) - (outDegree.get(a.id) ?? 0) || b.weight - a.weight)
    .slice(0, 4)
    .forEach((e) => anchors.add(e.id));
  const merged: CausalGraph = { nodes: [], edges: [] };
  const seenN = new Set<string>();
  const seenE = new Set<string>();
  for (const a of anchors) {
    const g = chainFor(life, a, depth, 2);
    for (const n of g.nodes) if (!seenN.has(n.id)) (seenN.add(n.id), merged.nodes.push(n));
    for (const x of g.edges) if (!seenE.has(`${x.from}>${x.to}`)) (seenE.add(`${x.from}>${x.to}`), merged.edges.push(x));
  }
  merged.nodes.sort((a, b) => a.age - b.age);
  return merged;
}
