import test from 'node:test';
import assert from 'node:assert/strict';
import { germanWordLabel, stableOptions, vocabularySentenceParts } from '../src/services/vocabularyDisplay.ts';
import { getGrammarLessons, resolveGrammarTopicId } from '../src/data/grammarLessons.ts';
import { selectWritingPromptId } from '../src/data/writingTopics.ts';
import { COMPREHENSIVE_WRITING_PROMPTS } from '../src/data/writingData.ts';
import { CURRICULUM_TOPICS } from '../src/data/curriculumData.ts';
import { LEVEL_GRAMMAR, LEVEL_TESTS, LEVEL_WRITING_PROMPTS } from '../src/data/levelCurriculum.ts';
import { createLevelTestSession, loadLevelTest, saveLevelTest, isValidTestQuestions, LEVEL_TEST_HISTORY_KEY } from '../src/services/levelTestStorage.ts';
import { fetchLearning } from '../src/services/moduleRequest.ts';

class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
  removeItem(key: string) { this.data.delete(key); }
  clear() { this.data.clear(); }
}
const storage = new MemoryStorage();
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
const events = new EventTarget();
Object.defineProperty(globalThis, 'window', { value: { setTimeout, clearTimeout, dispatchEvent: events.dispatchEvent.bind(events), addEventListener: events.addEventListener.bind(events), removeEventListener: events.removeEventListener.bind(events) }, configurable: true });

test('vocabulary labels never duplicate an existing article', () => {
  assert.equal(germanWordLabel({ article: 'die', german: 'die Entscheidung' }), 'die Entscheidung');
  assert.equal(germanWordLabel({ article: 'das', german: 'Buch' }), 'das Buch');
  assert.equal(germanWordLabel({ german: 'sich kümmern um' }), 'sich kümmern um');
});

test('multiple choice answers remain stable across renders and contain one correct choice', () => {
  const candidates = ['book', 'home', 'book', 'School', 'school', 'house'];
  const first = stableOptions('book', candidates, 'card-1');
  assert.deepEqual(first, stableOptions('book', candidates, 'card-1'));
  assert.equal(first.filter(value => value === 'book').length, 1);
  assert.ok(first.length <= 4);
});

test('imported words containing regex punctuation can be safely blanked', () => {
  const parts = vocabularySentenceParts('Die E-Mail (privat) ist angekommen.', 'die E-Mail (privat)');
  assert.equal(parts.filter(part => part.blank).length, 1);
  assert.equal(parts.find(part => part.blank)?.text, 'E-Mail (privat)');
  assert.equal(parts.map(part => part.text).join(''), 'Die E-Mail (privat) ist angekommen.');
});

test('every existing curriculum grammar link resolves to its own lesson without duplicates', () => {
  for (const level of ['A1', 'A2', 'B1', 'B2'] as const) {
    const lessons = getGrammarLessons(level);
    assert.equal(new Set(lessons.map(lesson => lesson.id)).size, lessons.length);
    for (const topic of CURRICULUM_TOPICS.filter(topic => topic.level === level && topic.section === 'grammar')) {
      assert.ok(lessons.some(lesson => lesson.id === resolveGrammarTopicId(topic.id)), topic.id);
    }
    for (const legacy of LEVEL_GRAMMAR[level]) assert.ok(lessons.some(lesson => lesson.id === legacy.id), `preserve ${legacy.id}`);
  }
});

test('global search returns one canonical grammar result per lesson and retains both sets of examples', async () => {
  const { globalSearchService } = await import('../src/services/globalSearchService.ts');
  const lessons = (['A1', 'A2', 'B1', 'B2'] as const).flatMap(level => getGrammarLessons(level));
  const topics = globalSearchService.getAllGrammarTopics();
  assert.deepEqual(topics.map(topic => topic.id).sort(), lessons.map(lesson => lesson.id).sort());
  assert.equal(new Set(topics.map(topic => topic.id)).size, topics.length);

  const results = globalSearchService.search('Konjunktiv', 'grammar', 'B1');
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'b1-konjunktiv-ii');
  const topic = topics.find(item => item.id === 'b1-konjunktiv-ii')!;
  const legacy = LEVEL_GRAMMAR.B1.find(item => item.id === topic.id)!;
  const curriculum = CURRICULUM_TOPICS.find(item => item.id === 'b1-gram-1')!;
  for (const example of legacy.examples) assert.ok(topic.examples.some(item => item.german === example.german));
  assert.ok(topic.examples.some(item => item.german === curriculum.sampleSentence));
});

test('every curriculum writing link opens its matching task instead of the previous draft', () => {
  const expected: Record<string, string> = {
    'a1-writ-1': 'wr-a1-presentation', 'a1-writ-2': 'wr-a1-message',
    'a2-writ-1': 'wr-a2-email', 'a2-writ-2': 'wr-a2-presentation',
    'b1-writ-1': 'wr-b1-email', 'b1-writ-2': 'wr-b1-presentation',
    'b2-writ-1': 'wr-b2-email', 'b2-writ-2': 'wr-b2-presentation',
  };
  for (const topic of CURRICULUM_TOPICS.filter(topic => topic.section === 'writing')) {
    const prompts = [...COMPREHENSIVE_WRITING_PROMPTS[topic.level], ...LEVEL_WRITING_PROMPTS[topic.level]];
    const selected = selectWritingPromptId(prompts, topic.id, prompts[0].id);
    assert.equal(selected, expected[topic.id], topic.germanTitle);
    assert.equal(prompts.find(prompt => prompt.id === selected)?.level, topic.level);
  }
  const prompts = [...COMPREHENSIVE_WRITING_PROMPTS.B1, ...LEVEL_WRITING_PROMPTS.B1];
  assert.equal(selectWritingPromptId(prompts, undefined, 'wr-b1-email'), 'wr-b1-email');
  assert.equal(selectWritingPromptId(prompts, 'wr-b1-presentation', 'wr-b1-email'), 'wr-b1-presentation');
  assert.equal(selectWritingPromptId(prompts, 'a1-writ-1', 'wr-b1-email'), 'wr-b1-email');
});

test('level test resumes valid answers but rejects invalid saved answer indices and false completion', () => {
  storage.clear();
  const session = createLevelTestSession('A1', LEVEL_TESTS.A1);
  storage.setItem('linguawelle_level_test_session_v1_A1', JSON.stringify({ ...session, index: 100, answers: { 0: 0, 1: 99, 99: 1 }, finished: true }));
  const restored = loadLevelTest('A1', LEVEL_TESTS.A1);
  assert.deepEqual(restored.answers, { 0: 0 });
  assert.equal(restored.index, LEVEL_TESTS.A1.length - 1);
  assert.equal(restored.finished, false);
});

test('invalid AI test questions cannot replace usable questions', () => {
  assert.equal(isValidTestQuestions(LEVEL_TESTS.B1), true);
  assert.equal(isValidTestQuestions([]), false);
  assert.equal(isValidTestQuestions([{ ...LEVEL_TESTS.B1[0], correctIndex: 100 }]), false);
  assert.equal(isValidTestQuestions([{ ...LEVEL_TESTS.B1[0], options: ['only one choice'] }]), false);
});

test('completed test score is persisted once; unfinished tests create no result', () => {
  storage.clear();
  const session = createLevelTestSession('A2', LEVEL_TESTS.A2);
  saveLevelTest(session);
  assert.equal(storage.getItem(LEVEL_TEST_HISTORY_KEY), null);
  session.questions.forEach((question, index) => { session.answers[index] = question.correctIndex; });
  session.finished = true;
  saveLevelTest(session); saveLevelTest(session);
  const history = JSON.parse(storage.getItem(LEVEL_TEST_HISTORY_KEY)!);
  assert.equal(history.length, 1);
  assert.equal(history[0].percentage, 100);
  assert.equal(loadLevelTest('A2', LEVEL_TESTS.A2).finished, true);
});

test('missing tutor configuration is shown honestly without leaking server setup details', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'Gemini API key is not configured.' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
  try { await assert.rejects(fetchLearning('/api/evaluate-writing'), /AI tutor is temporarily unavailable/); }
  finally { globalThis.fetch = original; }
});

test('an HTML hosting fallback cannot be mistaken for a successful learning response', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response('<html>Application shell</html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
  try { await assert.rejects(fetchLearning('/api/evaluate-writing'), /unavailable/); }
  finally { globalThis.fetch = original; }
});

test('daily plans preserve legacy completion across level changes and reset only on requested fresh plan', async () => {
  storage.clear();
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const legacy = { id: `plan-A1-${date}`, dateString: date, level: 'A1', headline: 'Legacy plan', summary: '', focusArea: '', items: [{ id: 'preserved-lesson', targetModule: 'grammar', level: 'A1', title: 'Preserved lesson' }], completedItemIds: ['preserved-lesson'], lastGeneratedAt: now.toISOString() };
  storage.setItem('deutsch_daily_practice_plan_v1', JSON.stringify(legacy));
  const { dailyPracticeService } = await import('../src/services/dailyPracticeService.ts');
  assert.deepEqual(dailyPracticeService.getPlan('A1').completedItemIds, ['preserved-lesson']);
  dailyPracticeService.getPlan('B1');
  assert.deepEqual(dailyPracticeService.getPlan('A1').completedItemIds, ['preserved-lesson']);
  const savedPlans = JSON.parse(storage.getItem('linguawelle_daily_plans_by_level_v1')!);
  assert.deepEqual(savedPlans.A1.completedItemIds, ['preserved-lesson']);
  assert.equal(savedPlans.B1.level, 'B1');
  assert.deepEqual(dailyPracticeService.getPlan('A1', true).completedItemIds, []);
});
