import assert from 'node:assert/strict';
import test from 'node:test';

const values = new Map<string, string>();
const oldAttempt = {
  id: 'grammar-existing-example', activityType: 'grammatik', level: 'B1',
  skillOrConcept: 'Genitiv', questionSnippet: 'Das ist das Haus meines Bruders.',
  timesAttempted: 2, timesCorrect: 1, timesIncorrect: 1, consecutiveCorrect: 0,
  masteryStatus: 'needs_review', difficultySublevel: 1,
  lastAttemptedAt: new Date(Date.now() - 10 * 86400000).toISOString(),
};
values.set('antigravity_exercise_progress_records_v1', JSON.stringify([oldAttempt]));
values.set('user-unrelated-data', 'keep-this');
const storage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => { values.set(key, value); },
  removeItem: (key: string) => { values.delete(key); },
  clear: () => values.clear(),
};
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
Object.defineProperty(globalThis, 'window', { value: new EventTarget(), configurable: true });

const { achievementService } = await import('../src/services/achievementService.ts');

// Regression: seeding past records used to add today and claim a new study streak.
test('opening a journal with older records does not invent activity today', () => {
  assert.equal(achievementService.calculateStreak().currentStreak, 0);
  const dates = JSON.parse(values.get('deutsch_activity_dates_v1') || '[]');
  assert.equal(dates.length, 1);
  assert.equal(values.get('antigravity_exercise_progress_records_v1'), JSON.stringify([oldAttempt]));
});

// Regression: recordSpeakingSession and recordActivity both incremented this count.
test('one completed speaking session increments the counter once', () => {
  achievementService.recordSpeakingSession();
  assert.equal(values.get('deutsch_speaking_sessions_count_v1'), '1');
  assert.equal(achievementService.calculateStreak().currentStreak, 1);
  assert.equal(values.get('user-unrelated-data'), 'keep-this');
});

const { mistakeStorage } = await import('../src/services/mistakeStorage.ts');
const { REVISION_EXAMPLES } = await import('../src/data/revisionExamples.ts');

test('a fresh learner has no automatically invented mistakes or weaknesses', () => {
  assert.deepEqual(mistakeStorage.getAllMistakes(), []);
  assert.deepEqual(mistakeStorage.getUnmasteredMistakes(), []);
  assert.deepEqual(mistakeStorage.getAllWeaknesses(), []);
  assert.equal(mistakeStorage.getExampleMistakes().length, 3);
});

test('legacy examples stay stored while only genuine mistakes contribute to progress', () => {
  const sample = { ...REVISION_EXAMPLES[0], timestamp: '2026-12-01T12:00:00.000Z' };
  const genuine = { ...sample, id: 'mstk-existing-real', timesIncorrect: 1, userMistake: 'Wir fahren mit der Zug.', timestamp: '2026-12-02T12:00:00.000Z' };
  values.set('deutsch_tracked_mistakes_v2', JSON.stringify([sample, genuine]));
  const original = values.get('deutsch_tracked_mistakes_v2');
  assert.equal(mistakeStorage.getAllMistakes().length, 2);
  assert.equal(mistakeStorage.getUnmasteredMistakes().length, 1);
  assert.equal(mistakeStorage.getStats().total, 1);
  assert.equal(values.get('deutsch_tracked_mistakes_v2'), original);
});

test('a real first mistake never inherits the fake mistake count of a teaching example', () => {
  const sample = { ...REVISION_EXAMPLES[0], timestamp: '2026-12-01T12:00:00.000Z' };
  values.set('deutsch_tracked_mistakes_v2', JSON.stringify([sample]));
  const recorded = mistakeStorage.recordMistake(sample);
  assert.notEqual(recorded.id, sample.id);
  assert.equal(recorded.timesIncorrect, 1);
  assert.equal(recorded.weaknessStatus, 'accidental');
  const raw = mistakeStorage.getAllMistakes();
  assert.deepEqual(raw.find(mistake => mistake.id === sample.id), sample);
  assert.equal(mistakeStorage.getLearnerMistakes().length, 1);
  assert.equal(values.get('user-unrelated-data'), 'keep-this');
});

const { getLearningSnapshot } = await import('../src/services/learningProgressService.ts');

test('unassessed skills remain unscored while actual attempts supply accuracy', () => {
  const snapshot = getLearningSnapshot('B1');
  assert.equal(snapshot.skillStats.find(skill => skill.id === 'grammar')?.score, 50);
  assert.equal(snapshot.skillStats.find(skill => skill.id === 'writing')?.score, null);
  assert.equal(snapshot.skillStats.find(skill => skill.id === 'speaking')?.score, null);
  assert.equal(snapshot.skillStats.find(skill => skill.id === 'reading')?.score, null);
});

test('progress includes real level-test and writing scores only for the selected level', () => {
  values.set('linguawelle_level_test_history_v1', JSON.stringify([
    { id: 'test-b1', level: 'B1', completedAt: '2026-12-12T12:00:00.000Z', correct: 4, total: 5, percentage: 80 },
    { id: 'test-b2', level: 'B2', completedAt: '2026-12-12T12:00:00.000Z', correct: 1, total: 5, percentage: 20 },
    { id: 'damaged', level: 'B1', completedAt: '2026-12-12T12:00:00.000Z', total: 5, percentage: 'NaN' },
  ]));
  values.set('linguawelle_writing_reviews_v1', JSON.stringify([
    { id: 'writing-b1', level: 'B1', title: 'Eine E-Mail', completedAt: '2026-12-12T12:00:00.000Z', score: { totalScore: 8, maxScore: 10 } },
  ]));
  const snapshot = getLearningSnapshot('B1');
  assert.equal(snapshot.levelTests.length, 1);
  assert.equal(snapshot.levelTests[0].percentage, 80);
  assert.equal(snapshot.skillStats.find(skill => skill.id === 'writing')?.score, 80);
  assert.equal(snapshot.skillStats.find(skill => skill.id === 'writing')?.count, 1);
});

test('saved daily writing awaiting feedback is visible without inventing a score', () => {
  values.set('linguawelle_writing_reviews_v1', '[]');
  const pending = {
    id: 'daily-pending-writing', date: '2026-12-13', level: 'B1', finished: true,
    questions: [], cards: [], answers: {}, vocab: {}, writingSkipped: true,
    text: 'Liebe Frau Weber, leider kann ich morgen nicht am Deutschkurs teilnehmen.',
    writing: { title: 'A change of plans', instructions: 'Write an email.', points: ['Explain why.'], words: '100–120 words' },
  };
  values.set('linguawelle_daily_v1_B1', JSON.stringify([pending]));
  const snapshot = getLearningSnapshot('B1');
  const writing = snapshot.skillStats.find(skill => skill.id === 'writing');
  assert.equal(snapshot.pendingWritingDrafts, 1);
  assert.equal(writing?.pendingCount, 1);
  assert.equal(writing?.score, null);
  assert.equal(writing?.count, 0);
  assert.equal(writing?.activity, 'daily-adaptive');
  assert.equal(getLearningSnapshot('A2').pendingWritingDrafts, 0);
  values.set('linguawelle_daily_v1_B1', JSON.stringify([{ ...pending, text: '  ' }]));
  assert.equal(getLearningSnapshot('B1').pendingWritingDrafts, 0);
});
