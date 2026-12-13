import { fetchLearning } from './moduleRequest.ts';
import {
  TrackedMistake,
  TargetedRevisionExercise,
  UnderlyingLearningWeakness,
} from '../types.ts';
import { weaknessAnalysisService } from './weaknessAnalysisService.ts';

export async function fetchTargetedRevisionExercise(
  mistake: TrackedMistake
): Promise<TargetedRevisionExercise> {
  try {
    const res = await fetchLearning('/api/revision/generate-exercise', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mistake }),
    });

    if (!res.ok) {
      throw new Error(`Failed to generate revision exercise: ${res.statusText}`);
    }

    const exercise: TargetedRevisionExercise = await res.json();
    if (!exercise?.question || !Array.isArray(exercise.options) || !exercise.options.includes(exercise.correctAnswer) || !exercise.explanationEnglish) throw new Error('Incomplete revision exercise');
    return exercise;
  } catch (err) {
    console.warn('Network error requesting targeted revision exercise, using targeted weakness generator:', err);
    return createLocalFallbackExercise(mistake);
  }
}

export async function fetchTargetedWeaknessExercise(
  weakness: UnderlyingLearningWeakness
): Promise<TargetedRevisionExercise> {
  // Synthesize a representative mistake payload for the weakness
  const latestExample = weakness.examplesFromUser[0];
  const representativeMistake: TrackedMistake = {
    id: weakness.associatedMistakeIds[0] || `weakness-${weakness.key}-${Date.now()}`,
    activityType: latestExample?.activityType || 'grammar',
    category: 'grammar',
    concept: weakness.title,
    userMistake: latestExample?.userMistake || '',
    correction: latestExample?.correction || '',
    explanationEnglish: weakness.patternExplanationEnglish,
    level: weakness.level,
    timestamp: new Date().toISOString(),
    consecutiveCorrect: weakness.consecutiveCorrect,
    timesIncorrect: weakness.timesEncountered,
    masteryStatus: weakness.status === 'mastered' ? 'mastered' : 'struggling',
    weaknessKey: weakness.key,
    weaknessTitle: weakness.title,
    weaknessProblemArea: weakness.problemArea,
    weaknessStatus: weakness.status,
    weaknessPatternExplanation: weakness.patternExplanationEnglish,
    sourceContext: latestExample?.context,
  };

  try {
    const res = await fetchLearning('/api/revision/generate-exercise', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mistake: representativeMistake }),
    });

    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }
    const exercise: TargetedRevisionExercise = await res.json();
    if (!exercise?.question || !Array.isArray(exercise.options) || !exercise.options.includes(exercise.correctAnswer) || !exercise.explanationEnglish) throw new Error('Incomplete revision exercise');
    return exercise;
  } catch (err) {
    console.warn('Falling back to local drill generator for weakness:', weakness.key, err);
    return weaknessAnalysisService.generateTargetedExerciseForWeakness(
      weakness.key,
      weakness.level,
      representativeMistake.id
    );
  }
}

export async function fetchBatchTargetedRevision(
  mistakes: TrackedMistake[]
): Promise<TargetedRevisionExercise[]> {
  try {
    const res = await fetchLearning('/api/revision/generate-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mistakes }),
    });

    if (!res.ok) {
      throw new Error(`Failed to generate batch revision: ${res.statusText}`);
    }

    const exercises: TargetedRevisionExercise[] = await res.json();
    if (!Array.isArray(exercises) || exercises.length !== mistakes.length || exercises.some(exercise => !exercise?.question || !Array.isArray(exercise.options) || !exercise.options.includes(exercise.correctAnswer))) throw new Error('Incomplete revision set');
    return exercises;
  } catch (err) {
    console.warn('Network error requesting batch revision exercises, generating locally:', err);
    return mistakes.map(createLocalFallbackExercise);
  }
}

function createLocalFallbackExercise(mistake: TrackedMistake): TargetedRevisionExercise {
  const weaknessKey = mistake.weaknessKey || 'case_akkusativ_vs_dativ';
  return weaknessAnalysisService.generateTargetedExerciseForWeakness(
    weaknessKey,
    mistake.level,
    mistake.id
  );
}
