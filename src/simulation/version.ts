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
export const ENGINE_VERSION = '4.0.0'; // 4.0: scenario engine — decisions arise from situations, no fixed dilemma list
export const LIBRARY_VERSION = 4;
