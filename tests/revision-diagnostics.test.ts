import test from 'node:test';
import assert from 'node:assert/strict';
import { sameSavedAnswer, weaknessAnalysisService } from '../src/services/weaknessAnalysisService.ts';
import { questionKey, DAILY_TOPICS } from '../src/data/dailyPracticeBank.ts';
import { canCreditRevision, fetchTargetedRevisionExercise, revisionAnswerMatches } from '../src/services/revisionService.ts';
import type { CEFRLevel, TrackedMistake } from '../src/types.ts';

test('an explicit passive topic is not diagnosed as Perfekt or a contextual preposition', () => {
  const diagnosis = weaknessAnalysisService.diagnoseMistake({
    concept: 'Passiv',
    userMistake: 'werden',
    correction: 'wird',
    explanationEnglish: 'The process passive uses werden plus the past participle. A singular subject takes wird.',
    sourceContext: 'Der Kurs mit Amir ___ am Montag verschoben.',
    level: 'B1',
  });
  assert.equal(diagnosis.key, 'grammar_passiv');
  assert.equal(diagnosis.sourceTopic, 'Passiv');
});

test('Passiv mit Modalverben keeps its tested structure rather than diagnosing the word mit', () => {
  const diagnosis = weaknessAnalysisService.diagnoseMistake({
    concept: 'Passiv mit Modalverben',
    userMistake: 'wird',
    correction: 'werden',
    explanationEnglish: 'With a modal verb, the passive ends with past participle + werden: muss verschoben werden.',
    sourceContext: 'Der Termin mit Lena muss am Dienstag verschoben ___.',
    level: 'B1',
  });
  assert.equal(diagnosis.key, 'grammar_passiv_mit_modalverben');
  assert.equal(diagnosis.sourceTopic, 'Passiv mit Modalverben');
});

test('Konjunktiv II stays a mood error even when the context contains helfen', () => {
  const diagnosis = weaknessAnalysisService.diagnoseMistake({
    concept: 'Konjunktiv II',
    userMistake: 'hatte',
    correction: 'hätte',
    explanationEnglish: 'An unreal condition uses hätte. The result commonly uses würde plus the infinitive.',
    sourceContext: 'Wenn Nora mehr Zeit ___, würde Nora am Freitag helfen.',
    level: 'B1',
  });
  assert.equal(diagnosis.key, 'grammar_konjunktiv_ii');
  assert.equal(diagnosis.sourceTopic, 'Konjunktiv II');
});

test('preserved source-topic metadata takes priority over incidental wording', () => {
  const diagnosis = weaknessAnalysisService.diagnoseMistake({
    concept: 'Daily grammar practice',
    sourceTopic: 'Konjunktiv II',
    userMistake: 'Konnten',
    correction: 'Könnten',
    explanationEnglish: 'Könnten Sie …? is a polite request. The umlaut distinguishes könnten from the past tense konnten.',
    sourceContext: 'Mara asks politely: „___ Sie mir mit dieser Aufgabe helfen?“',
    level: 'B1',
  });
  assert.equal(diagnosis.key, 'grammar_konjunktiv_ii');
  assert.equal(diagnosis.sourceTopic, 'Konjunktiv II');
});

test('insufficient evidence receives a general label instead of an invented case diagnosis', () => {
  const diagnosis = weaknessAnalysisService.diagnoseMistake({
    concept: 'German practice',
    userMistake: 'alpha',
    correction: 'beta',
    explanationEnglish: 'Review this answer.',
    sourceContext: 'Ich spreche mit Lena und möchte ihr helfen.',
    category: 'grammar',
    level: 'B1',
  });
  assert.match(diagnosis.key, /^(general_|unknown|unclassified)/);
  assert.equal(diagnosis.sourceTopic, undefined);
});

test('identical submitted and corrected answers do not support a precise mistake diagnosis', () => {
  const diagnosis = weaknessAnalysisService.diagnoseMistake({
    concept: 'Konjunktiv II',
    userMistake: 'hätte',
    correction: 'hätte',
    explanationEnglish: 'An unreal condition uses hätte.',
    sourceContext: 'Wenn Lena mehr Zeit ___, würde sie helfen.',
    level: 'B1',
  });
  assert.match(diagnosis.key, /^(general_|unknown|unclassified)/);
  assert.equal(diagnosis.sourceTopic, undefined);
});

test('offline Konjunktiv revision uses fresh authored mood questions with verifiable credit', () => {
  const previous: string[] = [];
  for (let index = 0; index < 4; index++) {
    const exercise = weaknessAnalysisService.generateTargetedExerciseForWeakness(
      'grammar_konjunktiv_ii', 'B1', 'mistake-konjunktiv',
      { sourceTopic: 'Konjunktiv II', previous },
    );
    assert.equal(exercise.source, 'practice-bank');
    assert.equal(exercise.masteryEligible, true);
    assert.equal(exercise.weaknessKey, 'grammar_konjunktiv_ii');
    assert.equal(exercise.mistakeId, 'mistake-konjunktiv');
    assert.equal(exercise.level, 'B1');
    assert.equal(exercise.answerFormat, 'choice');
    assert.ok(exercise.options?.includes(exercise.correctAnswer));
    assert.match(exercise.explanationEnglish, /unreal|subjunctive|polite/i);
    assert.doesNotMatch(exercise.question, /mit meiner Familie telefoniert|interessiere mich sehr/i);
    assert.ok(typeof exercise.questionKey === 'string' && exercise.questionKey.length > 0);
    assert.equal(exercise.questionKey, questionKey({ prompt: exercise.question, answer: exercise.correctAnswer }));
    assert.ok(!previous.includes(exercise.questionKey), 'a reviewed question must not earn another fresh-drill credit');
    previous.push(exercise.questionKey);
  }
});

test('plain passive and modal passive produce distinct authored revision targets', () => {
  const passive = weaknessAnalysisService.generateTargetedExerciseForWeakness(
    'grammar_passiv', 'B1', 'mistake-passive', { sourceTopic: 'Passiv' },
  );
  const modal = weaknessAnalysisService.generateTargetedExerciseForWeakness(
    'grammar_passiv_mit_modalverben', 'B1', 'mistake-modal-passive', { sourceTopic: 'Passiv mit Modalverben' },
  );
  assert.equal(passive.weaknessKey, 'grammar_passiv');
  assert.equal(modal.weaknessKey, 'grammar_passiv_mit_modalverben');
  assert.match(passive.explanationEnglish, /passive/i);
  assert.match(modal.explanationEnglish, /modal.*passive|modal verb/i);
  assert.equal(passive.source, 'practice-bank');
  assert.equal(modal.source, 'practice-bank');
  assert.equal(passive.masteryEligible, true);
  assert.equal(modal.masteryEligible, true);
  assert.notEqual(passive.questionKey, modal.questionKey);
});

test('an authored word-order topic remains a block exercise instead of treating chunks as answer choices', () => {
  const diagnosis = weaknessAnalysisService.diagnoseMistake({
    concept: 'Verbposition',
    userMistake: 'Nora heute lernt Deutsch.',
    correction: 'Nora lernt heute Deutsch.',
    explanationEnglish: 'The conjugated verb belongs in position two in a statement.',
    level: 'A1',
  });
  const exercise = weaknessAnalysisService.generateTargetedExerciseForWeakness(
    diagnosis.key, 'A1', 'mistake-word-order', { sourceTopic: 'Verbposition' },
  );
  assert.equal(exercise.answerFormat, 'order');
  assert.equal(exercise.exerciseType, 'word-order');
  assert.ok(exercise.options && exercise.options.length > 1);
  assert.ok(!exercise.options.includes(exercise.correctAnswer), 'the complete sentence is built from the chunks');
  assert.equal(exercise.source, 'practice-bank');
  assert.equal(exercise.masteryEligible, true);
});

test('an unknown weakness refuses an unrelated generic fallback', () => {
  assert.throws(() => weaknessAnalysisService.generateTargetedExerciseForWeakness(
    'unrecognized_specific_weakness', 'B1', 'mistake-unknown', {},
  ));
});

test('real capitalization and punctuation corrections are not erased as identical answers', () => {
  assert.equal(sameSavedAnswer('haus', 'Haus'), false);
  assert.equal(sameSavedAnswer('Hallo', 'Hallo!'), false);
  assert.equal(sameSavedAnswer('  hätte  ', 'hätte'), true);
  const genitiv = weaknessAnalysisService.diagnoseMistake({ concept: 'Genitiv', userMistake: 'des Mann', correction: 'des Mannes', explanationEnglish: 'Add the masculine genitive ending.', level: 'B1' });
  assert.equal(genitiv.sourceTopic, 'Genitiv');
  assert.notEqual(genitiv.problemArea, 'akkusativ-vs-dativ');
});

test('every supported daily topic has an exact authored revision drill at its own level', () => {
  for (const [level, topics] of Object.entries(DAILY_TOPICS)) {
    for (const topic of topics) {
      const diagnosed = weaknessAnalysisService.diagnoseMistake({ concept: topic, userMistake: 'wrong', correction: 'right', explanationEnglish: 'Original rule explanation.', level: level as CEFRLevel });
      const exercise = weaknessAnalysisService.generateTargetedExerciseForWeakness(diagnosed.key, level as CEFRLevel, `test-${topic}`, { sourceTopic: topic });
      assert.equal(exercise.sourceTopic, topic);
      assert.equal(exercise.level, level);
      assert.equal(canCreditRevision(exercise, { key: diagnosed.key, level: level as CEFRLevel }), true);
      assert.equal(revisionAnswerMatches(exercise, exercise.correctAnswer), true);
    }
  }
});

test('AI or mismatched exercises and repeated questions cannot claim targeted mastery', () => {
  const exercise = weaknessAnalysisService.generateTargetedExerciseForWeakness('grammar_konjunktiv_ii', 'B1', 'mistake-konjunktiv');
  const target = { key: 'grammar_konjunktiv_ii', level: 'B1' as const };
  assert.equal(canCreditRevision(exercise, target), true);
  assert.equal(canCreditRevision({ ...exercise, source: 'ai' }, target), false);
  assert.equal(canCreditRevision(exercise, { ...target, key: 'grammar_passiv' }), false);
  assert.equal(canCreditRevision(exercise, { ...target, level: 'B2' }), false);
  assert.equal(canCreditRevision(exercise, target, [exercise.questionKey!]), false);
});

test('supported offline revision bypasses the API and ignores a saved wrong diagnosis', async () => {
  const originalFetch = globalThis.fetch;
  let requested = false;
  globalThis.fetch = async () => { requested = true; throw new Error('offline'); };
  const mistake: TrackedMistake = { id: 'saved-kii', level: 'B1', activityType: 'grammatik', category: 'grammar', concept: 'Konjunktiv II', userMistake: 'hatte', correction: 'hätte', explanationEnglish: 'An unreal condition uses hätte.', timestamp: '2026-12-12T12:00:00.000Z', timesIncorrect: 1, consecutiveCorrect: 0, masteryStatus: 'struggling', weaknessKey: 'case_akkusativ_vs_dativ' };
  try {
    const exercise = await fetchTargetedRevisionExercise(mistake);
    assert.equal(requested, false);
    assert.equal(exercise.weaknessKey, 'grammar_konjunktiv_ii');
    assert.equal(exercise.source, 'practice-bank');
  } finally { globalThis.fetch = originalFetch; }
});
