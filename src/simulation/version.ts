/**
 * Versioning for reproducibility.
 *
 * - ENGINE_VERSION changes whenever simulation rules change in a way that can
 *   alter outcomes. Saved simulations record it; a mismatch is surfaced to the
 *   user instead of silently replaying differently.
 * - LIBRARY_VERSION increases whenever events are added. Each event declares
 *   the version it arrived in (`since`), and a simulation only uses events up
 *   to the version it was created with.
 *
 * The regression fixtures in __tests__/progression.test.ts pin exact outcomes for
 * known seeds; update them (and bump ENGINE_VERSION) only on purpose.
 */
export const ENGINE_VERSION = '5.6.0'; // 5.6: library v11 adds early-adulthood events (v10 and earlier replay unchanged). 5.5: library v10 adds later-life events (v9 and earlier replay unchanged). 5.4: library v9 raises the pace of decisions (v8 and earlier replay unchanged). 5.3: library v8 lets ten more archetypes return (v7 and earlier replay unchanged). 5.2: library v7 lets dilemma archetypes return later in life with new circumstances (v6 and earlier replay unchanged). 5.1: library v6 damps clusters of major misfortunes (v5 and earlier replay unchanged). 5.0: 5.0: persistent people, causality, ambitions, ordinary years, extended world, controls (library v5; v4 replays unchanged)
export const LIBRARY_VERSION = 11;
