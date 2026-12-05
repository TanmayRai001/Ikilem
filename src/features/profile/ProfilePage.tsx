import { useCallback, useMemo, useState } from 'react';
import { useLab } from '../../app/store';
import {
  ATTRIBUTES, EDUCATION_OPPORTUNITY, EXPECTATIONS, EXPOSURE, HOUSEHOLD_INCOME, HOUSEHOLD_STRUCTURE, INVOLVEMENT, SETTINGS,
  EVENT_FREQUENCY, SOCIAL_ENVIRONMENT, SUPPORT, VALUES, checkReplay, createRecord, createSeed, fictionalName,
  type AttributeKey, type SavedSimulation,
} from '../../simulation';
import { AttributeSlider } from './AttributeSlider';
import { ChoiceGroup } from './ChoiceGroup';
import { ProfileReading } from './ProfileReading';
import { SeedField } from '../../ui/SeedField';
import { Toggle } from '../../ui/Toggle';
import { Button } from '../../ui/Button';
import { Reveal } from '../../ui/Reveal';
import { imageById } from '../../config/images';
import styles from './profile.module.css';

function Section({ index, title, note, children }: { index: string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className={styles.section}>
      <Reveal as="header" className={styles.sectionHead}>
        <span className={styles.sectionIndex}>{index} —</span>
        <h2 className={styles.sectionTitle}>{title}</h2>
        {note && <p className={styles.sectionNote}>{note}</p>}
      </Reveal>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
}

const REPLAY_LABEL = { exact: 'Replays exactly', 'engine-changed': 'Saved with an older engine', diverged: 'No longer matches' } as const;

function SavedRow({ rec, onLoad, onDelete }: { rec: SavedSimulation; onLoad: () => void; onDelete: () => void }) {
  const [check, setCheck] = useState<string | null>(null);
  return (
    <li className={styles.savedRow}>
      <div>
        <p className={styles.savedName}>{rec.name}</p>
        <p className={styles.savedMeta}>
          {rec.profile.name} · seed {rec.settings.masterSeed} · age {rec.progressAge} · {new Date(rec.savedAt).toLocaleDateString()}
        </p>
        {check && <p className={styles.savedMeta}>{check}</p>}
      </div>
      <div className={styles.savedActions}>
        <button type="button" className="caps hairline-link" onClick={onLoad}>Open</button>
        <button type="button" className="caps hairline-link" onClick={() => setCheck(REPLAY_LABEL[checkReplay(rec).status])}>Verify</button>
        <button type="button" className="caps hairline-link" onClick={onDelete}>Delete</button>
      </div>
    </li>
  );
}

export default function ProfilePage() {
  const { state, dispatch } = useLab();
  const { profile, settings } = state;
  const setAttr = useCallback((key: AttributeKey, value: number) => dispatch({ type: 'attribute', key, value }), [dispatch]);
  const started = state.progressAge > 0;
  const luck = useMemo(() => ATTRIBUTES.find((a) => a.key === 'luck')!, []);
  const group = (g: string) => ATTRIBUTES.filter((a) => a.group === g && a.key !== 'luck');

  const save = () => {
    const name = `${profile.name || 'Unnamed'} — ${settings.masterSeed}`;
    dispatch({ type: 'save', record: createRecord(name, profile, settings, state.decisions, state.progressAge) });
  };

  return (
    <main className={`${styles.page} page-enter`}>
      <header className={styles.top}>
        <a href="#home" className="caps hairline-link">← Index</a>
        <span className="caps" style={{ color: 'var(--ivory-3)' }}>Character creation</span>
      </header>

      <div className={styles.intro}>
        <div className={styles.introText}>
          <p className={`caps ${styles.kicker}`}>
            <span>01 — At birth</span>
            <span className={styles.kickerRule} />
            <span>A parallel study</span>
          </p>
          <h1 className={`display ${styles.title}`}>
            One person,
            <em>two lives.</em>
          </h1>
          <p className={styles.lede}>
            Describe a fictional child at the moment they are born: where, into what family, with which tendencies. Both lives
            begin from exactly this person and run year by year to the age of 80. Only decisions, and chance, will differ.
          </p>
        </div>
        <Reveal as="figure" kind="image" className={styles.introFigure}>
          <img src={imageById('solitude-summit').url} alt={imageById('solitude-summit').alt} />
          <figcaption className="caps">Fig. 01 — Before anything happens</figcaption>
        </Reveal>
      </div>

      <div className={styles.grid}>
        <div className={styles.form}>
          <Section index="02" title="Identity">
            <div className={styles.nameRow}>
              <label className={styles.choiceLabel} htmlFor="name">Name</label>
              <div className={styles.nameField}>
                <input id="name" value={profile.name} maxLength={40} onChange={(e) => dispatch({ type: 'profile', patch: { name: e.target.value } })} />
                <button type="button" className="caps hairline-link" onClick={() => dispatch({ type: 'profile', patch: { name: fictionalName(createSeed()) } })}>
                  Another name
                </button>
              </div>
            </div>
            <div className={styles.nameRow}>
              <label className={styles.choiceLabel} htmlFor="description">Description <span className={styles.optional}>optional</span></label>
              <textarea
                id="description"
                className={styles.textarea}
                rows={2}
                maxLength={240}
                placeholder="A few words about who this person might become."
                value={profile.description}
                onChange={(e) => dispatch({ type: 'profile', patch: { description: e.target.value } })}
              />
            </div>
            <div className={styles.fieldPair}>
              <div className={styles.nameRow}>
                <label className={styles.choiceLabel} htmlFor="birthYear">Year of birth</label>
                <div className={styles.nameField}>
                  <input
                    id="birthYear"
                    type="number"
                    min={1940}
                    max={2030}
                    value={profile.birthYear}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isFinite(v)) dispatch({ type: 'profile', patch: { birthYear: Math.max(1940, Math.min(2030, Math.round(v))) } });
                    }}
                  />
                </div>
              </div>
              <div className={styles.nameRow}>
                <label className={styles.choiceLabel} htmlFor="place">Place of birth</label>
                <div className={styles.nameField}>
                  <input id="place" value={profile.place} maxLength={40} placeholder="Anywhere" onChange={(e) => dispatch({ type: 'profile', patch: { place: e.target.value } })} />
                </div>
              </div>
            </div>
            <ChoiceGroup label="Setting" options={SETTINGS} value={profile.setting} onChange={(setting) => dispatch({ type: 'profile', patch: { setting } })} />
          </Section>

          <Section index="03" title="Household" note="The family they are born into. Its fortunes can rise or fall during childhood.">
            <ChoiceGroup label="Household income" options={HOUSEHOLD_INCOME} value={profile.household.income} onChange={(income) => dispatch({ type: 'household', patch: { income } })} />
            <ChoiceGroup label="Raised by" options={HOUSEHOLD_STRUCTURE} value={profile.household.structure} onChange={(structure) => dispatch({ type: 'household', patch: { structure } })} />
          </Section>

          <Section index="04" title="Childhood environment" note="The world around them while they grow up.">
            <ChoiceGroup label="Emotional support" options={SUPPORT} value={profile.childhood.support} onChange={(support) => dispatch({ type: 'childhood', patch: { support } })} />
            <ChoiceGroup label="Parental involvement" options={INVOLVEMENT} value={profile.childhood.involvement} onChange={(involvement) => dispatch({ type: 'childhood', patch: { involvement } })} />
            <ChoiceGroup label="Family expectations" options={EXPECTATIONS} value={profile.childhood.expectations} onChange={(expectations) => dispatch({ type: 'childhood', patch: { expectations } })} />
            <ChoiceGroup label="Educational opportunities" options={EDUCATION_OPPORTUNITY} value={profile.childhood.education} onChange={(education) => dispatch({ type: 'childhood', patch: { education } })} />
            <ChoiceGroup label="Social environment" options={SOCIAL_ENVIRONMENT} value={profile.childhood.social} onChange={(social) => dispatch({ type: 'childhood', patch: { social } })} />
            <ChoiceGroup label="Exposure to the wider world" options={EXPOSURE} value={profile.childhood.exposure} onChange={(exposure) => dispatch({ type: 'childhood', patch: { exposure } })} />
          </Section>

          <Section index="05" title="Disposition" note="Predispositions, not destiny. 50 is the population median; childhood and later life will reshape all of them.">
            <div className={styles.attrGrid}>
              {group('disposition').map((a) => <AttributeSlider key={a.key} meta={a} value={profile.attributes[a.key]} onChange={setAttr} />)}
            </div>
          </Section>

          <Section index="06" title="Drives and attachments" note="What will pull them forward, and what will hold them in place.">
            <div className={styles.attrGrid}>
              {group('drives').map((a) => <AttributeSlider key={a.key} meta={a} value={profile.attributes[a.key]} onChange={setAttr} />)}
            </div>
          </Section>

          <Section index="07" title="Appetite and fortune" note="Luck nudges probabilities by up to a quarter. It never guarantees anything.">
            <div className={styles.attrGrid}>
              {group('appetite').map((a) => <AttributeSlider key={a.key} meta={a} value={profile.attributes[a.key]} onChange={setAttr} />)}
              <div className={profile.luck === 'random' ? styles.dimmed : undefined}>
                <AttributeSlider meta={luck} value={profile.attributes.luck} onChange={setAttr} />
              </div>
            </div>
            <Toggle
              checked={profile.luck === 'random'}
              onChange={(on) => dispatch({ type: 'profile', patch: { luck: on ? 'random' : 'set' } })}
              label={profile.luck === 'random' ? 'Luck drawn at random from the seed' : 'Luck set by hand'}
            />
          </Section>

          <Section index="08" title="Raised to value" note="What their family teaches them matters most. It shapes how they choose, and it can change.">
            <ChoiceGroup label="Core value" options={VALUES} value={profile.value} onChange={(value) => dispatch({ type: 'profile', patch: { value } })} variant="tiles" />
          </Section>

          <Section index="09" title="Seed and saved simulations">
            <div className={styles.params}>
              <div>
                <p className={styles.choiceLabel}>Master seed</p>
                <SeedField seed={settings.masterSeed} onChange={(masterSeed) => dispatch({ type: 'settings', patch: { masterSeed } })} onReroll={() => dispatch({ type: 'newSeed' })} />
                <p className={styles.choiceDesc}>
                  One seed drives both lives through separate streams. The same character, seed and decisions always reproduce the same two lives.
                  Event library v{settings.libraryVersion}.
                </p>
              </div>
              <ChoiceGroup label="Event frequency" options={EVENT_FREQUENCY} value={settings.eventFrequency ?? 'balanced'} onChange={(eventFrequency) => dispatch({ type: 'settings', patch: { eventFrequency } })} />
              <div>
                <p className={styles.choiceLabel}>Seed controls</p>
                <div className={styles.savedActions}>
                  <button type="button" className="caps hairline-link" onClick={() => dispatch({ type: 'newSeed' })} title="Same character, new seed">Another possibility</button>
                  <button type="button" className="caps hairline-link" onClick={() => dispatch({ type: 'newSimulation' })} title="New character, new seed">New simulation</button>
                </div>
                <p className={styles.choiceDesc}>Another possibility keeps this character and rolls a new seed. New simulation starts over with a new character. Replay lives on the timeline: it rewinds to birth with the same seed and decisions.</p>
              </div>
              <div>
                <p className={styles.choiceLabel}>Save</p>
                <button type="button" className="caps hairline-link" onClick={save}>Save this simulation</button>
                <p className={styles.choiceDesc}>Stores the character, seed, decisions and progress in this browser, with a fingerprint to verify exact replay.</p>
              </div>
              {state.saved.length > 0 && (
                <ul className={styles.savedList}>
                  {state.saved.map((rec) => (
                    <SavedRow
                      key={rec.id}
                      rec={rec}
                      onLoad={() => {
                        dispatch({ type: 'load', record: rec });
                        location.hash = '#simulation';
                      }}
                      onDelete={() => dispatch({ type: 'deleteSaved', id: rec.id })}
                    />
                  ))}
                </ul>
              )}
            </div>
          </Section>
        </div>

        <aside className={styles.aside}>
          <div className={styles.sticky}>
            <ProfileReading profile={profile} />
            <div className={styles.cta}>
              <Button primary arrow href="#simulation">{started ? `Return to age ${state.progressAge}` : 'Begin at birth'}</Button>
              {started && (
                <button type="button" className="caps hairline-link" onClick={() => dispatch({ type: 'restart' })}>
                  Start both lives again from birth
                </button>
              )}
              <p className={styles.disclaimer}>A fictional character. Outcomes are possibilities, not predictions.</p>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
