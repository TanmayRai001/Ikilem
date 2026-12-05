import { EVENT_BY_ID, type EventKind, type EventOrigin, type LifeEvent, type LifeId, type PendingDilemma, type SimulationResult, type Tone } from '../../simulation';
import { imageById, type GalleryImage } from '../../config/images';
import { categoryOf, type Category } from './categories';
import { imageForDilemma, imageForEvent } from './eventMedia';

export type LifeView = 'A' | 'B' | 'both';

/** A single moment on the timeline: a simulated event or a pending decision. */
export interface StoryItem {
  key: string;
  life: LifeId;
  age: number;
  kind: EventKind | 'pending';
  origin: EventOrigin | 'pending';
  category: Category;
  tone: Tone;
  weight: number;
  title: string;
  detail: string;
  major: boolean;
  image: GalleryImage;
  event?: LifeEvent;
  pending?: PendingDilemma;
}

const isMajor = (e: LifeEvent) => e.kind === 'decision' || (e.kind === 'outcome' && e.weight >= 0.45) || (e.kind !== 'reaction' && e.weight >= 0.5);

export function buildStory(result: SimulationResult): StoryItem[] {
  const items: StoryItem[] = [];
  for (const life of ['A', 'B'] as const) {
    const r = result[life];
    for (const e of r.events) {
      items.push({
        key: e.id,
        life,
        age: e.age,
        kind: e.kind,
        origin: e.origin ?? 'circumstance',
        category: categoryOf(e.domain),
        tone: e.tone,
        weight: e.kind === 'decision' ? 1 : e.weight,
        title: e.title,
        detail: e.detail,
        major: isMajor(e),
        image: imageForEvent(e), // refined below to avoid neighbouring repeats
        event: e,
      });
    }
    if (r.pending) {
      const p = r.pending;
      const def = EVENT_BY_ID[p.dilemmaId.split('@')[0]];
      items.push({
        key: `pending-${life}`,
        life,
        age: p.age,
        kind: 'pending',
        origin: 'pending',
        category: categoryOf(p.domain),
        tone: 'neutral',
        weight: 1,
        title: p.title,
        detail: p.context,
        major: true,
        image: def ? imageById(def.photo[0]) : imageForDilemma(p.dilemmaId),
        pending: p,
      });
    }
  }
  const order = (k: string) => Number(k.split('-').at(-1)) || 0;
  items.sort((a, b) => a.age - b.age || a.life.localeCompare(b.life) || (a.kind === 'pending' ? 1 : b.kind === 'pending' ? -1 : order(a.key) - order(b.key)));

  // Keep photographs distinct among moments at the same age and nearby moments.
  const recent: string[] = [];
  const atAge = new Map<number, string[]>();
  for (const item of items) {
    if (!item.event) continue;
    const sameAge = atAge.get(item.age) ?? [];
    item.image = imageForEvent(item.event, new Set([...recent, ...sameAge]));
    atAge.set(item.age, [...sameAge, item.image.id]);
    if (item.major) {
      recent.push(item.image.id);
      if (recent.length > 4) recent.shift();
    }
  }
  return items;
}

export const inView = (view: LifeView) => (i: StoryItem) => view === 'both' || i.life === view;
