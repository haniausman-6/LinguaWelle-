import assert from 'node:assert/strict';
import test from 'node:test';
import { LEVEL_READINGS } from '../src/data/levelCurriculum.ts';
import { LISTENING_ITEMS } from '../src/data/listeningData.ts';

const values = new Map<string, string>();
const storage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => { values.set(key, value); },
  removeItem: (key: string) => { values.delete(key); },
};
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
Object.defineProperty(globalThis, 'window', { value: new EventTarget(), configurable: true });
const { curriculumService } = await import('../src/services/curriculumService.ts');
const { exerciseProgressStorage } = await import('../src/services/exerciseProgressStorage.ts');
const readingTopic = curriculumService.getTopicById('b1-read-1')!;
const listeningTopic = curriculumService.getTopicById('b1-lis-1')!;
const reading = LEVEL_READINGS.B1;
const listening = LISTENING_ITEMS.B1.find(item => item.id === 'lis-b1-1')!;

function attemptReading(correct: boolean) {
  reading.questions.forEach((question, index) => exerciseProgressStorage.recordAttempt({
    id: `reading-${reading.id}-q${index}`, activityType: 'lesen', level: 'B1',
    skillOrConcept: `Leseverstehen: ${reading.title}`, questionSnippet: question.question, isCorrect: correct,
  }));
}
function attemptListening(correct: boolean) {
  listening.questions.forEach(question => exerciseProgressStorage.recordAttempt({
    id: `${listening.id}-${question.id}`, activityType: 'hoeren', level: 'B1',
    skillOrConcept: `Hörverstehen: ${listening.germanTitle}`, questionSnippet: question.question, isCorrect: correct,
  }));
}

test('real B1 reading and listening question IDs mark only their known curriculum topics as learning', () => {
  assert.equal(curriculumService.getTopicStatus(readingTopic), 'available');
  assert.equal(curriculumService.getTopicStatus(listeningTopic), 'available');
  attemptReading(true);
  attemptListening(true);
  assert.equal(curriculumService.getTopicStatus(readingTopic), 'learning');
  assert.equal(curriculumService.getTopicStatus(listeningTopic), 'learning');
  const progress = curriculumService.getLevelProgress('B1');
  assert.equal(progress.learningTopics, 2);
  assert.equal(progress.masteredTopics, 0);
  assert.ok(['b1-read-1', 'b1-lis-1'].includes(progress.currentlyLearningTopic!.id));
  assert.equal(exerciseProgressStorage.getRecord('b1-read-1'), undefined);
  assert.equal(exerciseProgressStorage.getRecord('b1-lis-1'), undefined);
  assert.equal(curriculumService.getLevelProgress('A2').learningTopics, 0);
});

test('all questions require repeated success before a linked lesson is mastered', () => {
  attemptReading(true);
  // A second correct response to only one of three listening questions is insufficient.
  const first = listening.questions[0];
  exerciseProgressStorage.recordAttempt({ id: `${listening.id}-${first.id}`, activityType: 'hoeren', level: 'B1', skillOrConcept: listening.germanTitle, questionSnippet: first.question, isCorrect: true });
  assert.equal(curriculumService.getTopicStatus(readingTopic), 'mastered');
  assert.equal(curriculumService.getTopicStatus(listeningTopic), 'learning');
  for (const question of listening.questions.slice(1)) exerciseProgressStorage.recordAttempt({ id: `${listening.id}-${question.id}`, activityType: 'hoeren', level: 'B1', skillOrConcept: listening.germanTitle, questionSnippet: question.question, isCorrect: true });
  assert.equal(curriculumService.getTopicStatus(listeningTopic), 'mastered');
});

test('a later error affects the exact lesson, while unrelated lesson records are not inferred', () => {
  attemptReading(false);
  assert.equal(curriculumService.getTopicStatus(readingTopic), 'needs_practice');
  assert.equal(curriculumService.getTopicStatus(listeningTopic), 'mastered');
  const a1Passage = LEVEL_READINGS.A1;
  exerciseProgressStorage.recordAttempt({ id: `reading-${a1Passage.id}-q0`, activityType: 'lesen', level: 'A1', skillOrConcept: a1Passage.title, questionSnippet: a1Passage.questions[0].question, isCorrect: true });
  assert.equal(curriculumService.getTopicStatus(curriculumService.getTopicById('a1-read-1')!), 'learning');
  assert.equal(curriculumService.getTopicStatus(curriculumService.getTopicById('a1-read-2')!), 'available');
  exerciseProgressStorage.recordAttempt({ id: 'reading-generated-unrelated-q0', activityType: 'lesen', level: 'B2', skillOrConcept: 'Unrelated story', questionSnippet: 'A different question', isCorrect: true });
  assert.equal(curriculumService.getTopicStatus(curriculumService.getTopicById('b2-read-1')!), 'available');
});
