# Ikilem (Parallel Life Simulator) — technical architecture

Status: implementation-ready, written against Product Specification V1.0.
Engine version 5.0.0 · event library version 5 · 79 automated tests. §13 describes the scenario engine introduced in 4.0; it supersedes the fixed dilemma catalogue mentioned in earlier sections.

This document describes the system **as built** and, where the build falls short of the specification, says so explicitly (§11). Nothing in the specification has been removed or weakened; where a requirement is interpreted rather than implemented literally, the interpretation and the reason are stated.

Reading order for a new engineer: §1 → §6 → §4 → §5 → §7. The demonstration in §12 runs with `npm run demo`.

---

## 1. System architecture

### 1.1 Principles

1. **The engine is a pure function.** `simulatePair(character, settings, decisions, untilAge) → SimulationResult`. No I/O, no clock, no `Math.random`, no DOM. Everything else (UI, storage, server) is outside it.
2. **Inputs are the source of truth; outputs are cache.** A simulation is fully defined by *character + master seed + library version + engine version + decisions + progress age*. Lives, events and snapshots are recomputed from those, never edited.
3. **Engine before interface.** Every rule is tested headlessly before it gets a screen.
4. **Data-driven events.** Adding an event means adding one declarative object; no engine code changes.

### 1.2 Layers

```
┌──────────────────────────────────────────────────────────────────────┐
│ Presentation (React)                                                  │
│  features/profile      CharacterCreation UI                           │
│  features/explorer     Timeline, event detail, same-age comparison    │
│  features/retrospective Age-80 summary                                │
│  features/landing+gallery (Three.js, independent of the engine)       │
├──────────────────────────────────────────────────────────────────────┤
│ Application                                                           │
│  app/store.tsx   LabState reducer: character, settings, decisions,    │
│                  progressAge, saved records; storage adapter          │
│  app/router.ts   hash routes                                          │
├──────────────────────────────────────────────────────────────────────┤
│ Domain engine  src/simulation  (no React, no DOM — runs in Node,      │
│                a Web Worker or a server unchanged)                    │
└──────────────────────────────────────────────────────────────────────┘
```

### 1.3 Specification modules → code

| Spec module | Code | Responsibility |
| --- | --- | --- |
| CharacterCreation | `profile.ts` (metadata, defaults, validation ranges), `features/profile/*` (UI) | Defines and describes the character at birth |
| CharacterState | `state.ts` `createInitialState`, `character.ts` | Birth state from the character alone |
| LifeSimulationEngine | `engine.ts` `simulateLife`, `simulatePair` | Runs one life / a synchronised pair |
| AnnualProgressionEngine | `engine.ts` year loop; `childhood.ts`, `careers.ts`, `systems.ts` | Ordered steps of one year (§6) |
| EventRegistry | `events/registry.ts`, `events/library/*.ts` (125 events) | Declarative event library, versioned by `since` |
| EventEligibilityEngine | `events/generator.ts` (gates), `LifeEventDef.eligible` | Which events may happen this year |
| RandomEventGenerator | `events/generator.ts` `rollLifeEvents` | Probabilities, draws, caps, pacing (§5) |
| SeedManager | `seed.ts` `streamsFor`, `rng.ts` | Keyed random streams (§4) |
| DecisionEngine | `dilemmas/catalog.ts` (6 life dilemmas), response handling in `generator.ts` (5 asked responses), `engine.ts` decision step | User / character decisions, pausing |
| ConsequenceEngine | `events/effects.ts` (`applyEffects`, `addLasting`, `tickModifiers`, `oddsFor`), dilemma `apply` | Immediate and lasting consequences (§7) |
| PersonalityEvolution | `childhood.ts` (plasticity), `systems.ts` `advanceWellbeing`, trait stats in `effects.ts` | Traits change with experience |
| RelationshipManager | `systems.ts` `advanceRelationships`, `events/library/relationships.ts` | Dating, partnership, marriage, separation, children |
| FinancialStateManager | `systems.ts` `advanceFinances`, `careers.ts` `incomeFor` | Income, costs, savings, debt, housing |
| TimelineGenerator | engine: `explain.ts` (factors, follow-ons, consequences); presentation: `features/explorer/story.ts` | Ordered, explained moments |
| LifeComparisonEngine | `comparison.ts` (`compareAt`, `retrospective`), `metrics.ts`, `divergence.ts` | Same-age comparison, age-80 summary; no universal score |
| SimulationPersistence | `persistence.ts` (records, fingerprint, replay check), `app/store.tsx` (browser adapter) | Save, load, verify (§9) |

### 1.4 Runtime data flow

```
user input ──► store (character, settings, decisions, progressAge)
                    │
                    ▼  useMemo — recomputed on every change (13.6 ms for a full pair 0→80)
            simulatePair(...)
                    │
     ┌──────────────┼──────────────┐
     ▼              ▼              ▼
  world (shared)  Life A         Life B       ← independent fortune streams
                    │              │
                    └── truncate to the synchronised age ──► SimulationResult
                                                              │
                         timeline / detail / comparison / retrospective (pure views)
```

Full recomputation is deliberate: it makes replay and progression the *same code path*, so "stepping year by year equals running to the end" is true by construction and is tested. Measured cost is 13.6 ms per full pair in Node; the test budget is 150 ms. If the library grows tenfold, move `simulatePair` into a Web Worker (it is already DOM-free) and memoise per-life prefixes (§11.3, R6).

---

## 2. Database schema and relationships

### 2.1 Today

The prototype stores everything in the browser: `localStorage['parallel-life/v3']` (working state) and `localStorage['parallel-life/saved']` (up to 30 `SavedSimulation` records). Storage writes are guarded; malformed records are dropped by `parseRecords`.

### 2.2 Server schema (PostgreSQL)

Only the replay inputs are authoritative. Derived tables are caches that can be dropped and rebuilt at any time, plus one archive table that keeps old simulations *viewable* even after the engine changes.

```sql
-- Accounts (optional until sharing/sync is built)
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- The character at birth. Immutable once any simulation using it has advanced
-- past age 0 (edits create a new row: copy-on-write, see §11.2 M3).
CREATE TABLE characters (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id             uuid REFERENCES users(id) ON DELETE CASCADE,
  name                 text NOT NULL CHECK (char_length(name) <= 40),
  description          text NOT NULL DEFAULT '' CHECK (char_length(description) <= 240),
  birth_year           smallint NOT NULL CHECK (birth_year BETWEEN 1940 AND 2030),
  setting              text NOT NULL CHECK (setting IN ('rural','town','suburb','city')),
  place                text NOT NULL DEFAULT '',
  household_income     text NOT NULL CHECK (household_income IN ('struggling','lower-middle','middle','affluent')),
  household_structure  text NOT NULL CHECK (household_structure IN ('two','single','extended','grandparents','foster')),
  childhood            jsonb NOT NULL,   -- {support, involvement, expectations, education, social, exposure}
  attributes           jsonb NOT NULL,   -- 15 keys, each 0..100 (validated by the application)
  luck_mode            text NOT NULL CHECK (luck_mode IN ('set','random')),
  core_value           text NOT NULL CHECK (core_value IN ('security','achievement','connection','freedom')),
  created_at           timestamptz NOT NULL DEFAULT now()
);

-- Released library versions (code is the source of truth for event behaviour).
CREATE TABLE event_library_versions (
  version        integer PRIMARY KEY,
  released_at    timestamptz NOT NULL,
  min_engine     text NOT NULL,
  notes          text NOT NULL DEFAULT ''
);

-- One parallel simulation = one character, one master seed, two lives.
CREATE TABLE simulations (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id         uuid REFERENCES users(id) ON DELETE CASCADE,
  character_id     uuid NOT NULL REFERENCES characters(id),
  name             text NOT NULL,
  master_seed      text NOT NULL CHECK (master_seed ~ '^[A-Z0-9-]{1,24}$'),  -- normalised form
  library_version  integer NOT NULL REFERENCES event_library_versions(version),
  engine_version   text NOT NULL,      -- semver of the engine that produced `fingerprint`
  progress_age     smallint NOT NULL DEFAULT 0 CHECK (progress_age BETWEEN 0 AND 80),
  fingerprint      text NOT NULL,      -- §9.3
  status           text NOT NULL DEFAULT 'active' CHECK (status IN ('active','complete','archived')),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON simulations (owner_id, updated_at DESC);

-- Replay input. One current row per (simulation, life, key).
-- key = dilemma id ('education') | response key ('betrayal@34') | '*' (character decides all).
CREATE TABLE simulation_decisions (
  simulation_id  uuid NOT NULL REFERENCES simulations(id) ON DELETE CASCADE,
  life           char(1) NOT NULL CHECK (life IN ('A','B')),
  decision_key   text NOT NULL,
  option_id      text NOT NULL,        -- an option id, or 'auto'
  decided_at_age smallint,             -- informational; replay does not depend on it
  created_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (simulation_id, life, decision_key)
);

-- Audit trail of revisions (the spec allows revising; history is kept, never replayed).
CREATE TABLE simulation_decision_history (
  id             bigserial PRIMARY KEY,
  simulation_id  uuid NOT NULL REFERENCES simulations(id) ON DELETE CASCADE,
  life           char(1) NOT NULL,
  decision_key   text NOT NULL,
  option_id      text,                 -- NULL = revision removed the decision
  changed_at     timestamptz NOT NULL DEFAULT now()
);

-- Catalogue of event definitions, for analytics and content tooling.
CREATE TABLE event_definitions (
  id             text PRIMARY KEY,     -- 'parents-separate'
  since_version  integer NOT NULL REFERENCES event_library_versions(version),
  category       text NOT NULL,
  magnitude      text NOT NULL CHECK (magnitude IN ('minor','notable','major')),
  age_min        smallint NOT NULL,
  age_max        smallint NOT NULL
);

-- CACHE: derived, rebuildable. Keyed by engine version so a new engine never reads stale rows.
CREATE TABLE life_snapshots (
  simulation_id  uuid NOT NULL REFERENCES simulations(id) ON DELETE CASCADE,
  engine_version text NOT NULL,
  life           char(1) NOT NULL,
  age            smallint NOT NULL,
  state          jsonb NOT NULL,       -- LifeState at the end of the year
  metrics        jsonb NOT NULL,
  net_worth      integer NOT NULL,
  income         integer NOT NULL,
  PRIMARY KEY (simulation_id, engine_version, life, age)
);
CREATE TABLE life_events (
  simulation_id  uuid NOT NULL REFERENCES simulations(id) ON DELETE CASCADE,
  engine_version text NOT NULL,
  event_id       text NOT NULL,        -- 'A-25-31'
  life           char(1) NOT NULL,
  age            smallint NOT NULL,
  def_id         text REFERENCES event_definitions(id),
  kind           text NOT NULL,
  origin         text NOT NULL,
  magnitude      text,
  tone           text NOT NULL,
  cause_event_id text,                 -- self-reference within the same simulation/life
  payload        jsonb NOT NULL,       -- title, detail, factors, effects, lasting, choice
  PRIMARY KEY (simulation_id, engine_version, event_id)
);
CREATE INDEX ON life_events (simulation_id, engine_version, life, age);

-- ARCHIVE: the exact result a user saw, frozen. Lets a simulation saved under
-- engine 3.1 still be *displayed* exactly after the engine moves to 4.0.
CREATE TABLE simulation_archives (
  simulation_id  uuid NOT NULL REFERENCES simulations(id) ON DELETE CASCADE,
  engine_version text NOT NULL,
  fingerprint    text NOT NULL,
  result         bytea NOT NULL,       -- gzip(JSON SimulationResult)
  created_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (simulation_id, engine_version)
);
```

### 2.3 Relationships

```
users 1──* characters 1──* simulations 1──* simulation_decisions
                               │  1──* simulation_decision_history
                               │  1──* life_snapshots   (cache, per engine_version)
                               │  1──* life_events      (cache, per engine_version) ──► event_definitions
                               │  1──* simulation_archives
                               └──► event_library_versions
```

One character can seed many simulations (different seeds, different decisions): this is how "the same person under different fortunes" is stored without duplication.

---

## 3. TypeScript interfaces

Canonical definitions live in `src/simulation/types.ts`; `src/simulation/contracts.ts` maps the specification's names onto them and defines the two aggregates that are not needed inside the engine.

| Spec name | Type | File |
| --- | --- | --- |
| Character | `Profile` (alias `Character`) | types.ts |
| LifeState | `LifeState` | types.ts |
| LifeEvent | `LifeEvent` | types.ts |
| Decision | `Decision` (log record) + `DecisionMap` (replay input) | contracts.ts / types.ts |
| AnnualSnapshot | `YearRecord` (alias `AnnualSnapshot`) | types.ts |
| Simulation | `Simulation` (persisted) + `SimulationResult` (computed) | contracts.ts / types.ts |

### 3.1 Character

```ts
export interface Profile {                       // = Character
  name: string;
  description: string;
  birthYear: number;                             // 1940..2030
  setting: 'rural' | 'town' | 'suburb' | 'city';
  place: string;
  household: { income: 'struggling' | 'lower-middle' | 'middle' | 'affluent';
               structure: 'two' | 'single' | 'extended' | 'grandparents' | 'foster' };
  childhood: { support: Level3; involvement: Level3; expectations: 'none' | 'gentle' | 'strong';
               education: 'limited' | 'standard' | 'excellent';
               social: 'difficult' | 'ordinary' | 'nurturing';
               exposure: 'narrow' | 'some' | 'wide' };
  attributes: Record<AttributeKey, number>;      // 0..100, 50 = median
  luck: 'set' | 'random';
  value: 'security' | 'achievement' | 'connection' | 'freedom';
}
// AttributeKey: intelligence (learning aptitude), confidence, discipline, social (sociability),
// curiosity, steadiness (resilience), risk, luck, ambition, empathy, impulsiveness,
// thrift (derived, not user-set), attachment, approval, independence.
```

All twelve predispositions in the specification are present (curiosity, ambition, empathy, confidence, sociability, impulsiveness, discipline, risk, resilience, independence, family attachment, need for approval), plus learning aptitude and luck. `thrift` is derived from temperament at birth because the specification does not list financial discipline as a birth input.

### 3.2 LifeState (mutable within a year, cloned into each snapshot)

```ts
export interface LifeState {
  age: number;
  traits: Attributes;                            // evolving personality
  education: 'school' | 'none' | 'studying' | 'degree'; studyYearsLeft: number;
  track: 'school' | 'student' | 'entry' | 'employee' | 'founder' | 'creative' | 'between' | 'retired';
  title: string; level: number; yearsInRole: number; satisfaction: number; income: number;
  venture: { stage: VentureStage; years: number; value: number } | null;
  savings: number; debt: number; home: { value: number; mortgage: number } | null;
  relationship: { status: 'single' | 'dating' | 'partnered' | 'married' | 'separated'; quality: number; years: number };
  children: number;
  social: number; family: number; health: number; stress: number; growth: number;   // 0..100
  location: 'home' | 'abroad';
  household: { wealth: number; structure: HouseholdStructure; parentsTogether: boolean };
  academics: number; value: CoreValue; expectation: number;
  mood: number; motivation: number; coping: number;                                  // 0..100
  substance: 'none' | 'struggling' | 'recovering';
  caregiving: number; workConflict: number; interests: number;
  modifiers: Modifier[];                         // lasting effects (§7)
  flags: Record<string, number>;                 // persistent consequences: flag → age set
  trackOrigin?: string;                          // event that put them on their current track
}
```

### 3.3 LifeEvent (immutable once emitted)

```ts
export interface LifeEvent {
  id: string;                                    // `${life}-${age}-${counter}`
  age: number;
  kind: 'decision' | 'outcome' | 'career' | 'chance' | 'world' | 'reaction' | 'milestone';
  origin?: 'decision' | 'random' | 'circumstance' | 'external' | 'response';  // always set by emit()
  domain: Domain; category?: EventCategory; magnitude?: 'minor' | 'notable' | 'major';
  tone: 'positive' | 'negative' | 'mixed' | 'neutral';
  title: string; detail: string; weight: number;
  cause?: string;                                // id of the triggering event/decision
  factors?: EventFactor[];                       // previous experiences, world, luck, disposition
  effects?: string[];                            // immediate consequences, plain words
  lasting?: string[];                            // longer-term consequences, plain words
  dilemmaId?: string; optionId?: string; auto?: boolean;
  choice?: { prompt: string; options: { id: string; label: string; summary: string }[] };
  defId?: string;                                // registry id
  photo?: string[];
}
```

### 3.4 Decision

```ts
/** Replay input: key → option id | 'auto'. '*' = default for anything unlisted. */
export type DecisionMap = Partial<Record<string, string>>;

/** Readable log, derived from decision events by decisionLog(life). */
export interface Decision {
  life: LifeId;
  key: string;                                   // 'education' | 'betrayal@34'
  type: 'life' | 'response';
  age: number;
  optionId: string; optionLabel: string;
  mode: 'user' | 'character';
  eventId: string;
}
```

### 3.5 AnnualSnapshot

```ts
export interface YearRecord {                    // = AnnualSnapshot
  age: number;
  metrics: Record<'financial' | 'career' | 'relationships' | 'growth' | 'lifestyle' | 'wellbeing' | 'fulfilment', number>;
  netWorth: number; income: number;
  state: LifeState;                              // deep copy at the end of the year
  events: LifeEvent[];                           // that year's events
}
```

### 3.6 Simulation

```ts
/** Persisted aggregate (persistence.ts SavedSimulation has the same shape). */
export interface Simulation {
  id: string; name: string; createdAt: string; updatedAt: string;
  engineVersion: string;
  character: Character;
  settings: { masterSeed: string; libraryVersion: number };
  decisions: Record<LifeId, DecisionMap>;
  progressAge: number;                           // 0..80
  fingerprint: string;
}

/** Computed result. */
export interface SimulationResult {
  A: LifeResult; B: LifeResult;                  // { life, years, events, pending, complete }
  world: WorldEvent[];
  age: number;                                   // synchronised age both lives have reached
  pending: LifeId[];                             // lives waiting for a decision
  complete: boolean;
}
```

---

## 4. Seeded random generation

### 4.1 Algorithm

* Hash: cyrb53 folded to 32 bits (`hashString`). PRNG: mulberry32. Both use only `Math.imul`, shifts and integer arithmetic: bit-identical in every JavaScript engine.
* `new Rng(key)` seeds from `hashString(key)`. `rng.fork(sub)` returns `new Rng(key + '/' + sub)` — a **keyed** child, not the next numbers of the parent.

### 4.2 Why keyed streams

A sequential PRNG makes every draw depend on every earlier draw: adding one event to the library would shift every later random number and silently change every saved life. With keyed streams each decision point owns its stream, so:

* adding an event or a system never moves anyone else's draws;
* a life paused for a decision and resumed produces exactly the same numbers as one run straight through;
* Life A's choices cannot change Life B's numbers (different root key).

### 4.3 Stream hierarchy

```
init/<SEED>                         birth draws the user delegated to chance (luck: 'random') — shared by A and B
world/<SEED>                        the historical era (recessions, booms, disruption…) — shared by A and B
life/<SEED>/<A|B>                   personal fortune, independent per life
  └ y<age>/ev/<eventId>             "does this event happen this year?" — one uniform draw
  └ y<age>/ev/<eventId>/body        amounts, text variants
  └ y<age>/resp/<eventId>           response consequences
  └ resp/<eventId>@<age>            character's own response choice
  └ y<age>/dilemma/<dilemmaId>      dilemma outcome
  └ auto/<dilemmaId>                character's own dilemma choice
  └ y<age>/<system>                 career, relationships, finances, wellbeing, childhood
```

`<SEED>` is normalised (`trim().toUpperCase().slice(0,24)`, empty → `DEFAULT`). Seeds are therefore case-insensitive; this is documented to users. New seeds come from `createSeed()` — the only `Math.random` call, and it is outside the engine path.

### 4.4 Determinism rules (enforced by review and tests; lint rule proposed in §10)

Inside `src/simulation`: no `Math.random`, `Date`, `performance`, locale-dependent formatting in logic, `**`, or `Math.pow/exp/log/tanh…` (their precision is implementation-defined). Use `powInt`, `expExact` and `tanhExact` from `math.ts`, which use basic arithmetic only. `__tests__/determinism-guard.test.ts` enforces this on every test run. Sorting relies on ES2019 stable sort. Integer-like object keys are never iterated for logic.

---

## 5. Event eligibility and probability

Each library event is a `LifeEventDef`: `id, category, domain, magnitude, tone, origin, ages:[min,max], attributes, once?, cooldown?, since?, eligible(state, ctx), weight(state, ctx), text(), effects, lasting, followUps, response?, factors()`.

Every year, for every definition, in library order:

| Step | Rule |
| --- | --- |
| 1. Version gate | skip if `since > settings.libraryVersion` |
| 2. Life stage | skip if age outside `ages` |
| 3. Repetition | skip if `once` and already happened, or within `cooldown` years |
| 4. Eligibility | `eligible(state, ctx)` — circumstances, flags, world year, prior events |
| 5. Contextual weight | `p = weight(state, ctx)` — traits, household, history, world; skip if ≤ 0 |
| 6. Luck | positive: `p × (0.75 + luck/200)`; negative: `p × (1.25 − luck/200)` → at most ±25%, never a guarantee |
| 7. Consequence chains | `p × Π(p:<id> modifiers)` left by earlier events (§7) |
| 8. Pacing | `p × 0.5` for major events within a year of the last major event |
| 9. Ceiling | `p = min(p, 0.9)` — nothing is certain |
| 10. Draw | `u = fork('y<age>/ev/<id>').next()`; fires if `u < p`; score = `u/p` |

Then: fired events are ordered by score (most decisively fired first), annual caps applied (**major 1, notable 1, minor 2, total 3**), and each is re-checked for eligibility before it resolves, because an earlier event that year may have changed the situation. Life dilemmas have their own windows and eligibility (`dilemmas/catalog.ts`); at most one per year.

Quiet years are an emergent property of low base weights plus caps: tested at > 45% of years with no notable library event and < 1.8 major events per decade.

---

## 6. Annual simulation execution flow

`simulateLife` runs ages 0 → min(80, untilAge). One year:

```
 1. state.age = age; build SimContext {profile, life, state, world, year = world.at(age), fortune, libraryVersion, emit}
 2. DECISIONS     first eligible unresolved dilemma in its window:
                    decisions[id] ?? decisions['*']
                    • missing   → return { pending }      (life pauses BEFORE this year's events)
                    • 'auto'    → character chooses, disposition-weighted, seeded
                    • option id → apply option (outcome drawn from y<age>/dilemma/<id>)
 3. CHILDHOOD     age < 18: academics, household fortunes, trait plasticity, coming of age at 17
 4. CAREER        school / study / work / venture / retirement progression, income
 5. RELATIONSHIPS dating, partnership quality, marriage, separation, children
 6. LIFE EVENTS   rollLifeEvents (§5); an event whose response the user must choose
                    → return { pending }   (the year is replayed in full after the answer)
 7. WELLBEING     tick modifiers, mood/stress/coping dynamics, personality evolution
 8. FINANCES      living costs, saving, returns, debt service, housing
 9. METRICS       seven area metrics (no aggregate)
10. SNAPSHOT      YearRecord { age, metrics, netWorth, income, structuredClone(state), events }
```

`simulatePair` generates the shared world once, runs both lives to `untilAge`, computes the synchronised age `min(reachedA, reachedB, untilAge)` and truncates both lives to it. A life that paused keeps its pending decision; the other life "waits" because it is truncated to the same age. This is how the specification's "if one life has a decision the other waits at the same age" is met without any mutable scheduler.

Progression in the UI is just `progressAge`: *Next year* sets `untilAge = age + 1`, *To next decision* sets it to 80 (the engine stops at the first pending decision).

---

## 7. Consequence propagation

Consequences travel through four channels, from immediate to permanent:

| Channel | Mechanism | Example |
| --- | --- | --- |
| Immediate effects | `EffectSpec` applied once: stats (incl. traits), savings, debt, level | Laid off: mood −8, savings −… |
| Lasting drift | `Modifier {key:'stress', amount, until, fade}` applied every year by `tickModifiers` | Burnout raises stress for 3 years, fading |
| Probability chains | `Modifier {key:'p:<eventId>', amount: factor, until}` read by `oddsFor` in §5 step 7 | Betrayal ×2 odds of loneliness for 2 years |
| Persistent state | `flags` (`record`, `degree`, `estranged`, `abroad`, `once:<id>`…) and structural fields (track, debt, home, children) read by every later `eligible`/`weight` | A criminal record lowers job-finding odds for decades |

Every modifier carries `source` (event id) and `sourceTitle`, so a later event can cite *"Made likelier by: betrayal (age 34)"* as a factor with a link. `cause` links an event to its trigger; `followOns(life, event)` walks forward links for the "what followed" view. Responses (`ResponseOption`) are a consequence of an event chosen by the user or, in character, by disposition; they have their own effects, lasting modifiers and follow-ups.

Design rule: consequences **shift odds and state; they never script a later event**. Even a ×4 follow-up is still a draw.

---

## 8. Independent Life A and Life B

| Shared | Independent |
| --- | --- |
| The character (identical birth state — tested) | Personal fortune stream `life/<SEED>/A` vs `/B` |
| Birth draws delegated to chance (`init/<SEED>`, random luck only) | Decision maps `decisions.A`, `decisions.B` |
| The historical era (`world/<SEED>`) | Event ids (`A-…`, `B-…`), state, modifiers, flags |
| Engine and library version | "Character decides" setting per life |

Guarantee (tested): changing any decision in Life A leaves Life B byte-for-byte identical, and leaves Life A unchanged before the age of that decision.

The shared world is an interpretation: both lives belong to the same person born in the same year, so they live through the same economy. See §11.1 C2 for the trade-off.

---

## 9. Replay and persistence

### 9.1 What is stored
`Simulation` (§3.6): character, master seed, library version, engine version, decision maps, progress age, fingerprint. Nothing derived.

### 9.2 Replay guarantee
Same character + seed + library version + engine version + decisions + progress age ⇒ identical `SimulationResult` (deep-equal). Achieved by: pure engine, keyed streams (§4), library version gate (§5 step 1), no environment-dependent arithmetic (§4.4).

### 9.3 Fingerprint
`<age>-<base36 hash>` over both lives' event sequences **and** each year's rounded net worth (to $100), health and mood. (Strengthened in 3.1.0: the previous event-only digest could miss a rule change that moved state without changing any event.)

### 9.4 Verification on load — `checkReplay(record)`
* `exact` — replays identically.
* `engine-changed` — saved with an older engine; the user is told before anything differs.
* `diverged` — same engine, different result: a bug; logged.

### 9.5 Versioning policy
* `LIBRARY_VERSION` rises when events are **added**; each event has `since`. A simulation never sees events newer than its own version.
* `legacy-replay.test.ts` pins fingerprints for four seeds at every library version (v1–v6), and checks no version emits a later version's events. Adding library version N+1 means adding its golden row.
* `ENGINE_VERSION` (semver) rises whenever any rule change can alter outcomes, including edits to existing events. Pinned fixtures fail when that happens, forcing the bump.
* For long-lived saves, the server keeps a gzip of the exact result in `simulation_archives`, so an old simulation can always be **shown** exactly even when it can no longer be **re-run** exactly by the new engine. (Keeping every historical engine bundle runnable is the alternative; it is heavier and not recommended before there are real users.)

---

## 10. Testing plan

> `scripts/e2e-skip-event.mjs` (`npm run test:e2e`, CI workflow `e2e.yml`) drives the real app in Chromium on desktop and iPhone 13: it skips a sensitive event from the timeline and checks it is gone, stored as the skip marker and still gone after a reload.
>
> CI regenerates the seed variety report on every run (`npm run report`), shows its headline numbers in the job summary and uploads `docs/SEED_REPORT.md` as the `seed-variety-report` artifact.
>
> `properties.test.ts` generates cases from a seeded `Rng` (no extra dependency): random profiles, library versions, frequencies and controls, with every dilemma answered at random. Failures name their case number and reproduce exactly.

| Level | What | Status |
| --- | --- | --- |
| Unit | RNG determinism and independence; luck bounds; effects/modifiers; caps | Covered inside engine/life-event tests |
| Engine properties | Birth→80 for every seed; events respect life stages; no adult events in childhood; childhood forms personality; retirement and parenthood optional | `progression.test.ts` |
| Invariants | Every year of every life: bounded stats 0..100, finite money, debt ≥ 0, metrics 0..100, ages contiguous 0..80 — for ordinary and extreme (all-0, all-100, deprived, affluent, random luck) characters | `invariants.test.ts` (new) |
| Synchronisation | Stepping year by year == running to the end; the other life waits at a decision; A's decisions never change B; persistent consequences | `progression.test.ts` |
| Reproducibility | Same inputs → deep-equal result; pinned fingerprints for 3 seeds; older library excludes newer events; saved records replay and detect drift | `progression.test.ts`, `prototype.test.ts` |
| Distribution | 200–400 seeded lives: share of outcomes within (4%, 96%) — no predetermined storyline; quiet years; rare turning points; harmful environments rare and escapable; expectations matter | `human-complexity.test.ts`, `life-events.test.ts` |
| Content safety | No banned terms (suicide, self-harm, graphic or glorifying language) across all generated text; every harmful environment has a way out | `human-complexity.test.ts` |
| Comparison | Same-age rows; retrospective sections for both lives; no score field | `progression.test.ts` |
| Performance | Full pair 0→80 < 150 ms (measured 13.6 ms) | `invariants.test.ts` (new) |

To add next (in priority order):
1. ~~**Cross-engine replay**~~ — done: `npm run test:browsers` (`scripts/browser-replay.mjs`) compares Node with Chromium, Firefox and WebKit; CI requires all three.
2. ~~**Lint guard**~~ — done: `determinism-guard.test.ts` scans the engine source on every run.
3. **Extend library validation**: `validateLibrary()` already runs in `life-events.test.ts` (unique ids, age ranges, photographs, follow-up targets); add `since ≤ LIBRARY_VERSION`, age windows that overlap 0..80, and that every `p:<id>` lasting key names a real event.
4. **Golden fixtures per library version** (v1, v2, v3) so each historical library replays.
5. **Property-based tests** (fast-check) over random characters and decision maps for the invariants above.
6. **Tail tests**: cap the share of lives with more than N major negative events per decade (see R4).

---

## 11. Contradictions, missing requirements and risks

### 11.1 Technical contradictions in the specification

| # | Contradiction | Resolution adopted | Why |
| --- | --- | --- | --- |
| C1 | "Two independent lives" vs "synchronised progression" | Lives are computed independently; synchronisation is a *view* (truncate to the common age). | Keeps independence absolute while meeting the waiting rule. |
| C2 | "Independent lives" vs realism: both lives share the same birth year | The historical era (`world/<SEED>`) is shared; personal fortune is not. A life that emigrates still experiences the home world. | Same person, same era. Emigration-specific worlds are listed as M7. |
| C3 | Calendar years are displayed (birth year 1940–2030) but world events are seeded and fictional | Kept fictional: a "recession" at age 34 is not tied to a real year. | Real history would need a curated dataset per year and region and would make many birth years far more eventful than others. Needs a product decision (Q1). |
| C4 | "Versioned event library so saved simulations don't change" vs bug fixes to rules outside the library (careers, finance) | Library versioning covers *added* events; any other outcome change bumps `ENGINE_VERSION` and is detected, plus archives keep old results viewable. | Running every past engine forever is disproportionate now; detection + archive meets "never silently". |
| C5 | Age 80 is "a horizon, not death" vs serious illness late in life | No death events exist; health can decline but every life reaches 80. | Follows the specification literally; noted because it makes late-life health less consequential. |
| C6 | "Luck configured or randomised" vs "same character" across seeds | Fixed in 3.1.0: the birth state depends only on the character; only luck (when the user chooses random) is drawn, from `init/<SEED>`, identically for A and B. Previously birth health was secretly seed-dependent. | The spec's character is user-defined; hidden randomness at birth contradicted it. |
| C7 | "Life satisfaction" comparison vs "no universal score" | A satisfaction metric exists per life and is shown as one area among seven; nothing sums areas or declares a better life. | Satisfaction is a requested dimension, not an aggregate. |

### 11.2 Missing or under-specified requirements

| # | Gap | Current state | Proposal |
| --- | --- | --- | --- |
| M1 | User decisions in childhood | None before 18; childhood is automatic and character-driven. | Decide whether parents' choices (moving, schooling) are user decisions. Engine supports it (dilemma windows). |
| M2 | Breadth of decisions across adulthood | **Resolved (library v7 to v9).** Dilemmas are keyed `archetype@age`. `LifeEventDef.recursFrom` lets an archetype return after its cooldown with a scenario it has not used; `Scenario.since` keeps new scenarios out of older saves. Sixteen archetypes return (`library/returns.ts`, `library/returns-v8.ts`): 112 of 200 lives see a return (42 under v7), which lifted the average only from 14.5 to 14.8 decisions a life because pacing spaces decisions out. Library v9 raised that pace (`DILEMMA_PRESSURE`), at the owner's choice: 17.2 a life. | None. |
| M3 | Editing the character after progress | **Resolved.** The character form is locked once progress > 0 and the store ignores character edits; "Edit as a new simulation" saves the current one and returns to birth with the same character and seed, unlocked. Settings and content controls stay editable. | Server schema: copy-on-write (§2.2). |
| M4 | Relationships as people | Partner/children are a status, quality and a count. | RelationshipManager entities (partner, children with ages, close friends, parents' health) — needed for richer retrospectives. |
| M5 | Money in real terms | No inflation or currency; amounts are constant dollars. | State "today's money" in the UI, or add per-setting currency. |
| M6 | Decision revision semantics | **Resolved.** `reviseDecision` removes the revised decision and every decision at a later age in the same life. The other life, the "character decides" default and skip markers are kept (so revising never re-exposes content the reader left out). The detail panel says so. | Recording revisions in a history is not done; the saved record keeps only current decisions. |
| M7 | Location-specific worlds | One world per simulation. | Optional second world stream for "abroad". |
| M8 | Accessibility / localisation of generated text | English only, text inside event definitions. | Move strings to keyed templates if localisation is in scope. |
| M9 | Accounts, sharing, sync | Browser storage only. | Schema in §2 is ready; needs an API and auth decision. |

### 11.3 Implementation risks

| # | Risk | Severity | Mitigation |
| --- | --- | --- | --- |
| R1 | Cross-browser floating-point divergence breaks replay | High | Only basic IEEE ops in the engine, enforced by `determinism-guard.test.ts`; `scripts/browser-replay.mjs` checks Node against Chromium, Firefox and WebKit in CI. |
| R2 | Rule edits silently changing saved lives | High | Fixtures + strengthened fingerprint force an `ENGINE_VERSION` bump; archive table. |
| R3 | Caps make events interact: a new event can displace another that year | Medium | Accepted (draws stay stable; only selection changes). Library additions bump `LIBRARY_VERSION`, so old saves are unaffected. |
| R4 | Cascading misfortune in a minority of seeds (e.g. demo seed ALPHA-0001: debt, illness, poverty and a layoff by 22) | Medium | Mitigated in library v6 (engine 5.1): a major or notable negative archetype is divided by `1 + 0.6 × hardship load` of the last ten years (major 1, notable 0.5). Over 200 lives the share with five or more major misfortunes in a decade fell from 4% to 1% and the worst case from 8 to 5; `tail.test.ts` guards it. Older library versions replay unchanged. |
| R5 | Event density/melodrama vs "quiet years" feel | Medium | Measured share of quiet years; tune weights with distribution tests, not by eye. |
| R6 | Recomputing from birth on every step | Low now (13.6 ms) | Web Worker; memoise per-life prefix by (inputs up to age X). |
| R7 | Sensitive themes (addiction, crime, depression) | Medium | Banned-term test, recovery paths, no glorification; human editorial review of all new event text. |
| R8 | Event ids depend on emission order | Low | Ids are stable for a given engine version; UI references are not persisted across versions. |
| R9 | `localStorage` quota / loss | Low | Records are small (inputs only); server persistence planned. |

### 11.4 Open product questions

1. Q1 — Fictional era or real historical events by birth year and place? (C3)
2. Q2 — Are childhood decisions the user's (as parent) or always automatic? (M1)
3. Q3 — Should the character be locked after the first year? (M3) — decided: locked from the first year (progress > 0).

---

## 12. Prototype demonstration

The engine prototype is the existing `src/simulation` module (it already exceeds a minimal prototype; it was not rewritten). The specific claim is demonstrated by `src/simulation/__tests__/prototype.test.ts`:

1. The same character under seeds `ALPHA-0001` and `BRAVO-0002` starts from a byte-identical birth state.
2. The two seeds produce different lives (different event sequences and fingerprints), both reaching 80.
3. Re-running each seed reproduces its life exactly (deep-equal JSON).
4. Under one master seed, Life A and Life B diverge, and the pair replays exactly.
5. Changing Life A's education decision leaves Life B identical and Life A identical before that age.

```bash
npm run demo
```

Output (abridged, engine 3.1.0, both lives "character decides"):

```
── Seed ALPHA-0001                       ── Seed BRAVO-0002
16  Exam results                          8  Their parents separate
18  Study for a degree                    9  A teacher who believes in them
18  Admitted to a selective university   11  An accident
20  Graduates                            18  Start working now
21  Falls into poverty                   22  Founds a company
22  Join an established company          23  Sells the company
25  Move abroad                          24  Falls in with a dangerous crowd
28  Changes profession                   25  Move abroad
29  Pursue their passion                 26  Arrested and convicted
…                                        …
At 80: Retired; −$340k; single;          At 80: Acclaimed creative; $4.4M;
       3 children                               partnered; 0 children
```

Neither outcome is the "right" one; the same person, given different fortunes, became two different people.

---

## 13. Scenario engine (engine 4.0)

### 13.1 Audit: why the simulator kept asking the same questions

Measured over 30 seeds before the change (engine 3.1, Life A, character decides):

* **A hardcoded dilemma array** (`src/simulation/dilemmas/catalog.ts`, six entries: education, career path, relocation, commitment, security vs passion, the big bet) was checked every year by a dedicated loop in `engine.ts`, in fixed order, inside fixed age windows. Their eligibility conditions were broad, so they fired in almost every life: education 30/30, career path 30/30, big risk 30/30, relocation 29/30, security vs passion 27/30, commitment 24/30.
* Those six produced **170 of 197 decisions (86%)**. Only five library events could ask the user anything.
* **The seed did not choose them.** The RNG only decided the *outcome* of each fixed question, never *whether* or *which* question appeared, so different seeds asked the same questions in the same order.
* Each event had one wording (a few had two), so even automatic events read the same across lives.

### 13.2 What replaced it

* **No fixed question list.** The dilemma loop and `catalog.ts` are gone. Every decision now comes from an archetype in the event library and is raised by a concrete situation.
* **Archetype → scenarios.** Each archetype (`LifeEventDef`) has `scenarios[]`: concrete situations with their own eligibility (`when`), weight, wording, people, stakes, consequences and, often, their own `dilemma` (prompt, *shape*, options). The same archetype asks different questions in different circumstances (a breakup from incompatibility, a move, clashing ambitions or broken trust each offers different responses). Older archetypes gained narrative variants (`library/variants.ts`).
* **The seed chooses.** Per life, per year, per archetype: one keyed draw decides whether it happens; a second keyed draw picks the scenario; a third casts the people involved. Recurring people (partner, ex, friend, sibling, co-founder…) are remembered in `LifeState.people`, so the partner who leaves at 29 can be the one who writes at 41.
* **No repetition** (per life, in `LifeState.history`):
  * a scenario signature (`archetype:scenario`) is never served twice when it asks something;
  * an archetype that asks is asked once per life unless marked `repeatable` (then only with an unused scenario, at 0.35^n);
  * automatic archetypes recur at 0.5^n, with default cooldowns (minor 3, notable 6, major 10 years);
  * a dilemma *shape* asked within 8 years is weighted ×0.2 (×0.6 afterwards), so “stay or go”, “commit or wait”, “confront or let go” cannot dominate;
  * life areas are rotated: an event category that occurred last year is weighted ×0.6 (×0.8 two years ago), and only one notable event per category per year.
* **Pacing and frequency.** A dilemma-pressure term makes decisions likelier the longer it has been since the last one, and rarer straight after one. From library v9 it climbs by 2 a year past the target spacing, up to 8 times (before: 0.5 a year, up to 3 times). Library v11 eased this to 1 a year, up to 5 times: every batch of new events adds decisions, and this holds the average at about 17. Check it again when adding events (`decision-pace.test.ts`). Caps per year: major 1, notable 1, minor 2, total 3, dilemma 1 (balanced). `SimulationSettings.eventFrequency` (`quiet` / `balanced` / `eventful`) scales probabilities, caps and dilemma spacing and is stored with the seed.
* **Milestones.** Only the end of school is guaranteed (everyone leaves school), and even that arrives as one of six contextual situations (an offer far away, a scholarship with strings, a household that needs income, an apprenticeship, parents who have chosen a course, or simply not knowing).
* **Every option has consequences** (immediate effects, lasting modifiers, follow-up odds or state changes); a test enforces that changing any decision changes later circumstances.

### 13.3 Seed functions

| Function | Behaviour |
| --- | --- |
| New simulation | New character to configure, new master seed, nothing decided (`newSimulation`). |
| Replay | Same seed and decisions, rewound to birth; stepping forward reproduces every event exactly (`replay`). Saved simulations replay with their stored library and engine version. |
| Explore another possibility | Same character, new master seed, decisions cleared (`newSeed`). |

### 13.4 Results

`npm run report` writes `docs/SEED_REPORT.md` (30 seeds × Life A and B). With the default character: 47 distinct dilemma archetypes across 30 Life A runs (10 questions before), 10–20 decisions per life (4–8 before), average dilemma overlap between two lives 0.24 (Jaccard), no dilemma other than the end of school in more than about two-thirds of lives, no repeated question wording within any life, about 52 of 81 years without a notable event.

### 13.5 Tests added

`scenario-variety.test.ts`: library size and variant coverage; different seeds → different sequences and low dilemma overlap; same seed → identical lives; no repeated scenario, prompt or non-repeatable archetype within a life; every decision is caused by a same-age situation of the same archetype; prerequisites (no proposals or dismissals for children, no partner crises without a business, no lottery twice); positive and negative circumstances in every life; any changed decision changes later circumstances while leaving the past untouched; Life A and Life B independent; dilemma counts within bounds and the frequency setting ordered quiet < balanced < eventful.

### 13.6 Remaining limitations

* Several broad situations remain common because they are common in life (a parent needing care: ~50–65% of lives by 80).
* Text is English and written per scenario; very long lives can still meet the same *automatic* archetype a few times (with different wording).
* Changing `eventFrequency` changes the life, as it should; it is part of the replay input.

---

## 14. Coherent-life systems (engine 5.0, library v5)

All new systems are separate modules. Anything that can change outcomes is gated on `libraryVersion >= 5` (`SimContext.coherent`); for library v4 they run as bookkeeping only, and `legacy-replay.test.ts` pins v4 fingerprints to prove saved v4 lives replay exactly.

| System | Module | What it does |
| --- | --- | --- |
| Persistent people | `people.ts` | Every named person is an `Npc` in `LifeState.npcs`: personality (warmth, ambition, reliability, volatility), background, goals, circumstances that change yearly, closeness, trust, status (active / dormant / estranged), first meeting, last contact, and memories (event id, age, title, tone). Roles (`people`) point at names; a person can hold several roles over a life (`roles`). One-off people stay in the registry. v5: the cast reuses dormant people (a friend becomes a co-founder; an acquaintance returns), and archetypes `old-friend-returns`, `sibling-steps-in`, `mentor-returns`, `school-reunion` bring people back. |
| Butterfly effect | `causality.ts`, `features/causality/CausalGraphView.tsx` | Causal graph built only from links recorded during simulation: `cause` (triggered), factor refs (decision / history), lasting-odds sources ("made likelier"). Per event: origins, immediate and delayed consequences, influenced attributes (recorded effects), opportunities raised (`event.raises`) and whether they happened. Interactive branching graph in the event panel and the retrospective: one tab stop, arrow keys, Home and End move between nodes, each node's name states its links, and the graph can be read as a list. Containers under 480px get rows instead of columns: time runs down, full titles, links in lanes beside them (`features/causality/layout.ts`, `scripts/e2e-graph-keyboard.mjs`). |
| Ambitions and values | `ambitions.ts` | Ten ambitions with strengths, initialised from the character, drifting with life stage and circumstances, nudged by events; fulfilled ambitions lose urgency. Conflicts with family expectations, circumstances and each other. Priorities by life stage. v5: `ambition-reckoning` arises when a top ambition stays out of reach. |
| Shared world | `world.ts` | Adds employment conditions, technology and social trends, and regional changes (by setting) from a separate stream, leaving the core cycle unchanged. Shared by both lives. v5: employment affects job-finding; `regional-change` brings regional shifts home. |
| Ordinary years | `ordinary.ts` | v5: one ordinary-life entry (`kind: 'routine'`) per uneventful year, written from state (work, study, saving, hobbies, family, a partner, a friend, news of people they know, shifting priorities). Narrative only; kept off the timeline ruler. |
| Controls | `events/themes.ts`, generator | `SimulationSettings.controls`: unpredictability (random-event odds; weights squared / square-rooted, exact in every engine), decision frequency (spacing and caps), disabled themes, sensitive content per tag (include / gentler narrative / leave out). Any sensitive event can be skipped from the timeline (`decisions[key] = 'skip'`): it does not happen, carries no consequence and is not served again. Speed is presentation only. |
| Retrospective | `comparison.ts` | Adds the people who mattered, unexpected events, difficult periods (2+ years of low mood or high stress), changing ambitions, unresolved conflicts, the shaping graph and a chronological memory gallery, all derived from recorded history. |

Tests: `coherent-life.test.ts` (people, causality, ambitions, world, ordinary years, controls, sensitive skip, retrospective) and `legacy-replay.test.ts`.
