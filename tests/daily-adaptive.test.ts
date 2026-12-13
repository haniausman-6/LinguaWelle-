import assert from 'node:assert/strict';
import test from 'node:test';
import { DAILY_TOPICS, answersMatch, questionKey, buildDailyPractice, normalizeDailyRequest, validateGeneratedPractice } from '../src/data/dailyPracticeBank.ts';
import { getDailySummary, getDueDailyCards, getTopicStats, matchDailyWeakTopics, persistDailySession, readDailyHistory, type DailySession } from '../src/services/dailyAdaptiveService.ts';
import { dailyAI } from '../server/dailyAdaptive.ts';
import type { CEFRLevel, FlashcardItem } from '../src/types.ts';

const levels = Object.keys(DAILY_TOPICS) as CEFRLevel[];

test('every supported topic can make a usable daily test, including a single-topic selection', () => {
  for (const level of levels) {
    for (const topics of [DAILY_TOPICS[level], ...DAILY_TOPICS[level].map(topic => [topic])]) {
      const request = normalizeDailyRequest({ level, topics, seed: 'test-bank' });
      const generated = buildDailyPractice(request);
      assert.ok(validateGeneratedPractice(generated, request), `${level}: ${topics.join(', ')}`);
      assert.equal(generated.questions.filter(question => question.section === 'grammar').length, Math.max(20, topics.length * 2));
      assert.equal(generated.questions.filter(question => question.section === 'translation').length, 5);
      for (const topic of topics) assert.ok(generated.questions.filter(question => question.topic === topic).length >= 2);
    }
  }
});

test('new sessions avoid previous grammar sentences and revision uses different examples', () => {
  for (const level of levels) {
    const request = normalizeDailyRequest({ level, topics: DAILY_TOPICS[level], weak: DAILY_TOPICS[level].slice(0, 3), seed: 'first' });
    const first = buildDailyPractice(request);
    const previous = first.questions.filter(question => question.section !== 'translation').flatMap(question => [questionKey(question), `Sentence:${question.example}`]);
    const next = buildDailyPractice({ ...request, previous, seed: 'second' });
    assert.ok(validateGeneratedPractice(next, request));
    assert.equal(next.questions.filter(question => question.section !== 'translation' && previous.includes(questionKey(question))).length, 0);
    assert.equal(new Set(next.questions.map(questionKey)).size, next.questions.length);
  }
});

test('focused sessions only include selected grammar and remain small', () => {
  const request = normalizeDailyRequest({ level: 'B1', topics: ['Genitiv'], extra: true });
  const generated = buildDailyPractice(request);
  assert.equal(generated.questions.length, 6);
  assert.ok(generated.questions.every(question => question.section === 'grammar' && question.topic === 'Genitiv'));
  assert.equal(validateGeneratedPractice({ ...generated, questions: [...generated.questions, { ...generated.questions[0], section: 'translation' }] }, request), false, 'hidden sections must never trap a focused session');
});

function completedSession(id: string, correct: boolean, topic = 'Genitiv'): DailySession {
  const questions = buildDailyPractice({ level: 'B1', topics: [topic], seed: id, extra: true }).questions;
  return { id, level: 'B1', date: '2026-12-12', createdAt: `2026-12-12T${id.padStart(2, '0')}:00:00Z`, questions, cards: [], writing: { title: 'Test', instructions: 'Write an email', points: ['Explain'], words: '100–120 words' }, text: '', answers: Object.fromEntries(questions.map((question, index) => [index, { answer: correct ? question.answer : 'wrong', correct }])), vocab: {}, finished: true, extra: true };
}

test('one good session never raises difficulty; three consistent sessions do, separately per topic', () => {
  assert.equal(getTopicStats('B1', [completedSession('1', true)]).Genitiv.difficulty, 1);
  const sessions = [completedSession('1', true), completedSession('2', true), completedSession('3', true), completedSession('4', false, 'Passiv')];
  const stats = getTopicStats('B1', sessions);
  assert.equal(stats.Genitiv.difficulty, 2);
  assert.equal(stats.Passiv.difficulty, 1);
  assert.equal(stats.Genitiv.sessions, 3);
  assert.equal(getTopicStats('B1', [...sessions, completedSession('5', false)]).Genitiv.difficulty, 2, 'one weaker result does not undo consistent progress');
});

test('B1 bridge sessions use genuine advanced constructions while weak topics remain moderate', () => {
  const stats = Object.fromEntries(DAILY_TOPICS.B1.map(topic => [topic, { difficulty: topic === 'Genitiv' ? 4 : 1 }]));
  const request = normalizeDailyRequest({ level: 'B1', topics: ['Genitiv', 'Passiv'], stats, seed: 'bridge' });
  const generated = buildDailyPractice(request);
  assert.ok(validateGeneratedPractice(generated, request));
  assert.ok(generated.questions.some(question => question.topic === 'Genitiv' && question.challenge));
  assert.ok(generated.questions.filter(question => question.topic === 'Passiv').every(question => !question.challenge));
});

test('known weakness concepts from other modules map conservatively to supported topics', () => {
  assert.deepEqual(matchDailyWeakTopics('B1', ['Genitive', 'Adjective endings', 'Passiv mit Modalverben', 'Unknown topic']), ['Genitiv', 'Adjektivdeklination', 'Passiv mit Modalverben']);
  assert.deepEqual(matchDailyWeakTopics('A1', ['Genitive', 'Akkusativ']), ['Akkusativ']);
});

test('consistent translation success introduces selectable sentence construction', () => {
  const request = normalizeDailyRequest({ level: 'B1', topics: ['Genitiv'], translationDifficulty: 2, seed: 'translate' });
  const generated = buildDailyPractice(request);
  assert.ok(validateGeneratedPractice(generated, request));
  assert.ok(generated.questions.some(question => question.section === 'translation' && question.format === 'order'));
});

test('missing writing never makes the overall score NaN or silently counts as zero', () => {
  const session = { ...completedSession('1', true), extra: false };
  const summary = getDailySummary(session);
  assert.equal(summary.grammar, 100);
  assert.equal(summary.overall, 100);
  assert.equal(summary.writing, null);
  assert.equal(summary.pendingWriting, true);
  assert.equal(getDailySummary({ ...session, answers: {} }).overall, null);
});

test('spaced review includes due missed words and excludes recently mastered ones', () => {
  const now = Date.parse('2026-12-12T12:00:00Z');
  const base: FlashcardItem = { id: 'new', german: 'lernen', english: 'to learn', wordType: 'verb', level: 'B1', exampleSentence: 'Ich lerne Deutsch.', consecutiveCorrect: 0, timesReviewed: 0, timesIncorrect: 0, masteryStatus: 'new' };
  const cards = [base, { ...base, id: 'missed', masteryStatus: 'struggling' as const, lastReviewedAt: '2026-12-10T12:00:00Z', timesReviewed: 1 }, { ...base, id: 'mastered', masteryStatus: 'mastered' as const, lastReviewedAt: '2026-12-11T12:00:00Z', consecutiveCorrect: 4, timesReviewed: 4 }];
  assert.deepEqual(getDueDailyCards(cards, 'B1', now).map(card => card.id), ['missed', 'new']);
});

test('normalizes acceptable punctuation and accepts explicitly authored alternatives', () => {
  const question = buildDailyPractice({ level: 'B1', topics: ['Genitiv'], extra: true }).questions[0];
  assert.ok(answersMatch(question, `  ${question.answer.toUpperCase()}! `));
  assert.ok(answersMatch({ ...question, acceptedAnswers: ['eine Alternative'] }, 'eine Alternative.'));
  assert.equal(answersMatch(question, 'a different answer'), false);
});

test('malformed responses and invalid topic inputs are rejected', () => {
  assert.throws(() => normalizeDailyRequest({ level: 'C2', topics: ['Genitiv'] }));
  assert.throws(() => normalizeDailyRequest({ level: 'B1', topics: ['not a topic'] }));
  const request = normalizeDailyRequest({ level: 'B1', topics: ['Genitiv'] });
  const generated = buildDailyPractice(request);
  assert.equal(validateGeneratedPractice({ ...generated, questions: generated.questions.slice(0, 1) }, request), false);
  assert.equal(validateGeneratedPractice({ ...generated, questions: generated.questions.map(question => ({ ...question, answer: 'an answer missing from options' })) }, request), false);
});

test('missing AI credentials still produce a real test and never fabricate a writing grade', async () => {
  const saved = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const request = normalizeDailyRequest({ level: 'B1', topics: ['Genitiv', 'Passiv'], seed: 'server' });
    const generated = await dailyAI(request);
    assert.ok(validateGeneratedPractice(generated, request));
    assert.equal(generated.source, 'practice-bank');
    const writing = await dailyAI({ level: 'B1', text: 'Liebe Anna, ich lerne Deutsch.', task: { title: 'Email' } }, true);
    assert.equal(writing.unavailable, true);
    assert.equal('scores' in writing, false);
  } finally {
    if (saved === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = saved;
  }
});

test('legacy storage is preserved and saved sessions retain their original identifiers', () => {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', { value: { dispatchEvent() {} }, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) }, configurable: true });
  if (!globalThis.CustomEvent) Object.defineProperty(globalThis, 'CustomEvent', { value: class { constructor(public type: string) {} }, configurable: true });
  const old = completedSession('old', true);
  const unknown = { legacyField: 'preserve me' };
  values.set('linguawelle_daily_v1_B1', JSON.stringify([old, unknown]));
  const session = completedSession('new', true);
  const saved = persistDailySession('B1', session, readDailyHistory('B1'));
  assert.equal(saved.error, undefined);
  const raw = JSON.parse(values.get('linguawelle_daily_v1_B1')!);
  assert.ok(raw.some((entry: DailySession) => entry.id === 'old'));
  assert.ok(raw.some((entry: { legacyField?: string }) => entry.legacyField === 'preserve me'));
  assert.equal(readDailyHistory('B1').length, 2);
  const oldExtra = { ...old, id: 'legacy-extra', extra: true, questions: [...old.questions, { ...old.questions[0], section: 'translation' }] };
  values.set('linguawelle_daily_v1_B1', JSON.stringify([oldExtra]));
  assert.equal(readDailyHistory('B1')[0].extra, false, 'legacy extra sessions must keep their translation section reachable');
});

test('malformed legacy rendering values remain stored but cannot enter the practice UI', () => {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'window', { value: { dispatchEvent() {} }, configurable: true });
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => values.set(key, value) }, configurable: true });
  const valid = completedSession('valid', true);
  const malformed = [
    { ...valid, id: 'option-object', questions: valid.questions.map((question, index) => index === 0 ? { ...question, options: [{ unexpected: 'object' }] } : question) },
    { ...valid, id: 'writing-object', writing: { ...valid.writing, instructions: { unexpected: 'object' } } },
    { ...valid, id: 'answer-object', answers: { 0: { answer: { unexpected: 'object' }, correct: false } } },
  ];
  const original = JSON.stringify(malformed);
  values.set('linguawelle_daily_v1_B1', original);
  assert.deepEqual(readDailyHistory('B1'), []);
  assert.equal(values.get('linguawelle_daily_v1_B1'), original, 'reading never rewrites or deletes invalid data');
  persistDailySession('B1', valid, []);
  const saved = JSON.parse(values.get('linguawelle_daily_v1_B1')!);
  assert.deepEqual(saved.filter((entry: DailySession) => entry.id !== 'valid'), JSON.parse(original), 'a new session preserves every malformed legacy record verbatim');

  values.set('linguawelle_daily_v1_B1', JSON.stringify([{ ...valid, position: { section: 'grammar', index: 999 }, assessment: { scores: [2, 2], feedback: {}, model: {} } }]));
  const recovered = readDailyHistory('B1')[0];
  assert.equal(recovered.position?.index, valid.questions.length - 1);
  assert.equal(recovered.assessment, undefined);
  assert.ok('legacyAssessment' in recovered);
  values.set('linguawelle_daily_v1_B1', JSON.stringify([{ ...valid, position: { section: 'writing', index: -5 } }]));
  assert.deepEqual(readDailyHistory('B1')[0].position, { section: 'grammar', index: 0 }, 'focused sessions cannot reopen a hidden section');
});
