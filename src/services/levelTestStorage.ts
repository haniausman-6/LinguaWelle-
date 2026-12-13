import type { CEFRLevel, LevelTestQuestion } from '../types.ts';

export type LevelTestSession = {
  id: string; level: CEFRLevel; questions: LevelTestQuestion[]; answers: Record<number, number>;
  index: number; finished: boolean; completedAt?: string;
};
export type LevelTestResult = {
  id: string; level: CEFRLevel; completedAt: string; correct: number; total: number; percentage: number;
};
export const LEVEL_TEST_HISTORY_KEY = 'linguawelle_level_test_history_v1';

export function isValidTestQuestions(value: unknown): value is LevelTestQuestion[] {
  return Array.isArray(value) && value.length > 0 && value.length <= 60 && value.every(q =>
    q && typeof q.id === 'string' && typeof q.question === 'string' && q.question.trim()
    && Array.isArray(q.options) && q.options.length >= 2 && q.options.every((o: unknown) => typeof o === 'string' && o.trim())
    && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex < q.options.length
    && typeof q.explanationEnglish === 'string');
}

export function createLevelTestSession(level: CEFRLevel, questions: LevelTestQuestion[]): LevelTestSession {
  return { id: `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, level, questions, answers: {}, index: 0, finished: false };
}

export function loadLevelTest(level: CEFRLevel, fallback: LevelTestQuestion[]): LevelTestSession {
  try {
    const saved = JSON.parse(localStorage.getItem(`linguawelle_level_test_session_v1_${level}`) || 'null');
    if (saved?.level === level && typeof saved.id === 'string' && isValidTestQuestions(saved.questions)) {
      const answers: Record<number, number> = {};
      for (const [index, answer] of Object.entries(saved.answers || {})) {
        const question = saved.questions[Number(index)];
        if (question && Number.isInteger(answer) && Number(answer) >= 0 && Number(answer) < question.options.length) answers[Number(index)] = Number(answer);
      }
      return { ...saved, answers, index: Math.max(0, Math.min(Number(saved.index) || 0, saved.questions.length - 1)), finished: saved.finished === true && Object.keys(answers).length === saved.questions.length };
    }
  } catch { /* Preserve old storage; start a safe new session if it cannot be read. */ }
  return createLevelTestSession(level, fallback);
}

export function saveLevelTest(session: LevelTestSession): void {
  localStorage.setItem(`linguawelle_level_test_session_v1_${session.level}`, JSON.stringify(session));
  if (!session.finished) return;
  let history: LevelTestResult[] = [];
  try {
    const stored = JSON.parse(localStorage.getItem(LEVEL_TEST_HISTORY_KEY) || '[]');
    history = Array.isArray(stored) ? stored : [];
  } catch { /* A damaged history must not prevent the current result from being saved. */ }
  if (history.some(result => result.id === session.id)) return;
  const correct = session.questions.filter((q, i) => session.answers[i] === q.correctIndex).length;
  const result: LevelTestResult = { id: session.id, level: session.level, completedAt: session.completedAt || new Date().toISOString(), correct, total: session.questions.length, percentage: Math.round(correct / session.questions.length * 100) };
  localStorage.setItem(LEVEL_TEST_HISTORY_KEY, JSON.stringify([result, ...history].slice(0, 200)));
  window.dispatchEvent(new Event('linguawelle-progress'));
}
