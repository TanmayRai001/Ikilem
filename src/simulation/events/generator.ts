import { badOdds, goodOdds, type SimContext } from '../context';
import { powInt } from '../math';
import { castFor, remember, syncPeople, type Cast } from '../people';
import type { Rng } from '../rng';
import { SKIP_EVENT, type DecisionMap, type EventFactor, type EventFrequency, type LifeEvent, type LifeState, type PendingDilemma } from '../types';
import { EVENT_LIBRARY, eventLabel } from './registry';
import { addLasting, applyEffects, oddsFor } from './effects';
import { react } from './resolve';
import type { EventResponse, LifeEventDef, ResponseOption, Scenario } from './types';
import { SENSITIVE_BY_ID, sensitiveTags, themeOfDef } from './themes';

/**
 * RandomEventGenerator — the scenario engine.
 *
 * Each year every archetype in the library is considered against this life's
 * current state. Eligible archetypes get a contextual probability, which is
 * then shaped by luck, by consequences of earlier events, by pacing, by the
 * chosen event frequency, and by what this life has already lived through
 * (diversity). Each archetype's roll comes from its own stream keyed by life,
 * age and archetype, so lives are reproducible and adding an archetype never
 * shifts the rolls of another.
 *
 * When an archetype occurs, one of its concrete scenarios is drawn from the
 * seed among those that fit the circumstances and have not been used in this
 * life. A scenario carries its own wording, people, stakes, consequences and,
 * often, its own dilemma — so decisions arise from situations rather than
 * from a fixed list of questions.
 */

const CAPS: Record<EventFrequency, { major: number; notable: number; minor: number; total: number; dilemma: number }> = {
  quiet: { major: 1, notable: 1, minor: 1, total: 2, dilemma: 1 },
  balanced: { major: 1, notable: 1, minor: 2, total: 3, dilemma: 1 },
  eventful: { major: 1, notable: 2, minor: 2, total: 4, dilemma: 2 },
};
/** Scales every archetype's base probability. */
const FREQUENCY: Record<EventFrequency, number> = { quiet: 0.65, balanced: 1, eventful: 1.45 };
/** Years between dilemmas the generator aims for; dilemmas become likelier the longer it has been. */
const DILEMMA_SPACING: Record<EventFrequency, number> = { quiet: 4, balanced: 2.5, eventful: 1.6 };
/** How fast that likelihood climbs per year past the spacing, and where it stops. Library v9 raised the pace (~15 to ~17 decisions a life); v11 eased it so that new events do not push it past 17. */
const DILEMMA_PRESSURE = { before9: { slope: 0.5, max: 3 }, from9: { slope: 2, max: 8 }, from11: { slope: 1, max: 5 } } as const;
/** Returning archetypes keep most of their odds: their return scenarios are written for it (library v7). */
const RECUR_DECAY = 0.9;
const DEFAULT_COOLDOWN = { minor: 3, notable: 6, major: 10 } as const;
/** Library v6: a misfortune this soon after others is less likely, so bad luck rarely piles up (risk R4). */
const HARDSHIP_WINDOW = 10;
const HARDSHIP_DAMPING = 0.6;
const HARDSHIP_LOAD = { major: 1, notable: 0.5, minor: 0 } as const;
/** A dilemma shape asked within this many years is strongly discouraged. */
const SHAPE_MEMORY = 8;

const ATTR_LABEL: Record<string, string> = {
  intelligence: 'learning aptitude', confidence: 'confidence', discipline: 'discipline', social: 'sociability',
  curiosity: 'curiosity', steadiness: 'resilience', risk: 'risk appetite', luck: 'luck', ambition: 'ambition',
  empathy: 'empathy', impulsiveness: 'impulsiveness', attachment: 'family attachment', approval: 'need for approval',
  independence: 'independence', thrift: 'financial discipline',
};

export interface GeneratorResult {
  pause?: PendingDilemma;
}

const sig = (def: LifeEventDef, sc: Scenario) => `${def.id}:${sc.id}`;
const asks = (def: LifeEventDef, sc: Scenario) => (sc.dilemma ? sc.dilemma.ask !== false : !!def.response?.ask);
const hasDilemma = (def: LifeEventDef) => !!def.response?.ask || !!def.scenarios?.some((sc) => sc.dilemma && sc.dilemma.ask !== false);
const shapeOf = (def: LifeEventDef, sc: Scenario) => sc.dilemma?.shape ?? (def.response?.ask ? `response:${def.id}` : undefined);

/** How welcome a dilemma of this shape is now (1 = fresh, lower = asked recently). */
function shapeFreshness(s: LifeState, shape: string | undefined): number {
  if (!shape) return 1;
  const last = s.history.shapes[shape];
  if (last === undefined) return 1;
  return s.age - last < SHAPE_MEMORY ? 0.2 : 0.6;
}

/** Scenarios that fit the circumstances and, if they ask something, have not been used in this life. */
function available(def: LifeEventDef, s: LifeState, ctx: SimContext): Scenario[] {
  const fit = (def.scenarios ?? []).filter((sc) => (sc.since ?? 1) <= ctx.libraryVersion && (sc.when?.(s, ctx) ?? true));
  const unused = fit.filter((sc) => !s.history.signatures.includes(sig(def, sc)));
  // A dilemma is never served twice. Purely narrative variants may be reused once all are used.
  const dilemmaFree = unused.length ? unused : fit.filter((sc) => !asks(def, sc));
  return dilemmaFree;
}

export function rollLifeEvents(ctx: SimContext, decisions: DecisionMap): GeneratorResult {
  const { state: s } = ctx;
  const luck = s.traits.luck;
  const freq = ctx.frequency;
  const caps = { ...CAPS[freq] };
  if (ctx.controls.decisionFrequency === 'more') caps.dilemma += 1;
  const h = s.history;
  const recentMajor = s.flags.lastMajor !== undefined && s.age - s.flags.lastMajor <= 1;
  const sinceDilemma = h.lastDilemma < 0 ? s.age - 15 : s.age - h.lastDilemma;
  const ctl = ctx.controls;
  const spacing = DILEMMA_SPACING[freq] * { fewer: 1.6, normal: 1, more: 0.6 }[ctl.decisionFrequency ?? 'normal'];
  const chaos = { low: 0.6, normal: 1, high: 1.5 }[ctl.unpredictability ?? 'normal'];
  const disabled = new Set(ctl.disabledThemes ?? []);
  const excluded = (def: LifeEventDef) => sensitiveTags(def.id).some((tag) => ctl.sensitive?.[tag] === 'exclude');
  const pressure = ctx.libraryVersion >= 11 ? DILEMMA_PRESSURE.from11 : ctx.libraryVersion >= 9 ? DILEMMA_PRESSURE.from9 : DILEMMA_PRESSURE.before9;
  const dilemmaPressure = sinceDilemma < 1 ? 0.15 : sinceDilemma < spacing ? 0.5 : Math.min(pressure.max, 1 + pressure.slope * (sinceDilemma - spacing));

  const fired: { def: LifeEventDef; score: number; boosts: ReturnType<typeof oddsFor> }[] = [];
  for (const def of EVENT_LIBRARY) {
    if ((def.since ?? 1) > ctx.libraryVersion) continue; // saved simulations keep their library
    if (s.age < def.ages[0] || s.age > def.ages[1]) continue;
    const count = h.count[def.id] ?? 0;
    if (def.once && count > 0) continue;
    const last = s.flags[`ev:${def.id}`];
    if (last !== undefined && s.age - last < (def.cooldown ?? DEFAULT_COOLDOWN[def.magnitude])) continue;
    const dilemmaArchetype = hasDilemma(def);
    const recurs = def.recursFrom !== undefined && ctx.libraryVersion >= def.recursFrom;
    if (count > 0 && dilemmaArchetype && !def.repeatable && !recurs) continue; // no repeated dilemmas (unless it may return with new circumstances)
    if (!def.milestone && (disabled.has(themeOfDef(def)) || excluded(def))) continue; // user controls: never a penalty, it simply does not happen
    if (!def.eligible(s, ctx)) continue;
    const scenarios = available(def, s, ctx);
    if (!scenarios.length) continue;

    let p = def.weight(s, ctx);
    if (p <= 0) continue;
    const boosts = oddsFor(s, def.id);
    if (def.milestone) {
      p = 1;
    } else {
      if (def.tone === 'positive') p = goodOdds(p, luck);
      else if (def.tone === 'negative') p = badOdds(p, luck);
      p *= boosts.factor;
      p *= FREQUENCY[freq];
      if (def.origin === 'random') p *= chaos;
      if (recentMajor && def.magnitude === 'major') p *= 0.5; // pacing: let lives breathe
      if (ctx.libraryVersion >= 6 && def.tone === 'negative' && def.magnitude !== 'minor') {
        const load = h.hardships.reduce((sum, x) => (s.age - x.age < HARDSHIP_WINDOW ? sum + x.load : sum), 0);
        p /= 1 + HARDSHIP_DAMPING * load;
      }
      if (count > 0) p *= powInt(dilemmaArchetype ? (recurs ? RECUR_DECAY : 0.35) : 0.5, count); // archetypes recur only rarely, unless written to return
      const lastCat = h.categories[def.category];
      if (lastCat !== undefined) p *= s.age - lastCat <= 1 ? 0.6 : s.age - lastCat <= 2 ? 0.8 : 1; // variety of life areas
      const asking = scenarios.filter((sc) => asks(def, sc));
      if (asking.length) {
        p *= Math.max(...asking.map((sc) => shapeFreshness(s, shapeOf(def, sc)))) * dilemmaPressure;
      }
      p = Math.min(0.9, p);
    }
    const u = ctx.fortune.fork(`y${s.age}/ev/${def.id}`).next();
    if (u < p) fired.push({ def, score: def.milestone ? -1 : u / p, boosts });
  }

  fired.sort((a, b) => a.score - b.score);
  const used = { major: 0, notable: 0, minor: 0, total: 0, dilemma: 0 };
  const categoriesThisYear = new Set<string>();
  for (const { def, boosts } of fired) {
    if (!def.milestone) {
      if (used.total >= caps.total || used[def.magnitude] >= caps[def.magnitude]) continue;
      if (def.magnitude !== 'minor' && categoriesThisYear.has(def.category)) continue;
      if (hasDilemma(def) && used.dilemma >= caps.dilemma) continue;
    }
    if (!def.eligible(s, ctx)) continue; // an earlier event this year may have changed things
    const scenarios = available(def, s, ctx);
    if (!scenarios.length) continue;

    const r = ctx.fortune.fork(`y${s.age}/ev/${def.id}/body`);
    const cast = castFor(s, ctx.fortune.fork(`y${s.age}/cast/${def.id}`), { lifeKey: ctx.fortune.key, coherent: ctx.coherent });
    const sc = ctx.fortune
      .fork(`y${s.age}/ev/${def.id}/scenario`)
      .weighted(scenarios.map((x) => ({ value: x, weight: Math.max(0.001, shape(ctx, (x.weight?.(s, ctx) ?? 1) * shapeFreshness(s, asks(def, x) ? shapeOf(def, x) : undefined))) })));
    const tags = sensitiveTags(def.id);
    const key = `${def.id}@${s.age}`;
    if (tags.length && decisions[key] === SKIP_EVENT) {
      // Skipped by the user: it does not happen, carries no consequence, and is not served again.
      s.history.signatures.push(sig(def, sc));
      s.flags[`ev:${def.id}`] = s.age;
      continue;
    }
    const written = sc.text(s, ctx, cast, r);
    const soften = tags.find((tag) => ctx.controls.sensitive?.[tag] === 'alternative');
    const text = soften ? SENSITIVE_BY_ID[soften].alternative : written;
    const response = responseFor(def, sc, s, ctx, cast);

    // Dilemmas the user decides pause the simulation until they choose.
    let chosen: ResponseOption | undefined;
    let auto = false;
    if (response?.ask) {
      const choice = decisions[key] ?? decisions['*'];
      if (!choice) {
        return {
          pause: {
            dilemmaId: key,
            type: 'response',
            domain: def.domain,
            age: s.age,
            title: text.title,
            prompt: response.prompt,
            context: text.detail,
            options: response.options.map((o) => ({ id: o.id, label: o.label, summary: o.summary, possibilities: o.possibilities ?? [] })),
            sensitive: tags.length ? tags : undefined,
          },
        };
      }
      auto = choice === 'auto';
      chosen = auto ? pickByDisposition(response, ctx, key) : response.options.find((o) => o.id === choice) ?? response.options[0];
    } else if (response) {
      chosen = pickByDisposition(response, ctx, key);
    }

    const effects = [...applyEffects(s, def.effects, r), ...applyEffects(s, sc.effects, r)];
    def.apply?.(ctx, r);
    sc.apply?.(ctx, r, cast);
    syncPeople(s, ctx.fortune.key);
    const source = `${ctx.life}-${s.age}-${def.id}`;
    const lasting = [
      ...addLasting(s, def.lasting, def.followUps, source, eventLabel),
      ...addLasting(s, sc.lasting, sc.followUps, source, eventLabel),
    ];
    const factors: EventFactor[] = [...(def.factors?.(s, ctx) ?? [])];
    for (const m of boosts.sources) {
      if (m.amount > 1 && m.source) factors.push({ kind: 'history', label: `Made likelier by: ${m.sourceTitle ?? 'an earlier event'}`, ref: m.source });
    }
    const event = ctx.emit({
      kind: def.milestone ? 'milestone' : 'chance',
      domain: def.domain,
      tone: sc.tone ?? def.tone,
      weight: def.magnitude === 'major' ? 0.85 : def.magnitude === 'notable' ? 0.55 : 0.3,
      title: text.title,
      detail: text.detail,
      factors,
      defId: def.id,
      scenario: sc.id,
      origin: def.origin,
      category: def.category,
      magnitude: def.magnitude,
      effects,
      lasting,
      photo: def.photo,
      people: cast.involved.length ? [...cast.involved] : undefined,
      sensitive: tags.length ? tags : undefined,
    });
    remember(s, cast.involved, event);
    const raised = [...(def.followUps ?? []), ...(sc.followUps ?? [])];
    if (raised.length) event.raises = raised.map((f) => ({ id: f.id, label: eventLabel(f.id), factor: f.factor, until: s.age + f.years }));
    // Point lasting modifiers at the emitted event so later events can cite it.
    for (const m of s.modifiers)
      if (m.source === source) {
        m.source = event.id;
        m.sourceTitle = `${text.title.toLowerCase()} (age ${s.age})`;
      }

    h.signatures.push(sig(def, sc));
    h.count[def.id] = (h.count[def.id] ?? 0) + 1;
    h.categories[def.category] = s.age;
    if ((sc.tone ?? def.tone) === 'negative' && HARDSHIP_LOAD[def.magnitude] > 0) h.hardships.push({ age: s.age, load: HARDSHIP_LOAD[def.magnitude] });
    if (chosen && response) {
      if (response.ask) {
        const shape = shapeOf(def, sc);
        if (shape) h.shapes[shape] = s.age;
        h.lastDilemma = s.age;
        h.dilemmas++;
        used.dilemma++;
      }
      applyResponse(ctx, def, response, chosen, event, auto, key, cast);
    } else if ((sc.tone ?? def.tone) === 'negative' && def.magnitude !== 'minor') react(ctx, event, def.magnitude === 'major' ? 0.7 : 0.5);

    s.flags[`ev:${def.id}`] = s.age;
    if (def.once) s.flags[`once:${def.id}`] = s.age;
    if (def.magnitude === 'major') s.flags.lastMajor = s.age;
    if (!def.milestone) {
      used[def.magnitude]++;
      used.total++;
      if (def.magnitude !== 'minor') categoriesThisYear.add(def.category);
    }
  }
  return {};
}

function responseFor(def: LifeEventDef, sc: Scenario, s: LifeState, ctx: SimContext, cast: Cast): EventResponse | undefined {
  const raw = sc.dilemma
    ? { prompt: typeof sc.dilemma.prompt === 'function' ? sc.dilemma.prompt(s, ctx, cast) : sc.dilemma.prompt, ask: sc.dilemma.ask !== false, options: sc.dilemma.options }
    : def.response;
  if (!raw) return undefined;
  const options = raw.options.filter((o) => o.when?.(s, ctx) ?? true);
  return { ...raw, options: options.length ? options : raw.options };
}

/**
 * Low unpredictability sharpens weights (more in character); high flattens
 * them. Square and square root are exactly rounded in every JavaScript engine,
 * unlike general powers, so replays stay identical across browsers.
 */
const shape = (ctx: SimContext, w: number) => {
  const u = ctx.controls.unpredictability ?? 'normal';
  return u === 'low' ? w * w : u === 'high' ? Math.sqrt(w) : w;
};

function pickByDisposition(response: EventResponse, ctx: SimContext, key: string): ResponseOption {
  const r = ctx.fortune.fork(`resp/${key}`);
  return r.weighted(response.options.map((o) => ({ value: o, weight: shape(ctx, Math.max(1, o.affinity(ctx.state, ctx.profile))) })));
}

function applyResponse(ctx: SimContext, def: LifeEventDef, response: EventResponse, o: ResponseOption, trigger: LifeEvent, auto: boolean, key: string, cast: Cast) {
  const { state: s } = ctx;
  const asked = response.ask;
  const r: Rng = ctx.fortune.fork(`y${s.age}/resp/${def.id}`);
  const trackBefore = s.track;
  const effects = applyEffects(s, o.effects, r);
  const traits = def.attributes.filter((a) => a !== 'luck').slice(0, 2);
  const ev = ctx.emit({
    kind: asked ? 'decision' : 'reaction',
    domain: def.domain,
    tone: 'neutral',
    weight: asked ? 1 : 0.3,
    title: asked ? o.label : o.headline,
    detail: asked ? response.prompt : o.summary,
    cause: trigger.id,
    origin: asked ? 'decision' : 'response',
    category: def.category,
    effects,
    photo: def.photo,
    dilemmaId: asked ? key : undefined,
    optionId: asked ? o.id : undefined,
    auto: asked ? auto : undefined,
    choice: asked ? { prompt: response.prompt, options: response.options.map(({ id, label, summary, possibilities }) => ({ id, label, summary, possibilities })) } : undefined,
    factors: asked ? [] : traits.map((a) => ({ kind: 'disposition' as const, label: `Responded in character: ${ATTR_LABEL[a] ?? a} ${Math.round(s.traits[a])}` })),
  });
  o.apply?.(ctx, r, ev.id, cast);
  syncPeople(s, ctx.fortune.key);
  if (asked && cast.involved.length) {
    ev.people = [...cast.involved];
    remember(s, cast.involved, ev);
  }
  if (s.track !== trackBefore) s.trackOrigin = ev.id;
  const source = `${ctx.life}-${s.age}-${def.id}-${o.id}`;
  ev.lasting = addLasting(s, o.lasting, o.followUps, source, eventLabel);
  if (o.followUps?.length) ev.raises = o.followUps.map((f) => ({ id: f.id, label: eventLabel(f.id), factor: f.factor, until: s.age + f.years }));
  for (const m of s.modifiers)
    if (m.source === source) {
      m.source = ev.id;
      m.sourceTitle = `${o.headline.toLowerCase()} (age ${s.age})`;
    }
}
