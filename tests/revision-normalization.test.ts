import assert from 'node:assert/strict';
import test from 'node:test';
import type { TrackedMistake, UnderlyingLearningWeakness } from '../src/types.ts';

const values = new Map<string, string>();
const reads = new Map<string, number>();
Object.defineProperty(globalThis, 'window', { value: new EventTarget(), configurable: true });
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem(key: string) { reads.set(key, (reads.get(key) || 0) + 1); return values.get(key) ?? null; },
  setItem: (key: string, value: string) => values.set(key, value),
}, configurable: true });
const { mistakeStorage } = await import('../src/services/mistakeStorage.ts');

const mistake: TrackedMistake = {
  id: 'saved-real-error', activityType: 'grammatik', category: 'grammar', level: 'B1',
  concept: 'Konjunktiv II', userMistake: 'hatte', correction: 'hätte', explanationEnglish: 'An unreal condition uses hätte.',
  sourceContext: 'Wenn ich mehr Zeit ___, würde ich helfen.',
  timestamp: '2026-12-01T09:00:00.000Z', lastReviewedAt: '2026-12-02T09:00:00.000Z',
  timesIncorrect: 2, consecutiveCorrect: 8, masteryStatus: 'mastered', weaknessStatus: 'mastered',
  weaknessKey: 'case_akkusativ_vs_dativ', weaknessTitle: 'Accusative and dative objects',
};
function seed(record = mistake) {
  values.clear(); reads.clear();
  const weakness: UnderlyingLearningWeakness = {
    id: `weakness-${record.weaknessKey}-B1`, key: record.weaknessKey!, title: record.weaknessTitle!, level: 'B1',
    problemArea: 'akkusativ-vs-dativ', patternExplanationEnglish: 'Old label', goldenRuleEnglish: 'Old rule',
    status: 'mastered', timesEncountered: 2, consecutiveCorrect: 8, lastMistakeAt: record.timestamp,
    lastPracticedAt: record.lastReviewedAt, associatedMistakeIds: [record.id], examplesFromUser: [{ userMistake: record.userMistake, correction: record.correction, context: record.sourceContext, activityType: record.activityType, timestamp: record.timestamp }], drillPriority: 'completed',
  };
  values.set('deutsch_tracked_mistakes_v2', JSON.stringify([record]));
  values.set('deutsch_learning_weaknesses_v2', JSON.stringify([weakness]));
  return { mistakes: values.get('deutsch_tracked_mistakes_v2'), weaknesses: values.get('deutsch_learning_weaknesses_v2') };
}

test('legacy wrong diagnoses normalize for every consumer without rewriting originals or inheriting wrong mastery', () => {
  const before = seed();
  const normalized = mistakeStorage.getLearnerMistakes()[0];
  assert.equal(normalized.weaknessKey, 'grammar_konjunktiv_ii');
  assert.equal(normalized.sourceTopic, 'Konjunktiv II');
  assert.equal(normalized.diagnosisChanged, true);
  assert.equal(normalized.consecutiveCorrect, 0);
  assert.equal(normalized.masteryStatus, 'struggling');
  const groups = mistakeStorage.getAllWeaknesses();
  assert.deepEqual(groups.map(group => group.key), ['grammar_konjunktiv_ii']);
  assert.equal(groups[0].consecutiveCorrect, 0);
  assert.equal(values.get('deutsch_tracked_mistakes_v2'), before.mistakes);
  assert.equal(values.get('deutsch_learning_weaknesses_v2'), before.weaknesses);
});

test('new distinct drills credit only the corrected skill and repeated questions do not advance mastery', () => {
  const before = seed();
  assert.equal(mistakeStorage.recordWeaknessRevisionAttempt('case_akkusativ_vs_dativ', true, 'B1', 'unrelated'), null);
  assert.equal(mistakeStorage.recordRevisionAttempt(mistake.id, true, 'new-KII-1')?.consecutiveCorrect, 1);
  assert.equal(mistakeStorage.recordRevisionAttempt(mistake.id, true, 'new-KII-1')?.consecutiveCorrect, 1);
  assert.equal(mistakeStorage.recordRevisionAttempt(mistake.id, true, 'new-KII-2')?.consecutiveCorrect, 2);
  assert.equal(mistakeStorage.recordRevisionAttempt(mistake.id, true, 'new-KII-3')?.masteryStatus, 'mastered');
  assert.equal(mistakeStorage.getAllWeaknesses()[0].consecutiveCorrect, 3);
  assert.equal(values.get('deutsch_tracked_mistakes_v2'), before.mistakes);
  assert.equal(values.get('deutsch_learning_weaknesses_v2'), before.weaknesses);
});

test('a weakness-level drill is reflected in matching mistakes and a new real error resets its streak', () => {
  seed();
  assert.equal(mistakeStorage.recordWeaknessRevisionAttempt('grammar_konjunktiv_ii', true, 'B1', 'group-1')?.consecutiveCorrect, 1);
  assert.equal(mistakeStorage.getLearnerMistakes()[0].consecutiveCorrect, 1);
  assert.equal(mistakeStorage.recordWeaknessRevisionAttempt('grammar_konjunktiv_ii', true, 'B1', 'group-1')?.consecutiveCorrect, 1);
  mistakeStorage.recordMistake({ activityType: 'grammatik', level: 'B1', concept: 'Konjunktiv II', userMistake: 'war', correction: 'wäre', explanationEnglish: 'Use the unreal form.', sourceContext: 'Wenn ich zu Hause ___, könnte ich helfen.' });
  assert.equal(mistakeStorage.getLearnerMistakes()[0].consecutiveCorrect, 0);
  assert.equal(mistakeStorage.getAllWeaknesses()[0].consecutiveCorrect, 0);
});

test('equivalent renamed diagnoses preserve valid old progress', () => {
  const valid = { ...mistake, concept: 'Perfekt', userMistake: 'habe gefahren', correction: 'bin gefahren',
    explanationEnglish: 'Movement with fahren uses sein in the perfect.', weaknessKey: 'tenses_perfekt_auxiliary_selection', weaknessTitle: 'Perfect auxiliary choice' };
  const before = seed(valid);
  assert.equal(mistakeStorage.getLearnerMistakes()[0].diagnosisChanged, false);
  assert.equal(mistakeStorage.getLearnerMistakes()[0].consecutiveCorrect, 8);
  assert.equal(mistakeStorage.getAllWeaknesses()[0].consecutiveCorrect, 8);
  assert.equal(values.get('deutsch_tracked_mistakes_v2'), before.mistakes);
});

test('identical answer/correction stays uncredited unless exact saved first-attempt evidence repairs it', () => {
  const broken = { ...mistake, concept: 'Adjektivdeklination', userMistake: 'zuverlässige', correction: 'zuverlässige', sourceContext: 'Mit einem ___ Kollegen klappt es.', weaknessKey: 'adjective_endings_declension' };
  const before = seed(broken);
  assert.ok(mistakeStorage.getLearnerMistakes()[0].weaknessKey?.startsWith('general_'));
  assert.equal(mistakeStorage.getLearnerMistakes()[0].consecutiveCorrect, 0);
  assert.equal(mistakeStorage.recordRevisionAttempt(broken.id, true, 'unverified'), null);
  values.set('linguawelle_daily_v1_B1', JSON.stringify([{
    id: 'saved-daily', date: '2026-12-01', questions: [{ section: 'grammar', topic: 'Adjektivdeklination', prompt: broken.sourceContext,
      options: ['zuverlässige', 'zuverlässigen'], answer: 'zuverlässigen', explanation: 'After einem use -en.', example: 'Mit einem zuverlässigen Kollegen klappt es.', format: 'choice' }],
    cards: [], writing: { title: 'Email', instructions: 'Write an email.', points: ['Explain'], words: '100–120 words' },
    answers: { 0: { answer: 'zuverlässige', correct: false, retry: 'zuverlässigen', retryCorrect: true } }, vocab: {}, text: '', finished: true,
  }]));
  const repaired = mistakeStorage.getLearnerMistakes()[0];
  assert.equal(repaired.userMistake, 'zuverlässige');
  assert.equal(repaired.correction, 'zuverlässigen');
  assert.equal(repaired.weaknessKey, 'grammar_adjektivdeklination');
  assert.equal(repaired.consecutiveCorrect, 0);
  assert.equal(values.get('deutsch_tracked_mistakes_v2'), before.mistakes);
});

test('one normalization read parses each level history and the credit ledger once', () => {
  seed();
  values.set('deutsch_tracked_mistakes_v2', JSON.stringify(Array.from({ length: 30 }, (_, index) => ({ ...mistake, id: `real-${index}` }))));
  reads.clear();
  assert.equal(mistakeStorage.getLearnerMistakes().length, 30);
  assert.equal(reads.get('linguawelle_daily_v1_B1'), 1);
  assert.equal(reads.get('deutsch_revision_credit_v3'), 1);
  reads.clear();
  mistakeStorage.getAllWeaknesses();
  assert.equal(reads.get('linguawelle_daily_v1_B1'), 1);
  assert.equal(reads.get('deutsch_revision_credit_v3'), 1);
});
