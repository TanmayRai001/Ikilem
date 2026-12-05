import type { SimContext } from './context';
import { topAmbitions } from './ambitions';
import { remember } from './people';
import type { LifeEvent } from './types';

/**
 * Ordinary years. When nothing notable happens, life still goes on: work,
 * study, saving, hobbies, family, friendships, slowly shifting priorities.
 * One quiet entry per uneventful year, written from the actual state.
 * Narrative only: it changes nothing except who they spent time with.
 */
export function ordinaryYear(ctx: SimContext, yearEvents: LifeEvent[], news: string[], previousTop: string | undefined) {
  const s = ctx.state;
  if (s.age < 3) return;
  if (yearEvents.some((e) => e.kind === 'decision' || (e.defId && e.magnitude !== 'minor') || e.kind === 'milestone')) return;
  const r = ctx.fortune.fork(`y${s.age}/ordinary`);
  const top = topAmbitions(s, 1)[0];
  const options: { weight: number; make: () => { title: string; detail: string; domain: LifeEvent['domain']; people?: string[] } }[] = [];
  const partner = s.people.partner;
  const friend = s.people.friend;

  if (s.track === 'school') options.push({ weight: 3, make: () => ({ title: s.age < 11 ? 'An ordinary school year' : 'Head down at school', detail: s.age < 11 ? 'Spelling tests, birthday parties, scraped knees.' : `Homework, friends, and a school record of ${Math.round(s.academics)}/100.`, domain: 'growth' }) });
  if (s.track === 'student') options.push({ weight: 3, make: () => ({ title: 'Another year of study', detail: 'Lectures, late essays and a part-time job to cover rent.', domain: 'growth' }) });
  if (['employee', 'entry', 'founder', 'creative'].includes(s.track)) options.push({ weight: 2, make: () => ({ title: `A steady year as ${s.title.toLowerCase()}`, detail: s.satisfaction > 60 ? 'The work is going well. Nothing dramatic, which is the point.' : 'Work is work. They get through the weeks.', domain: 'career' }) });
  if (s.savings > 5000) options.push({ weight: 1, make: () => ({ title: 'Saving quietly', detail: `A little set aside each month. The balance is now about $${Math.round(s.savings / 1000)}k.`, domain: 'money' }) });
  if (s.interests > 0) options.push({ weight: 1.5, make: () => ({ title: 'Time for the things they love', detail: 'Evenings and weekends given to a hobby that is entirely theirs.', domain: 'growth' }) });
  if (partner) options.push({ weight: 2, make: () => ({ title: `An ordinary year with ${partner}`, detail: 'Shared dinners, small arguments, Sunday mornings. The texture of a life together.', domain: 'relationships', people: [partner] }) });
  if (friend) options.push({ weight: 1.5, make: () => ({ title: `Keeping up with ${friend}`, detail: 'Long phone calls and the occasional weekend away.', domain: 'relationships', people: [friend] }) });
  if (s.children > 0) options.push({ weight: 2, make: () => ({ title: 'Family life', detail: 'School runs, homework at the kitchen table, holidays that are mostly logistics.', domain: 'family' }) });
  if (s.family > 60 && s.age >= 18) options.push({ weight: 1, make: () => ({ title: 'Time with family', detail: 'Birthdays, Sunday lunches, a parent who calls every week.', domain: 'family' }) });
  if (s.track === 'retired') options.push({ weight: 2, make: () => ({ title: 'Days of their own', detail: 'Mornings without alarms, a garden, grandchildren or old friends.', domain: 'growth' }) });
  if (news.length) options.push({ weight: 2.5, make: () => ({ title: 'News from people they know', detail: `${news[0].replace(/^./, (c) => c.toUpperCase())}.`, domain: 'relationships', people: [news[0].split(' ')[0]] }) });
  if (top && previousTop && top.label !== previousTop) options.push({ weight: 3, make: () => ({ title: `${top.label} matters more now`, detail: `Without anything dramatic happening, their priorities have shifted: ${previousTop.toLowerCase()} has given way to ${top.label.toLowerCase()}.`, domain: 'growth' }) });
  if (!options.length) options.push({ weight: 1, make: () => ({ title: 'A quiet year', detail: 'Nothing much happens. That is its own kind of gift.', domain: 'growth' }) });

  const pick = r.weighted(options.map((o) => ({ value: o, weight: o.weight }))).make();
  const people = pick.people?.filter((p) => s.npcs[p]);
  const ev = ctx.emit({ kind: 'routine', domain: pick.domain, tone: 'neutral', weight: 0.1, title: pick.title, detail: pick.detail, origin: 'circumstance', people: people?.length ? people : undefined });
  if (people?.length) remember(s, people, ev);
}
