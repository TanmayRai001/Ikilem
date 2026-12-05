import { useMemo, type ReactNode } from 'react';
import { useLab } from '../../app/store';
import { END_AGE, money, retrospective, simulatePair, type LifeEvent, type LifeId, type Retrospective } from '../../simulation';
import { imageById } from '../../config/images';
import { Reveal } from '../../ui/Reveal';
import styles from './retrospective.module.css';

const LIVES: LifeId[] = ['A', 'B'];

type Retros = Record<LifeId, Retrospective | null>;

function Pair({ retros, index, title, note, render }: { retros: Retros; index: string; title: string; note?: string; render: (r: Retrospective, life: LifeId) => ReactNode }) {
  return (
    <section className={styles.section}>
      <Reveal as="header" className={styles.sectionHead}>
        <span className={styles.index}>{index} —</span>
        <h2>{title}</h2>
        {note && <p>{note}</p>}
      </Reveal>
      <div className={styles.columns}>
        {LIVES.map((l) => (
          <div key={l} className={styles.column} data-life={l}>
            <p className={styles.lifeTag}><i />Life {l}</p>
            {retros[l] ? render(retros[l]!, l) : <p className={styles.none}>—</p>}
          </div>
        ))}
      </div>
    </section>
  );
}

function EventList({ events, empty }: { events: LifeEvent[]; empty: string }) {
  if (!events.length) return <p className={styles.none}>{empty}</p>;
  return (
    <ol className={styles.events}>
      {events.map((e) => (
        <li key={e.id} data-tone={e.tone}>
          <span className={styles.age}>{e.age}</span>
          <span>
            <strong>{e.title}</strong>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Journey({ data }: { data: { age: number; netWorth: number }[] }) {
  if (data.length < 2) return null;
  const W = 320;
  const H = 90;
  const lo = Math.min(0, ...data.map((d) => d.netWorth));
  const hi = Math.max(1, ...data.map((d) => d.netWorth));
  const x = (a: number) => (a / END_AGE) * W;
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;
  const path = data.map((d, i) => `${i ? 'L' : 'M'}${x(d.age).toFixed(1)},${y(d.netWorth).toFixed(1)}`).join('');
  return (
    <figure className={styles.journey}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <line x1={0} x2={W} y1={y(0)} y2={y(0)} className={styles.zero} />
        <path d={path} />
      </svg>
      <figcaption>
        <span>Peak {money(hi)}</span>
        <span>At {data.at(-1)!.age}: {money(data.at(-1)!.netWorth)}</span>
      </figcaption>
    </figure>
  );
}

export default function RetrospectivePage() {
  const { state, dispatch } = useLab();
  const { profile, settings, decisions, progressAge } = state;
  const result = useMemo(() => simulatePair(profile, settings, decisions, progressAge), [profile, settings, decisions, progressAge]);
  const retros = useMemo<Retros>(() => ({ A: retrospective(result.A, profile.attributes), B: retrospective(result.B, profile.attributes) }), [result, profile.attributes]);
  const img = imageById('solitude-sea');

  return (
    <main className={`${styles.page} page-enter`}>
      <header className={styles.top}>
        <a href="#simulation" className="caps hairline-link">← Timeline</a>
        <span className="caps">Retrospective</span>
      </header>

      <div className={styles.intro}>
        <div>
          <p className={`caps ${styles.kicker}`}>{profile.name} · {profile.birthYear}–{profile.birthYear + END_AGE} · seed {settings.masterSeed}</p>
          <h1 className={`display ${styles.title}`}>
            Two lives,
            <em>at eighty.</em>
          </h1>
          <p className={styles.lede}>
            The same child, the same family, the same start. What follows is an account of each life, side by side. It is not a
            verdict: no life here is scored, ranked or declared the better one.
          </p>
        </div>
        <Reveal as="figure" kind="image" className={styles.figure}>
          <img src={img.url} alt={img.alt} />
        </Reveal>
      </div>

      {!result.complete ? (
        <div className={styles.notYet}>
          <p>Both lives have reached age {result.age}. The retrospective opens once both reach {END_AGE}.</p>
          {result.pending.length ? (
            <a href="#simulation" className="caps hairline-link">A decision is waiting on the timeline →</a>
          ) : (
            <button type="button" className="caps hairline-link" onClick={() => dispatch({ type: 'advance', to: END_AGE })}>
              Continue both lives to {END_AGE} (or the next decision)
            </button>
          )}
        </div>
      ) : (
        <>
          <Pair
            retros={retros}
            index="01"
            title="Final circumstances"
            render={(r) => (
              <dl className={styles.facts}>
                {[
                  ['Occupation', r.final.title],
                  ['Net worth', r.final.netWorth],
                  ['Relationships', r.final.relationship],
                  ['Living', r.final.place],
                  ['Wellbeing', r.final.wellbeing],
                  ['Health', r.final.health],
                  ['Values most', r.final.value],
                ].map(([k, v]) => (
                  <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                ))}
              </dl>
            )}
          />
          <Pair
            retros={retros}
            index="02"
            title="A life in chapters"
            note="The notable moments of each stage of life, in order."
            render={(r) => (
              <div className={styles.chapters}>
                {r.chapters.map((c) => (
                  <div key={c.stage} className={styles.chapter}>
                    <p className={styles.chapterHead}><span>{c.stage}</span><span>{c.from}–{c.to}</span></p>
                    <EventList events={c.events} empty="Quiet years." />
                  </div>
                ))}
              </div>
            )}
          />
          <Pair
            retros={retros}
            index="03"
            title="Career history"
            render={(r) => (
              <ol className={styles.spans}>
                {r.careerHistory.map((c) => (
                  <li key={`${c.from}-${c.title}`}><span className={styles.age}>{c.from === c.to ? c.from : `${c.from}–${c.to}`}</span>{c.title}</li>
                ))}
              </ol>
            )}
          />
          <Pair retros={retros} index="04" title="Relationships" render={(r) => (
            r.relationships.length ? (
              <ol className={styles.events}>
                {r.relationships.map((x) => <li key={`${x.age}-${x.title}`} data-tone={x.tone}><span className={styles.age}>{x.age}</span><strong>{x.title}</strong></li>)}
              </ol>
            ) : <p className={styles.none}>A life lived mostly without romantic partnership.</p>
          )} />
          <Pair retros={retros} index="05" title="Financial journey" render={(r) => <Journey data={r.financialJourney} />} />
          <Pair retros={retros} index="06" title="Major decisions" render={(r) => <EventList events={r.decisions} empty="No decisions recorded." />} />
          <Pair retros={retros} index="07" title="Most influential events" note="Weighted by how much followed from them." render={(r) => <EventList events={r.influential} empty="—" />} />
          <Pair retros={retros} index="08" title="Setbacks" render={(r) => <EventList events={r.setbacks} empty="No major setbacks." />} />
          <Pair retros={retros} index="09" title="Achievements" render={(r) => <EventList events={r.achievements} empty="Few public milestones." />} />
          <Pair
            retros={retros}
            index="10"
            title="Personal growth"
            note="How their character changed between birth and eighty."
            render={(r) => (
              <>
                {r.growth.length ? (
                  <ul className={styles.growth}>
                    {r.growth.map((g) => (
                      <li key={g.trait}>
                        <span>{g.trait}</span>
                        <span className={styles.age}>{g.from} → {g.to}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className={styles.none}>Much the same person they were born to be.</p>}
                {r.valueChanges.map((v) => <p key={v.age} className={styles.note}>At {v.age}, came to value {v.to.toLowerCase()} most.</p>)}
              </>
            )}
          />
          <Pair
            retros={retros}
            index="11"
            title="Unresolved"
            render={(r) => (r.unresolved.length ? <ul className={styles.unresolved}>{r.unresolved.map((u) => <li key={u}>{u}</li>)}</ul> : <p className={styles.none}>Nothing obviously left open.</p>)}
          />
        </>
      )}

      <p className={styles.footnote}>A fictional character. These are possibilities generated from master seed {settings.masterSeed}, not predictions.</p>
    </main>
  );
}
