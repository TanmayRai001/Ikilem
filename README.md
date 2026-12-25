<div align="center">

# Ikilem

**One person, two lives.** A seed-driven life simulator that runs the same character twice, from birth to 80, and shows where they drift apart.

[![CI](https://github.com/definitelynot-tanmay/Ikilem/actions/workflows/ci.yml/badge.svg)](https://github.com/definitelynot-tanmay/Ikilem/actions/workflows/ci.yml)
<img src="https://img.shields.io/badge/React%2019-20232a?style=flat-square&logo=react&logoColor=white" alt="React 19">
<img src="https://img.shields.io/badge/TypeScript-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
<img src="https://img.shields.io/badge/Vite-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite">
<img src="https://img.shields.io/badge/Three.js-000000?style=flat-square&logo=threedotjs&logoColor=white" alt="Three.js">

**[Open the live demo →](https://definitelynot-tanmay.github.io/Ikilem/)**

<img src="docs/screenshots/simulation.jpg" alt="Two lives compared on the timeline at age 35" width="100%">

</div>

## Highlights

- **Two parallel lives** from an identical start. Only decisions and chance differ.
- **Deterministic:** the same character, seed, decisions and library version give the same two lives.
- **Dilemmas that come from situations:** 179 archetypes and 377 scenarios ([seed report](docs/SEED_REPORT.md)).
- **Explained outcomes:** events record what caused them, from earlier decisions to luck and the economy.
- **No score, no verdict:** lives are compared area by area.

| Landing gallery | Character creation |
|---|---|
| <img src="docs/screenshots/landing.jpg" alt="3D photo gallery on the landing page"> | <img src="docs/screenshots/profile.jpg" alt="Character creation screen"> |

## Quick start

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # simulation engine tests (vitest)
npm run test:browsers  # same seeds in Node vs Chromium/Firefox/WebKit (needs Playwright)
npm run build      # typecheck + production build
```

Planned work: [`docs/ROADMAP.md`](docs/ROADMAP.md). Technical architecture, schema, contracts, risks: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) (§13: scenario engine). Engine demonstration: `npm run demo`. Seed variety report: `npm run report` → [`docs/SEED_REPORT.md`](docs/SEED_REPORT.md).

## Structure

```
src/
  app/                 App shell, hash router, persisted store (localStorage)
  config/              landing copy (TEMPORARY), image library, gallery tuning
  features/
    landing/           opening screen
    gallery/           framework-agnostic WebGL gallery (+ thin React wrapper)
      core/            Stage, Ticker, CameraRig
      motion/          MotionState channels, AutoplayDriver, ScrollDriver (reserved)
    profile/           character configuration
    explorer/          immersive two-life explorer (timeline-driven)
      ExplorerPage       selection, view (A / B / both), playback, keyboard
      LifeTimeline       upper panel: header, TimelineStage, PlaybackControls, AgeRuler
      TimelineStage      perspective floor: selected age in front, earlier ages recede
      EventMarker        colour = category, solid = Life A, ring = Life B
      SelectedEventPreview, EventDetailPanel, DecisionChooser, DetailSections
      RelatedEvents      "Other moments that shaped this life"
      AmbientBackground  decorative floating circles (CSS, pointer-events: none)
      story.ts           simulation result -> timeline items (+ photographs)
  simulation/          pure TypeScript engine, no React/DOM
    rng.ts             keyed seeded RNG (cyrb53 + mulberry32)
    world.ts           shared macro events (recessions, booms, disruption, housing)
    state.ts           initial state (identical for both lives)
    careers.ts         work tracks, promotions, layoffs, burnout, ventures, creative work
    systems.ts         relationships, health/stress/social/family/growth, finances, housing
    events/            chance events + personality-driven reactions
    metrics.ts         seven separate lenses (no combined score)
    divergence.ts      divergence series, turning points, trade-offs
    explain.ts         consequences, follow-on events, decision context per event
    engine.ts          simulateLife / simulatePair
```

## Design system

- **Type:** Bodoni Moda (editorial display), Inter Tight (small tracked labels), Newsreader (body), JetBrains Mono (landing heading and numbers only).
- **Palette:** warm blacks, stone and bone (`src/styles/tokens.css`). Colour only encodes meaning: five muted event categories and the two lives.
- **Motion:** the landing gallery (unchanged), slow reveals (`ui/Reveal.tsx`), a dust field and life threads on the timeline.

## Photography

Sources live in `assets-src/photos/`. `scripts/grade-photos.sh` grades them into `public/images/*.webp` with one treatment (colour, black and white, or sepia). Re-run it after adding photos.

## Simulation model

- **Birth to 80.** The character is created at birth (household, childhood environment, predispositions, luck set or drawn). Both lives advance together one year at a time through seven life stages; age 80 is a horizon, not a death. Retirement and parenthood are possible, never assumed.
- **One master seed, separate streams.** `init/<seed>` (character set-up), `world/<seed>` (shared era), `life/<seed>/A` and `life/<seed>/B`; every draw is keyed by year and system, so a draw in one never shifts another. Same character + seed + decisions + library version → the same two lives.
- **Synchronised progression.** `simulatePair(profile, settings, decisions, untilAge)`. When one life reaches a decision, the other waits at the same age. Stepping year by year gives exactly the same result as running straight to the end (tested). Each life can be set to "character decides" (`'*': 'auto'`).
- **Versioned event library.** Events carry `since`; a saved simulation keeps its `libraryVersion` and never sees newer events. Saved records store the engine version and an outcome fingerprint, so drift is reported, never silent. Pinned fixtures guard against regressions.
- **Luck** shifts the probability of favourable/adverse events by at most ±25%. Tests check that a lucky character still sometimes ends up worse off than an unlucky one.
- **Dilemmas come from situations.** There is no fixed question list. 179 archetypes with 377 concrete scenarios; the seed decides which situations arise, when, with whom, and what is at stake, and many scenarios raise their own question with options and consequences of their own. Scenarios, prompts and dilemma shapes are never repeated mechanically within a life. "Let them decide" picks an option weighted by the character's traits and values.
- **Explanations.** Every event carries `factors` (earlier decision, prior events, world conditions, luck, disposition, circumstance) recorded by the engine as it happens; the explorer only displays them.
- **Persistence.** Consequences are carried as state and flags (debt, degree, chronic illness, regret, abroad, …) and keep affecting later years.

## Life-event engine

- **Library** (`src/simulation/events/library/*.ts`): events in six categories (relationships, career, personal, financial, family, unexpected). Each declares id, label, category, age range, prerequisites (`eligible`), contextual probability (`weight`), related attributes, immediate effects, lasting effects, follow-ups, an optional response, tone, origin and photographs. Add an event by adding one object; `validateLibrary()` checks references.
- **Generator** (`events/generator.ts`): every year each eligible event gets a probability from the character's age, personality, circumstances, money, relationships, career, history, responsibilities, luck (±25% at most) and the economy, multiplied by follow-up odds from earlier events. Rolls use streams keyed by age and event id. Pacing caps (1 major, 1 notable, 2 minor) and damping after a major event keep quiet years common.
- **Consequences** (`events/effects.ts`): effects change persistent state (mood, motivation, stress, health, friendships, family, coping, caregiving, work friction, money). Lasting modifiers drift state or change the odds of later events for years, then expire, so recovery is always possible.
- **Origins:** every event is marked as a decision, chance, earlier circumstances, outside conditions or their response. Most responses come from disposition; a few rare ones (a betrayal, an offer abroad, a parent needing care) pause for the user.
- **Sensitive topics:** substance use and mental health are health conditions with paths to support and recovery, described without graphic detail or stigma.

## Human complexity

- **Personality** (14 attributes): intelligence, confidence, discipline, social adaptability, curiosity, emotional resilience, risk tolerance, luck, ambition, empathy, impulsiveness, financial discipline, family attachment and need for approval. All except luck evolve: through age (impulsiveness and need for approval fade), through experience (caregiving builds empathy, bankruptcy builds caution) and through events that change them directly. Core values can shift too.
- **Family expectations** (none, gentle, strong) create pressure that steers choices made "in character". Characters may live the expected life and own it, live it and later ask whose ambition it was, or break away and perhaps be accepted later.
- **No script:** across 200 test lives roughly half never marry, more than half have no children, some never own a home, some end wealthy and some with little, some change careers repeatedly. Tests check that no outcome exceeds 96%.
- **Harmful environments** (a dangerous crowd, being pressured into crime, legal consequences, leaving) are rare, sober and always include a way out. Mental-health crises are described without graphic detail and always alongside support; self-harm and suicide are never depicted.
- **Seeds:** each life has its own seed (and its own world) by default; one shared seed is optional.

## Implemented vs reserved

| Area | Status |
| --- | --- |
| Landing gallery: continuous 3D motion, seamless wrap, responsive, reduced motion, adaptive resolution | Implemented |
| Character creation at birth (identity, household, childhood environment, 13 predispositions, luck set/random, values), master seed, saved simulations with replay verification | Implemented |
| Engine (birth–80, childhood events, versioned library, dilemmas, responses, consequences, synchronised annual progression, persistence) | Implemented, tested incl. scenario variety over 30 seeds, regression replay fixtures, invariants and performance |
| Explorer: perspective timeline, lifespan ruler with divergence marks, preview card, detail panel (causes, luck, world, consequences, follow-ons), same-age comparison with per-area lenses (no overall score), related moments, annual progression (next year, +5, to next decision, play years), per-life "character decides", life-stage bands, A champagne / B emerald | Implemented |
| Age-80 retrospective: final circumstances, chapters by life stage, career, relationships, financial journey, decisions, influential events, setbacks, achievements, growth, unresolved — no verdict | Implemented |
| "Begin a simulation" link on the landing | **Temporary entry point**, to be replaced by the scroll transition |
| Scroll-driven sections and landing → simulation transition | **Reserved.** `ScrollDriver` and the `section` motion channel are the hook. |

Placeholder photos: Unsplash (unsplash.com/license); ids in `public/images/SOURCES.txt`.
All characters and outcomes are fictional.
