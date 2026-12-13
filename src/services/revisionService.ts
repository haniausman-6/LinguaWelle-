import { fetchLearning } from './moduleRequest.ts';
import type { CEFRLevel, TrackedMistake, TargetedRevisionExercise, UnderlyingLearningWeakness } from '../types.ts';
import { sameSavedAnswer, weaknessAnalysisService } from './weaknessAnalysisService.ts';
import { normalizeAnswer } from '../data/dailyPracticeBank.ts';

export function revisionAnswerMatches(exercise: TargetedRevisionExercise, answer: string): boolean {
  return [exercise.correctAnswer, ...(exercise.acceptedAnswers || [])].some(value => exercise.answerFormat === 'order'
    ? normalizeAnswer(value) === normalizeAnswer(answer) : sameSavedAnswer(value, answer));
}

/** AI metadata alone cannot prove relevance; only an exact authored target earns credit. */
export function canCreditRevision(
  exercise: TargetedRevisionExercise, target: { key: string; level: CEFRLevel }, seen: string[] = [],
): boolean {
  return exercise.source === 'practice-bank' && exercise.masteryEligible === true
    && exercise.weaknessKey === target.key && exercise.level === target.level
    && !!exercise.questionKey && !seen.includes(exercise.questionKey);
}

export async function fetchTargetedRevisionExercise(
  mistake: TrackedMistake, previous: string[] = [],
): Promise<TargetedRevisionExercise> {
  const diagnosis = weaknessAnalysisService.diagnoseMistake(mistake);
  const exclude = [...previous, ...(mistake.sourceContext ? [mistake.sourceContext] : [])];
  if (sameSavedAnswer(mistake.userMistake, mistake.correction)) {
    throw new Error('The original wrong answer is not available in this saved record. Review its explanation or choose a grammar topic; this record cannot earn targeted mastery credit.');
  }
  let unavailable: unknown;
  try {
    // Supported authored topics work immediately, even when AI feedback is unavailable.
    return weaknessAnalysisService.generateTargetedExerciseForWeakness(diagnosis.key, mistake.level, mistake.id, {
      sourceTopic: diagnosis.sourceTopic, previous: exclude,
    });
  } catch (error) { unavailable = error; }

  // Preserve optional AI practice for topics outside the authored bank. It is never
  // treated as verified evidence for the learner's mastery of a specific rule.
  try {
    const response = await fetchLearning('/api/revision/generate-exercise', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mistake: { ...mistake, weaknessKey: diagnosis.key, weaknessTitle: diagnosis.title,
        weaknessProblemArea: diagnosis.problemArea, weaknessPatternExplanation: diagnosis.patternExplanationEnglish,
        sourceTopic: diagnosis.sourceTopic } }),
    });
    const exercise: TargetedRevisionExercise = await response.json();
    if (!exercise?.question || !Array.isArray(exercise.options) || exercise.options.length < 2
      || !exercise.options.every(option => typeof option === 'string') || !exercise.options.includes(exercise.correctAnswer)
      || !exercise.explanationEnglish || exclude.includes(exercise.question)
      || exclude.includes(`${exercise.question} [answer: ${exercise.correctAnswer}]`)) throw new Error('Incomplete or repeated revision exercise');
    return { ...exercise, level: mistake.level, mistakeId: mistake.id, answerFormat: 'choice', source: 'ai',
      masteryEligible: false, weaknessKey: diagnosis.key, weaknessTitle: diagnosis.title,
      questionKey: `${exercise.question} [answer: ${exercise.correctAnswer}]` };
  } catch {
    throw unavailable instanceof Error ? unavailable : new Error('A verified new drill is unavailable for this correction. Your saved example is still available.');
  }
}

export async function fetchTargetedWeaknessExercise(
  weakness: UnderlyingLearningWeakness, previous: string[] = [],
): Promise<TargetedRevisionExercise> {
  const example = weakness.examplesFromUser.find(item => !sameSavedAnswer(item.userMistake, item.correction)) || weakness.examplesFromUser[0];
  return fetchTargetedRevisionExercise({
    id: weakness.associatedMistakeIds[0] || `weakness-${weakness.key}`,
    activityType: example?.activityType || 'grammatik', category: 'grammar',
    concept: example?.concept || weakness.sourceTopic || weakness.title,
    userMistake: example?.userMistake || '', correction: example?.correction || '',
    explanationEnglish: example?.explanationEnglish || weakness.patternExplanationEnglish,
    level: weakness.level, timestamp: example?.timestamp || new Date().toISOString(),
    consecutiveCorrect: weakness.consecutiveCorrect, timesIncorrect: weakness.timesEncountered,
    masteryStatus: weakness.status === 'mastered' ? 'mastered' : 'struggling',
    sourceContext: example?.context, sourceTopic: example?.sourceTopic || weakness.sourceTopic,
    weaknessKey: weakness.key, weaknessTitle: weakness.title, weaknessProblemArea: weakness.problemArea,
  }, previous);
}

export async function fetchBatchTargetedRevision(mistakes: TrackedMistake[]): Promise<TargetedRevisionExercise[]> {
  return Promise.all(mistakes.map(mistake => fetchTargetedRevisionExercise(mistake)));
}
