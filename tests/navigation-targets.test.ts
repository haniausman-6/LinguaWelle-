import assert from 'node:assert/strict';
import test from 'node:test';
import { CURRICULUM_TOPICS } from '../src/data/curriculumData.ts';
import { getScenarioForCurriculumTopic } from '../src/components/ScenarioSelector.tsx';

test('every speaking curriculum link opens its intended conversation', () => {
  const topics = CURRICULUM_TOPICS.filter(topic => topic.targetActivity === 'dialogue');
  assert.equal(topics.length, 6);
  for (const topic of topics) {
    const scenario = getScenarioForCurriculumTopic(topic.id);
    assert.ok(scenario, `${topic.id} needs a speaking scenario`);
    assert.ok(scenario.initialPrompt.length > 30);
    assert.ok(scenario.starterUserPhrases.length >= 3);
  }
  assert.equal(getScenarioForCurriculumTopic('a1-spk-2')?.id, 'cafe');
  assert.equal(getScenarioForCurriculumTopic('a2-spk-2')?.id, 'doctor');
  assert.equal(getScenarioForCurriculumTopic('b1-spk-1')?.id, 'interview');
  assert.match(getScenarioForCurriculumTopic('b2-spk-1')!.initialPrompt, /Zusammenarbeit/);
  assert.equal(getScenarioForCurriculumTopic('unrelated'), undefined);
});
