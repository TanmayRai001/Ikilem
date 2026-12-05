import { clamp } from '../../math';
import { react } from '../resolve';
import type { SimContext } from '../../context';
import type { LifeEventDef } from '../types';
import { option, t, together } from './helpers';

/** Relationship situations that raise their own questions. */

const separate = (ctx: SimContext, cause: string, title: string, detail: string, married = ctx.state.relationship.status === 'married') => {
  const s = ctx.state;
  if (married) {
    s.savings = Math.round(s.savings * 0.55);
    if (s.home) s.home = { value: s.home.value * 0.5, mortgage: s.home.mortgage * 0.5 };
    s.flags.divorced = s.age;
  }
  s.relationship = { status: 'separated', quality: 0, years: 0 };
  s.stress = clamp(s.stress + (married ? 18 : 10));
  const ev = ctx.emit({ kind: 'outcome', domain: 'relationships', cause, tone: 'negative', weight: married ? 0.8 : 0.55, title, detail });
  react(ctx, ev, married ? 0.7 : 0.5);
};

export const RELATIONSHIP_SCENARIOS: LifeEventDef[] = [
  {
    id: 'old-flame',
    label: 'an old flame returning',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'random',
    ages: [24, 78],
    attributes: ['attachment', 'impulsiveness'],
    photo: ['relationship-dusk', 'everyday-coffee', 'rain-window'],
    eligible: (s) => !!s.people.ex,
    weight: (s) => 0.012 + (s.social < 40 ? 0.01 : 0) + t(s.traits.attachment) * 0.008,
    scenarios: [
      {
        id: 'while-single',
        when: (s) => !together(s),
        text: (s, _c, cast) => { const ex = cast.person('ex'); return { title: `${ex} gets in touch`, detail: `Years after it ended, ${ex} sends a message: they are back in town, and they have been thinking about ${s.age > 50 ? 'everything' : 'them'}.` }; },
        dilemma: {
          shape: 'second-chance',
          prompt: (_s, _c, cast) => `Do they see ${cast.person('ex')} again?`,
          options: [
            option({ id: 'try-again', label: 'Try again, carefully', summary: 'Older, maybe wiser, the same two people.', possibilities: ['A second chance that works', 'The same problems again'], affinity: (s) => t(s.traits.attachment) * 60 + (100 - s.social) * 0.4, apply: (ctx, r, c, cast) => { const s = ctx.state; const ex = cast.person('ex'); if (r.chance(0.55)) { s.people.partner = ex; delete s.people.ex; s.relationship = { status: 'dating', quality: 62, years: 0 }; ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'positive', weight: 0.5, title: `Back together with ${ex}`, detail: 'It is different this time: slower, kinder, with fewer illusions.' }); } else { s.mood = clamp(s.mood - 8); ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'negative', weight: 0.4, title: 'The old problems return', detail: 'Within months they remember why it ended.' }); } } }),
            option({ id: 'friends', label: 'Meet as friends, nothing more', summary: 'Close a chapter properly.', possibilities: ['Peace about the past', 'Old feelings stirring'], affinity: (s) => t(s.traits.steadiness) * 60 + t(s.traits.empathy) * 30, effects: { stats: { mood: 4, growth: 4 } } }),
            option({ id: 'ignore', label: 'Leave the message unanswered', summary: 'Some doors stay closed.', possibilities: ['Protecting themselves', 'A question that lingers'], affinity: (s) => t(s.traits.independence) * 50 + (100 - s.traits.attachment) * 0.4, effects: { stats: { steadiness: 2 } } }),
          ],
        },
      },
      {
        id: 'while-together',
        when: (s) => together(s),
        weight: (s) => (s.relationship.quality < 50 ? 2 : 0.6),
        text: (_s, _c, cast) => ({ title: `A chance meeting with ${cast.person('ex')}`, detail: `At a friend’s birthday they end up talking to ${cast.person('ex')} for three hours. ${cast.person('partner')} is at home.` }),
        dilemma: {
          shape: 'loyalty-test',
          prompt: 'What do they do with that evening?',
          options: [
            option({ id: 'tell', label: 'Tell their partner about it', summary: 'Nothing happened; say so.', possibilities: ['Trust deepens', 'An awkward week'], affinity: (s) => t(s.traits.empathy) * 60 + s.relationship.quality * 0.5, effects: { stats: { quality: 4 } } }),
            option({ id: 'keep-contact', label: 'Keep in touch, quietly', summary: 'Messages they do not mention at home.', possibilities: ['A secret that grows', 'Nothing at all'], affinity: (s) => t(s.traits.impulsiveness) * 60 + (100 - s.relationship.quality) * 0.5, effects: { stats: { quality: -8, stress: 6 } }, followUps: [{ id: 'unexpected-breakup', factor: 2, years: 3 }, { id: 'relationship-conflict', factor: 1.8, years: 2 }] }),
            option({ id: 'distance', label: 'Keep their distance', summary: 'Leave it as a pleasant evening.', possibilities: ['Nothing changes'], affinity: (s) => t(s.traits.steadiness) * 50, effects: { stats: { quality: 2 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'drifting-apart',
    label: 'drifting apart',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'circumstance',
    ages: [22, 80],
    attributes: ['empathy', 'social'],
    photo: ['solitude-house', 'rain-window', 'relationship-dusk'],
    eligible: (s) => together(s) && s.relationship.years >= 3 && s.relationship.quality < 62,
    weight: (s) => 0.02 + Math.max(0, 55 - s.relationship.quality) * 0.002 + (s.flags.workaholic !== undefined ? 0.02 : 0) + (s.children > 0 ? 0.01 : 0),
    scenarios: [
      {
        id: 'parallel-lives',
        text: (_s, _c, cast) => ({ title: 'Living parallel lives', detail: `They and ${cast.person('partner')} are polite, efficient and almost never alone together. Dinner is eaten in front of separate screens.` }),
        dilemma: {
          shape: 'repair-or-release',
          prompt: 'What do they do about it?',
          options: [
            option({ id: 'counselling', label: 'Suggest couples counselling', summary: 'Hard conversations with a stranger in the room.', possibilities: ['A real reconnection', 'Discovering it is over'], affinity: (s) => t(s.traits.empathy) * 60 + s.children * 15, apply: (ctx, r, c) => { const s = ctx.state; if (r.chance(0.6)) { s.relationship.quality = clamp(s.relationship.quality + 18); ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'positive', weight: 0.4, title: 'Counselling helps', detail: 'They start talking again, about more than logistics.' }); } else separate(ctx, c, 'Counselling ends with a separation', 'They learn to speak honestly, and what they say is goodbye.'); } }),
            option({ id: 'time-together', label: 'Plan time together, just the two of them', summary: 'Weekends away, no phones.', possibilities: ['A spark returns', 'Going through the motions'], affinity: (s) => t(s.traits.social) * 50, effects: { stats: { quality: [4, 14], stress: -3 }, savings: -2500 } }),
            option({ id: 'accept', label: 'Accept the distance', summary: 'This is what long relationships become.', possibilities: ['Stability without closeness', 'Loneliness inside the relationship'], affinity: (s) => (100 - s.traits.empathy) * 0.5, lasting: [{ key: 'quality', amount: -3, years: 4 }], followUps: [{ id: 'loneliness', factor: 1.5, years: 4 }] }),
          ],
        },
      },
      {
        id: 'after-the-children',
        when: (s) => s.children > 0 && s.age > 40,
        text: (_s, _c, cast) => ({ title: 'The house goes quiet', detail: `With the children grown, they and ${cast.person('partner')} realise they have spent twenty years as a team and forgotten how to be a couple.` }),
        dilemma: {
          shape: 'repair-or-release',
          prompt: 'What next for them?',
          options: [
            option({ id: 'reinvent', label: 'Reinvent the relationship', summary: 'Travel, new routines, getting to know each other again.', possibilities: ['A second honeymoon', 'Discovering they are strangers'], affinity: (s) => s.relationship.quality * 0.6 + t(s.traits.curiosity) * 30, effects: { stats: { quality: [6, 16], growth: 5 }, savings: -6000 } }),
            option({ id: 'separate', label: 'Separate amicably', summary: 'A good partnership that has done its work.', possibilities: ['Freedom late in life', 'Grief', 'Complicated finances'], affinity: (s) => (100 - s.relationship.quality) * 0.7 + t(s.traits.independence) * 30, apply: (ctx, _r, c) => separate(ctx, c, 'An amicable separation', 'No villains, just two people who want different later lives.') }),
          ],
        },
      },
    ],
  },

  {
    id: 'incompatibility',
    label: 'a fundamental incompatibility',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'circumstance',
    ages: [20, 60],
    attributes: ['independence', 'empathy'],
    photo: ['portrait-profile', 'city-rain'],
    eligible: (s) => (together(s) || s.relationship.status === 'dating') && s.relationship.years >= 1,
    weight: (s) => 0.012 + Math.max(0, 60 - s.relationship.quality) * 0.0008,
    scenarios: [
      {
        id: 'where-to-live',
        text: (_s, _c, cast) => ({ title: 'They want to live in different worlds', detail: `${cast.person('partner')} dreams of a farmhouse two hours from anywhere. They cannot imagine leaving the city.` }),
        dilemma: {
          shape: 'compromise',
          prompt: 'City or countryside, or neither?',
          options: [
            option({ id: 'follow', label: 'Move to the country', summary: 'Their partner’s dream, their sacrifice.', possibilities: ['An unexpected love of quiet', 'Isolation'], affinity: (s) => t(s.traits.attachment) * 50 + s.relationship.quality * 0.5, effects: { stats: { quality: 10, social: -12 } }, followUps: [{ id: 'loneliness', factor: 1.6, years: 3 }] }),
            option({ id: 'middle', label: 'Find somewhere in between', summary: 'A town that satisfies neither fully.', possibilities: ['A fair compromise', 'Mutual mild disappointment'], affinity: (s) => t(s.traits.empathy) * 50, effects: { stats: { quality: 4, stress: 4 }, savings: -4000 } }),
            option({ id: 'part', label: 'Accept they want different lives', summary: 'End it while they still like each other.', possibilities: ['Sadness, then relief'], affinity: (s) => t(s.traits.independence) * 60, apply: (ctx, _r, c) => separate(ctx, c, 'They part over the future', 'They still like each other. That makes it harder.') }),
          ],
        },
      },
      {
        id: 'money-values',
        text: (_s, _c, cast) => ({ title: 'They discover they think about money completely differently', detail: `A joint account reveals it: ${cast.person('partner')} spends freely and gives generously; they count every coin. Every bill becomes an argument about who they are.` }),
        dilemma: {
          shape: 'compromise',
          prompt: 'Whose idea of money wins?',
          options: [
            option({ id: 'separate-finances', label: 'Keep separate finances', summary: 'Love together, money apart.', possibilities: ['Fewer arguments', 'Less sense of a shared life'], affinity: (s) => t(s.traits.thrift) * 50 + t(s.traits.independence) * 30, effects: { stats: { quality: 4, stress: -4 } } }),
            option({ id: 'plan', label: 'Build a shared budget together', summary: 'Long evenings with spreadsheets and honesty.', possibilities: ['A stronger partnership', 'Arguments about every line'], affinity: (s) => t(s.traits.discipline) * 50 + s.relationship.quality * 0.4, effects: { stats: { quality: [-4, 12], thrift: 3 } } }),
            option({ id: 'let-go', label: 'Let it go and stop keeping score', summary: 'Decide the relationship matters more.', possibilities: ['Peace', 'Savings drift down'], affinity: (s) => t(s.traits.empathy) * 50, effects: { stats: { quality: 6, thrift: -3 } }, lasting: [{ key: 'expenses', amount: 2500, years: 5 }] }),
          ],
        },
      },
      {
        id: 'ambitions-clash',
        when: (s) => s.track !== 'school' && s.track !== 'retired',
        text: (_s, _c, cast) => ({ title: 'Their ambitions pull in opposite directions', detail: `${cast.person('partner')} has been offered a career-making post overseas. Their own work is finally taking off here.` }),
        dilemma: {
          shape: 'self-or-partner',
          prompt: 'Whose career comes first?',
          options: [
            option({ id: 'go-with', label: 'Go with their partner', summary: 'Put the relationship first and start again abroad.', possibilities: ['An adventure together', 'Their own career stalling', 'Quiet resentment'], affinity: (s) => s.relationship.quality * 0.7 + t(s.traits.attachment) * 30, apply: (ctx) => { const s = ctx.state; s.location = 'abroad'; s.flags.abroad = s.age; s.relationship.quality = clamp(s.relationship.quality + 8); s.level = Math.max(0, s.level - 1); } }),
            option({ id: 'long-distance', label: 'Try long distance', summary: 'Flights, time zones and trust.', possibilities: ['A relationship that survives anything', 'Slowly drifting apart'], affinity: (s) => t(s.traits.steadiness) * 50 + t(s.traits.independence) * 30, effects: { stats: { quality: -6, stress: 6 }, savings: -5000 }, followUps: [{ id: 'unexpected-breakup', factor: 2.2, years: 2 }] }),
            option({ id: 'ask-to-stay', label: 'Ask their partner to turn it down', summary: 'Their career, this time.', possibilities: ['A partner who stays and resents it', 'A partner who goes anyway'], affinity: (s) => t(s.traits.ambition) * 60, apply: (ctx, r, c) => { if (r.chance(0.5)) { ctx.state.relationship.quality = clamp(ctx.state.relationship.quality - 10); ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'mixed', weight: 0.4, title: 'Their partner stays, and it costs something', detail: 'The offer is declined. It comes up in every argument afterwards.' }); } else separate(ctx, c, 'Their partner goes without them', 'Neither would give up their work. The relationship gives instead.'); } }),
          ],
        },
      },
    ],
  },

  {
    id: 'divorce-terms',
    label: 'the end of a marriage',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'major',
    tone: 'negative',
    origin: 'circumstance',
    ages: [24, 80],
    attributes: ['steadiness', 'empathy'],
    photo: ['solitude-house', 'portrait-silhouette', 'rain-water'],
    eligible: (s) => s.relationship.status === 'married' && s.relationship.quality < 38,
    weight: (s) => 0.03 + Math.max(0, 35 - s.relationship.quality) * 0.003,
    scenarios: [
      {
        id: 'partner-files',
        text: (_s, _c, cast) => ({ title: `${cast.person('partner')} asks for a divorce`, detail: 'It is said calmly, as if it has been rehearsed. A lawyer’s name is already on a piece of paper on the table.' }),
        dilemma: {
          shape: 'how-to-end',
          prompt: 'How do they go through it?',
          options: [
            option({ id: 'mediate', label: 'Agree to mediation', summary: 'Split things fairly and keep it civil.', possibilities: ['A fair settlement', 'Staying friends', 'Feeling they gave too much'], affinity: (s) => t(s.traits.empathy) * 60 + s.children * 15, apply: (ctx, _r, c) => { separate(ctx, c, 'Divorce, through mediation', 'Two lawyers, one long table, and an agreement that hurts both equally.'); ctx.state.family = clamp(ctx.state.family + 4); } }),
            option({ id: 'fight', label: 'Fight for the house and savings', summary: 'Lawyers, months, and money.', possibilities: ['Keeping more', 'Legal bills', 'Lasting bitterness'], affinity: (s) => t(s.traits.ambition) * 40 + (100 - s.traits.empathy) * 0.5, apply: (ctx, r, c) => { separate(ctx, c, 'A bitter divorce', 'It takes two years and most of their goodwill.'); const s = ctx.state; s.savings += Math.round(s.savings * r.range(0.1, 0.5)); s.debt += 18000; s.stress = clamp(s.stress + 10); } }),
            option({ id: 'save-it', label: 'Ask for one last try', summary: 'Plead for six months and counselling.', possibilities: ['A marriage rescued', 'The same ending, later'], affinity: (s) => t(s.traits.attachment) * 60 + s.children * 20, apply: (ctx, r, c) => { if (r.chance(0.3)) { ctx.state.relationship.quality = clamp(ctx.state.relationship.quality + 25); ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'positive', weight: 0.5, title: 'The marriage survives, changed', detail: 'Something breaks and is rebuilt differently.' }); } else separate(ctx, c, 'The divorce goes ahead', 'Six months later the papers are signed.'); } }),
          ],
        },
      },
      {
        id: 'they-want-out',
        text: (_s, _c, cast) => ({ title: 'They know the marriage is over', detail: `It has been years since they and ${cast.person('partner')} were happy. Saying it out loud would change everything.` }),
        dilemma: {
          shape: 'how-to-end',
          prompt: 'Do they end it?',
          options: [
            option({ id: 'leave', label: 'Ask for a divorce', summary: 'Say it, and live with what follows.', possibilities: ['Relief', 'Guilt', 'A new start'], affinity: (s) => t(s.traits.independence) * 60 + (100 - s.relationship.quality) * 0.5, apply: (ctx, _r, c) => separate(ctx, c, 'Ends the marriage', 'The hardest sentence they have ever said.') }),
            option({ id: 'stay', label: 'Stay, for now', summary: 'For the children, for the house, for fear.', possibilities: ['Stability', 'Years of quiet unhappiness'], affinity: (s) => s.children * 25 + (100 - s.traits.risk) * 0.4, lasting: [{ key: 'mood', amount: -2, years: 4 }], followUps: [{ id: 'depression', factor: 1.4, years: 4 }] }),
          ],
        },
      },
    ],
  },

  {
    id: 'unexpected-parenthood',
    label: 'unexpected parenthood',
    category: 'family',
    domain: 'family',
    magnitude: 'major',
    tone: 'mixed',
    origin: 'random',
    ages: [19, 55],
    attributes: ['empathy', 'attachment'],
    photo: ['family-embrace', 'hands-reach'],
    eligible: (s) => s.children === 0 || s.age > 30,
    weight: (s) => 0.006 + (together(s) && s.age < 42 ? 0.01 : 0),
    scenarios: [
      {
        id: 'unplanned',
        when: (s) => (together(s) || s.relationship.status === 'dating') && s.age < 45,
        text: (_s, _c, cast) => ({ title: 'An unplanned pregnancy', detail: `${cast.person('partner')} sits them down. Neither of them planned this, and neither of them knows yet how they feel.` }),
        dilemma: {
          shape: 'future-together',
          prompt: 'How do they face it?',
          options: [
            option({ id: 'together', label: 'Become parents together', summary: 'Everything reorganises around someone new.', possibilities: ['A family', 'Financial strain', 'A closer partnership'], affinity: (s) => t(s.traits.attachment) * 60 + s.relationship.quality * 0.6, apply: (ctx, _r, c) => { const s = ctx.state; s.children++; s.flags.firstChild ??= s.age; s.flags.lastChild = s.age; s.relationship.quality = clamp(s.relationship.quality + 6); if (s.relationship.status === 'dating') s.relationship.status = 'partnered'; ctx.emit({ kind: 'milestone', domain: 'family', cause: c, tone: 'positive', weight: 0.75, title: 'Becomes a parent', detail: 'Ready or not.' }); } }),
            option({ id: 'co-parent', label: 'Raise the child from separate homes', summary: 'Parents, but not a couple.', possibilities: ['A good co-parenting friendship', 'Complicated logistics'], affinity: (s) => (100 - s.relationship.quality) * 0.6, apply: (ctx, _r, c) => { const s = ctx.state; s.children++; s.flags.firstChild ??= s.age; s.relationship = { status: 'single', quality: 0, years: 0 }; ctx.emit({ kind: 'milestone', domain: 'family', cause: c, tone: 'mixed', weight: 0.7, title: 'Becomes a co-parent', detail: 'Two homes, one child, a shared calendar.' }); } }),
          ],
        },
      },
      {
        id: 'guardianship',
        when: (s) => s.age > 24,
        text: (_s, _c, cast) => ({ title: 'A child needs a home', detail: `${cast.person('cousin')}, a cousin, can no longer care for their eight-year-old. The family asks if they would take the child in.` }),
        dilemma: {
          shape: 'take-responsibility',
          prompt: 'Do they become the child’s guardian?',
          options: [
            option({ id: 'guardian', label: 'Take the child in', summary: 'Overnight, they are raising someone.', possibilities: ['A bond that changes them', 'Exhaustion', 'Strain on their relationships'], affinity: (s) => t(s.traits.empathy) * 70 + t(s.traits.attachment) * 30, apply: (ctx, _r, c) => { const s = ctx.state; s.children++; s.flags.guardian = s.age; s.family = clamp(s.family + 10); s.stress = clamp(s.stress + 12); ctx.emit({ kind: 'milestone', domain: 'family', cause: c, tone: 'mixed', weight: 0.7, title: 'Becomes a guardian', detail: 'A small suitcase, a new bedroom, and a child who does not yet trust them.' }); } }),
            option({ id: 'support', label: 'Support from a distance', summary: 'Money and weekends, not a home.', possibilities: ['Helping without upheaval', 'Guilt'], affinity: (s) => t(s.traits.independence) * 50, effects: { savings: -6000, stats: { family: 3 } }, lasting: [{ key: 'expenses', amount: 3000, years: 6 }] }),
            option({ id: 'find-family', label: 'Help find another relative', summary: 'Organise, phone, persuade.', possibilities: ['A good home elsewhere', 'Family tension'], affinity: (s) => t(s.traits.social) * 40, effects: { stats: { family: -4, stress: 4 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'friend-confession',
    label: 'a friend’s confession',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'mixed',
    origin: 'random',
    ages: [16, 80],
    attributes: ['empathy', 'social'],
    photo: ['relationship-friends', 'everyday-coffee'],
    eligible: (s) => s.social > 30,
    weight: () => 0.007,
    scenarios: [
      {
        id: 'in-love',
        when: (s) => s.age < 50,
        text: (_s, _c, cast) => { const f = cast.person('friend'); return { title: `${f} confesses their feelings`, detail: `After years of friendship, ${f} admits they have been in love with them for a long time.` }; },
        dilemma: {
          shape: 'friendship-crossroads',
          prompt: 'Can a friendship survive this answer?',
          options: [
            option({ id: 'explore', label: 'Admit they feel the same', summary: 'Risk the friendship for something more.', possibilities: ['A relationship built on knowing each other', 'Losing a friend'], when: (s) => !together(s), affinity: (s) => t(s.traits.attachment) * 50 + (100 - s.social) * 0.2, apply: (ctx, r, c, cast) => { const s = ctx.state; if (r.chance(0.6)) { s.people.partner = cast.person('friend'); s.relationship = { status: 'dating', quality: 66, years: 0 }; ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'positive', weight: 0.5, title: 'Friends become partners', detail: 'It feels both new and like coming home.' }); } else { s.social = clamp(s.social - 8); ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'negative', weight: 0.4, title: 'It does not work, and the friendship suffers', detail: 'They try. It feels wrong. Neither knows how to go back.' }); } } }),
            option({ id: 'gently', label: 'Gently say they do not', summary: 'Honest and kind, and hope the friendship survives.', possibilities: ['A friendship that deepens', 'A friend who pulls away'], affinity: (s) => t(s.traits.empathy) * 60, effects: { stats: { social: [-6, 2] } } }),
          ],
        },
      },
      {
        id: 'in-trouble',
        text: (_s, _c, cast) => ({ title: `${cast.person('friend')} admits they are drowning`, detail: `Over a late coffee, ${cast.person('friend')} confesses: debts, a failing marriage, and nights they do not sleep. They have told nobody else.` }),
        dilemma: {
          shape: 'help-or-protect',
          prompt: 'What kind of help does their friend actually need?',
          options: [
            option({ id: 'support', label: 'Be there, and help them find professional support', summary: 'Time, patience and a phone number.', possibilities: ['A friend who recovers', 'Emotional exhaustion'], affinity: (s) => t(s.traits.empathy) * 70, effects: { stats: { social: 6, stress: 5, growth: 4 } } }),
            option({ id: 'lend', label: 'Lend them money', summary: 'A practical fix for part of it.', possibilities: ['Repaid with gratitude', 'Never repaid'], when: (s) => s.savings > 5000, affinity: (s) => t(s.traits.empathy) * 40 + s.savings / 3000, apply: (ctx, r, c, cast) => { const s = ctx.state; const amt = Math.min(s.savings, cast.money(3000, 15000)); s.savings -= amt; if (r.chance(0.5)) ctx.emit({ kind: 'outcome', domain: 'money', cause: c, tone: 'neutral', weight: 0.25, title: `Lends ${cast.person('friend')} $${Math.round(amt / 1000)}k`, detail: 'It will come back slowly, or not at all.' }); } }),
            option({ id: 'distance', label: 'Keep some distance', summary: 'They have their own life to hold together.', possibilities: ['Protecting themselves', 'A friendship lost'], affinity: (s) => (100 - s.traits.empathy) * 0.5 + s.stress * 0.3, followUps: [{ id: 'friendship-breaks', factor: 2, years: 2 }] }),
          ],
        },
      },
      {
        id: 'secret-identity',
        text: (_s, _c, cast) => ({ title: `${cast.person('friend')} shares something they have hidden for years`, detail: `${cast.person('friend')} tells them something about who they really are, something their own family does not know.` }),
        dilemma: {
          shape: 'friendship-crossroads',
          prompt: 'What do they say in the moment that matters?',
          options: [
            option({ id: 'stand-by', label: 'Stand by them, openly', summary: 'Say: nothing changes, except that I know you better.', possibilities: ['A lifelong friendship', 'Taking their side against others'], affinity: (s) => t(s.traits.empathy) * 70 + t(s.traits.independence) * 20, effects: { stats: { social: 6, growth: 5, empathy: 3 } } }),
            option({ id: 'awkward', label: 'Struggle to find the right words', summary: 'They love their friend and say the wrong thing.', possibilities: ['An awkward patch', 'Learning and repairing'], affinity: (s) => (100 - s.traits.empathy) * 0.5, effects: { stats: { social: -4, growth: 3 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'friend-betrayal',
    label: 'a friend’s betrayal',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'random',
    ages: [14, 80],
    attributes: ['steadiness', 'empathy'],
    photo: ['portrait-silhouette', 'city-rain'],
    eligible: (s) => s.social > 25,
    weight: () => 0.01,
    scenarios: [
      {
        id: 'secret-shared',
        text: (_s, _c, cast) => ({ title: `${cast.person('friend')} betrays a confidence`, detail: `Something told in confidence to ${cast.person('friend')} is now being discussed by people who should never have heard it.` }),
        dilemma: {
          shape: 'confront-or-let-go',
          prompt: 'Is this friendship worth a confrontation?',
          options: [
            option({ id: 'confront', label: 'Confront them directly', summary: 'Ask why, and say how it felt.', possibilities: ['An apology and repair', 'The end of the friendship'], affinity: (s) => t(s.traits.confidence) * 60, effects: { stats: { stress: 5, confidence: 3, social: [-8, 2] } } }),
            option({ id: 'cut-off', label: 'Quietly end the friendship', summary: 'No scene, no explanation.', possibilities: ['Protection', 'Unresolved hurt'], affinity: (s) => t(s.traits.independence) * 50 + (100 - s.traits.steadiness) * 0.3, apply: (ctx) => { delete ctx.state.people.friend; ctx.state.social = clamp(ctx.state.social - 8); } }),
            option({ id: 'forgive', label: 'Forgive and move on', summary: 'Friends make mistakes.', possibilities: ['A friendship that survives', 'Being hurt again'], affinity: (s) => t(s.traits.empathy) * 60, effects: { stats: { growth: 4 } } }),
          ],
        },
      },
      {
        id: 'stolen-opportunity',
        when: (s) => s.track !== 'school',
        text: (_s, _c, cast) => ({ title: `${cast.person('friend')} takes the opportunity they shared`, detail: `They told ${cast.person('friend')} about a job they were about to apply for. ${cast.person('friend')} applied first, and got it.` }),
        dilemma: {
          shape: 'confront-or-let-go',
          prompt: 'Do they say what they think, or swallow it?',
          options: [
            option({ id: 'confront', label: 'Tell them exactly what they think', summary: 'Honesty, at volume.', possibilities: ['Clearing the air', 'Losing them for good'], affinity: (s) => t(s.traits.confidence) * 50 + t(s.traits.impulsiveness) * 40, apply: (ctx) => { delete ctx.state.people.friend; ctx.state.stress = clamp(ctx.state.stress + 6); } }),
            option({ id: 'lesson', label: 'Say nothing and learn from it', summary: 'Trust more carefully.', possibilities: ['A quieter friendship', 'Becoming guarded'], affinity: (s) => t(s.traits.steadiness) * 50, effects: { stats: { empathy: -2, independence: 3 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'friend-in-need',
    label: 'a friend who needs a place to stay',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'minor',
    tone: 'mixed',
    origin: 'random',
    ages: [20, 75],
    attributes: ['empathy'],
    photo: ['relationship-friends', 'lake-cabin'],
    eligible: (s) => s.track !== 'school',
    weight: () => 0.012,
    scenarios: [
      {
        id: 'sofa',
        text: (_s, _c, cast) => ({ title: `${cast.person('friend')} needs somewhere to stay`, detail: `${cast.person('friend')} has lost their flat and asks to stay "a few weeks". Everyone knows how long a few weeks can be.` }),
        dilemma: {
          shape: 'help-or-protect',
          prompt: 'Do they open their home?',
          options: [
            option({ id: 'yes', label: 'Open the door', summary: 'A spare key and a crowded kitchen.', possibilities: ['A friendship made for life', 'Tension at home'], affinity: (s) => t(s.traits.empathy) * 60 + t(s.traits.social) * 30, effects: { stats: { social: 8, stress: 4 } }, apply: (ctx) => { if (together(ctx.state)) ctx.state.relationship.quality = clamp(ctx.state.relationship.quality - 4); } }),
            option({ id: 'help-search', label: 'Help them find a place instead', summary: 'Listings, phone calls, a deposit loan.', possibilities: ['Helping without upheaval'], affinity: (s) => t(s.traits.discipline) * 50, effects: { savings: -1500, stats: { social: 3 } } }),
            option({ id: 'no', label: 'Say no', summary: 'Their home is their limit.', possibilities: ['Peace at home', 'A cooler friendship'], affinity: (s) => t(s.traits.independence) * 50, effects: { stats: { social: -4 } } }),
          ],
        },
      },
    ],
  },
];
