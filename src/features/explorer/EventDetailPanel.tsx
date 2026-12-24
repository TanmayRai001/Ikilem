import { forwardRef, useMemo } from 'react';
import {
  SKIP_EVENT, chainFor, consequencesOf, decisionContext, followOns, recordAtOrBefore,
  type Attributes, type LifeId, type SimulationResult,
} from '../../simulation';
import { categoryColor, categoryLabel, ORIGIN_EXPLAINED, ORIGIN_LABEL } from './categories';
import { DecisionChooser } from './DecisionChooser';
import { Attribution, ConsequenceList, FollowOnList, SameAgeCompare } from './DetailSections';
import type { StoryItem } from './story';
import { CausalGraphView } from '../causality/CausalGraphView';
import { LIFE_COLOR } from './categories';
import styles from './explorer.module.css';

interface Props {
  item: StoryItem;
  result: SimulationResult;
  story: StoryItem[];
  startTraits: Attributes;
  onSelectKey: (key: string) => void;
  onDecide: (life: LifeId, dilemmaId: string, optionId: string) => void;
  onRevise: (life: LifeId, dilemmaId: string) => void;
  worldAt: (age: number) => { trend?: string; regional?: { title: string }; employment: number; recession: number; boom: number } | undefined;
}

/**
 * The main reading surface: photograph and comparison on the left, the
 * account of the event on the right. Everything is derived from the result.
 */
export const EventDetailPanel = forwardRef<HTMLElement, Props>(function EventDetailPanel(
  { item, result, story, startTraits, onSelectKey, onDecide, onRevise, worldAt },
  ref,
) {
  const life = result[item.life];
  const event = item.event;
  const consequences = useMemo(() => (event ? consequencesOf(life, event) : null), [life, event]);
  const next = useMemo(() => (event ? followOns(life, event) : []), [life, event]);
  const decision = useMemo(() => (event ? decisionContext(result, item.life, event) : null), [result, item.life, event]);
  const chain = useMemo(() => (event ? chainFor(life, event.id, 4, 3) : null), [life, event]);
  const recA = recordAtOrBefore(result.A, item.age);
  const recB = recordAtOrBefore(result.B, item.age);
  const alsoNow = story.filter((s) => s.age === item.age && s.key !== item.key && s.kind !== 'pending' && s.kind !== 'reaction').slice(0, 3);
  const pendingLives = item.pending
    ? (['A', 'B'] as const).filter((l) => {
        // Both lives share a question only if they face the very same situation (each life draws its own scenario).
        const p = result[l].pending;
        const q = item.pending!;
        return !!p && p.dilemmaId === q.dilemmaId && p.age === q.age && p.title === q.title && p.prompt === q.prompt && p.options.map((o) => o.id).join() === q.options.map((o) => o.id).join();
      })
    : [];

  return (
    <article ref={ref} className={styles.detail} aria-live="polite" tabIndex={-1}>
      <div className={styles.detailLeft}>
        <figure className={styles.media}>
          <img key={item.key} src={item.image.url} alt={item.image.alt} />
          <figcaption>
            <span className={styles.lifeTag} data-life={item.life}><i />Life {item.life}</span>
            <span className={styles.mediaAge}>Age {item.age}</span>
          </figcaption>
        </figure>

        {alsoNow.length > 0 && (
          <div className={styles.alsoNow}>
            <p className={styles.sectionLabel}>Also at {item.age}</p>
            <ul>
              {alsoNow.map((s) => (
                <li key={s.key}>
                  <button type="button" onClick={() => onSelectKey(s.key)}>
                    <img src={s.image.url} alt="" loading="lazy" />
                    <span className={styles.lifeTag} data-life={s.life}><i />Life {s.life}</span>
                    <span>{s.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <SameAgeCompare age={item.age} a={recA} b={recB} start={startTraits} />
      </div>

      <div className={styles.detailRight}>
        <p className={styles.kicker} style={{ ['--c' as string]: categoryColor(item.category) }}>
          <i aria-hidden="true" />
          {categoryLabel(item.category)} · {ORIGIN_LABEL[item.origin]}
          {event?.auto ? ' · their own choice' : ''}
        </p>
        <h2 className={styles.detailTitle}>{item.kind === 'pending' ? item.pending!.title : item.title}</h2>
        <p className={styles.detailLead}>{item.kind === 'pending' ? item.pending!.context : item.detail}</p>

        {item.pending && (
          <section>
            <h3 className={styles.sectionLabel}>{pendingLives.length === 2 ? 'Both lives, at ' : `Life ${item.life}, at `}{item.age}</h3>
            <p className={styles.question}>{item.pending.prompt}</p>
            <DecisionChooser pending={item.pending} lives={pendingLives.length ? pendingLives : [item.life]} onDecide={onDecide} />
          </section>
        )}

        {event && (
          <>
            {decision && (
              <section>
                <h3 className={styles.sectionLabel}>The choice</h3>
                <ul className={styles.choiceMade}>
                  {decision.options.map((o) => (
                    <li key={o.id} data-chosen={o.chosen || undefined}>
                      <span>{o.chosen ? 'Chosen' : 'Declined'}</span>
                      <b>{o.label}</b>
                      <em>{o.summary}</em>
                    </li>
                  ))}
                </ul>
                {decision.other && (
                  <p className={styles.otherLife}>
                    {decision.other.same
                      ? `Life ${decision.other.life} made the same choice${decision.other.age !== item.age ? ` at ${decision.other.age}` : ''}.`
                      : `Life ${decision.other.life} chose “${decision.other.label.toLowerCase()}”${decision.other.age !== item.age ? ` at ${decision.other.age}` : ''}. Here the paths split.`}
                  </p>
                )}
                <button type="button" className={styles.revise} onClick={() => onRevise(item.life, event.dilemmaId!)}>
                  Revise this decision
                </button>
                <p className={styles.reviseNote}>Revising also clears the decisions made after age {item.age} in Life {item.life}, since they answered what followed from this one. The other life is untouched, and skipped events stay skipped.</p>
              </section>
            )}

            {(event.effects?.length || event.lasting?.length) ? (
              <section>
                <h3 className={styles.sectionLabel}>Immediate and lasting effects</h3>
                <div className={styles.effects}>
                  {!!event.effects?.length && (
                    <ul>
                      {event.effects.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  )}
                  {!!event.lasting?.length && (
                    <ul className={styles.lastingList}>
                      {event.lasting.map((x) => (
                        <li key={x}>{x}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            ) : null}

            <section>
              <h3 className={styles.sectionLabel}>What led here</h3>
              {event.origin && <p className={styles.originNote}>{ORIGIN_EXPLAINED[event.origin]}</p>}
              <Attribution event={event} onRef={onSelectKey} />
            </section>

            <section>
              <h3 className={styles.sectionLabel}>How the year changed them{consequences ? `, age ${consequences.from} → ${consequences.to}` : ''}</h3>
              <ConsequenceList data={consequences} />
            </section>

            <section>
              <h3 className={styles.sectionLabel}>What it set in motion</h3>
              <FollowOnList events={next} life={item.life} onSelect={onSelectKey} />
            </section>

            {!!event.people?.length && (
              <section>
                <h3 className={styles.sectionLabel}>People in this moment</h3>
                <ul className={styles.peopleList}>
                  {event.people.map((name) => {
                    const n = (recordAtOrBefore(life, item.age)?.state.npcs ?? {})[name];
                    if (!n) return null;
                    return (
                      <li key={name}>
                        <b>{name}</b> <span className={styles.peopleRole}>{n.roles.join(' → ')}</span>
                        <p>{n.background}; wants {n.goals.join(' and ')}. Known since age {n.metAge}; {n.memories.filter((m) => m.age <= item.age).length} shared moments so far.</p>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {(() => {
              const w = worldAt(item.age);
              if (!w) return null;
              const parts = [w.recession > 0 ? 'an economic downturn' : w.boom > 0 ? 'a boom' : null, w.trend, w.regional?.title, w.employment > 0.3 ? 'jobs plentiful' : w.employment < -0.3 ? 'jobs scarce' : null].filter(Boolean);
              return parts.length ? (
                <section>
                  <h3 className={styles.sectionLabel}>The world that year</h3>
                  <p className={styles.originNote}>Shared by both lives: {parts.join('; ')}.</p>
                </section>
              ) : null;
            })()}

            {!!event.sensitive?.length && event.defId && (
              <section>
                <h3 className={styles.sectionLabel}>Content note</h3>
                <p className={styles.originNote}>This moment touches on {event.sensitive.join(', ').replace(/-/g, ' ')}. You can remove it from this life without any penalty.</p>
                <button type="button" className={styles.revise} onClick={() => onDecide(item.life, `${event.defId}@${event.age}`, SKIP_EVENT)}>Skip this event</button>
              </section>
            )}

            {chain && chain.edges.length > 0 && (
              <section>
                <h3 className={styles.sectionLabel}>Chain of cause and effect</h3>
                <CausalGraphView graph={chain} selected={event.id} onSelect={onSelectKey} accent={LIFE_COLOR[item.life]} label={`Recorded causes and consequences of ${event.title}`} />
              </section>
            )}
          </>
        )}
      </div>
    </article>
  );
});
