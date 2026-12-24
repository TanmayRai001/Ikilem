import { clamp } from '../../math';
import { setTrack, titleFor } from '../../careers';
import type { LifeEventDef } from '../types';
import { k$, option, t, together, working } from './helpers';

/** Family claims, hidden histories, and the people who open or close doors. */
export const FAMILY_SOCIAL_SCENARIOS: LifeEventDef[] = [
  {
    id: 'parents-disappointed',
    label: 'parental disappointment',
    category: 'family',
    domain: 'family',
    magnitude: 'minor',
    tone: 'negative',
    origin: 'circumstance',
    ages: [19, 50],
    attributes: ['approval', 'independence'],
    photo: ['family-embrace', 'portrait-profile'],
    eligible: (s) => s.expectation > 30 && (s.track === 'founder' || s.track === 'creative' || s.education === 'none' || s.flags.ownPath !== undefined),
    weight: (s) => 0.02 + s.expectation * 0.0005,
    scenarios: [
      {
        id: 'dinner-remark',
        text: (s) => ({ title: 'A remark at a family dinner', detail: `"When are you going to get a proper job?" It is said lightly, in front of everyone. ${s.track === 'creative' ? 'Their work has just been exhibited for the first time.' : 'They have been working on this for years.'}` }),
        dilemma: {
          shape: 'expectations',
          prompt: 'How do they answer the remark?',
          options: [
            option({ id: 'explain', label: 'Explain calmly why this matters to them', summary: 'Ask to be seen for who they are.', possibilities: ['Understanding, slowly', 'The same remark next month'], affinity: (s) => t(s.traits.empathy) * 50 + t(s.traits.confidence) * 40, effects: { stats: { expectation: -8, family: 3 } }, followUps: [{ id: 'family-acceptance', factor: 2, years: 4 }] }),
            option({ id: 'distance', label: 'Visit less often', summary: 'Protect themselves with distance.', possibilities: ['Peace', 'A slowly widening gap'], affinity: (s) => t(s.traits.independence) * 60 + (100 - s.traits.attachment) * 0.3, effects: { stats: { family: -8, expectation: -4 } }, followUps: [{ id: 'estrangement', factor: 1.5, years: 4 }] }),
            option({ id: 'doubt', label: 'Start doubting their own path', summary: 'Maybe they are right.', possibilities: ['Returning to a conventional path', 'Quiet unhappiness'], affinity: (s) => t(s.traits.approval) * 70, effects: { stats: { confidence: -5, expectation: 6 } }, followUps: [{ id: 'whose-ambition', factor: 1.6, years: 4 }] }),
          ],
        },
      },
      {
        id: 'sibling-comparison',
        when: (s) => !!s.people.sibling || s.flags.sibling !== undefined,
        text: (_s, _c, cast) => ({ title: 'Compared to their sibling, again', detail: `${cast.person('sibling')} has just been made a partner at a law firm. Their mother sends the photo to everyone, with a message to them: "You could do this too."` }),
        dilemma: {
          shape: 'expectations',
          prompt: 'How do they take it?',
          options: [
            option({ id: 'talk-sibling', label: 'Talk honestly with their sibling', summary: 'They are both carrying this.', possibilities: ['An ally in the family', 'Rivalry'], affinity: (s) => t(s.traits.social) * 50 + t(s.traits.empathy) * 30, effects: { stats: { family: 5, mood: 3 } } }),
            option({ id: 'prove', label: 'Resolve to prove them wrong', summary: 'Work harder than ever.', possibilities: ['Real success', 'Burnout in pursuit of approval'], affinity: (s) => t(s.traits.ambition) * 50 + t(s.traits.approval) * 40, effects: { stats: { motivation: 8, stress: 6 } }, followUps: [{ id: 'burnout-spiral', factor: 1.4, years: 3 }] }),
          ],
        },
      },
    ],
  },

  {
    id: 'family-secret',
    label: 'a family secret',
    category: 'family',
    domain: 'family',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'random',
    ages: [16, 80],
    attributes: ['steadiness', 'curiosity'],
    photo: ['portrait-silhouette', 'solitude-house', 'family-embrace'],
    once: true,
    eligible: () => true,
    weight: () => 0.004,
    scenarios: [
      {
        id: 'half-sibling',
        text: (_s, _c, cast) => ({ title: 'They have a half-sibling', detail: `A DNA test bought as a novelty matches them with ${cast.fresh()}, a half-sibling they never knew existed, born two years before them.` }),
        dilemma: {
          shape: 'open-or-close',
          prompt: 'Do they make contact?',
          options: [
            option({ id: 'contact', label: 'Reach out', summary: 'A message to a stranger who shares their blood.', possibilities: ['A new relationship', 'Upsetting their parents', 'Silence'], affinity: (s) => t(s.traits.curiosity) * 60 + t(s.traits.empathy) * 30, effects: { stats: { growth: 6, family: -4 } }, apply: (ctx, _r, _c, cast) => { ctx.state.people.sibling ??= cast.fresh(); } }),
            option({ id: 'ask-parents', label: 'Ask their parents first', summary: 'Hear the story from them.', possibilities: ['Honesty, finally', 'A painful conversation'], affinity: (s) => t(s.traits.attachment) * 60, effects: { stats: { family: [-10, 6], stress: 6 } } }),
            option({ id: 'leave-it', label: 'Leave it alone', summary: 'Some things stay buried.', possibilities: ['Peace', 'Curiosity that never quite fades'], affinity: (s) => (100 - s.traits.curiosity) * 0.6, effects: { stats: { stress: 2 } }, apply: (ctx) => { ctx.state.flags.secretKept = ctx.state.age; } }),
          ],
        },
      },
      {
        id: 'adopted',
        text: () => ({ title: 'They learn they were adopted', detail: 'Clearing a cupboard, they find papers. Their parents had meant to tell them, "when the time was right".' }),
        effects: { stats: { stress: 10, mood: -6 } },
        dilemma: {
          shape: 'open-or-close',
          prompt: 'What do they do with the truth about their beginnings?',
          options: [
            option({ id: 'search', label: 'Search for their birth family', summary: 'Records, agencies, and hope.', possibilities: ['Finding them', 'Finding nothing', 'A complicated reunion'], affinity: (s) => t(s.traits.curiosity) * 60 + t(s.traits.independence) * 30, effects: { stats: { growth: 8 } } }),
            option({ id: 'talk', label: 'Talk it through with their parents', summary: 'Anger, then questions, then something closer.', possibilities: ['A stronger bond', 'Lasting hurt'], affinity: (s) => t(s.traits.attachment) * 60 + t(s.traits.empathy) * 30, effects: { stats: { family: [-6, 10] } } }),
          ],
        },
      },
      {
        id: 'parent-past',
        text: () => ({ title: 'A parent’s hidden past', detail: 'An old letter reveals that their father had a whole other life before them: another family, in another country.' }),
        effects: { stats: { family: -4, growth: 4 } },
      },
    ],
  },

  {
    id: 'family-business',
    label: 'the family business',
    category: 'family',
    domain: 'career',
    magnitude: 'major',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [22, 55],
    attributes: ['attachment', 'independence'],
    photo: ['lake-cabin', 'work-office', 'family-embrace'],
    once: true,
    eligible: (s) => s.household.wealth > 45 || s.expectation > 55,
    weight: () => 0.006,
    scenarios: [
      {
        id: 'take-over',
        text: (_s, _c, cast) => ({ title: 'Asked to take over the family business', detail: `Their uncle is retiring from the ${cast.pick(['hardware shop', 'restaurant', 'printing firm', 'farm', 'removals company'])} the family has run for forty years. There is nobody else.` }),
        dilemma: {
          shape: 'self-or-family',
          prompt: 'Do they take it on?',
          options: [
            option({ id: 'take-over', label: 'Take over the business', summary: 'Their family’s legacy, now their responsibility.', possibilities: ['A business of their own', 'Their own plans abandoned', 'Saving it, or losing it'], affinity: (s) => t(s.traits.attachment) * 70 + s.expectation * 0.4, apply: (ctx, _r, c) => { const s = ctx.state; s.flags.priorLevel = s.level; s.flags.familyBusiness = s.age; setTrack(s, 'founder', 3); s.venture = { stage: 'mature', years: 0, value: 180000 }; s.title = titleFor(s); s.family = clamp(s.family + 12); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'mixed', weight: 0.65, title: 'Takes over the family business', detail: 'The keys, the debts, the customers who knew their grandfather.' }); } }),
            option({ id: 'modernise', label: 'Take it over only if they can change it', summary: 'Their terms or not at all.', possibilities: ['A revived business', 'Family arguments'], when: (s) => s.traits.ambition > 45, affinity: (s) => t(s.traits.ambition) * 60 + t(s.traits.independence) * 30, apply: (ctx, _r, c) => { const s = ctx.state; s.flags.familyBusiness = s.age; setTrack(s, 'founder', 3); s.venture = { stage: 'growing', years: 0, value: 150000 }; s.title = titleFor(s); s.family = clamp(s.family - 4); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'mixed', weight: 0.65, title: 'Takes over and starts changing everything', detail: 'Their uncle visits once a week to disapprove.' }); } }),
            option({ id: 'decline', label: 'Decline and let it be sold', summary: 'Their life is elsewhere.', possibilities: ['Freedom', 'Guilt at family gatherings'], affinity: (s) => t(s.traits.independence) * 60 + t(s.traits.ambition) * 20, effects: { stats: { family: -10 } }, apply: (ctx) => { ctx.state.flags.ownPath ??= ctx.state.age; } }),
          ],
        },
      },
    ],
  },

  {
    id: 'ambition-family-clash',
    label: 'ambition against family',
    category: 'family',
    domain: 'family',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [24, 62],
    attributes: ['ambition', 'attachment'],
    photo: ['travel-flight', 'family-embrace'],
    eligible: (s) => working(s) && (s.children > 0 || s.caregiving > 20 || together(s)),
    weight: (s) => 0.01 + t(s.traits.ambition) * 0.01,
    scenarios: [
      {
        id: 'missed-milestones',
        when: (s) => s.children > 0,
        text: () => ({ title: 'They miss their child’s school play', detail: 'For the third time this year, a deadline wins. Their child does not complain, which is worse.' }),
        dilemma: {
          shape: 'work-or-home',
          prompt: 'What gives: work, or home?',
          options: [
            option({ id: 'cut-back', label: 'Ask for reduced hours', summary: 'Less money, more evenings.', possibilities: ['Closer family', 'A slower career'], affinity: (s) => t(s.traits.attachment) * 60 + t(s.traits.empathy) * 30, effects: { stats: { family: 12, stress: -6, satisfaction: -4 } }, apply: (ctx) => { delete ctx.state.flags.workaholic; } }),
            option({ id: 'boundaries', label: 'Set firm boundaries at work', summary: 'Phone off at six, whatever happens.', possibilities: ['Balance', 'Being passed over'], affinity: (s) => t(s.traits.confidence) * 50 + t(s.traits.discipline) * 30, effects: { stats: { family: 6, workConflict: 6 } } }),
            option({ id: 'push-on', label: 'Push through this busy season', summary: 'It will calm down. It always says it will.', possibilities: ['Career progress', 'A distant relationship with their child'], affinity: (s) => t(s.traits.ambition) * 70, effects: { stats: { family: -8 } }, followUps: [{ id: 'drifting-apart', factor: 1.6, years: 4 }, { id: 'burnout-spiral', factor: 1.3, years: 3 }] }),
          ],
        },
      },
      {
        id: 'parent-or-promotion',
        when: (s) => s.caregiving > 20 || s.age > 40,
        text: () => ({ title: 'A career-defining project, the same month their mother has surgery', detail: 'The project will be talked about for years. Their mother says she will be fine on her own. She will not.' }),
        dilemma: {
          shape: 'work-or-home',
          prompt: 'Where are they needed most?',
          options: [
            option({ id: 'mother', label: 'Step back from the project', summary: 'Be there for the surgery and recovery.', possibilities: ['No regrets about this', 'Someone else gets the credit'], affinity: (s) => t(s.traits.attachment) * 70, effects: { stats: { family: 12, satisfaction: -5 } } }),
            option({ id: 'project', label: 'Lead the project and arrange care', summary: 'Pay for help; visit at weekends.', possibilities: ['A career milestone', 'Guilt'], affinity: (s) => t(s.traits.ambition) * 70, effects: { level: 1, savings: -5000, stats: { family: -6, stress: 8 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'inner-circle',
    label: 'an introduction to influential people',
    category: 'unexpected',
    domain: 'career',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'random',
    ages: [22, 70],
    attributes: ['social', 'luck', 'approval'],
    photo: ['city-night', 'celebration-concert', 'architecture-towers'],
    eligible: (s) => working(s),
    weight: (s) => 0.006 + t(s.traits.social) * 0.008 + t(s.traits.luck) * 0.003,
    scenarios: [
      {
        id: 'private-dinner',
        text: (_s, _c, cast) => ({ title: 'An invitation to a private dinner', detail: `${cast.fresh()}, whose name is in the newspapers weekly, invites them to a dinner of people who decide things. A seat at the table, with unwritten expectations.` }),
        dilemma: {
          shape: 'favour-and-price',
          prompt: 'How do they play it?',
          options: [
            option({ id: 'embrace', label: 'Embrace the circle', summary: 'Say yes to every dinner and favour.', possibilities: ['Doors opening', 'Owing people', 'Losing old friends'], affinity: (s) => t(s.traits.ambition) * 50 + t(s.traits.approval) * 50, effects: { level: 1, stats: { social: -6, confidence: 4 } }, followUps: [{ id: 'unexpected-opportunity', factor: 2.5, years: 4 }, { id: 'manipulated', factor: 1.6, years: 4 }] }),
            option({ id: 'selective', label: 'Go once, stay selective', summary: 'Keep useful contacts at arm’s length.', possibilities: ['A useful network', 'Fewer favours'], affinity: (s) => t(s.traits.steadiness) * 50 + t(s.traits.independence) * 30, followUps: [{ id: 'unexpected-opportunity', factor: 1.5, years: 3 }] }),
            option({ id: 'decline', label: 'Politely decline', summary: 'That world is not theirs.', possibilities: ['Independence', 'A door that stays closed'], affinity: (s) => t(s.traits.independence) * 60 + (100 - s.traits.social) * 0.3, effects: { stats: { independence: 3 } } }),
          ],
        },
      },
      {
        id: 'favour-asked',
        when: (s) => s.level >= 3,
        text: (_s, _c, cast) => ({ title: 'A powerful acquaintance asks a favour', detail: `${cast.person('investor')} would like them to hire a relative, "just as a kindness". The relative is not qualified.` }),
        dilemma: {
          shape: 'favour-and-price',
          prompt: 'Do they do it?',
          options: [
            option({ id: 'agree', label: 'Do the favour', summary: 'A small compromise for a powerful friend.', possibilities: ['A grateful ally', 'Resentment from their team'], affinity: (s) => t(s.traits.approval) * 60 + t(s.traits.ambition) * 30, effects: { stats: { workConflict: 10 } }, followUps: [{ id: 'unexpected-opportunity', factor: 2, years: 3 }] }),
            option({ id: 'refuse', label: 'Refuse politely', summary: 'Hiring stays fair.', possibilities: ['Integrity', 'A cooled relationship'], affinity: (s) => t(s.traits.independence) * 50 + t(s.traits.empathy) * 30, effects: { stats: { confidence: 3 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'dishonesty-discovered',
    label: 'discovering someone close has lied',
    category: 'relationships',
    domain: 'relationships',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'random',
    ages: [16, 80],
    attributes: ['steadiness', 'empathy'],
    photo: ['portrait-silhouette', 'rain-water'],
    eligible: (s) => together(s) || !!s.people.friend || !!s.people.sibling,
    weight: () => 0.01,
    scenarios: [
      {
        id: 'partner-debt',
        when: (s) => together(s),
        text: (_s, _c, cast) => ({ title: `${cast.person('partner')} has been hiding debts`, detail: `A letter addressed to ${cast.person('partner')} reveals ${k$(cast.money(10000, 50000))} of debt they never mentioned.` }),
        dilemma: {
          shape: 'trust-or-doubt',
          prompt: 'Can the relationship absorb the lie?',
          options: [
            option({ id: 'together', label: 'Face it together', summary: 'Honesty, a plan, and shared responsibility.', possibilities: ['A stronger partnership', 'Their own savings shrinking'], affinity: (s) => s.relationship.quality * 0.6 + t(s.traits.empathy) * 40, effects: { savings: [-15000, -3000], stats: { quality: 2, stress: 6 } } }),
            option({ id: 'separate-money', label: 'Separate their finances immediately', summary: 'Protect themselves, stay together.', possibilities: ['Safety', 'A relationship with a wall in it'], affinity: (s) => t(s.traits.thrift) * 50 + t(s.traits.independence) * 30, effects: { stats: { quality: -10 } } }),
            option({ id: 'leave', label: 'End the relationship', summary: 'The lie matters more than the money.', possibilities: ['A clean break', 'Regret'], affinity: (s) => (100 - s.relationship.quality) * 0.7, apply: (ctx, _r, c) => { const s = ctx.state; s.relationship = { status: 'separated', quality: 0, years: 0 }; s.stress = clamp(s.stress + 10); ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'negative', weight: 0.6, title: 'They leave over the lie', detail: 'It was never really about the money.' }); } }),
          ],
        },
      },
      {
        id: 'friend-lie',
        when: (s) => !!s.people.friend,
        text: (_s, _c, cast) => ({ title: `${cast.person('friend')}’s story falls apart`, detail: `The illness ${cast.person('friend')} used to explain years of cancelled plans never existed. Someone else lets it slip.` }),
        dilemma: {
          shape: 'trust-or-doubt',
          prompt: 'Do they want an explanation, or an exit?',
          options: [
            option({ id: 'ask-why', label: 'Ask them why, without accusing', summary: 'There may be a reason they could not say.', possibilities: ['Understanding something painful', 'More lies'], affinity: (s) => t(s.traits.empathy) * 70, effects: { stats: { growth: 4 } } }),
            option({ id: 'end', label: 'End the friendship', summary: 'Trust, once gone, is gone.', possibilities: ['Clarity', 'Losing a long friendship'], affinity: (s) => (100 - s.traits.empathy) * 0.5 + t(s.traits.independence) * 30, apply: (ctx) => { delete ctx.state.people.friend; ctx.state.social = clamp(ctx.state.social - 8); } }),
          ],
        },
      },
    ],
  },

  {
    id: 'grandchild-care',
    label: 'being asked to care for grandchildren',
    category: 'family',
    domain: 'family',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'circumstance',
    ages: [52, 80],
    attributes: ['attachment'],
    photo: ['family-embrace', 'lake-cabin'],
    once: true,
    eligible: (s) => s.children > 0 && s.flags.firstChild !== undefined && s.age - s.flags.firstChild >= 25,
    weight: () => 0.06,
    scenarios: [
      {
        id: 'childcare',
        text: () => ({ title: 'Their child asks for help with the grandchildren', detail: 'Childcare costs more than their daughter earns. Would they look after the baby three days a week?' }),
        dilemma: {
          shape: 'how-to-spend-time',
          prompt: 'How much of their retirement do they give to the baby?',
          options: [
            option({ id: 'yes', label: 'Become the weekday carer', summary: 'Nappies again, at their age.', possibilities: ['A deep bond with a grandchild', 'Exhaustion', 'Less freedom'], affinity: (s) => t(s.traits.attachment) * 70 + (s.track === 'retired' ? 30 : 0), effects: { stats: { family: 14, mood: 6, stress: 6 } } }),
            option({ id: 'one-day', label: 'Offer one day a week', summary: 'Help, with limits.', possibilities: ['Balance'], affinity: (s) => t(s.traits.independence) * 40, effects: { stats: { family: 6 } } }),
            option({ id: 'pay', label: 'Help pay for childcare instead', summary: 'Money rather than time.', possibilities: ['Freedom kept', 'A more distant role'], when: (s) => s.savings > 20000, affinity: (s) => t(s.traits.independence) * 50 + s.savings / 10000, lasting: [{ key: 'expenses', amount: 5000, years: 3 }], effects: { stats: { family: 4 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'downsizing',
    label: 'a question of home in later life',
    category: 'personal',
    domain: 'place',
    magnitude: 'minor',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [60, 80],
    attributes: ['attachment', 'thrift'],
    photo: ['solitude-house', 'lake-cabin', 'solitude-sea'],
    once: true,
    eligible: (s) => !!s.home,
    // Rarer from library v9, whose faster pace would otherwise bring it to most lives.
    weight: (_s, c) => 0.03 * (c.libraryVersion >= 9 ? 0.6 : 1),
    scenarios: [
      {
        id: 'too-big',
        text: () => ({ title: 'The house feels too big', detail: 'Stairs they used to take two at a time; rooms nobody has slept in for years.' }),
        dilemma: {
          shape: 'what-next',
          prompt: 'What do they do with the house?',
          options: [
            option({ id: 'sell', label: 'Sell and move somewhere smaller', summary: 'Release the money, lose the memories in the walls.', possibilities: ['Financial freedom', 'Grief for the old house'], affinity: (s) => t(s.traits.thrift) * 50 + (s.health < 60 ? 30 : 0), apply: (ctx, _r, c) => { const s = ctx.state; if (!s.home) return; const freed = Math.round((s.home.value - s.home.mortgage) * 0.45); s.home = { value: s.home.value * 0.5, mortgage: 0 }; s.savings += freed; ctx.emit({ kind: 'outcome', domain: 'money', cause: c, tone: 'mixed', weight: 0.4, title: 'Downsizes', detail: `A smaller home, and ${k$(freed)} released.` }); } }),
            option({ id: 'sea', label: 'Move to the coast', summary: 'A late adventure.', possibilities: ['A new chapter', 'Being far from family'], affinity: (s) => t(s.traits.curiosity) * 60, effects: { stats: { mood: 8, family: -6, social: -6 } } }),
            option({ id: 'stay', label: 'Stay, and adapt the house', summary: 'A stairlift and a lodger.', possibilities: ['Staying rooted', 'A house that gets harder to manage'], affinity: (s) => t(s.traits.attachment) * 60, effects: { savings: -8000, stats: { mood: 3 } } }),
          ],
        },
      },
    ],
  },
];

