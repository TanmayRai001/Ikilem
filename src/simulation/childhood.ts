import type { SimContext } from './context';
import { clamp } from './math';
import { titleFor } from './careers';

/**
 * Childhood and adolescence (ages 0–17). The child does not make adult
 * decisions: their life is shaped by family, school and environment, and
 * their predispositions are most malleable now.
 */
export function advanceChildhood(ctx: SimContext) {
  const { state: s, profile, year } = ctx;
  const r = ctx.fortune.fork(`y${s.age}/childhood`);
  const t = s.traits;
  const c = profile.childhood;
  const lvl = (v: string) => (v === 'high' || v === 'excellent' || v === 'nurturing' || v === 'wide' ? 1 : v === 'low' || v === 'limited' || v === 'difficult' || v === 'narrow' ? -1 : 0);

  // School performance (from age 5).
  if (s.age >= 5) {
    const target =
      46 + (t.intelligence - 50) * 0.45 + (t.discipline - 50) * 0.2 + (t.curiosity - 50) * 0.1 + lvl(c.education) * 8 + lvl(c.involvement) * 6 -
      (s.stress > 60 ? 6 : 0) - (s.household.wealth < 25 ? 3 : 0);
    s.academics = clamp(s.academics + (target - s.academics) * 0.25 + r.normal() * 3);
  }

  // The household's fortunes move with the economy and chance.
  s.household.wealth = clamp(s.household.wealth - year.recession * 3 + year.boom * 1.5 + r.normal() * 1.2);

  // Predispositions are shaped by the environment, slowly and most strongly in childhood.
  const k = s.age < 6 ? 0.5 : s.age < 13 ? 0.35 : 0.25;
  t.steadiness = clamp(t.steadiness + lvl(c.support) * k + (s.household.structure === 'foster' ? -0.2 : 0));
  t.confidence = clamp(t.confidence + lvl(c.support) * k * 0.7 + (s.academics > 65 ? 0.3 : s.academics < 35 ? -0.3 : 0));
  t.discipline = clamp(t.discipline + lvl(c.involvement) * k * 0.6);
  t.social = clamp(t.social + lvl(c.social) * k * 0.6);
  t.curiosity = clamp(t.curiosity + lvl(c.exposure) * k * 0.8);
  t.ambition = clamp(t.ambition + lvl(c.exposure) * k * 0.4 + (c.expectations === 'strong' ? 0.25 : 0));
  t.approval = clamp(t.approval + (c.expectations === 'strong' ? 0.3 : 0) - lvl(c.support) * 0.1);
  t.attachment = clamp(t.attachment + lvl(c.support) * k * 0.6 + (s.household.structure === 'extended' ? 0.3 : 0));
  t.independence = clamp(t.independence + (s.age >= 13 ? 0.6 : 0) + (lvl(c.involvement) < 0 ? 0.3 : 0));
  if (s.household.wealth < 30) t.thrift = clamp(t.thrift + 0.25);
  if (s.age >= 13) t.impulsiveness = clamp(t.impulsiveness + 0.3); // adolescence

  // Coming of age: at the end of their eighteenth year they step into adult life.
  if (s.age === 17) {
    s.savings = Math.round({ precarious: 0, modest: 400, comfortable: 2500, affluent: 15000 }[wealthBand(s.household.wealth)]);
    s.flags.adult = s.age;
  }
  s.title = titleFor(s);
}

const wealthBand = (w: number) => (w < 25 ? 'precarious' : w < 48 ? 'modest' : w < 72 ? 'comfortable' : 'affluent');
