import type { CEFRLevel, ExerciseProgressRecord, LearningActivitySource, WritingEvaluationScore } from '../types.ts';
import { exerciseProgressStorage } from './exerciseProgressStorage.ts';
import { flashcardStorage } from './flashcardStorage.ts';
import { mistakeStorage } from './mistakeStorage.ts';
import { achievementService } from './achievementService.ts';
import { dailyPracticeService } from './dailyPracticeService.ts';
import { curriculumService } from './curriculumService.ts';
import { readDailyHistory, getDailySummary } from './dailyAdaptiveService.ts';
import { LEVEL_TEST_HISTORY_KEY, type LevelTestResult } from './levelTestStorage.ts';

export type ContinueActivity = {
  activity: string;
  level: CEFRLevel;
  topicId?: string;
  title?: string;
};

const routes: Record<LearningActivitySource, string> = {
  schreiben: 'writing', flashcards: 'vocabulary', lesen: 'reading',
  grammatik: 'grammar', wortschatz: 'vocabulary', satzbildung: 'exercises',
  uebersetzung: 'exercises', sprechen: 'dialogue', hoeren: 'listening',
  test: 'test', exercises: 'exercises', curriculum: 'curriculum',
};

export const activityLabels: Record<string, string> = {
  vocabulary: 'Vocabulary', grammar: 'Grammar', exercises: 'Practice exercises',
  test: 'Practice tests', dialogue: 'Speaking', writing: 'Writing',
  reading: 'Reading', listening: 'Listening', curriculum: 'Learning path',
  revision: 'Mistake revision', 'daily-adaptive': 'Daily Adaptive Practice',
};

export function activityForRecord(record: ExerciseProgressRecord): ContinueActivity {
  const topic = curriculumService.getTopicById(record.id);
  return {
    activity: topic?.targetActivity || routes[record.activityType] || 'exercises',
    level: record.level,
    topicId: topic?.targetParams?.topicId,
    title: topic?.title || record.skillOrConcept,
  };
}

function finiteCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, value) : 0;
}

function accuracy(records: ExerciseProgressRecord[]): number | null {
  const attempted = records.reduce((n, r) => n + finiteCount(r.timesAttempted), 0);
  const correct = records.reduce((n, r) => n + finiteCount(r.timesCorrect), 0);
  return attempted ? Math.round(Math.min(1, correct / attempted) * 100) : null;
}

export function getLearningSnapshot(level: CEFRLevel) {
  const records = exerciseProgressStorage.getAllRecords()
    .filter(r => r.level === level && finiteCount(r.timesAttempted) > 0)
    .sort((a, b) => new Date(b.lastAttemptedAt).getTime() - new Date(a.lastAttemptedAt).getTime());
  const cards = flashcardStorage.getCardsByLevel(level);
  const studiedCards = cards.filter(c => finiteCount(c.timesReviewed) > 0);
  const reviews = studiedCards.reduce((n, c) => n + finiteCount(c.timesReviewed), 0);
  const missed = studiedCards.reduce((n, c) => n + finiteCount(c.timesIncorrect), 0);
  const history = readDailyHistory(level);
  const completedTests = history.filter(s => s.finished);
  const pendingWritingDrafts = history.filter(session => !session.extra && session.text.trim().length > 0 && getDailySummary(session).pendingWriting).length;
  let levelTests: LevelTestResult[] = [];
  try {
    const stored = JSON.parse(localStorage.getItem(LEVEL_TEST_HISTORY_KEY) || '[]');
    if (Array.isArray(stored)) levelTests = stored.filter(result => result && result.level === level
      && typeof result.id === 'string' && typeof result.completedAt === 'string'
      && Number.isFinite(result.percentage) && result.percentage >= 0 && result.percentage <= 100
      && Number.isFinite(result.total) && result.total > 0);
  } catch { /* A damaged optional history does not hide the other progress. */ }
  const writingScores = history.map(s => getDailySummary(s).writing)
    .filter((score): score is number => score !== null && Number.isFinite(score));
  let writingReviews: { id: string; level: CEFRLevel; completedAt: string; title: string; score?: WritingEvaluationScore }[] = [];
  try {
    const saved = JSON.parse(localStorage.getItem('linguawelle_writing_reviews_v1') || '[]');
    if (Array.isArray(saved)) writingReviews = saved.filter(review => review && review.level === level && typeof review.id === 'string');
  } catch { /* Legacy writing feedback stays available in exercise history. */ }
  writingReviews.forEach(review => {
    const score = review.score;
    if (score && Number.isFinite(score.totalScore) && Number.isFinite(score.maxScore) && score.maxScore > 0
      && score.totalScore >= 0 && score.totalScore <= score.maxScore) writingScores.push(Math.round(score.totalScore / score.maxScore * 100));
  });
  const mistakes = mistakeStorage.getUnmasteredMistakes().filter(m => m.level === level);
  const recent = records.filter((r, i, all) => all.findIndex(x =>
    x.skillOrConcept.toLowerCase() === r.skillOrConcept.toLowerCase() && x.activityType === r.activityType) === i).slice(0, 5);
  const byType = (...types: LearningActivitySource[]) => records.filter(r => types.includes(r.activityType));
  const attempts = (items: ExerciseProgressRecord[]) => items.reduce((n, r) => n + finiteCount(r.timesAttempted), 0);
  const grammar = byType('grammatik', 'satzbildung');
  const translation = byType('uebersetzung');
  const reading = byType('lesen');
  const listening = byType('hoeren');
  const speaking = byType('sprechen');
  const writing = byType('schreiben');
  const skillStats = [
    { id: 'grammar', title: 'Grammar', activity: 'grammar', score: accuracy(grammar), count: attempts(grammar), caption: 'Answer accuracy', unit: 'answers', color: '#B8A0D2' },
    { id: 'vocabulary', title: 'Vocabulary', activity: 'vocabulary', score: reviews ? Math.round(Math.max(0, reviews - missed) / reviews * 100) : null, count: reviews, caption: 'Self-rated recall', unit: 'reviews', color: '#9BC8BA' },
    { id: 'translation', title: 'Translation', activity: 'exercises', score: accuracy(translation), count: attempts(translation), caption: 'Answer accuracy', unit: 'answers', color: '#A6C6E6' },
    { id: 'writing', title: 'Writing', activity: pendingWritingDrafts ? 'daily-adaptive' : 'writing', score: writingScores.length ? Math.round(writingScores.reduce((n, s) => n + s, 0) / writingScores.length) : null, count: writingScores.length || Math.max(writingReviews.length, attempts(writing)), pendingCount: pendingWritingDrafts, caption: writingScores.length ? 'Average recorded rubric score' : 'Feedback received', unit: writingScores.length ? 'scored tasks' : 'tasks', color: '#D6A0B6' },
    { id: 'reading', title: 'Reading', activity: 'reading', score: accuracy(reading), count: attempts(reading), caption: 'Comprehension accuracy', unit: 'answers', color: '#B4B1DB' },
    { id: 'listening', title: 'Listening', activity: 'listening', score: accuracy(listening), count: attempts(listening), caption: 'Comprehension accuracy', unit: 'answers', color: '#87BCBC' },
    // A tutor correction flag does not measure fluency, pronunciation or speaking proficiency.
    { id: 'speaking', title: 'Speaking', activity: 'dialogue', score: null, count: attempts(speaking), caption: 'Conversation turns', unit: 'turns', color: '#DEB5A3' },
  ];
  return {
    records, cards, studiedCards, history, completedTests, levelTests, writingReviews, pendingWritingDrafts, mistakes, recent, skillStats,
    masteredWords: cards.filter(c => c.masteryStatus === 'mastered').length,
    topicsStudied: new Set(records.map(r => r.skillOrConcept.trim().toLowerCase())).size,
    attempts: attempts(records),
    curriculum: curriculumService.getLevelProgress(level),
    achievements: achievementService.getUserStats(),
  };
}

export function subscribeLearningProgress(listener: () => void): () => void {
  const subscriptions = [
    exerciseProgressStorage.subscribe(listener), mistakeStorage.subscribe(listener),
    achievementService.subscribe(listener), dailyPracticeService.subscribe(listener),
  ];
  window.addEventListener('linguawelle:daily-progress', listener);
  window.addEventListener('linguawelle-progress', listener);
  window.addEventListener('storage', listener);
  window.addEventListener('focus', listener);
  return () => {
    subscriptions.forEach(unsubscribe => unsubscribe());
    window.removeEventListener('linguawelle:daily-progress', listener);
    window.removeEventListener('linguawelle-progress', listener);
    window.removeEventListener('storage', listener);
    window.removeEventListener('focus', listener);
  };
}

export function formatStudyDate(value: string): string {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? 'Saved session' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function localDayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
