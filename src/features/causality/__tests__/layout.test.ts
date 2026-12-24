import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, shapingChain, simulateLife, type CausalGraph, type CausalNode } from '../../../simulation';
import { layoutGraph, moveFocus, nodeName, relationsOf } from '../layout';

const n = (id: string, age: number, kind: CausalNode['kind'] = 'chance'): CausalNode => ({ id, age, title: `Event ${id}`, kind, tone: 'neutral', weight: 0.5 });
// Ages 18 (a, b, c), 20 (d), 30 (e, f)
const graph: CausalGraph = {
  nodes: [n('a', 18, 'decision'), n('b', 18), n('c', 18), n('d', 20), n('e', 30), n('f', 30)],
  edges: [
    { from: 'a', to: 'd', kind: 'decision', label: 'x' },
    { from: 'b', to: 'd', kind: 'made-likelier', label: 'x' },
    { from: 'd', to: 'f', kind: 'triggered', label: 'x' },
    { from: 'gone', to: 'd', kind: 'history', label: 'x' },
  ],
};
const move = (from: string, key: string) => moveFocus(layoutGraph(graph), from, key);

describe('moving through the causal graph by keyboard', () => {
  it('steps through ages and within an age', () => {
    expect(move('a', 'ArrowRight')).toBe('d');
    expect(move('d', 'ArrowRight')).toBe('e');
    expect(move('d', 'ArrowLeft')).toBe('a');
    expect(move('a', 'ArrowDown')).toBe('b');
    expect(move('f', 'ArrowUp')).toBe('e');
  });

  it('uses the nearest row when the next age has fewer events', () => {
    expect(move('c', 'ArrowRight')).toBe('d');
  });

  it('stops at the edges, even off the first row', () => {
    expect(move('c', 'ArrowLeft')).toBe('c');
    expect(move('f', 'ArrowRight')).toBe('f');
    expect(move('a', 'ArrowUp')).toBe('a');
    expect(move('c', 'ArrowDown')).toBe('c');
  });

  it('jumps to the first and last node, and ignores other keys', () => {
    expect(move('d', 'Home')).toBe('a');
    expect(move('a', 'End')).toBe('f');
    expect(move('a', 'x')).toBeNull();
    expect(move('unknown', 'Home')).toBeNull();
  });

  it('reaches every node of real graphs', () => {
    for (let i = 0; i < 10; i++) {
      const real = shapingChain(simulateLife(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: `GRAPH-${i}` }, 'A', { '*': 'auto' }));
      expect(real.nodes.length).toBeGreaterThan(1);
      const layout = layoutGraph(real);
      const seen = new Set([real.nodes[0].id]);
      for (const id of seen) for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) seen.add(moveFocus(layout, id, key)!);
      expect(seen.size).toBe(real.nodes.length);
    }
  });
});

describe('describing the causal graph in words', () => {
  it('lists causes and effects that are in the graph', () => {
    const { causes, effects } = relationsOf(graph, 'd');
    expect(causes.map((r) => r.id)).toEqual(['a', 'b']);
    expect(effects.map((r) => r.id)).toEqual(['f']);
  });

  it('names a node with its age, title and links', () => {
    expect(nodeName(graph, graph.nodes[3])).toBe('Age 20: Event d. Shaped by the decision: Event a (age 18). Made likelier by: Event b (age 18). Led directly to: Event f (age 30)');
    expect(nodeName(graph, graph.nodes[0])).toMatch(/^Age 18: Event a\. Decision\. Decision shaped: Event d/);
  });
});
