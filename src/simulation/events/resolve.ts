import type { SimContext } from '../context';
import { clamp } from '../math';
import type { LifeEvent } from '../types';

/**
 * How the character copes with a setback depends on their disposition. The
 * reaction itself has consequences, which is how personality compounds.
 */
export function react(ctx: SimContext, cause: LifeEvent, severity: number) {
  const { state: s } = ctx;
  const t = s.traits;
  const r = ctx.fortune.fork(`y${s.age}/react/${cause.title}`);
  const reaction = r.weighted([
    { value: 'support', weight: t.social * 0.9 + s.social * 0.4 },
    { value: 'work', weight: ['employee', 'entry', 'founder', 'creative'].includes(s.track) ? t.discipline * 0.9 : 0 },
    { value: 'withdraw', weight: (100 - t.steadiness) * 0.9 + (100 - t.social) * 0.3 },
    { value: 'adapt', weight: t.steadiness * 0.6 + t.curiosity * 0.5 },
  ] as const);
  const k = severity;
  switch (reaction) {
    case 'support':
      s.stress = clamp(s.stress - 10 * k);
      s.social = clamp(s.social + 4);
      ctx.emit({ kind: 'reaction', domain: 'relationships', tone: 'positive', weight: 0.2, cause: cause.id, title: 'Leans on the people around them', factors: [{ kind: 'disposition', label: `Social skill ${Math.round(t.social)}: reaches out rather than in` }], detail: 'Friends and family carry some of the weight.' });
      break;
    case 'work':
      s.stress = clamp(s.stress + 4 * k);
      s.level = Math.min(10, s.level + (r.chance(0.3) ? 1 : 0));
      s.relationship.quality = clamp(s.relationship.quality - 6 * k);
      ctx.emit({ kind: 'reaction', domain: 'career', tone: 'mixed', weight: 0.2, cause: cause.id, title: 'Throws themselves into work', factors: [{ kind: 'disposition', label: `Discipline ${Math.round(t.discipline)}: copes by working` }], detail: 'Productive, and a way of not thinking about it.' });
      break;
    case 'withdraw':
      s.stress = clamp(s.stress + 8 * k);
      s.social = clamp(s.social - 8 * k);
      s.traits.confidence = clamp(t.confidence - 3);
      ctx.emit({ kind: 'reaction', domain: 'health', tone: 'negative', weight: 0.25, cause: cause.id, title: 'Withdraws for a while', factors: [{ kind: 'disposition', label: `Emotional steadiness ${Math.round(t.steadiness)}: setbacks land hard` }], detail: 'Calls go unanswered; the world gets smaller.' });
      break;
    case 'adapt':
      s.growth = clamp(s.growth + 5 * k);
      s.stress = clamp(s.stress - 4 * k);
      ctx.emit({ kind: 'reaction', domain: 'growth', tone: 'positive', weight: 0.2, cause: cause.id, title: 'Adapts and reframes', factors: [{ kind: 'disposition', label: `Steadiness and curiosity: they adapt` }], detail: 'It changes what they think matters.' });
      break;
  }
}
