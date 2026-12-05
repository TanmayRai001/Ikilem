import { forwardRef, useMemo } from 'react';
import {
  consequencesOf, decisionContext, followOns, recordAtOrBefore,
  type Attributes, type LifeId, type SimulationResult,
} from '../../simulation';
import { categoryColor, categoryLabel, ORIGIN_EXPLAINED, ORIGIN_LABEL } from './categories';
import { DecisionChooser } from './DecisionChooser';
import { Attribution, ConsequenceList, FollowOnList, SameAgeCompare } from './DetailSections';
import type { StoryItem } from './story';
import styles from './explorer.module.css';

interface Props {
  item: StoryItem;
  result: SimulationResult;
  story: StoryItem[];
  startTraits: Attributes;
  onSelectKey: (key: string) => void;
  onDecide: (life: LifeId, dilemmaId: string, optionId: string) => void;
  onRevise: (life: LifeId, dilemmaId: string) => void;
}

/**
 * The main reading surface: photograph and comparison on the left, the
 * account of the event on the right. Everything is derived from the result.
 */
export const EventDetailPanel = forwardRef<HTMLElement, Props>(function EventDetailPanel(
  { item, result, story, startTraits, onSelectKey, onDecide, onRevise },
  ref,
) {
  const life = result[item.life];
  const event = item.event;
  const consequences = useMemo(() => (event ? consequencesOf(life, event) : null), [life, event]);
  const next = useMemo(() => (event ? followOns(life, event) : []), [life, event]);
  const decision = useMemo(() => (event ? decisionContext(result, item.life, event) : null), [result, item.life, event]);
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
          </>
        )}
      </div>
    </article>
  );
});
