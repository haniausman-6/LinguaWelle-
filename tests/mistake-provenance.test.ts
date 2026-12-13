import assert from 'node:assert/strict';
import test from 'node:test';
import type { CEFRLevel, LearningActivitySource } from '../src/types.ts';

const values = new Map<string, string>();
Object.defineProperty(globalThis, 'window', { value: new EventTarget(), configurable: true });
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => values.set(key, value),
}, configurable: true });
const { mistakeStorage } = await import('../src/services/mistakeStorage.ts');

function reset() {
  values.set('deutsch_tracked_mistakes_v2', '[]');
  values.set('deutsch_learning_weaknesses_v2', '[]');
  values.set('unrelated-user-data', 'preserve');
}

const base = { activityType: 'grammatik' as LearningActivitySource, level: 'B1' as CEFRLevel, concept: 'Adjektivdeklination', explanationEnglish: 'The adjective ending must match the article and case.' };

test('recurring adjective mistakes keep each wrong answer paired with its own correction', () => {
  reset();
  const first = mistakeStorage.recordMistake({ ...base, userMistake: 'zuverlässigen', correction: 'zuverlässige', sourceContext: 'eine ___ Lösung' });
  const second = mistakeStorage.recordMistake({ ...base, userMistake: 'zuverlässige', correction: 'zuverlässigen', sourceContext: 'mit einem ___ Kollegen' });
  assert.equal(second.id, first.id);
  assert.equal(second.timesIncorrect, 2);
  assert.equal(second.userMistake, 'zuverlässige');
  assert.equal(second.correction, 'zuverlässigen');
  assert.equal(second.sourceContext, 'mit einem ___ Kollegen');
  assert.equal(second.concept, 'Adjektivdeklination');
  const examples = mistakeStorage.getAllWeaknesses().flatMap(weakness => weakness.examplesFromUser);
  assert.ok(examples.some(example => example.userMistake === 'zuverlässigen' && example.correction === 'zuverlässige' && example.context === 'eine ___ Lösung'));
  assert.ok(examples.some(example => example.userMistake === 'zuverlässige' && example.correction === 'zuverlässigen' && example.context === 'mit einem ___ Kollegen'));
});

test('different grammar topics are never merged merely because their answer word matches', () => {
  reset();
  const first = mistakeStorage.recordMistake({ ...base, concept: 'Passiv mit Modalverben', userMistake: 'wird', correction: 'werden', sourceContext: 'Der Termin muss verschoben ___.' });
  const original = JSON.parse(values.get('deutsch_tracked_mistakes_v2')!)[0];
  const second = mistakeStorage.recordMistake({ ...base, concept: 'Präsens', userMistake: 'wirst', correction: 'werden', sourceContext: 'Wir ___ müde.' });
  assert.notEqual(second.id, first.id);
  assert.equal(mistakeStorage.getAllMistakes().length, 2);
  assert.deepEqual(mistakeStorage.getAllMistakes().find(mistake => mistake.id === first.id), original);
  assert.equal(values.get('unrelated-user-data'), 'preserve');
});

test('a newer example retains its own activity and never borrows an older sentence context', () => {
  reset();
  mistakeStorage.recordMistake({ ...base, userMistake: 'zuverlässigen', correction: 'zuverlässige', sourceContext: 'eine ___ Lösung' });
  const next = mistakeStorage.recordMistake({ ...base, activityType: 'schreiben', concept: ' Adjektivdeklination ', userMistake: 'gute', correction: 'guten', explanationEnglish: 'After einem, use -en.' });
  assert.equal(next.concept, 'Adjektivdeklination');
  assert.equal(next.activityType, 'schreiben');
  assert.equal(next.sourceContext, undefined);
  assert.equal(next.userMistake, 'gute');
  assert.equal(next.correction, 'guten');
  assert.equal(next.explanationEnglish, 'After einem, use -en.');
});
