import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, shapingChain, simulateLife, type CausalGraph, type CausalNode } from '../../../simulation';
import { layoutGraph, layoutRows, moveFocus, moveInRows, nodeName, relationsOf, wrapText } from '../layout';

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

describe('the narrow layout', () => {
  it('wraps titles without losing words', () => {
    expect(wrapText('What their parents need has changed', 14)).toEqual(['What their', 'parents need', 'has changed']);
    expect(wrapText('abcdefghij kl', 4)).toEqual(['abcd', 'efgh', 'ij', 'kl']);
  });

  it('puts one event per row in time order, tall enough to touch', () => {
    const { rows } = layoutRows(graph, 340);
    expect(rows.map((r) => r.node.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(rows.map((r) => r.firstOfAge)).toEqual([true, false, false, true, true, false]);
    rows.forEach((r, i) => {
      expect(r.height).toBeGreaterThanOrEqual(44);
      if (i) expect(r.top).toBe(rows[i - 1].top + rows[i - 1].height);
    });
  });

  it('puts causes above their effects within one age', () => {
    const sameAge: CausalGraph = { nodes: [n('answer', 18, 'decision'), n('result', 18), n('question', 18)], edges: [
      { from: 'question', to: 'answer', kind: 'triggered', label: 'x' },
      { from: 'answer', to: 'result', kind: 'triggered', label: 'x' },
    ] };
    expect(layoutRows(sameAge, 340).rows.map((r) => r.node.id)).toEqual(['question', 'answer', 'result']);
  });

  it('steps through time with every arrow key and stops at the ends', () => {
    const layout = layoutRows(graph, 340);
    expect(moveInRows(layout, 'c', 'ArrowDown')).toBe('d');
    expect(moveInRows(layout, 'c', 'ArrowRight')).toBe('d');
    expect(moveInRows(layout, 'd', 'ArrowUp')).toBe('c');
    expect(moveInRows(layout, 'a', 'ArrowLeft')).toBe('a');
    expect(moveInRows(layout, 'a', 'End')).toBe('f');
    expect(moveInRows(layout, 'f', 'Home')).toBe('a');
    expect(moveInRows(layout, 'a', 'x')).toBeNull();
  });

  it('keeps links of real graphs apart and inside the frame', () => {
    for (let i = 0; i < 10; i++) {
      const real = shapingChain(simulateLife(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: `GRAPH-${i}` }, 'A', { '*': 'auto' }));
      const layout = layoutRows(real, 320);
      const at = new Map(layout.rows.map((r, k) => [r.node.id, k]));
      const links = real.edges.map((e) => {
        const [a, b] = [at.get(e.from)!, at.get(e.to)!];
        return { lo: Math.min(a, b), hi: Math.max(a, b), bow: layout.bows.get(`${e.from}>${e.to}`)!, x: layout.pos.get(e.from)!.x };
      });
      links.forEach((l, k) => {
        expect(l.x - l.bow).toBeGreaterThan(24);
        for (const o of links.slice(k + 1)) if (l.lo < o.hi && o.lo < l.hi) expect(l.bow).not.toBe(o.bow);
      });
    }
  });
});
