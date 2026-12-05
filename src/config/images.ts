/**
 * Central photographic library. Every file is pre-graded by
 * scripts/grade-photos.sh (colour, mono or sepia treatment), so pages show
 * them as they are. Sources: Unsplash (unsplash.com/license), see
 * public/images/SOURCES.txt.
 */
export type ImageTheme =
  | 'city' | 'architecture' | 'work' | 'relationship' | 'travel' | 'solitude' | 'ambition' | 'everyday' | 'celebration' | 'portrait' | 'landscape' | 'health' | 'family';

export interface GalleryImage {
  id: string;
  theme: ImageTheme;
  url: string;
  alt: string;
}

const img = (id: string, theme: ImageTheme, alt: string): GalleryImage => ({
  id,
  theme,
  alt,
  url: `${import.meta.env.BASE_URL}images/${id}.webp`,
});

export const LIBRARY: GalleryImage[] = [
  img('ambition-graduation', 'ambition', 'Graduates throwing their caps'),
  img('ambition-horizon', 'ambition', 'A man with arms open to the sunset'),
  img('ambition-start', 'ambition', 'A sprinter in the starting blocks'),
  img('architecture-towers', 'architecture', 'Glass towers from below'),
  img('celebration-concert', 'celebration', 'A crowd at a concert'),
  img('city-avenue', 'city', 'A long avenue between skyscrapers'),
  img('city-dusk', 'city', 'A city skyline at dusk'),
  img('city-night', 'city', 'A neon-lit street at night'),
  img('city-rain', 'city', 'Wet streets between towers at dusk'),
  img('city-street', 'city', 'Traffic between towers at dusk'),
  img('dark-peaks', 'landscape', 'Dark mountain ridges under cloud'),
  img('everyday-coffee', 'everyday', 'Two coffees on a table'),
  img('everyday-crowd', 'everyday', 'Commuters crossing a street'),
  img('family-embrace', 'family', 'A mother holding her son'),
  img('fog-forest', 'landscape', 'A forest disappearing into fog'),
  img('fog-road', 'landscape', 'A road vanishing into fog'),
  img('hands-reach', 'relationship', 'Two hands reaching for each other'),
  img('health-ward', 'health', 'Surgeons in an operating theatre'),
  img('lake-cabin', 'landscape', 'A lit cabin by a lake in winter'),
  img('mist-pines', 'landscape', 'Pines in morning mist'),
  img('portrait-arch', 'portrait', 'A man seated beneath a circular window'),
  img('portrait-curls', 'portrait', 'A black-and-white portrait'),
  img('portrait-gaze', 'portrait', 'A woman looking up'),
  img('portrait-jacket', 'portrait', 'A man in a leather jacket'),
  img('portrait-profile', 'portrait', 'A woman in profile'),
  img('portrait-silhouette', 'portrait', 'A profile in silhouette'),
  img('portrait-suit', 'portrait', 'A man in a dark suit'),
  img('portrait-young', 'portrait', 'A young man, direct gaze'),
  img('rain-water', 'landscape', 'Rain falling on dark water'),
  img('rain-window', 'everyday', 'Rain on a window at night'),
  img('relationship-dusk', 'relationship', 'A couple silhouetted at dusk'),
  img('relationship-friends', 'relationship', 'Friends talking in a bar'),
  img('relationship-ride', 'relationship', 'Two cyclists holding hands at sunset'),
  img('relationship-together', 'relationship', 'Friends with arms around each other'),
  img('sea-of-clouds', 'landscape', 'A sea of clouds below the peaks'),
  img('solitude-house', 'solitude', 'A lone house on a hill'),
  img('solitude-lake', 'solitude', 'A figure alone at the end of a jetty'),
  img('solitude-sea', 'solitude', 'An armchair facing the sea'),
  img('solitude-summit', 'solitude', 'A figure alone on a mountainside'),
  img('travel-flight', 'travel', 'Clouds through an aircraft window'),
  img('travel-road', 'travel', 'An empty desert road'),
  img('work-code', 'work', 'People working at laptops'),
  img('work-office', 'work', 'An open-plan office'),
  img('work-suit', 'work', 'A man buttoning a suit jacket'),
];

const BY_ID = new Map(LIBRARY.map((i) => [i.id, i]));
export const imageById = (id: string) => BY_ID.get(id) ?? LIBRARY[0];

/** Order in which panels travel through the landing gallery. */
export const GALLERY = [
  'city-rain', 'portrait-young', 'solitude-summit', 'work-suit', 'fog-road', 'relationship-dusk',
  'portrait-gaze', 'portrait-profile', 'sea-of-clouds', 'hands-reach', 'solitude-lake', 'portrait-jacket',
  'rain-window', 'lake-cabin', 'portrait-arch', 'city-avenue', 'mist-pines', 'relationship-ride',
  'portrait-curls', 'travel-road', 'dark-peaks', 'family-embrace', 'rain-water', 'architecture-towers',
  'portrait-silhouette', 'solitude-sea',
].map(imageById);
