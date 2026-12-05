import { it } from 'vitest';
import { simulatePair } from '../engine';
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../profile';
it('share', () => {
  const share = new Map<string, number>(); const ev = new Map<string, number>(); let n = 0;
  for (let i = 0; i < 40; i++) { const p = simulatePair(DEFAULT_PROFILE, { ...DEFAULT_SETTINGS, masterSeed: `SH-${i}` }, { A: { '*': 'auto' }, B: { '*': 'auto' } });
    for (const r of [p.A, p.B]) { n++; for (const k of new Set(r.events.filter((e) => e.kind === 'decision').map((e) => e.dilemmaId!.split('@')[0]))) share.set(k, (share.get(k) ?? 0) + 1);
      for (const k of new Set(r.events.filter((e) => e.defId).map((e) => e.defId!))) ev.set(k, (ev.get(k) ?? 0) + 1); } }
  console.log('DILEMMA', [...share].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${Math.round(v / n * 100)}%`).join(', '));
  console.log('EVENTS', [...ev].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k} ${Math.round(v / n * 100)}%`).join(', '));
});
