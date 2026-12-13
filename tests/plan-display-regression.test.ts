import assert from 'node:assert/strict';
import test from 'node:test';
import { REVISION_EXAMPLES } from '../src/data/revisionExamples.ts';

const data = new Map<string, string>();
const storage = {
  getItem: (key: string) => data.get(key) ?? null,
  setItem: (key: string, value: string) => { data.set(key, value); },
  removeItem: (key: string) => { data.delete(key); },
};
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
Object.defineProperty(globalThis, 'window', { value: new EventTarget(), configurable: true });
const now = new Date();
const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const untouchedExample = { ...REVISION_EXAMPLES[0], timestamp: now.toISOString() };
const practisedExample = { ...REVISION_EXAMPLES[2], timestamp: now.toISOString(), lastReviewedAt: now.toISOString(), consecutiveCorrect: 1, masteryStatus: 'learning' };
storage.setItem('deutsch_tracked_mistakes_v2', JSON.stringify([untouchedExample, practisedExample]));
const seededItem = { id: `daily-weakpoint-${untouchedExample.id}`, mistakeId: untouchedExample.id, category: 'weak_point_revision', targetModule: 'revision', level: 'A2', title: 'Your mistake', description: untouchedExample.userMistake, targetConcept: untouchedExample.concept };
const customItems = [
  { id: 'my-retained-lesson', category: 'grammar_challenge', targetModule: 'grammar', level: 'A2', title: 'My retained lesson' },
  { id: 'my-next-lesson', category: 'vocabulary_review', targetModule: 'vocabulary', level: 'A2', title: 'My next lesson' },
];
const legacyPlan = { id: `plan-A2-${date}`, dateString: date, level: 'A2', headline: "Today's Focus: Strengthen Weak Points & Expand A2", summary: 'We noticed 2 weak points from previous sessions.', focusArea: `Targeted Revision (${untouchedExample.concept})`, items: [seededItem, ...customItems], completedItemIds: ['my-retained-lesson'], lastGeneratedAt: now.toISOString() };
const genuinePlan = { ...legacyPlan, id: `plan-A1-${date}`, level: 'A1', headline: 'My custom study plan', summary: 'My own study reminder', focusArea: 'Personal choice', items: [{ ...seededItem, id: `daily-weakpoint-${practisedExample.id}`, mistakeId: practisedExample.id, level: 'A1' }], completedItemIds: [] };
storage.setItem('deutsch_daily_practice_plan_v1', JSON.stringify(legacyPlan));
storage.setItem('linguawelle_daily_plans_by_level_v1', JSON.stringify({ A2: legacyPlan, A1: genuinePlan }));
const { dailyPracticeService } = await import('../src/services/dailyPracticeService.ts');

test('an obsolete seeded plan item is hidden without rewriting raw legacy data or custom lessons', () => {
  const raw = storage.getItem('deutsch_daily_practice_plan_v1');
  const plan = dailyPracticeService.getPlan('A2');
  assert.deepEqual(plan.items, customItems);
  assert.deepEqual(plan.completedItemIds, ['my-retained-lesson']);
  assert.equal(plan.summary.includes('We noticed'), false);
  assert.equal(plan.focusArea.includes(untouchedExample.concept), false);
  assert.equal(dailyPracticeService.getNextIncompleteItem()?.id, 'my-next-lesson');
  assert.equal(storage.getItem('deutsch_daily_practice_plan_v1'), raw);
});

test('new completion retains original plan items while progress excludes untouched examples', () => {
  dailyPracticeService.getPlan('A2');
  dailyPracticeService.markItemCompleted('my-next-lesson');
  const raw = JSON.parse(storage.getItem('deutsch_daily_practice_plan_v1')!);
  assert.deepEqual(raw.items, legacyPlan.items);
  assert.deepEqual(raw.completedItemIds, ['my-retained-lesson', 'my-next-lesson']);
  assert.equal(dailyPracticeService.getCompletionPercentage(), 100);
  assert.equal(dailyPracticeService.getNextIncompleteItem(), null);
});

test('a genuinely practised legacy example and custom plan wording remain available', () => {
  const plan = dailyPracticeService.getPlan('A1');
  assert.deepEqual(plan, genuinePlan);
});
