import { describe, expect, it } from 'vitest';
import { createRecord, DEFAULT_PROFILE, DEFAULT_SETTINGS, LIBRARY_VERSION } from '../../simulation';
import { isCharacterLocked, reducer, restoredSettings, type LabState } from '../store';

const fresh = (): LabState => ({ profile: DEFAULT_PROFILE, settings: DEFAULT_SETTINGS, decisions: { A: {}, B: {} }, progressAge: 0, saved: [], speed: 'normal' });
const edits = [
  { type: 'profile', patch: { name: 'Someone Else' } },
  { type: 'attribute', key: 'confidence', value: 5 },
  { type: 'household', patch: { income: 'affluent' } },
  { type: 'childhood', patch: { support: 'low' } },
] as const;

describe('locking the character (M3)', () => {
  it('lets the character be edited at birth', () => {
    const next = edits.reduce<LabState>((s, a) => reducer(s, a), fresh());
    expect(next.profile.name).toBe('Someone Else');
    expect(next.profile.attributes.confidence).toBe(5);
    expect(next.profile.household.income).toBe('affluent');
    expect(next.profile.childhood.support).toBe('low');
  });

  it('ignores every character edit once the lives have advanced', () => {
    const started = reducer(fresh(), { type: 'advance', to: 12 });
    expect(isCharacterLocked(started)).toBe(true);
    for (const edit of edits) expect(reducer(started, edit), edit.type).toBe(started);
  });

  it('keeps settings and content controls editable while locked', () => {
    const started = reducer(fresh(), { type: 'advance', to: 12 });
    expect(reducer(started, { type: 'settings', patch: { eventFrequency: 'quiet' } }).settings.eventFrequency).toBe('quiet');
    expect(reducer(started, { type: 'controls', patch: { disabledThemes: ['crime'] } }).settings.controls?.disabledThemes).toEqual(['crime']);
  });

  it('unlocks again when both lives restart from birth', () => {
    const started = reducer(fresh(), { type: 'advance', to: 12 });
    expect(isCharacterLocked(reducer(started, { type: 'restart' }))).toBe(false);
  });

  it('forking keeps the original, returns to birth with the same character and seed, and unlocks', () => {
    let s = reducer(fresh(), { type: 'decide', life: 'A', dilemmaId: 'school-ends@18', optionId: 'university' });
    s = reducer(s, { type: 'advance', to: 30 });
    const record = createRecord('Original', s.profile, s.settings, s.decisions, s.progressAge, new Date(0));
    const forked = reducer(s, { type: 'fork', record });

    expect(forked.saved).toEqual([record]);
    expect(forked.progressAge).toBe(0);
    expect(forked.decisions).toEqual({ A: {}, B: {} });
    expect(forked.settings.masterSeed).toBe(s.settings.masterSeed);
    expect(forked.profile).toBe(s.profile);
    expect(isCharacterLocked(forked)).toBe(false);
    expect(reducer(forked, { type: 'attribute', key: 'confidence', value: 5 }).profile.attributes.confidence).toBe(5);
    // The saved original still replays exactly, with the old character.
    expect(record.profile.attributes.confidence).toBe(DEFAULT_PROFILE.attributes.confidence);
  });
});

describe('revising a decision (M6)', () => {
  it('discards later decisions in that life only', () => {
    let s = fresh();
    for (const [life, id, option] of [['A', 'x@10', 'o1'], ['A', 'y@20', 'o2'], ['B', 'y@20', 'o3']] as const) s = reducer(s, { type: 'decide', life, dilemmaId: id, optionId: option });
    s = reducer(s, { type: 'revise', life: 'A', dilemmaId: 'x@10' });
    expect(s.decisions.A).toEqual({});
    expect(s.decisions.B).toEqual({ 'y@20': 'o3' });
  });
});

describe('restoring the working simulation after an update', () => {
  const settings = { ...DEFAULT_SETTINGS, libraryVersion: 4 };

  it('keeps the event library of lives already under way', () => {
    expect(restoredSettings({ settings, progressAge: 40 }).libraryVersion).toBe(4);
    // Rewound to birth for a replay: the decisions show it has been lived.
    expect(restoredSettings({ settings, progressAge: 0, decisions: { A: { 'school-ends@18': 'work' }, B: {} } }).libraryVersion).toBe(4);
  });

  it('moves an untouched simulation, or one with no recorded version, to the current library', () => {
    expect(restoredSettings({ settings, progressAge: 0, decisions: { A: {}, B: {} } }).libraryVersion).toBe(LIBRARY_VERSION);
    expect(restoredSettings({ progressAge: 40 }).libraryVersion).toBe(LIBRARY_VERSION);
  });
});
