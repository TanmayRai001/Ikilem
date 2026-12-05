import type { Attributes, Consequences, EventFactor, LifeEvent, LifeId, YearRecord } from '../../simulation';
import { ATTRIBUTES, LENSES, compareAt, healthLabel, placeLabel } from '../../simulation';
const SHIFT_WORDS: Partial<Record<keyof Attributes, [string, string]>> = {
  confidence: ['more confident', 'less confident'],
  steadiness: ['more resilient', 'more fragile'],
  ambition: ['more ambitious', 'less driven'],
  empathy: ['more empathetic', 'more guarded'],
  impulsiveness: ['more impulsive', 'more deliberate'],
  thrift: ['more careful with money', 'looser with money'],
  attachment: ['closer to family', 'more distant from family'],
  approval: ['more approval-seeking', 'more self-directed'],
  risk: ['bolder', 'more cautious'],
  curiosity: ['more curious', 'more settled'],
  independence: ['more independent', 'more reliant on others'],
  discipline: ['more disciplined', 'less disciplined'],
  social: ['more outgoing', 'more withdrawn'],
};

/** The two or three ways their character has shifted most since the start. */
function characterShift(start: Attributes, now: Attributes): string {
  const moved = ATTRIBUTES.map((a) => a.key)
    .filter((k) => SHIFT_WORDS[k])
    .map((k) => ({ k, d: now[k] - start[k] }))
    .filter((x) => Math.abs(x.d) >= 6)
    .sort((x, y) => Math.abs(y.d) - Math.abs(x.d))
    .slice(0, 2)
    .map(({ k, d }) => SHIFT_WORDS[k]![d > 0 ? 0 : 1]);
  return moved.length ? moved.join(', ').replace(/^./, (c) => c.toUpperCase()) : 'Much as they were';
}
import styles from './explorer.module.css';

const GLYPH: Record<EventFactor['kind'], string> = {
  decision: '◆',
  history: '○',
  world: '◎',
  luck: '✦',
  disposition: '◐',
  circumstance: '▪',
};

function FactorValue({ factors, empty, onRef }: { factors: EventFactor[]; empty: string; onRef: (id: string) => void }) {
  if (!factors.length) return <span className={styles.none}>{empty}</span>;
  return (
    <ul>
      {factors.map((f) => (
        <li key={f.label}>
          <span className={styles.glyph} data-kind={f.kind} aria-hidden="true">{GLYPH[f.kind]}</span>
          {f.ref ? (
            <button type="button" className="hairline-link" onClick={() => onRef(f.ref!)}>{f.label}</button>
          ) : (
            f.label
          )}
        </li>
      ))}
    </ul>
  );
}

/** Why it happened: earlier decisions, chance, the world, disposition, circumstance. */
export function Attribution({ event, onRef }: { event: LifeEvent; onRef: (id: string) => void }) {
  const f = event.factors ?? [];
  const of = (...kinds: EventFactor['kind'][]) => f.filter((x) => kinds.includes(x.kind));
  const luck = of('luck');
  const rows: [string, EventFactor[], string][] = [
    ['Earlier decision', of('decision'), 'None directly linked'],
    ['Chance & luck', luck, event.kind === 'decision' ? 'A choice, not chance' : 'Little or none'],
    ['Outside conditions', of('world'), 'Nothing notable'],
  ];
  if (of('history').length) rows.push(['What came before', of('history'), '']);
  if (of('disposition').length) rows.push(['Their disposition', of('disposition'), '']);
  if (of('circumstance').length) rows.push(['Circumstances', of('circumstance'), '']);
  return (
    <dl className={styles.attribution}>
      {rows.map(([label, factors, empty]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd><FactorValue factors={factors} empty={empty} onRef={onRef} /></dd>
        </div>
      ))}
    </dl>
  );
}

export function ConsequenceList({ data }: { data: Consequences | null }) {
  if (!data || (!data.changes.length && !data.transitions.length)) return <p className={styles.none}>No measurable change over that year.</p>;
  return (
    <div className={styles.consequences}>
      {data.transitions.length > 0 && (
        <ul className={styles.transitions}>
          {data.transitions.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
      <dl>
        {data.changes.map((c) => (
          <div key={c.label} data-good={c.good === null ? undefined : String(c.good)}>
            <dt>{c.label}</dt>
            <dd>
              <span aria-hidden="true">{c.delta > 0 ? '↑' : '↓'}</span> {c.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function FollowOnList({ events, life, onSelect }: { events: LifeEvent[]; life: LifeId; onSelect: (id: string) => void }) {
  if (!events.length) return <p className={styles.none}>Nothing traceable followed from it yet.</p>;
  return (
    <ol className={styles.followOns}>
      {events.map((e) => (
        <li key={e.id}>
          <button type="button" onClick={() => onSelect(e.id)}>
            <span className={styles.foAge}>{e.age}</span>
            <span className={styles.foTitle}>{e.title}</span>
            <span className={styles.foLife} data-life={life}>Life {life}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/** Both lives at the same age, so the reader can compare like with like. */
export function SameAgeCompare({ age, a, b, start }: { age: number; a?: YearRecord; b?: YearRecord; start: Attributes }) {
  if (!a && !b) {
    return (
      <div className={styles.sameAge}>
        <p className={styles.sectionLabel}>At {age}, side by side</p>
        <p className={styles.none}>Nothing has happened yet. Both lives begin as the same person, in the same place.</p>
      </div>
    );
  }
  const rows = [
    ...compareAt(a, b),
    ...([
      ['Place', (r: YearRecord) => placeLabel(r.state)],
      ['Health', (r: YearRecord) => healthLabel(r.state.health)],
      ['Has become', (r: YearRecord) => characterShift(start, r.state.traits)],
    ] as const).map(([label, f]) => ({ label, a: a ? f(a) : '—', b: b ? f(b) : '—' })),
  ];
  return (
    <div className={styles.sameAge}>
      <p className={styles.sectionLabel}>At {age}, side by side</p>
      <table>
        <thead>
          <tr>
            <th />
            <th><span className={styles.lifeTag} data-life="A"><i />Life A</span></th>
            <th><span className={styles.lifeTag} data-life="B"><i />Life B</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, a: va, b: vb }) => (
            <tr key={label} data-differs={va !== vb || undefined}>
              <th scope="row">{label}</th>
              <td>{va}</td>
              <td>{vb}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {a && b && (
        <div className={styles.lenses} aria-label="Each area of life, measured on its own scale">
          {LENSES.map((l) => (
            <div key={l.key} className={styles.lens}>
              <span className={styles.lensLabel}>{l.label}</span>
              <span className={styles.lensBars}>
                <i data-life="A" style={{ width: `${Math.round(a.metrics[l.key])}%` }} title={`Life A ${Math.round(a.metrics[l.key])}`} />
                <i data-life="B" style={{ width: `${Math.round(b.metrics[l.key])}%` }} title={`Life B ${Math.round(b.metrics[l.key])}`} />
              </span>
            </div>
          ))}
          <p className={styles.lensNote}>Each area on its own scale. There is no overall score.</p>
        </div>
      )}
    </div>
  );
}
