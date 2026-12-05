import { it } from 'vitest';
import { simulateLife } from '../engine';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../profile';
it('audit', () => {
  const prompts = new Map<string, number>(); let total = 0; const perLife: number[] = []; const ev: number[] = [];
  for (let i = 0; i < 30; i++) {
    const r = simulateLife(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: `AUDIT-${i}` }, 'A', { '*': 'auto' });
    const ds = r.events.filter((e) => e.kind === 'decision');
    perLife.push(ds.length); ev.push(r.events.filter((e) => e.defId).length);
    for (const d of ds) { const k = `${d.dilemmaId?.split('@')[0]} :: ${d.choice?.prompt}`; prompts.set(k, (prompts.get(k) ?? 0) + 1); total++; }
  }
  console.log('decisions per life', perLife.join(','), 'total', total, 'distinct', prompts.size);
  console.log('library events per life', ev.join(','));
  for (const [k, n] of [...prompts].sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(String(n).padStart(3), k);
});
