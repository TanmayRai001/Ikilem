import { clamp } from '../../math';
import { ability, goodOdds } from '../../context';
import { setTrack, titleFor } from '../../careers';
import type { LifeEventDef } from '../types';
import { employed, k$, option, t } from './helpers';

/** Working life: the situations that make people choose. */
export const WORK_SCENARIOS: LifeEventDef[] = [
  {
    id: 'sudden-dismissal',
    label: 'being fired',
    category: 'career',
    domain: 'career',
    magnitude: 'major',
    tone: 'negative',
    origin: 'circumstance',
    ages: [18, 67],
    attributes: ['luck', 'discipline'],
    photo: ['work-office', 'city-rain', 'rain-window'],
    eligible: (s) => employed(s),
    weight: (s, c) => 0.01 + c.year.recession * 0.03 + s.workConflict * 0.0004 + (s.substance === 'struggling' ? 0.03 : 0),
    repeatable: true,
    apply: ({ state: s }) => {
      setTrack(s, 'between', s.level);
      s.flags.fired = s.age;
    },
    effects: { stats: { mood: -12, confidence: -6, stress: 12 } },
    scenarios: [
      {
        id: 'restructuring',
        text: (_s, c, cast) => ({ title: 'Let go in a restructuring', detail: `${c.year.recession > 0 ? 'The downturn reaches their floor.' : 'A new owner wants "efficiencies".'} A fifteen-minute meeting with ${cast.fresh()} from HR, and a box for their things.` }),
        dilemma: {
          shape: 'after-the-fall',
          prompt: 'What do they do next?',
          options: [
            option({ id: 'package', label: 'Negotiate a better package and a reference', summary: 'Leave well, with something to show for it.', possibilities: ['A cushion while they search', 'A long search anyway'], affinity: (s) => t(s.traits.confidence) * 50 + t(s.traits.discipline) * 30, effects: { savings: [4000, 18000] } }),
            option({ id: 'retrain', label: 'Use it to change direction', summary: 'A course, a new field, a fresh start.', possibilities: ['A better-fitting career', 'Starting at the bottom again'], affinity: (s) => t(s.traits.curiosity) * 60, effects: { debt: 5000, stats: { growth: 8, motivation: 8 } }, followUps: [{ id: 'retrain', factor: 4, years: 2 }] }),
            option({ id: 'any-job', label: 'Take the first job they can get', summary: 'Money first, pride later.', possibilities: ['Stability quickly', 'Underemployment'], affinity: (s) => (100 - s.savings / 1000) * 0.3 + s.children * 20, apply: (ctx) => { const s = ctx.state; setTrack(s, 'entry', Math.max(0, s.level - 2)); s.satisfaction = clamp(s.satisfaction - 10); } }),
          ],
        },
      },
      {
        id: 'scapegoat',
        text: (_s, _c, cast) => ({ title: 'Fired after a project fails', detail: `A project collapses and someone has to take the blame. ${cast.person('boss')} chooses them.` }),
        dilemma: {
          shape: 'fight-or-move-on',
          prompt: 'Fight the decision, or walk away from it?',
          options: [
            option({ id: 'appeal', label: 'Challenge the dismissal formally', summary: 'Gather evidence and appeal.', possibilities: ['Reinstatement or compensation', 'A long, draining dispute'], affinity: (s) => t(s.traits.confidence) * 60 + t(s.traits.independence) * 20, apply: (ctx, r, c) => { const s = ctx.state; s.stress = clamp(s.stress + 8); if (r.chance(goodOdds(0.45, s.traits.luck))) { s.savings += Math.round(r.range(10000, 40000)); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'positive', weight: 0.4, title: 'They win compensation', detail: 'The company settles before it reaches a tribunal.' }); } else ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'negative', weight: 0.35, title: 'The appeal fails', detail: 'Months of meetings, and the decision stands.' }); } }),
            option({ id: 'move-on', label: 'Let it go and move on', summary: 'Spend the energy on what comes next.', possibilities: ['A faster recovery', 'Lingering injustice'], affinity: (s) => t(s.traits.steadiness) * 60, effects: { stats: { growth: 4 } } }),
          ],
        },
      },
      {
        id: 'new-manager',
        text: (_s, _c, cast) => ({ title: 'A new manager lets them go', detail: `Three months after ${cast.fresh()} took over, they are told their role "no longer fits the vision".` }),
      },
    ],
  },

  {
    id: 'major-promotion',
    label: 'a major promotion',
    category: 'career',
    domain: 'career',
    magnitude: 'notable',
    tone: 'positive',
    origin: 'circumstance',
    ages: [24, 64],
    attributes: ['ambition', 'discipline'],
    photo: ['work-suit', 'architecture-towers'],
    eligible: (s) => s.track === 'employee' && s.level >= 2 && s.level < 10,
    weight: (s) => 0.015 + ability(s) * 0.02 + t(s.traits.ambition) * 0.01,
    scenarios: [
      {
        id: 'lead-former-peers',
        text: (_s, _c, cast) => ({ title: 'Promoted to lead their own team', detail: `The promotion means managing the people they have lunched with for years, including ${cast.person('colleague')}, who wanted the job.` }),
        dilemma: {
          shape: 'step-up',
          prompt: 'Do they become their friends’ boss?',
          options: [
            option({ id: 'accept', label: 'Accept and lead', summary: 'More money, more responsibility, fewer friends at work.', possibilities: ['Growth as a leader', 'Isolation'], affinity: (s) => t(s.traits.ambition) * 60 + t(s.traits.confidence) * 40, effects: { level: 1, stats: { stress: 6, social: -4 } }, apply: (ctx) => { ctx.state.title = titleFor(ctx.state); } }),
            option({ id: 'decline', label: 'Stay a specialist', summary: 'Keep doing the work they love.', possibilities: ['Satisfaction', 'A slower climb'], affinity: (s) => (100 - s.traits.ambition) * 0.5 + t(s.traits.curiosity) * 30, effects: { stats: { satisfaction: 4 } } }),
          ],
        },
      },
      {
        id: 'promotion-relocation',
        when: (s) => s.location === 'home',
        text: (_s, _c, cast) => ({ title: 'A promotion in another city', detail: `The job they wanted opens up, in ${cast.pick(['the head office four hundred miles away', 'a regional office by the sea', 'a city they have never visited'])}.` }),
        dilemma: {
          shape: 'leave-or-stay',
          prompt: 'Do they move for it?',
          options: [
            option({ id: 'move', label: 'Move for the promotion', summary: 'New city, bigger role.', possibilities: ['A step up', 'Leaving friends behind'], affinity: (s) => t(s.traits.ambition) * 60 + t(s.traits.curiosity) * 30 - s.family * 0.3 - s.children * 10, effects: { level: 1, stats: { social: -10, growth: 5 } }, apply: (ctx) => { ctx.state.title = titleFor(ctx.state); } }),
            option({ id: 'stay', label: 'Stay where they are', summary: 'Their life is here.', possibilities: ['Roots', 'A stalled career'], affinity: (s) => s.family * 0.5 + s.children * 15 + t(s.traits.attachment) * 30, apply: (ctx) => { ctx.state.flags.stayed = ctx.state.age; } }),
          ],
        },
      },
    ],
  },

  {
    id: 'workplace-misconduct',
    label: 'discovering misconduct at work',
    category: 'career',
    domain: 'career',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'random',
    ages: [20, 66],
    attributes: ['empathy', 'confidence'],
    photo: ['work-office', 'architecture-towers', 'city-night'],
    eligible: (s) => employed(s),
    weight: () => 0.008,
    scenarios: [
      {
        id: 'safety',
        text: (_s, _c, cast) => ({ title: 'They find safety reports being buried', detail: `Inspection reports showing real risks have been quietly edited. ${cast.person('boss')} signed off on every one.` }),
        dilemma: {
          shape: 'speak-up',
          prompt: 'Speak up, stay quiet, or leave?',
          options: [
            option({ id: 'report', label: 'Report it through the proper channels', summary: 'The regulator or the formal whistleblowing route.', possibilities: ['Lives protected', 'Retaliation', 'Recognition later'], affinity: (s) => t(s.traits.empathy) * 60 + t(s.traits.confidence) * 40, apply: (ctx, r, c) => { const s = ctx.state; s.traits.confidence = clamp(s.traits.confidence + 4); if (r.chance(0.4)) { s.workConflict = clamp(s.workConflict + 25); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'negative', weight: 0.45, title: 'They are frozen out at work', detail: 'Nobody says anything. Nobody needs to.' }); } else ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'positive', weight: 0.45, title: 'An investigation vindicates them', detail: 'Changes are made. Their name is protected.' }); } }),
            option({ id: 'document', label: 'Document everything and raise it internally', summary: 'Give the company a chance to fix it.', possibilities: ['A quiet fix', 'Nothing happening'], affinity: (s) => t(s.traits.discipline) * 50, effects: { stats: { stress: 6 } } }),
            option({ id: 'leave', label: 'Quietly find another job', summary: 'Not their fight.', possibilities: ['A fresh start', 'Guilt'], affinity: (s) => (100 - s.traits.confidence) * 0.5 + s.children * 10, apply: (ctx) => { const s = ctx.state; setTrack(s, 'between', s.level); s.flags.regret ??= s.age; } }),
          ],
        },
      },
      {
        id: 'harassment',
        text: (_s, _c, cast) => ({ title: 'A colleague confides about harassment', detail: `${cast.fresh()}, a junior colleague, tells them a senior manager has been harassing her, and that she is not the only one.` }),
        dilemma: {
          shape: 'speak-up',
          prompt: 'How do they stand by a colleague in danger?',
          options: [
            option({ id: 'support-report', label: 'Help her report it and offer to be a witness', summary: 'Stand next to her.', possibilities: ['Justice', 'A hostile workplace for both'], affinity: (s) => t(s.traits.empathy) * 70 + t(s.traits.confidence) * 30, effects: { stats: { stress: 8, growth: 6, empathy: 2 } } }),
            option({ id: 'listen', label: 'Listen and point her to support services', summary: 'Support without taking a public role.', possibilities: ['Help she chooses for herself'], affinity: (s) => t(s.traits.empathy) * 40 + (100 - s.traits.confidence) * 0.3, effects: { stats: { stress: 3 } } }),
          ],
        },
      },
      {
        id: 'fraud',
        when: (s) => s.level >= 2,
        text: () => ({ title: 'The numbers do not add up', detail: 'Preparing a report, they notice revenue that does not exist. Someone senior has been inflating the accounts.' }),
        dilemma: {
          shape: 'speak-up',
          prompt: 'Auditors now, or a lawyer first?',
          options: [
            option({ id: 'auditor', label: 'Take it to the auditors', summary: 'Lawful and irreversible.', possibilities: ['The truth coming out', 'Their job disappearing with the company'], affinity: (s) => t(s.traits.empathy) * 40 + t(s.traits.discipline) * 40, apply: (ctx, r, c) => { if (r.chance(0.5)) { const s = ctx.state; setTrack(s, 'between', s.level); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'mixed', weight: 0.55, title: 'The company collapses after the audit', detail: 'They were right. They are also unemployed.' }); } } }),
            option({ id: 'legal-advice', label: 'Get independent legal advice first', summary: 'Protect themselves before acting.', possibilities: ['A safer route to reporting', 'Delay'], affinity: (s) => t(s.traits.discipline) * 50 + t(s.traits.intelligence) * 30, effects: { savings: -2500, stats: { stress: 5 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'cofounder-leaves',
    label: 'a business partner leaving',
    category: 'career',
    domain: 'career',
    magnitude: 'notable',
    tone: 'negative',
    origin: 'circumstance',
    ages: [21, 70],
    attributes: ['steadiness', 'confidence'],
    photo: ['work-code', 'city-rain'],
    eligible: (s) => s.track === 'founder' && !!s.venture && !!s.people.cofounder,
    weight: (s) => 0.03 + (s.venture?.stage === 'stalled' ? 0.04 : 0),
    scenarios: [
      {
        id: 'burnt-out-partner',
        text: (_s, _c, cast) => ({ title: `${cast.person('cofounder')} wants out`, detail: `${cast.person('cofounder')} is exhausted and wants to leave, and to be bought out at a price the company cannot afford.` }),
        dilemma: {
          shape: 'partnership-crisis',
          prompt: 'How do they save the company, or end it well?',
          options: [
            option({ id: 'buy-out', label: 'Buy them out with personal savings', summary: 'Full control, empty bank account.', possibilities: ['Owning it all', 'Financial strain'], affinity: (s) => t(s.traits.ambition) * 50 + s.savings / 3000, effects: { savings: [-60000, -15000] }, apply: (ctx) => { delete ctx.state.people.cofounder; } }),
            option({ id: 'new-partner', label: 'Find a new partner to take the stake', summary: 'Someone new at the table.', possibilities: ['Fresh energy', 'A bad fit'], affinity: (s) => t(s.traits.social) * 50, apply: (ctx, _r, _c, cast) => { ctx.state.people.cofounder = cast.fresh(); } }),
            option({ id: 'wind-down', label: 'Close the company together', summary: 'End it while they are still friends.', possibilities: ['A clean ending', 'Wondering what could have been'], affinity: (s) => (100 - s.traits.risk) * 0.5, apply: (ctx, _r, c) => { const s = ctx.state; if (s.venture) s.venture.stage = 'failed'; setTrack(s, 'between', s.flags.priorLevel ?? s.level); delete s.people.cofounder; ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'mixed', weight: 0.5, title: 'They close the company', detail: 'A last dinner with the team, and a lot of boxes.' }); } }),
          ],
        },
      },
      {
        id: 'competitor',
        text: (_s, _c, cast) => ({ title: `${cast.person('cofounder')} leaves to join a competitor`, detail: `${cast.person('cofounder')} resigns on a Monday and starts at a rival on Wednesday, taking two clients.` }),
        effects: { stats: { stress: 12, mood: -8 } },
        apply: (ctx) => { const s = ctx.state; if (s.venture) s.venture.value *= 0.75; delete s.people.cofounder; },
      },
    ],
  },

  {
    id: 'acquisition-offer',
    label: 'an acquisition offer',
    category: 'career',
    domain: 'money',
    magnitude: 'major',
    tone: 'positive',
    origin: 'circumstance',
    ages: [22, 75],
    attributes: ['ambition', 'luck'],
    photo: ['architecture-towers', 'ambition-horizon'],
    eligible: (s) => s.track === 'founder' && !!s.venture && (s.venture.stage === 'growing' || s.venture.stage === 'mature'),
    weight: (s) => 0.04 + (s.venture?.stage === 'mature' ? 0.03 : 0),
    scenarios: [
      {
        id: 'big-rival',
        text: (s) => ({ title: 'A larger company wants to buy them', detail: `A rival offers roughly ${k$((s.venture?.value ?? 100000) * 1.6)} for the company, with a two-year contract for them to stay on.` }),
        dilemma: {
          shape: 'sell-or-build',
          prompt: 'Do they sell?',
          options: [
            option({ id: 'sell', label: 'Sell', summary: 'Take the money and the contract.', possibilities: ['Wealth', 'Watching their company change', 'Freedom after two years'], affinity: (s) => t(s.traits.thrift) * 50 + (100 - s.traits.risk) * 0.4 + s.children * 10, apply: (ctx, _r, c) => { const s = ctx.state; const v = Math.round((s.venture?.value ?? 100000) * 1.6); s.savings += v; if (s.venture) s.venture.stage = 'sold'; s.flags.exited = s.age; setTrack(s, 'employee', Math.max(5, s.level)); ctx.emit({ kind: 'outcome', domain: 'money', cause: c, tone: 'positive', weight: 0.85, title: 'Sells the company', detail: `${k$(v)}, and a new boss for the first time in years.` }); } }),
            option({ id: 'negotiate', label: 'Hold out for more', summary: 'Call their bluff.', possibilities: ['A much better deal', 'The buyer walking away'], affinity: (s) => t(s.traits.confidence) * 60, apply: (ctx, r, c) => { const s = ctx.state; if (r.chance(goodOdds(0.45, s.traits.luck))) { const v = Math.round((s.venture?.value ?? 100000) * 2.2); s.savings += v; if (s.venture) s.venture.stage = 'sold'; s.flags.exited = s.age; setTrack(s, 'employee', Math.max(5, s.level)); ctx.emit({ kind: 'outcome', domain: 'money', cause: c, tone: 'positive', weight: 0.85, title: 'Sells for far more than the first offer', detail: `${k$(v)}. The bluff works.` }); } else ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'negative', weight: 0.5, title: 'The buyer walks away', detail: 'No deal, and a competitor who now knows their numbers.' }); } }),
            option({ id: 'refuse', label: 'Refuse and keep building', summary: 'It is not for sale.', possibilities: ['Independence', 'A bigger exit later, or none'], affinity: (s) => t(s.traits.independence) * 60 + t(s.traits.ambition) * 40, effects: { stats: { motivation: 6 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'credit-stolen',
    label: 'having credit stolen',
    category: 'career',
    domain: 'career',
    magnitude: 'minor',
    tone: 'negative',
    origin: 'random',
    ages: [20, 65],
    attributes: ['confidence'],
    photo: ['work-office', 'portrait-profile'],
    eligible: (s) => employed(s) || s.track === 'creative',
    weight: () => 0.015,
    scenarios: [
      {
        id: 'presentation',
        text: (_s, _c, cast) => ({ title: `${cast.person('colleague')} presents their work as their own`, detail: `In front of the directors, ${cast.person('colleague')} presents the analysis they spent a month on, without mentioning their name.` }),
        dilemma: {
          shape: 'confront-or-let-go',
          prompt: 'Claim the credit, or let it pass?',
          options: [
            option({ id: 'confront', label: 'Raise it with their colleague privately', summary: 'Name it and ask for it to be corrected.', possibilities: ['A correction', 'A workplace enemy'], affinity: (s) => t(s.traits.confidence) * 60, effects: { stats: { workConflict: 8, confidence: 3 } } }),
            option({ id: 'escalate', label: 'Show their manager the evidence', summary: 'Drafts, emails, timestamps.', possibilities: ['Recognition', 'Being seen as difficult'], affinity: (s) => t(s.traits.ambition) * 50 + t(s.traits.discipline) * 30, apply: (ctx, r, c) => { if (r.chance(0.55)) { ctx.state.level = Math.min(10, ctx.state.level + 1); ctx.state.title = titleFor(ctx.state); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'positive', weight: 0.3, title: 'Their manager sets the record straight', detail: 'And remembers it at review time.' }); } else ctx.state.workConflict = clamp(ctx.state.workConflict + 12); } }),
            option({ id: 'let-go', label: 'Let it go', summary: 'Not worth the fight.', possibilities: ['Peace', 'It happening again'], affinity: (s) => (100 - s.traits.confidence) * 0.6, effects: { stats: { motivation: -6, confidence: -3 } } }),
          ],
        },
      },
      {
        id: 'design-copied',
        when: (s) => s.track === 'creative',
        text: () => ({ title: 'Their work turns up under someone else’s name', detail: 'A piece they shared online appears, barely changed, in a famous brand’s campaign.' }),
        dilemma: {
          shape: 'fight-or-move-on',
          prompt: 'Do they go public, or go to a lawyer?',
          options: [
            option({ id: 'public', label: 'Call it out publicly', summary: 'Post the side-by-side.', possibilities: ['Public support and attention', 'Legal threats'], affinity: (s) => t(s.traits.confidence) * 50 + t(s.traits.risk) * 30, effects: { stats: { stress: 8 } }, followUps: [{ id: 'public-recognition', factor: 2, years: 2 }] }),
            option({ id: 'lawyer', label: 'Seek legal advice', summary: 'Quiet, slow and expensive.', possibilities: ['A settlement', 'Legal costs'], affinity: (s) => t(s.traits.discipline) * 50, effects: { savings: [-4000, 15000] } }),
          ],
        },
      },
    ],
  },

  {
    id: 'career-pivot',
    label: 'a career-changing opportunity',
    category: 'career',
    domain: 'career',
    magnitude: 'major',
    tone: 'positive',
    origin: 'random',
    ages: [24, 60],
    attributes: ['curiosity', 'risk'],
    photo: ['travel-road', 'ambition-start', 'work-code'],
    eligible: (s) => employed(s) || s.track === 'between',
    weight: (s) => 0.008 + t(s.traits.curiosity) * 0.01 + (100 - s.satisfaction) * 0.0002,
    scenarios: [
      {
        id: 'different-field',
        text: (_s, _c, cast) => ({ title: 'An invitation into a completely different field', detail: `${cast.person('mentor')}, who runs a ${cast.pick(['climate research lab', 'children’s hospital charity', 'film production company', 'boatyard', 'software start-up'])}, offers them a job: lower pay, steep learning curve, and work that would mean something.` }),
        dilemma: {
          shape: 'reinvent',
          prompt: 'Do they change careers?',
          options: [
            option({ id: 'jump', label: 'Make the leap', summary: 'Start over in a new world.', possibilities: ['Meaningful work', 'Lower income', 'Feeling like a beginner'], affinity: (s) => t(s.traits.curiosity) * 70 + (100 - s.satisfaction) * 0.5 - s.children * 10, apply: (ctx, _r, c) => { const s = ctx.state; s.flags.pivoted = s.age; setTrack(s, 'employee', Math.max(1, s.level - 2)); s.satisfaction = clamp(s.satisfaction + 18); s.growth = clamp(s.growth + 10); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'positive', weight: 0.6, title: 'Starts over in a new field', detail: 'A pay cut, and a reason to get up in the morning.' }); } }),
            option({ id: 'volunteer', label: 'Help part-time while keeping their job', summary: 'Try it before committing.', possibilities: ['Finding out if they love it', 'Doing two things badly'], affinity: (s) => t(s.traits.discipline) * 50, effects: { stats: { growth: 5, stress: 5, satisfaction: 4 } } }),
            option({ id: 'decline', label: 'Thank them and stay put', summary: 'The known path.', possibilities: ['Stability', 'A road not taken'], affinity: (s) => (100 - s.traits.risk) * 0.6 + s.children * 12, followUps: [{ id: 'road-not-taken', factor: 1.8, years: 8 }] }),
          ],
        },
      },
    ],
  },

  {
    id: 'early-retirement-offer',
    label: 'an early retirement offer',
    category: 'career',
    domain: 'career',
    magnitude: 'notable',
    tone: 'mixed',
    origin: 'circumstance',
    ages: [54, 66],
    attributes: ['ambition', 'thrift'],
    photo: ['lake-cabin', 'solitude-lake'],
    eligible: (s) => s.track === 'employee',
    weight: () => 0.03,
    scenarios: [
      {
        id: 'package',
        text: (_s, _c, cast) => ({ title: 'They are offered early retirement', detail: `A generous package: ${k$(cast.money(40000, 160000))} if they leave by the end of the year.` }),
        dilemma: {
          shape: 'what-next',
          prompt: 'Is this the moment to stop working?',
          options: [
            option({ id: 'retire', label: 'Take it and retire', summary: 'Time, finally.', possibilities: ['Freedom and rest', 'Losing a sense of purpose'], affinity: (s) => (100 - s.traits.ambition) * 0.6 + (s.health < 60 ? 40 : 0), apply: (ctx, r, c) => { const s = ctx.state; s.savings += Math.round(r.range(40000, 160000)); setTrack(s, 'retired', s.level); ctx.emit({ kind: 'outcome', domain: 'career', cause: c, tone: 'positive', weight: 0.6, title: 'Retires early', detail: 'A card signed by everyone, and a Monday with nothing in it.' }); }, followUps: [{ id: 'new-purpose', factor: 1.8, years: 4 }, { id: 'loss-of-motivation', factor: 1.5, years: 3 }] }),
            option({ id: 'consult', label: 'Take it and consult part-time', summary: 'Leave, then sell their expertise back.', possibilities: ['Flexibility and income', 'Never quite stopping'], affinity: (s) => t(s.traits.ambition) * 50 + t(s.traits.social) * 20, effects: { savings: [40000, 120000], stats: { satisfaction: 6 } } }),
            option({ id: 'stay', label: 'Decline and keep working', summary: 'They are not done.', possibilities: ['Purpose', 'Being pushed out later anyway'], affinity: (s) => t(s.traits.ambition) * 60 + s.satisfaction * 0.4, effects: { stats: { satisfaction: 3, stress: 3 } } }),
          ],
        },
      },
    ],
  },

  {
    id: 'sabbatical',
    label: 'the chance of a sabbatical',
    category: 'personal',
    domain: 'growth',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'circumstance',
    ages: [28, 62],
    attributes: ['curiosity'],
    photo: ['travel-road', 'sea-of-clouds', 'travel-flight'],
    eligible: (s) => s.track === 'employee' && s.yearsInRole >= 5,
    weight: () => 0.012,
    scenarios: [
      {
        id: 'six-months',
        text: () => ({ title: 'Six months of unpaid leave is approved', detail: 'They applied half as a joke. Now the leave is real, and so is the gap in their savings.' }),
        dilemma: {
          shape: 'how-to-spend-time',
          prompt: 'How do they use it?',
          options: [
            option({ id: 'travel', label: 'Travel somewhere far away', summary: 'A backpack and no plan.', possibilities: ['A new perspective', 'Coming back restless'], affinity: (s) => t(s.traits.curiosity) * 70, effects: { savings: [-15000, -6000], stats: { growth: 10, mood: 8, stress: -12 } } }),
            option({ id: 'family', label: 'Spend it with family', summary: 'School runs, long lunches, time with ageing parents.', possibilities: ['Closer bonds', 'Realising what work has cost'], affinity: (s) => t(s.traits.attachment) * 60 + s.children * 15, effects: { savings: -5000, stats: { family: 12, stress: -10 } } }),
            option({ id: 'skip', label: 'Decide not to take it after all', summary: 'Too much to lose at work.', possibilities: ['Security', 'Burnout later'], affinity: (s) => t(s.traits.ambition) * 50 + (100 - s.traits.risk) * 0.3, followUps: [{ id: 'burnout-spiral', factor: 1.4, years: 3 }] }),
          ],
        },
      },
    ],
  },

  {
    id: 'mentor-someone',
    label: 'a chance to mentor',
    category: 'personal',
    domain: 'growth',
    magnitude: 'minor',
    tone: 'positive',
    origin: 'random',
    ages: [35, 78],
    attributes: ['empathy', 'social'],
    photo: ['portrait-arch', 'everyday-coffee'],
    eligible: (s) => s.level >= 3 || s.growth > 55,
    weight: () => 0.012,
    scenarios: [
      {
        id: 'young-person',
        text: (_s, _c, cast) => ({ title: 'A young person asks for guidance', detail: `${cast.fresh()}, nineteen and from a background much like their own, asks if they would mentor them.` }),
        dilemma: {
          shape: 'give-back',
          prompt: 'Will they give a stranger their time?',
          options: [
            option({ id: 'yes', label: 'Commit to mentoring them', summary: 'An hour a week, for years.', possibilities: ['Seeing someone flourish', 'Less free time'], affinity: (s) => t(s.traits.empathy) * 60 + t(s.traits.social) * 30, effects: { stats: { growth: 8, mood: 5, social: 4 } } }),
            option({ id: 'once', label: 'Offer one honest conversation', summary: 'Advice, not a commitment.', possibilities: ['A useful nudge'], affinity: (s) => (100 - s.traits.empathy) * 0.4 + s.stress * 0.3, effects: { stats: { growth: 2 } } }),
          ],
        },
      },
    ],
  },
];

