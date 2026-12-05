import { clamp } from '../../math';
import { titleFor } from '../../careers';
import { react } from '../resolve';
import type { LifeEventDef, TextFn } from '../types';
import type { LifeState } from '../../types';
import { k$, option, t, together } from './helpers';

/**
 * Narrative variants for archetypes from earlier library versions. Each entry
 * adds alternative situations (wording, people, circumstances) alongside the
 * archetype's original text, so the same kind of event reads differently in
 * different lives. Variants only change words, never odds or consequences.
 */
const v = (title: string, detail: string): TextFn => () => ({ title, detail });

export const NARRATIVE: Record<string, TextFn[]> = {
  'unexpected-promotion': [(_s, _c, cast) => ({ title: 'Promoted ahead of schedule', detail: `${cast.person('boss')} leaves suddenly and recommends them as a replacement. Nobody is more surprised than they are.` }), v('A promotion out of the blue', 'A reorganisation leaves a gap, and their name is the one that keeps coming up.')],
  'workplace-conflict': [(_s, _c, cast) => ({ title: `A feud with ${cast.person('colleague')}`, detail: 'It starts with a stolen idea in a meeting and becomes a cold war over email.' })],
  'career-change': [v('Starts again in a new profession', 'The old work stopped meaning anything. They take a junior job in a field they have wanted for years.'), v('Changes careers', 'A night course becomes a qualification, and the qualification becomes a resignation letter.')],
  'business-breakthrough': [v('A deal that changes everything', 'A national chain agrees to stock their product. The spreadsheet suddenly has a future in it.'), (_s, _c, cast) => ({ title: 'A major client signs', detail: `${cast.fresh()}, a buyer they pitched two years ago, calls back with the biggest contract the company has ever had.` })],
  'long-unemployment': [v('Months without work', 'Applications, silence, more applications. The days lose their shape.'), v('A long search', 'They are told they are overqualified, then underqualified, then nothing at all.')],
  mentor: [(_s, _c, cast) => ({ title: `${cast.person('mentor')} takes them under their wing`, detail: `${cast.person('mentor')}, twenty years further down the same road, offers coffee every month and blunt advice.` })],
  recognition: [v('Their work is noticed', 'A trade magazine profiles a project they led. Former classmates send messages.')],
  'workplace-exploitation': [v('Unpaid overtime becomes the job', 'Sixty-hour weeks for forty hours’ pay, and a manager who calls it "commitment".')],
  'career-peak': [v('At the top of their profession', 'Invitations to speak, people who want their opinion, and the odd feeling of having arrived.')],
  'sibling-born': [(_s, _c, cast) => ({ title: `A baby ${cast.pick(['brother', 'sister'])}, ${cast.person('sibling')}`, detail: 'The house gets louder and the attention gets shared.' })],
  'starts-school': [v('First day of school', 'A uniform a size too big and a teacher who remembers everyone’s name by lunchtime.')],
  'parents-separate': [v('Two homes now', 'Weekdays with one parent, weekends with the other, and a bag that is always half-packed.')],
  'household-hardship': [v('Hard times at home', 'Cheaper food, no holiday, and parents who stop talking when they come into the room.')],
  'household-upturn': [v('Things get easier at home', 'A promotion for a parent: a bigger flat, and arguments about money stop.')],
  'school-expectations': [v('Nothing but top marks will do', 'A B grade is met with a long silence at dinner.')],
  'gifted-at-school': [v('Moved up a year', 'They finish the work before anyone else and start asking questions the teacher cannot answer.')],
  'struggles-at-school': [v('School becomes a struggle', 'Words swim on the page. They learn to be funny so nobody notices.')],
  bullied: [v('Picked on at school', 'Their bag is emptied into a puddle. It is the third time this month.')],
  'best-friend': [(_s, _c, cast) => ({ title: `A best friend, ${cast.person('friend')}`, detail: `${cast.person('friend')} sits next to them on the first day and never really leaves.` })],
  'teacher-believes': [(_s, _c, cast) => ({ title: 'A teacher sees something in them', detail: `Mr ${cast.fresh()} writes "this is exceptional" on an essay. They keep it for thirty years.` })],
  'talent-discovered': [v('A natural gift', 'A borrowed guitar, a school play, a football pitch: something clicks and everyone notices.')],
  'childhood-illness': [v('A year of hospitals', 'Long weeks in a children’s ward with a window that looks onto a car park.')],
  'grandparent-loss': [v('Their grandfather dies', 'The first funeral they remember, and a pocket watch left to them.')],
  'young-carer': [v('Caring for a parent at twelve', 'Shopping, medicines and cooking before school.')],
  'neighbourhood-trouble': [v('The estate gets rougher', 'Older kids on the corner, and a parent who walks them home every day.')],
  'adolescent-rebellion': [v('Rules are for other people', 'Hair dyed, curfews ignored, and a parent who no longer recognises them.')],
  'first-crush': [v('A first crush', 'They write a note and never send it.')],
  'part-time-job': [v('Saturday job', 'Stacking shelves for pocket money, and a manager who teaches them more than school does.')],
  'exam-results': [v('Results day', 'They open the envelope in the car park and read it twice.')],
  scholarship: [v('A scholarship comes through', 'A letter on headed paper: fees paid, and a future that looks different.')],
  'youth-mentor': [(_s, _c, cast) => ({ title: `${cast.fresh()}, the youth worker, takes an interest`, detail: 'Someone outside the family who expects things of them, in a good way.' })],
  'family-disagreement': [v('A row that does not heal', 'Something said at a christening that nobody can take back.'), (_s, _c, cast) => ({ title: `A falling-out with ${cast.person('sibling')}`, detail: 'An argument about their parents’ care becomes an argument about their whole childhood.' })],
  'family-reconciliation': [v('A long silence ends', 'A phone call nobody expected, and a lunch that lasts until dark.')],
  'family-support': [v('Their family rallies round', 'Money, meals and a spare room, offered without being asked.')],
  'parent-ill': [v('A parent’s diagnosis', 'A phone call from a hospital corridor. The word they dreaded.')],
  bereavement: [v('A death in the family', 'A cold church, a crowded wake, and a phone number they cannot delete.'), (_s, _c, cast) => ({ title: `${cast.person('friend')} dies`, detail: 'Too young, too sudden. They learn how grief arrives in waves.' })],
  'child-leaves-home': [v('A child moves out', 'A quieter bedroom, a borrowed van, and far too much food in the fridge.')],
  'family-relocation': [v('Their parents retire to the coast', 'Sunday lunches become phone calls.')],
  'parenting-strain': [v('A hard stretch as a parent', 'Sleepless nights, school meetings and a teenager who will not speak to them.')],
  'unexpected-expense': [v('The boiler dies in January', 'A repair bill that eats a month’s savings.'), v('The car fails its test', 'Brakes, suspension, and an apologetic mechanic.')],
  'investment-loss': [v('A sure thing collapses', 'The fund a friend swore by halves in value in a month.')],
  'investment-gain': [v('An investment pays off', 'Shares bought years ago and forgotten turn out to be worth something.')],
  'financial-independence': [v('Enough, at last', 'They run the numbers three times: they never have to work again unless they want to.')],
  'pay-bonus': [v('An unexpected bonus', 'A good year for the company, and an envelope they open twice.')],
  fraud: [v('Scammed', 'A convincing call from "the bank", and a transfer they cannot reverse.')],
  poverty: [v('Money runs out', 'Food bank vouchers, and a pride they have to swallow.')],
  bankruptcy: [v('Insolvent', 'A courtroom, a form, and the strange relief of having nothing left to lose.')],
  'financial-recovery': [v('Back on their feet', 'The last debt paid, and a small savings account growing again.')],
  depression: [v('A long grey stretch', 'Getting out of bed becomes the day’s achievement.')],
  'emotional-crisis': [v('A breaking point', 'Everything at once, and a moment where they cannot cope. They reach out, and support comes.')],
  'unexpected-support': [(_s, _c, cast) => ({ title: `${cast.fresh()} reaches out`, detail: 'A neighbour they barely knew starts leaving soup on the doorstep, and asking how they really are.' })],
  rebuild: [v('Starting again', 'A new flat, a new routine, and the first good day in a long time.')],
  'new-purpose': [v('A reason to get up', 'Volunteering on a Saturday turns into something that organises their whole week.')],
  'health-scare': [v('A lump, a scan, a wait', 'Two weeks of not sleeping, then a doctor who says it is benign.')],
  'treatment-works': [v('The treatment works', 'Scans that improve, then improve again.')],
  'medical-bills': [v('Medical costs mount', 'Treatment that insurance will not quite cover.')],
  'break-with-expectations': [v('They choose their own road', 'A degree abandoned, a family upset, and a strange lightness.')],
  'family-acceptance': [v('Their father finally says it', '"I am proud of you." Thirty years late, and still enough.')],
  'identity-shift': [v('Seeing themselves anew', 'A conversation, a book, a trip: something shifts in how they understand who they are.')],
  estrangement: [v('No longer speaking', 'Birthdays pass without a call.')],
  'burnout-spiral': [v('Exhausted all the time', 'Weekends spent recovering from the week, and Sunday nights dreading Monday.')],
  'loss-of-motivation': [v('Going through the motions', 'Nothing is wrong, exactly. Nothing is right either.')],
  'unhealthy-coping': [v('Habits that do not help', 'An extra glass every night, then two, then not remembering how it started.')],
  'substance-difficulty': [v('A dependence takes hold', 'Something that helped at first starts to run their days.')],
  'seek-support': [v('They ask for help', 'A first appointment, a kind counsellor, and a box of tissues on the table.')],
  recovery: [v('Recovery begins', 'Meetings, a sponsor, and counting days.')],
  'new-interest': [v('A new passion', 'Climbing, choir, beekeeping: something that is just theirs.')],
  'major-growth': [v('A year of growing up', 'Hard lessons that leave them more themselves.')],
  illness: [v('A long-term diagnosis', 'A condition they will manage for the rest of their life.')],
  accident: [v('A fall on the ice', 'A broken wrist, three months of physio, and a new respect for handrails.'), v('A cycling accident', 'A car door opened without looking. They are lucky, the paramedic says.')],
  'healthy-routine': [v('A new routine', 'Early runs and early nights. They feel ten years younger.')],
  'road-not-taken': [v('What if', 'An old friend’s life on social media reminds them of a choice they did not make.')],
  'mid-career-reset': [v('A pause', 'Three months off to work out what they actually want.')],
  'fall-in-love': [(_s, _c, cast) => ({ title: `Falls for ${cast.person('partner')}`, detail: `They meet ${cast.person('partner')} ${cast.pick(['in a queue that never moves', 'at a friend’s barbecue', 'through a running club', 'on a delayed train', 'at a wedding where neither knows anyone'])}. They talk until closing time.` })],
  'relationship-conflict': [(_s, _c, cast) => ({ title: `Arguments with ${cast.person('partner')}`, detail: 'The same fight, again and again, about money and time and who does more.' })],
  'reconcile-partner': [v('They find each other again', 'A holiday they almost cancelled, and long talks on a balcony.')],
  'losing-touch': [v('Friends fade', 'Group chats go quiet. Birthdays become a text.')],
  'life-changing-meeting': [(_s, _c, cast) => ({ title: `Meets ${cast.fresh()}`, detail: 'A conversation that rearranges what they think is possible.' })],
  'close-friends': [v('Their people', 'A Thursday-night group that becomes family.')],
  'friendship-breaks': [(_s, _c, cast) => ({ title: `A falling-out with ${cast.person('friend')}`, detail: 'Words said in anger, and a silence that hardens.' })],
  'reconnect-friend': [v('An old friend returns', 'A message out of nowhere and a dinner that feels like no time has passed.')],
  'leave-long-term': [v('They leave', 'Years together end with a suitcase and a borrowed sofa.')],
  'content-single': [v('Happy alone', 'They stop waiting for someone and start building a life they like.')],
  'late-parenthood': [v('A child, later than planned', 'A long road to get here, and a baby at last.')],
  'dangerous-circle': [v('The wrong friends', 'People with money and no explanation for it, and a sense of belonging they have not felt before.')],
  'legal-trouble': [v('A conviction', 'A court date, a sentence, and a record that will follow them.')],
  'leave-harmful-circle': [v('Walking away', 'A new phone number, a move across the city, and the hardest choice they have made.')],
  manipulated: [v('Used by someone they trusted', 'Flattery, favours, and a slowly dawning realisation.')],
  'political-unrest': [v('The country divides', 'Protests on the news every night, and arguments at every family dinner.')],
  automation: [v('Replaced by software', 'A new system does their job faster. A memo calls it "transformation".')],
  retrain: [v('Learning a new trade', 'Back in a classroom at an age when they thought they were done.')],
  'environmental-disaster': [v('A storm hits their town', 'Roofs torn off, power out for a week, and a long wait for the insurers.')],
  emigrate: [v('A new country', 'Visa paperwork, a one-way flight, and a language they are still learning.')],
  'return-home': [v('Home again', 'The old streets, smaller and dearer than they remember.')],
  'changing-times': [v('The world shifts in their favour', 'A new law, a new technology, and suddenly their skills are in demand.')],
  'unexpected-opportunity': [v('A door opens', 'A phone call about a job they never applied for.')],
  'influential-person': [(_s, _c, cast) => ({ title: `${cast.fresh()} takes an interest`, detail: 'Someone with power and connections decides they are worth knowing.' })],
  'forced-move': [v('Evicted', 'The landlord sells. Two months to find somewhere they can afford.')],
  'good-fortune': [v('A lucky break', 'Being in the right place at exactly the right time.')],
  'bad-timing': [v('The worst possible moment', 'Everything they planned collides with something nobody could have seen coming.')],
  'sudden-change': [v('Overnight, everything is different', 'One letter, one phone call, and a life rearranged.')],
};

/* ------------------------------------------------- scenario upgrades of older archetypes */

const breakupOptions = (cause: string) => [
  option({ id: 'accept', label: 'Accept it and move forward', summary: 'Grieve, and let it go.', possibilities: ['A cleaner recovery', 'Lingering sadness'], affinity: (s: LifeState) => t(s.traits.steadiness) * 60 + t(s.traits.independence) * 30, effects: { stats: { growth: 4 } } }),
  option({ id: 'talk', label: 'Ask for an honest conversation about reconciling', summary: `Talk it through, and respect their answer${cause === 'trust' ? ', whatever happened' : ''}.`, possibilities: ['A second chance', 'Hearing a clear no'], affinity: (s: LifeState) => t(s.traits.attachment) * 60 + t(s.traits.empathy) * 30, apply: (ctx, r, c, cast) => { const s = ctx.state; const ex = cast.person('ex'); if (r.chance(cause === 'incompatibility' ? 0.15 : cause === 'relocation' ? 0.35 : 0.25)) { s.people.partner = ex; delete s.people.ex; s.relationship = { status: 'dating', quality: 52, years: 0 }; ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'positive', weight: 0.4, title: `They and ${ex} try again`, detail: 'Carefully, with new terms.' }); } else { s.mood = clamp(s.mood - 4); ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'neutral', weight: 0.3, title: `${ex}'s answer is no`, detail: 'Kind, clear and final. It helps, eventually.' }); } } }),
  option({ id: 'rebuild', label: 'Focus on rebuilding their own life', summary: 'New routines, old friends, their own plans.', possibilities: ['Rediscovering independence', 'Avoiding the grief'], affinity: (s: LifeState) => t(s.traits.independence) * 60 + t(s.traits.discipline) * 30, effects: { stats: { growth: 8, independence: 3, social: 4 } }, followUps: [{ id: 'new-interest', factor: 2, years: 2 }] }),
];

export const UPGRADES: Record<string, Partial<LifeEventDef>> = {
  'unexpected-breakup': {
    repeatable: true,
    scenarios: [
      { id: 'incompatibility', text: (s, _c, cast) => ({ title: `${cast.person('partner')} ends it`, detail: `${s.relationship.years > 2 ? `After ${s.relationship.years} years, ` : ''}${cast.person('partner')} says it calmly: they want different things, and have for a while.` }), dilemma: { shape: 'after-a-breakup', prompt: 'How do they answer the end of something good?', options: breakupOptions('incompatibility') } },
      { id: 'relocation', text: (_s, _c, cast) => ({ title: `${cast.person('partner')} is moving away`, detail: `${cast.person('partner')} has accepted a job on the other side of the country and does not believe in long distance.` }), dilemma: { shape: 'after-a-breakup', prompt: 'Follow, let go, or ask once more?', options: [...breakupOptions('relocation').slice(0, 2), option({ id: 'follow', label: 'Offer to move with them', summary: 'Leave everything for the relationship.', possibilities: ['A fresh start together', 'Losing their own footing'], affinity: (s) => t(s.traits.attachment) * 70 - s.family * 0.3, apply: (ctx, r, c, cast) => { const s = ctx.state; const ex = cast.person('ex'); if (r.chance(0.6)) { s.people.partner = ex; delete s.people.ex; s.relationship = { status: 'partnered', quality: 60, years: 0 }; s.social = clamp(s.social - 10); s.family = clamp(s.family - 6); ctx.emit({ kind: 'outcome', domain: 'place', cause: c, tone: 'mixed', weight: 0.5, title: `Moves across the country with ${ex}`, detail: 'A new city, a smaller circle, and a relationship with something to prove.' }); } else ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'negative', weight: 0.3, title: 'Their partner says no', detail: '"I do not want you to give up your life for me."' }); } })] } },
      { id: 'ambition', when: (s) => s.age >= 20, text: (_s, _c, cast) => ({ title: 'Their ambitions pull them apart', detail: `${cast.person('partner')} says they are always second to work, and they are tired of waiting.` }), dilemma: { shape: 'after-a-breakup', prompt: 'Is there anything left to say?', options: [breakupOptions('ambition')[0], option({ id: 'change', label: 'Promise to change, and mean it', summary: 'Rearrange their life around the relationship.', possibilities: ['A real second chance', 'The old habits returning'], affinity: (s) => t(s.traits.attachment) * 50 + t(s.traits.empathy) * 40, apply: (ctx, r, c, cast) => { const s = ctx.state; const ex = cast.person('ex'); if (r.chance(0.4)) { s.people.partner = ex; delete s.people.ex; s.relationship = { status: 'dating', quality: 55, years: 0 }; delete s.flags.workaholic; ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'positive', weight: 0.4, title: 'They get another chance', detail: 'Phones off at dinner. It sticks, mostly.' }); } } }), breakupOptions('ambition')[2]] } },
      { id: 'trust', text: (_s, _c, cast) => ({ title: 'Trust breaks', detail: `Messages on a shared laptop reveal ${cast.person('partner')} has been lying about where they go on Thursdays.` }), tone: 'negative', dilemma: { shape: 'after-a-breakup', prompt: 'Leave now, or ask for the whole truth?', options: [breakupOptions('trust')[0], breakupOptions('trust')[2], option({ id: 'confront', label: 'Demand the whole truth first', summary: 'Hear everything before deciding anything.', possibilities: ['Painful clarity', 'More lies'], affinity: (s) => t(s.traits.confidence) * 60, effects: { stats: { stress: 8, growth: 4 } } })] } },
      { id: 'quiet-fade', text: () => ({ title: 'It ends quietly', detail: 'No fight, no betrayal. A long conversation on a Sunday, and both of them crying with relief.' }) },
    ],
  },

  'opportunity-abroad': {
    once: false,
    repeatable: true,
    eligible: (s) => (s.track === 'employee' || s.track === 'entry') && s.location === 'home',
    weight: (s) => 0.008 + t(s.traits.curiosity) * 0.006 + s.level * 0.001,
    scenarios: [
      { id: 'company-transfer', when: (s) => s.track === 'employee', text: (_s, _c, cast) => ({ title: 'A transfer to the overseas office', detail: `Their company is opening an office in ${cast.pick(['Singapore', 'Toronto', 'Berlin', 'São Paulo', 'Melbourne', 'Nairobi'])} and wants them to help lead it for three years.` }), dilemma: { shape: 'leave-or-stay', prompt: 'Do they take three years on another continent?', options: [
        option({ id: 'go', label: 'Accept the transfer', summary: 'A bigger role, a new continent, a return date that may slip.', possibilities: ['Faster promotion', 'Loneliness', 'Staying for good'], affinity: (s) => t(s.traits.curiosity) * 70 + t(s.traits.ambition) * 40 - s.children * 20 - s.family * 0.3, effects: { level: 1, stats: { growth: 8, social: -14, family: -10, stress: 6 } }, apply: (ctx) => { const s = ctx.state; s.location = 'abroad'; s.flags.abroad = s.age; s.title = titleFor(s); }, followUps: [{ id: 'loneliness', factor: 1.8, years: 2 }, { id: 'return-home', factor: 1.5, years: 6 }] }),
        option({ id: 'short', label: 'Offer to go for six months only', summary: 'A taste, not a move.', possibilities: ['The experience without the upheaval', 'Being passed over'], affinity: (s) => t(s.traits.empathy) * 30 + t(s.traits.discipline) * 30, effects: { stats: { growth: 4, stress: 4 } } }),
        option({ id: 'stay', label: 'Decline', summary: 'Their life is here.', possibilities: ['Roots', 'Wondering'], affinity: (s) => s.family * 0.5 + s.children * 20 + (100 - s.traits.risk) * 0.4, effects: { stats: { family: 4 } }, followUps: [{ id: 'road-not-taken', factor: 1.8, years: 8 }] }),
      ] } },
      { id: 'foreign-firm', text: (_s, _c, cast) => ({ title: 'A foreign company headhunts them', detail: `${cast.fresh()}, a recruiter with a strong accent and a stronger offer, wants them in ${cast.pick(['Amsterdam', 'Dubai', 'Seoul', 'Lisbon', 'Copenhagen'])} within three months.` }), dilemma: { shape: 'leave-or-stay', prompt: 'Do they move?', options: [
        option({ id: 'go', label: 'Move abroad', summary: 'A new country, alone.', possibilities: ['Reinvention', 'Homesickness', 'A life that sticks'], affinity: (s) => t(s.traits.curiosity) * 70 + t(s.traits.independence) * 40 - s.family * 0.3 - s.children * 25, effects: { stats: { growth: 10, social: -16, family: -12 } }, apply: (ctx, r, c) => { const s = ctx.state; s.location = 'abroad'; s.flags.abroad = s.age; if (together(s) && !r.chance(s.relationship.quality / 100)) { s.relationship = { status: 'separated', quality: 0, years: 0 }; const ev = ctx.emit({ kind: 'outcome', domain: 'relationships', cause: c, tone: 'negative', weight: 0.65, title: 'The move ends the relationship', detail: 'Their partner stays behind.' }); react(ctx, ev, 0.6); } }, followUps: [{ id: 'loneliness', factor: 1.8, years: 2 }, { id: 'close-friends', factor: 1.3, years: 4 }] }),
        option({ id: 'stay', label: 'Turn it down', summary: 'Not now, maybe not ever.', possibilities: ['Stability', 'A what-if'], affinity: (s) => (100 - s.traits.risk) * 0.6 + s.family * 0.4, apply: (ctx) => { ctx.state.flags.stayed = ctx.state.age; } }),
      ] } },
      { id: 'partner-posting', when: (s) => together(s), text: (_s, _c, cast) => ({ title: `${cast.person('partner')} is offered a posting abroad`, detail: `It is the job ${cast.person('partner')} has worked towards for a decade. It is also on another continent.` }), dilemma: { shape: 'self-or-partner', prompt: 'What do they decide together?', options: [
        option({ id: 'go-together', label: 'Go together', summary: 'Their partner’s chance; they will find their own.', possibilities: ['An adventure together', 'Their own career pausing'], affinity: (s) => s.relationship.quality * 0.7 + t(s.traits.curiosity) * 30, effects: { stats: { quality: 8, social: -12 } }, apply: (ctx) => { const s = ctx.state; s.location = 'abroad'; s.flags.abroad = s.age; s.level = Math.max(0, s.level - 1); s.title = titleFor(s); } }),
        option({ id: 'distance', label: 'Try long distance for a year', summary: 'Video calls across time zones.', possibilities: ['Proving they can', 'Growing apart'], affinity: (s) => t(s.traits.independence) * 50, effects: { stats: { quality: -8 }, savings: -4000 }, followUps: [{ id: 'unexpected-breakup', factor: 2, years: 2 }] }),
        option({ id: 'ask-to-stay', label: 'Ask them to turn it down', summary: 'Their life here matters too.', possibilities: ['Staying together, with a cost', 'A partner who resents it'], affinity: (s) => s.family * 0.4 + s.children * 15, effects: { stats: { quality: -12 } }, followUps: [{ id: 'relationship-conflict', factor: 2, years: 3 }] }),
      ] } },
    ],
  },

  inheritance: {
    effects: { stats: { stress: -4 } },
    scenarios: [
      { id: 'distant-relative', text: (_s, _c, cast) => ({ title: 'An inheritance from a relative they barely knew', detail: `A great-aunt they met twice leaves them ${k$(cast.money(20000, 120000))} and a letter saying she always liked their honesty.` }), effects: { savings: [20000, 120000] }, dilemma: { shape: 'windfall', prompt: 'How should a gift from a near-stranger be spent?', options: [
        option({ id: 'debts', label: 'Pay off debts first', summary: 'Start from zero.', possibilities: ['Lighter months', 'Little left over'], when: (s) => s.debt > 5000, affinity: (s) => s.debt / 1000 + t(s.traits.thrift) * 40, apply: (ctx) => { const s = ctx.state; const pay = Math.min(s.debt, s.savings); s.debt -= pay; s.savings -= pay; } }),
        option({ id: 'invest', label: 'Invest it for the long term', summary: 'Let it grow.', possibilities: ['A retirement cushion', 'Market falls'], affinity: (s) => t(s.traits.thrift) * 60 + t(s.traits.discipline) * 30, effects: { stats: { stress: -4 } } }),
        option({ id: 'dream', label: 'Spend part of it on something they always wanted', summary: 'A year of travel, a studio, a boat.', possibilities: ['A memory for life', 'Regret later'], affinity: (s) => t(s.traits.impulsiveness) * 50 + t(s.traits.curiosity) * 40, effects: { savingsPct: -0.45, stats: { mood: 10, growth: 6 } } }),
      ] } },
      { id: 'parent-estate', when: (s) => s.age > 45, text: () => ({ title: 'Their parent’s estate is settled', detail: 'The house is sold and the money divided. It feels wrong to be grateful.' }), effects: { savings: [40000, 160000], stats: { mood: -4 } } },
      { id: 'mysterious-benefactor', text: (_s, _c, cast) => ({ title: 'A stranger leaves them money', detail: `A solicitor explains that ${cast.fresh()}, whom they once helped at a bus stop years ago, remembered them in a will.` }), effects: { savings: [10000, 50000], stats: { mood: 8, empathy: 2 } } },
    ],
  },

  'sudden-wealth': {
    weight: (s) => 0.0015 + t(s.traits.luck) * 0.001,
    scenarios: [
      { id: 'early-stake', text: (_s, _c, cast) => ({ title: 'An old stake becomes a fortune', detail: `Years ago they lent ${cast.person('friend')} money for a start-up in exchange for shares. The company has just been bought.` }) },
      { id: 'property-boom', when: (s) => !!s.home, text: () => ({ title: 'Their neighbourhood is rezoned', detail: 'A developer offers several times what their home is worth for the land beneath it.' }) },
      { id: 'patent', when: (s) => s.level >= 3 || s.flags.talent !== undefined, text: () => ({ title: 'A forgotten idea pays out', detail: 'A patent filed in their twenties is licensed by a major manufacturer.' }) },
    ],
  },

  betrayal: {
    scenarios: [
      { id: 'affair', text: (_s, _c, cast) => ({ title: `${cast.person('partner')} has been seeing someone else`, detail: 'A hotel receipt in a coat pocket, and an explanation that does not hold together.' }) },
      { id: 'friend-and-partner', when: (s) => !!s.people.friend, text: (_s, _c, cast) => ({ title: 'A double betrayal', detail: `${cast.person('partner')} and ${cast.person('friend')}. They are the last to know.` }) },
    ],
  },
};
