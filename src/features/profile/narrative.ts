import { ATTRIBUTES, bandFor, type Profile } from '../../simulation';

const band = (p: Profile, key: (typeof ATTRIBUTES)[number]['key']) => bandFor(ATTRIBUTES.find((a) => a.key === key)!, p.attributes[key]).toLowerCase();
const level = (v: number) => (v < 20 ? 0 : v < 40 ? 1 : v < 60 ? 2 : v < 80 ? 3 : 4);

/** A short, editorial reading of the character at birth. Presentation only. */
export function profileReading(p: Profile): string[] {
  const a = p.attributes;
  const first = p.name.split(' ')[0] || 'They';
  const where = p.place.trim() || { rural: 'the countryside', town: 'a small town', suburb: 'a quiet suburb', city: 'the city' }[p.setting];
  const income = { struggling: 'a household that struggles to make ends meet', 'lower-middle': 'a lower-middle-income household', middle: 'a middle-income household', affluent: 'an affluent household' }[p.household.income];
  const raisedBy = { two: 'two caregivers', single: 'a single caregiver', extended: 'a large extended family', grandparents: 'their grandparents', foster: 'the foster-care system' }[p.household.structure];
  const c = p.childhood;
  const support = { low: 'Warmth will be scarce.', moderate: 'Support will be there when it matters.', high: 'They will grow up knowing someone is in their corner.' }[c.support];
  const expectations = { none: '', gentle: ' Their parents quietly hope for a degree and a steady career.', strong: ' A professional career is already expected of them.' }[c.expectations];
  const schools = { limited: 'overstretched schools', standard: 'ordinary schools', excellent: 'strong schools' }[c.education];
  const neighbourhood = { difficult: 'a difficult neighbourhood', ordinary: 'an ordinary neighbourhood', nurturing: 'a close community' }[c.social];

  const temperament = [
    ['quiet and watchful', 'shy', 'easygoing with people', 'drawn to people', 'magnetic'][level(a.social)],
    ['incurious', 'content with the familiar', 'curious', 'endlessly curious', 'restless'][level(a.curiosity)],
    ['easily knocked over', 'sensitive', 'even', 'resilient', 'unshakeable'][level(a.steadiness)],
  ];
  const drives = [
    ['content with little', 'unhurried', 'purposeful', 'driven', 'consumed by ambition'][level(a.ambition)],
    a.independence > 62 ? 'determined to go their own way' : a.independence < 38 ? 'inclined to lean on others' : null,
    a.approval > 62 ? 'hungry for approval' : null,
  ].filter(Boolean);
  const value = { security: 'stability', achievement: 'achievement', connection: 'the people around them', freedom: 'freedom' }[p.value];

  return [
    `${p.name || 'They'} is born in ${p.birthYear} in ${where}, into ${income}, raised by ${raisedBy}. ${support}${expectations}`,
    `${schools[0].toUpperCase()}${schools.slice(1)}, ${neighbourhood}, and ${c.exposure === 'wide' ? 'wide' : c.exposure === 'narrow' ? 'little' : 'some'} exposure to other ways of living.`,
    `By temperament ${first} looks set to be ${temperament.join(', ')}; ${drives.join(', ')}. Risk appetite ${band(p, 'risk')}, luck ${p.luck === 'random' ? 'left to chance' : band(p, 'luck')}. They are raised to value ${value}.`,
    'These are predispositions, not destiny. Each life will change them.',
  ];
}
