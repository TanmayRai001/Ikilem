import { imageById, type GalleryImage } from '../../config/images';
import type { LifeEvent } from '../../simulation';

/**
 * Chooses a photograph for an event from the shared, graded library.
 * Keyword rules first, then a fallback per life area.
 */
const RULES: [RegExp, string[]][] = [
  [/university|graduat|degree|study/i, ['ambition-graduation', 'portrait-arch', 'city-avenue']],
  [/founds|company starts|second wind|another company|own company/i, ['work-code', 'ambition-start']],
  [/company fails|company stalls|bet collapses/i, ['portrait-silhouette', 'dark-peaks', 'rain-water']],
  [/sells the company|bet pays off|established/i, ['ambition-horizon', 'architecture-towers']],
  [/breakthrough|passion|own work|creative|side project/i, ['celebration-concert', 'portrait-curls']],
  [/laid off|between|offer falls/i, ['rain-window', 'solitude-lake', 'everyday-crowd']],
  [/burns out|withdraws/i, ['portrait-young', 'rain-water', 'portrait-gaze']],
  [/promoted|prestigious|corporate|joins|hired|offer|step up|mentor|commits to/i, ['work-suit', 'city-rain', 'work-office', 'architecture-towers']],
  [/steady work|low-paid|start working|returns to steady/i, ['everyday-crowd', 'city-street']],
  [/abroad|move|forced to move/i, ['travel-flight', 'city-night', 'travel-road']],
  [/stay close|turns the opportunity/i, ['lake-cabin', 'relationship-together']],
  [/marr|moves in|meets someone|partner comes/i, ['hands-reach', 'relationship-dusk', 'relationship-ride']],
  [/parent|child/i, ['family-embrace']],
  [/divorce|separat|partner leaves|ends the relationship|relationship ends/i, ['solitude-house', 'rain-window']],
  [/friends|people|leans on/i, ['relationship-friends', 'relationship-together']],
  [/friendship breaks|loses someone/i, ['fog-forest', 'mist-pines']],
  [/illness|accident|chronic/i, ['health-ward', 'portrait-profile']],
  [/routine|healthier/i, ['ambition-start', 'sea-of-clouds']],
  [/home/i, ['lake-cabin', 'solitude-house']],
  [/inheritance|investment|fraud|money/i, ['architecture-towers', 'city-avenue']],
  [/retires/i, ['sea-of-clouds', 'solitude-sea']],
  [/road not taken|wonders/i, ['fog-road']],
  [/independent|together, unmarried/i, ['portrait-jacket']],
  [/declines|keeps the passion|stability|secure/i, ['everyday-coffee', 'portrait-suit']],
  [/risk|bet|gamble|adapts/i, ['solitude-summit', 'ambition-start']],
];

/** Small stable hash so the same event always gets the same photograph. */
const pick = <T>(list: T[], key: string) => {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return list[h % list.length];
};

const BY_DOMAIN: Record<LifeEvent['domain'], string> = {
  career: 'work-office',
  money: 'city-avenue',
  relationships: 'relationship-ride',
  health: 'health-ward',
  growth: 'city-night',
  place: 'city-street',
  family: 'family-embrace',
  world: 'everyday-crowd',
};

const POOL = ['city-dusk', 'fog-road', 'city-street', 'mist-pines', 'city-avenue', 'travel-road', 'architecture-towers', 'solitude-lake', 'dark-peaks'];

/**
 * Photograph for an event, avoiding images in `avoid` where an alternative
 * that still fits exists (keeps neighbouring moments visually distinct).
 */
export function imageForEvent(e: Pick<LifeEvent, 'title' | 'domain' | 'age' | 'photo'>, avoid: Set<string> = new Set()): GalleryImage {
  const hit = RULES.find(([re]) => re.test(e.title));
  // Library events declare their own photographic category.
  const own = e.photo?.length ? e.photo : hit ? hit[1] : [BY_DOMAIN[e.domain]];
  const first = pick(own, `${e.title}${e.age}`);
  const ordered = [first, ...own.filter((x) => x !== first), BY_DOMAIN[e.domain], ...POOL];
  return imageById(ordered.find((id) => !avoid.has(id)) ?? first);
}

const DILEMMA_IMAGE: Record<string, string> = {
  education: 'ambition-graduation',
  'career-path': 'city-rain',
  relocation: 'travel-flight',
  commitment: 'hands-reach',
  'security-passion': 'fog-road',
  'big-risk': 'solitude-summit',
};

export const imageForDilemma = (id: string) => imageById(DILEMMA_IMAGE[id] ?? 'city-dusk');
