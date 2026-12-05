import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLab } from '../../app/store';
import { END_AGE, START_AGE, createRecord, followOns, generateWorld, simulatePair, streamsFor, turningPoints, type LifeId } from '../../simulation';
import { ParticleField } from './ParticleField';
import { LifeTimeline } from './LifeTimeline';
import { EventDetailPanel } from './EventDetailPanel';
import { RelatedEvents } from './RelatedEvents';
import { buildStory, inView, type LifeView, type StoryItem } from './story';
import type { TurningMark } from './AgeRuler';
import { ProgressionBar } from './ProgressionBar';
import styles from './explorer.module.css';

const STEP_MS = 3800;
const LIVE_MS = { slow: 1800, normal: 1100, fast: 450 } as const;

/**
 * Immersive two-life explorer. Owns selection, view and playback state; all
 * content is derived from the simulation result.
 */
export default function ExplorerPage() {
  const { state, dispatch } = useLab();
  const { profile, settings, decisions, progressAge } = state;
  const result = useMemo(() => simulatePair(profile, settings, decisions, progressAge), [profile, settings, decisions, progressAge]);
  const story = useMemo(() => buildStory(result), [result]);
  const world = useMemo(() => generateWorld(streamsFor(settings.masterSeed).worldKey, START_AGE, END_AGE, profile.setting), [settings.masterSeed, profile.setting]);
  const worldAt = useCallback((age: number) => world.at(age), [world]);

  const [view, setView] = useState<LifeView>('both');
  const [selKey, setSelKey] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [live, setLive] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const lastAge = useRef(result.age);
  const lastLife = useRef<LifeId>('A');
  const detailRef = useRef<HTMLElement>(null);

  const visible = useMemo(() => story.filter(inView(view)), [story, view]);
  const stageItems = useMemo(() => visible.filter((i) => i.major || i.key === selKey), [visible, selKey]);
  const rulerItems = useMemo(() => visible.filter((i) => (i.kind !== 'reaction' && i.kind !== 'routine') || i.key === selKey), [visible, selKey]);
  const selected = story.find((i) => i.key === selKey) ?? null;
  if (selected) {
    lastAge.current = selected.age;
    lastLife.current = selected.life;
  }

  // When the simulation changes (a decision, a new seed), focus any open
  // decision; otherwise keep the reader near where they were.
  const prevStory = useRef<StoryItem[] | null>(null);
  const prevSelected = useRef(false);
  const prevAge = useRef(result.age);
  if (selKey) prevSelected.current = true;
  useEffect(() => {
    const changed = prevStory.current !== story;
    prevStory.current = story;
    const advancedFrom = result.age > prevAge.current ? prevAge.current : null;
    prevAge.current = result.age;
    const pending = story.filter((i) => i.kind === 'pending');
    // Moving forward in time: follow the newest moment, unless a decision is open.
    if (advancedFrom !== null && !pending.length) {
      const fresh = visible.filter((i) => i.major && i.age > advancedFrom);
      if (fresh.length) {
        setSelKey(fresh[fresh.length - 1].key);
        return;
      }
    }
    if (changed && pending.length) {
      const p = pending.find(inView(view)) ?? pending[0];
      if (!inView(view)(p)) setView('both');
      setSelKey(p.key);
      setPlaying(false);
      setLive(false);
      return;
    }
    if (selected && inView(view)(selected)) return;
    // An open decision always wins over browsing defaults.
    const openHere = pending.find(inView(view));
    if (openHere) return setSelKey(openHere.key);
    const pool = visible.filter((i) => i.major);
    if (!pool.length) return setSelKey(null);
    // First visit to a finished simulation: open at the last decision, so the
    // earlier chapters are visible receding behind it.
    if (!prevSelected.current) {
      const lastDecision = [...pool].reverse().find((i) => i.kind === 'decision');
      if (lastDecision) return setSelKey(lastDecision.key);
    }
    const sameAge = pool.find((i) => i.age === lastAge.current && i.life === lastLife.current && i.kind === 'decision');
    const nearest = [...pool].sort((a, b) => Math.abs(a.age - lastAge.current) - Math.abs(b.age - lastAge.current) || Number(b.life === lastLife.current) - Number(a.life === lastLife.current))[0];
    setSelKey((sameAge ?? nearest).key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story, view]);

  const select = useCallback((item: StoryItem, keepPlaying = false) => {
    setSelKey(item.key);
    if (!keepPlaying) setPlaying(false);
  }, []);
  const selectKey = useCallback((key: string) => {
    const item = story.find((i) => i.key === key);
    if (!item) return;
    if (!inView(view)(item)) setView('both');
    select(item);
  }, [story, view, select]);

  const ages = useMemo(() => [...new Set(stageItems.map((i) => i.age))].sort((a, b) => a - b), [stageItems]);
  const ageIdx = selected ? ages.indexOf(selected.age) : -1;
  const goAge = useCallback((age: number) => {
    const at = stageItems.filter((i) => i.age === age);
    const pick = at.find((i) => i.life === lastLife.current) ?? at[0];
    if (pick) select(pick);
  }, [stageItems, select]);
  const stepAge = (dir: -1 | 1) => {
    const target = ages[ageIdx + dir];
    if (target !== undefined) goAge(target);
  };
  const selectNearestAge = useCallback((age: number) => {
    if (!ages.length) return;
    const nearest = ages.reduce((best, a) => (Math.abs(a - age) < Math.abs(best - age) ? a : best), ages[0]);
    goAge(nearest);
  }, [ages, goAge]);

  // Playback through the visible major moments.
  useEffect(() => {
    if (!playing) return;
    const seq = stageItems;
    const idx = seq.findIndex((i) => i.key === selKey);
    if (idx >= seq.length - 1) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setSelKey(seq[idx + 1].key), STEP_MS);
    return () => window.clearTimeout(id);
  }, [playing, selKey, stageItems]);

  // Live progression: advance one year at a time until a decision or age 80.
  const blocked = result.pending.length > 0 || result.complete;
  useEffect(() => {
    if (!live) return;
    if (blocked) {
      setLive(false);
      return;
    }
    const id = window.setTimeout(() => dispatch({ type: 'advance', to: result.age + 1 }), LIVE_MS[state.speed]);
    return () => window.clearTimeout(id);
  }, [live, blocked, result.age, dispatch, state.speed]);

  const advance = useCallback((years: number) => dispatch({ type: 'advance', to: result.age + years }), [dispatch, result.age]);
  const save = () => {
    const rec = createRecord(`${profile.name || 'Unnamed'} — ${settings.masterSeed} — age ${result.age}`, profile, settings, decisions, progressAge);
    dispatch({ type: 'save', record: rec });
    setSavedAt(rec.fingerprint);
  };
  const saved = savedAt !== null && state.saved.some((r) => r.fingerprint === savedAt && r.progressAge === progressAge);

  const replay = () => {
    const first = stageItems[0];
    if (first) setSelKey(first.key);
    setPlaying(true);
  };

  // Keyboard: ←/→ move between moments, ↑/↓ between ages.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select') || e.metaKey || e.ctrlKey || e.altKey) return;
      const idx = stageItems.findIndex((i) => i.key === selKey);
      if (e.key === 'ArrowRight' && idx < stageItems.length - 1) select(stageItems[idx + 1]);
      else if (e.key === 'ArrowLeft' && idx > 0) select(stageItems[idx - 1]);
      else if (e.key === 'ArrowUp' && ageIdx > 0) goAge(ages[ageIdx - 1]);
      else if (e.key === 'ArrowDown' && ageIdx < ages.length - 1) goAge(ages[ageIdx + 1]);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stageItems, selKey, ages, ageIdx, select, goAge]);

  const turning = useMemo<TurningMark[]>(() => {
    return turningPoints(result.A, result.B, 8).flatMap((tp) => {
      const match =
        tp.kind === 'decision'
          ? story.find((i) => i.age === tp.age && i.kind === 'decision' && (view === 'both' || i.life === view))
          : story.find((i) => i.age === tp.age && tp.headline === `Life ${i.life}: ${i.title}`);
      return match && inView(view)(match) ? [{ age: tp.age, key: match.key, label: `${tp.headline}. ${tp.detail}` }] : [];
    });
  }, [result, story, view]);

  // Related moments: linked causes/effects first, then same category, then weight.
  const related = useMemo(() => {
    if (!selected) return [];
    const linked = new Set<string>();
    if (selected.event) {
      followOns(result[selected.life], selected.event, 6).forEach((e) => linked.add(e.id));
      selected.event.factors?.forEach((f) => f.ref && linked.add(f.ref));
      if (selected.event.cause) linked.add(selected.event.cause);
    }
    return visible
      .filter((i) => i.major && i.key !== selected.key && i.kind !== 'pending')
      .map((i) => ({
        i,
        score: (linked.has(i.key) ? 4 : 0) + (i.category === selected.category ? 1.5 : 0) + (i.life === selected.life ? 1 : 0) + i.weight * 2 - Math.abs(i.age - selected.age) * 0.02,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 9)
      .map((x) => x.i)
      .sort((a, b) => a.age - b.age);
  }, [selected, visible, result]);

  const openDetail = useCallback(() => {
    detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    detailRef.current?.focus({ preventScroll: true });
  }, []);
  const decide = useCallback((life: LifeId, dilemmaId: string, optionId: string) => dispatch({ type: 'decide', life, dilemmaId, optionId }), [dispatch]);
  const revise = useCallback((life: LifeId, dilemmaId: string) => dispatch({ type: 'revise', life, dilemmaId }), [dispatch]);

  return (
    <main className={`${styles.page} page-enter`}>
      <ParticleField />
      <div className={styles.content}>
        <LifeTimeline
          name={profile.name || 'Unnamed'}
          seed={settings.masterSeed}
          birthYear={profile.birthYear}
          startAge={START_AGE}
          endAge={END_AGE}
          currentAge={result.age}
          saved={saved}
          onSave={save}
          progression={
            <ProgressionBar
              age={result.age}
              birthYear={profile.birthYear}
              pending={result.pending}
              complete={result.complete}
              live={live}
              auto={{ A: decisions.A['*'] === 'auto', B: decisions.B['*'] === 'auto' }}
              onAdvance={advance}
              onToNextDecision={() => dispatch({ type: 'advance', to: END_AGE })}
              onToggleLive={() => setLive((v) => !v)}
              onAuto={(life, on) => dispatch({ type: 'characterDecidesAll', life, on })}
              speed={state.speed}
              onSpeed={(speed) => dispatch({ type: 'speed', speed })}
            />
          }
          view={view}
          items={stageItems}
          rulerItems={rulerItems}
          selected={selected && inView(view)(selected) ? selected : null}
          turning={turning}
          playing={playing}
          canPrev={ageIdx > 0}
          canNext={ageIdx >= 0 && ageIdx < ages.length - 1}
          onView={setView}
          onSelect={select}
          onSelectAge={selectNearestAge}
          onPrevAge={() => stepAge(-1)}
          onNextAge={() => stepAge(1)}
          onTogglePlay={() => setPlaying((v) => !v)}
          onReplay={replay}
          onAnother={() => dispatch({ type: 'newSeed' })}
          onReplay2={() => { dispatch({ type: 'replay' }); setSelKey(null); }}
          onNewSimulation={() => { dispatch({ type: 'newSimulation' }); location.hash = '#profile'; }}
          onOpen={openDetail}
        />

        <div className={styles.lowerPanel}>
          {selected ? (
            <EventDetailPanel
              ref={detailRef}
              item={selected}
              result={result}
              story={visible}
              startTraits={profile.attributes}
              onSelectKey={selectKey}
              onDecide={decide}
              onRevise={revise}
              worldAt={worldAt}
            />
          ) : (
            <div className={styles.empty}>
              <p className={styles.emptyTitle}>{profile.name || 'They'} is born{profile.place ? ` in ${profile.place}` : ''}, {profile.birthYear}.</p>
              <p>Both lives begin as the same child, in the same family. Advance a year at a time, or play the years, and watch them part.</p>
            </div>
          )}
          <RelatedEvents items={related} onSelect={select} />
        </div>

        <p className={styles.footnote}>
          A fictional character. Outcomes are possibilities generated from master seed {settings.masterSeed} (event library v{settings.libraryVersion}), not predictions.
        </p>
      </div>
    </main>
  );
}
