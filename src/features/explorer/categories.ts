import type { Domain, EventKind, EventOrigin, LifeId } from '../../simulation';

/** Five event categories — the only colours used for event markers. */
export type Category = 'work' | 'money' | 'relationships' | 'health' | 'growth';

export const CATEGORIES: { id: Category; label: string; color: string }[] = [
  // Muted to sit inside the monochrome editorial palette (tokens.css --cat-*).
  { id: 'work', label: 'Work', color: '#c9a463' }, // amber
  { id: 'money', label: 'Money', color: '#8fa3bd' }, // steel
  { id: 'relationships', label: 'Relationships', color: '#c98670' }, // coral
  { id: 'health', label: 'Health', color: '#b88aa6' }, // mauve
  { id: 'growth', label: 'Growth & place', color: '#8f88c9' }, // violet
];

export const CATEGORY_INDEX = Object.fromEntries(CATEGORIES.map((c, i) => [c.id, i])) as Record<Category, number>;
export const categoryColor = (c: Category) => CATEGORIES[CATEGORY_INDEX[c]].color;
export const categoryLabel = (c: Category) => CATEGORIES[CATEGORY_INDEX[c]].label;

export function categoryOf(domain: Domain): Category {
  switch (domain) {
    case 'career':
      return 'work';
    case 'money':
    case 'world':
      return 'money';
    case 'relationships':
    case 'family':
      return 'relationships';
    case 'health':
      return 'health';
    default:
      return 'growth';
  }
}

/** Life identity colours: used for labels, lanes and selection, never for categories. */
export const LIFE_COLOR: Record<LifeId, string> = { A: '#e3d2ae', B: '#79b192' }; // champagne, muted emerald

export const KIND_LABEL: Record<EventKind | 'pending', string> = {
  decision: 'Decision',
  outcome: 'Consequence',
  career: 'Development',
  chance: 'Unexpected',
  world: 'World',
  reaction: 'Reaction',
  milestone: 'Milestone',
  routine: 'Ordinary life',
  pending: 'Decision required',
};

/** How a moment came about — shown on every event. */
export const ORIGIN_LABEL: Record<EventOrigin | 'pending', string> = {
  decision: 'Personal decision',
  random: 'Random occurrence',
  circumstance: 'Previous consequence',
  external: 'External circumstances',
  response: 'Personal response',
  pending: 'Decision required',
};

export const ORIGIN_EXPLAINED: Record<EventOrigin, string> = {
  decision: 'A personal decision: this followed directly from a choice.',
  random: 'A random occurrence: nobody chose it.',
  circumstance: 'A previous consequence: it grew out of their situation and earlier events.',
  external: 'External circumstances: it came from the wider world, outside their control.',
  response: 'A personal response: how they reacted, in character.',
};
