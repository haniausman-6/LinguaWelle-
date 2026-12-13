import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server/app.ts';

test('deployed API contract: practice works without an AI key and writing is never falsely graded', async () => {
  const previous = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  const server = createApp().listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => { server.once('listening', resolve); server.once('error', reject); });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const base = `http://127.0.0.1:${address.port}`;
  const post = (path: string, body: unknown) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    const health = await (await fetch(base + '/api/health')).json();
    assert.equal(health.aiFeedback, false);
    assert.equal(health.version, 'study-journal-v3');
    const generation = await post('/api/daily-adaptive/generate', { level: 'B1', topics: ['Genitiv', 'Konjunktiv II'], count: 20 });
    assert.equal(generation.status, 200);
    assert.match(generation.headers.get('content-type') || '', /application\/json/);
    const session = await generation.json();
    assert.equal(session.source, 'practice-bank');
    assert.equal(session.questions.filter((q: { section: string }) => q.section === 'grammar').length, 20);
    assert.equal(session.questions.filter((q: { section: string }) => q.section === 'translation').length, 5);
    const writing = await post('/api/daily-adaptive/writing', { level: 'B1', text: 'Ich möchte einen Termin vereinbaren.', task: session.writing });
    const pending = await writing.json();
    assert.equal(pending.unavailable, true);
    assert.equal(pending.scores, undefined);
    const standalone = await post('/api/evaluate-writing', { text: 'Beliebiger unbewerteter Text.', taskTitle: 'Eine Anfrage', targetLevel: 'B1' });
    assert.equal(standalone.ok, false);
    assert.equal((await standalone.json()).score, undefined);
    assert.equal((await post('/api/daily-adaptive/unknown', {})).status, 404);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (previous === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previous;
  }
});
