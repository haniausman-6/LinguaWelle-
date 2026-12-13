import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.ts';
import { buildDailyPractice } from '../src/data/dailyPracticeBank.ts';

test('failed AI generations return an error so the client can choose relevant bank questions', async () => {
  const previousKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const origin = `http://127.0.0.1:${address.port}`;
  const requests = [
    { path: 'generate-exercises', body: { level: 'B1', activityType: 'exercises', skillOrConcept: 'Genitiv', count: 6 } },
    { path: 'generate-grammar-challenge', body: { level: 'B1', topicId: 'b1-gram-4', topicTitle: 'Passiv', keyRule: 'werden + Partizip II' } },
    { path: 'generate-test-questions', body: { level: 'B1', count: 8 } },
  ];
  try {
    for (const request of requests) {
      const response = await fetch(`${origin}/api/adaptive/${request.path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request.body),
      });
      assert.equal(response.ok, false, request.path);
      assert.match(response.headers.get('content-type') || '', /application\/json/);
      const body = await response.json();
      assert.match(body.error, /question generation is temporarily unavailable/i, request.path);
      assert.equal(body.question, undefined, 'an unrelated question must not pass as a generated grammar check');
      assert.equal(Array.isArray(body), false, 'an unrelated exercise must not pass as a generated test');
      assert.equal(body.score, undefined);
    }
    const revisionResponse = await fetch(`${origin}/api/revision/generate-exercise`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mistake: { id: 'revision-kon', level: 'B1', concept: 'Konjunktiv II', userMistake: 'hatte', correction: 'hätte', explanationEnglish: 'A polite request uses hätte.', weaknessKey: 'grammar_konjunktiv_ii' } }),
    });
    assert.equal(revisionResponse.ok, false);
    const revisionBody = await revisionResponse.json();
    assert.equal(revisionBody.question, undefined, 'a missing tutor must not return an unrelated successful revision drill');
    assert.ok(typeof revisionBody.error === 'string');
    const fallback = buildDailyPractice({ level: 'B1', topics: ['Passiv'], count: 6, extra: true, seed: 'topic-specific-fallback' });
    const choice = fallback.questions.find(question => question.format === 'choice' && question.options.includes(question.answer));
    assert.ok(choice, 'the client still has a usable multiple-choice fallback');
    assert.equal(choice.topic, 'Passiv');
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousKey;
  }
});
