import { buildDailyPractice, DAILY_TOPICS } from '../data/dailyPracticeBank.ts';
import { fetchLearning } from '../services/moduleRequest.ts';
import React, { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowRight,
  RotateCcw,
  Award,
  Sparkles,
  Loader2,
  Layers,
  Check,
  TrendingUp,
} from 'lucide-react';
import { CEFRLevel, ExerciseItem, LearningActivitySource } from '../types.ts';
import { LEVEL_EXERCISES } from '../data/levelCurriculum.ts';
import { CEFR_LEVELS } from '../data/levels.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';
import { exerciseProgressStorage } from '../services/exerciseProgressStorage.ts';

interface ExercisesViewProps {
  currentLevel: CEFRLevel;
  onNavigateActivity?: (activity: any) => void;
}

export const ExercisesView: React.FC<ExercisesViewProps> = ({ currentLevel, onNavigateActivity }) => {
  const levelInfo = CEFR_LEVELS[currentLevel];

  // Base list of exercises (initial static + dynamically generated)
  const [exercises, setExercises] = useState<ExerciseItem[]>(() => {
    return LEVEL_EXERCISES[currentLevel] || [];
  });

  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [isGeneratingNew, setIsGeneratingNew] = useState(false);
  const [generationFeedback, setGenerationFeedback] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | 'word-order' | 'grammar' | 'mastered'>('all');
  const [progressTick, setProgressTick] = useState(0);

  // Subscribe to exercise progress changes
  useEffect(() => {
    const unsub = exerciseProgressStorage.subscribe(() => {
      setProgressTick((prev) => prev + 1);
    });
    return unsub;
  }, []);

  // When level changes, load exercises for that level
  useEffect(() => {
    setExercises(LEVEL_EXERCISES[currentLevel] || []);
    setSelectedAnswers({});
    setGenerationFeedback(null);
  }, [currentLevel]);

  // Overall statistics
  const currentSublevel = useMemo(() => {
    return exerciseProgressStorage.getDifficultySublevel(`Drills-${currentLevel}`, currentLevel);
  }, [currentLevel, progressTick]);

  const handleSelectOption = (exerciseId: string, option: string, isCorrectOption: boolean) => {
    if (selectedAnswers[exerciseId] !== undefined) return;
    setSelectedAnswers((prev) => ({ ...prev, [exerciseId]: option }));

    const ex = exercises.find((e) => e.id === exerciseId);
    if (!ex) return;

    const actType: LearningActivitySource = ex.type === 'word-order' ? 'satzbildung' : 'exercises';

    // 1. Record progress & mastery status
    exerciseProgressStorage.recordAttempt({
      id: ex.id,
      activityType: actType,
      level: currentLevel,
      skillOrConcept: ex.instructionEnglish || ex.question,
      questionSnippet: ex.question,
      isCorrect: isCorrectOption,
    });

    // 2. If incorrect, record in global mistake storage for targeted revision
    if (!isCorrectOption) {
      mistakeStorage.recordMistake({
        activityType: actType,
        category: ex.type === 'word-order' ? 'word-order' : 'grammar',
        concept: ex.instructionEnglish || ex.question,
        userMistake: option,
        correction: ex.correctAnswer,
        explanationEnglish: ex.explanationEnglish,
        level: currentLevel,
        sourceContext: ex.question,
      });
    }
  };

  // Generate BRAND NEW exercises testing the skill at the appropriate level without repeating old ones
  const handleGenerateNewExercises = async (advanceDifficulty = false) => {
    setIsGeneratingNew(true);
    setGenerationFeedback(null);

    try {
      const masteredSnippets = exerciseProgressStorage.getMasteredSnippets('exercises', currentLevel);
      const existingSnippets = exercises.map((e) => e.question);
      const excludeSnippets = Array.from(new Set([...masteredSnippets, ...existingSnippets]));

      const targetSublevel = advanceDifficulty ? Math.min(currentSublevel + 1, 5) : currentSublevel;

      const res = await fetchLearning('/api/adaptive/generate-exercises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: currentLevel,
          activityType: 'exercises',
          skillOrConcept: `${levelInfo.name} Core Grammar & Satzbildung (Niveau ${currentLevel})`,
          excludeSnippets,
          difficultySublevel: targetSublevel,
          count: 3,
        }),
      });

      if (!res.ok) {
        throw new Error('Could not generate exercises from server');
      }

      const newExercises: ExerciseItem[] = await res.json();
      if (!Array.isArray(newExercises) || !newExercises.length || newExercises.some(ex => !ex.id || !ex.question || !Array.isArray(ex.options) || !ex.options.includes(ex.correctAnswer) || typeof ex.explanationEnglish !== 'string')) throw new Error('The new questions were incomplete. Your existing exercises are still here.');
      if (newExercises.length > 0) {
        // Replace current set with fresh ones so user moves forward
        setExercises(newExercises);
        setSelectedAnswers({});
        setGenerationFeedback(
          `✨ Loaded ${newExercises.length} fresh, non-repeating exercises testing ${currentLevel} competencies!`
        );
      }
    } catch (e) {
      console.error('Failed to generate adaptive exercises:', e);
      const bankQuestions = buildDailyPractice({ level: currentLevel, topics: DAILY_TOPICS[currentLevel].slice(0, 3), count: 12, extra: true, seed: `exercises-${Date.now()}`, previous: exercises.map(exercise => exercise.question) }).questions.filter(question => question.section === 'grammar' && question.format === 'choice' && question.options.includes(question.answer)).slice(0, 6);
      if (bankQuestions.length) {
        setExercises(bankQuestions.map((question, index) => ({ id: `practice-bank-${currentLevel}-${Date.now()}-${index}`, level: currentLevel, type: 'multiple-choice', question: question.prompt, options: question.options, correctAnswer: question.answer, instructionEnglish: 'Choose the answer that completes the sentence.', explanationEnglish: question.explanation })));
        setSelectedAnswers({});
        setActiveFilter('all');
        setGenerationFeedback('The AI tutor is unavailable, so this set uses the built-in practice bank. Your answers still count toward your progress.');
      } else setGenerationFeedback(e instanceof Error ? e.message : 'New exercises are unavailable. You can retry this set.');
    } finally {
      setIsGeneratingNew(false);
      setTimeout(() => setGenerationFeedback(null), 5000);
    }
  };

  const handleResetCurrent = () => {
    setSelectedAnswers({});
  };

  const filteredExercises = useMemo(() => {
    return exercises.filter((ex) => {
      const status = exerciseProgressStorage.getStatus(ex.id);
      if (activeFilter === 'mastered') return status === 'mastered';
      if (activeFilter === 'word-order') return ex.type === 'word-order';
      if (activeFilter === 'grammar') return ex.type !== 'word-order';
      return true;
    });
  }, [exercises, activeFilter, progressTick]);

  const answeredCount = Object.keys(selectedAnswers).length;
  const isFinished = answeredCount === exercises.length && exercises.length > 0;
  const correctCount = exercises.filter((ex) => selectedAnswers[ex.id] === ex.correctAnswer).length;
  const isAced = isFinished && correctCount === exercises.length;

  return (
    <div id="exercises-view" className="min-w-0 min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 max-w-4xl mx-auto w-full space-y-6">
      {/* Header Banner */}
      <div className="lw-module-intro bg-white dark:bg-stone-900 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
              Practice exercises
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300">
              {currentLevel}
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-300 dark:border-stone-700 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-amber-700 dark:text-amber-400" />
              <span>Practice difficulty {currentSublevel}/5</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            Tap an answer to practise grammar and word order. Read the explanation after each question, then revise anything you missed.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <span className="px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-300">
            Score: {correctCount}/{exercises.length}
          </span>

          <button
            id="generate-fresh-drills-btn"
            disabled={isGeneratingNew}
            onClick={() => handleGenerateNewExercises(false)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-all active:scale-95 disabled:opacity-50"
            title="Generate new exercises testing the same skill"
          >
            {isGeneratingNew ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Generating...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>New exercises</span>
              </>
            )}
          </button>

          <button
            onClick={handleResetCurrent}
            className="p-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 transition-colors"
            title="Reset answers on current view"
            aria-label="Reset answers on current view"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Generation Feedback Notification */}
      {generationFeedback && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2 shadow-2xs animate-in fade-in">
          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{generationFeedback}</span>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `All exercises (${exercises.length})` },
            { id: 'word-order', label: 'Word order' },
            { id: 'grammar', label: 'Grammar' },
            { id: 'mastered', label: 'Mastered' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveFilter(tab.id as any)}
              aria-pressed={activeFilter === tab.id}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                activeFilter === tab.id
                  ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Continuous Adaptive Learning Banner (When set is finished) */}
      {isFinished && (
        <div
          id="adaptive-completion-banner"
          className={`p-5 rounded-2xl border shadow-xs animate-in fade-in space-y-3 ${
            isAced
              ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800'
              : 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  isAced
                    ? 'bg-emerald-200 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200'
                    : 'bg-amber-200 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200'
                }`}
              >
                {isAced ? <Award className="w-6 h-6" /> : <Layers className="w-6 h-6" />}
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                  {isAced
                    ? 'Every answer correct — lovely work!'
                    : `Exercise Set Completed (${correctCount}/${exercises.length})`}
                </h4>
                <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5 leading-relaxed">
                  {isAced
                    ? 'You answered this set correctly. Keep practising in new contexts to strengthen your skills over time.'
                    : 'Your missed answers have been saved in mistake revision. Retry them here or practise the underlying rule.'}
                </p>
              </div>
            </div>

            {/* Next Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                id="generate-next-exercises-btn"
                disabled={isGeneratingNew}
                onClick={() => handleGenerateNewExercises(false)}
                className="px-4 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all active:scale-95 disabled:opacity-50"
              >
                {isGeneratingNew ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating New Set...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>New exercise set</span>
                  </>
                )}
              </button>

              {!isAced && <button className="lw-button-secondary" onClick={() => setSelectedAnswers(previous => Object.fromEntries(Object.entries(previous).filter(([id, answer]) => exercises.find(ex => ex.id === id)?.correctAnswer === answer)))}>Retry missed answers</button>}
              {!isAced && onNavigateActivity && (
                <button
                  onClick={() => onNavigateActivity('revision')}
                  className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-750 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
                >
                  <span>Review Weak Points</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Exercises List */}
      <div className="space-y-4">
        {filteredExercises.length === 0 ? (
          <div className="text-center py-10 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-6 text-stone-500 text-xs">
            <p>No exercises match this filter yet.</p>
            <button className="lw-button-secondary mt-3" onClick={() => setActiveFilter('all')}>Show all exercises</button>
          </div>
        ) : (
          filteredExercises.map((ex, index) => {
            const userAnswer = selectedAnswers[ex.id];
            const isAnswered = userAnswer !== undefined;
            const isCorrect = isAnswered && userAnswer === ex.correctAnswer;
            const masteryStatus = exerciseProgressStorage.getStatus(ex.id);

            return (
              <div
                key={ex.id}
                className="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                        Exercise {index + 1} ({ex.type.replace('-', ' ')})
                      </span>

                      {/* Mastery Status Badge (Rule 8) */}
                      {masteryStatus === 'mastered' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300/40 flex items-center gap-1">
                          <Check className="w-3 h-3" /> Mastered
                        </span>
                      )}
                      {masteryStatus === 'learning' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/40">
                          Learning
                        </span>
                      )}
                      {masteryStatus === 'needs_review' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300/40">
                          Needs Review
                        </span>
                      )}
                      {masteryStatus === 'new' && (
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                          New
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                      Instruction: {ex.instructionEnglish}
                    </p>
                    <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 mt-2 font-mono">
                      {ex.question}
                    </h3>
                  </div>

                  {isAnswered && (
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1 shrink-0 ${
                        isCorrect
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                      }`}
                    >
                      {isCorrect ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      {isCorrect ? 'Correct' : 'Incorrect'}
                    </span>
                  )}
                </div>

                {/* Options Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {(ex.options || []).map((option, optIdx) => {
                    const isSelected = userAnswer === option;
                    const isTheCorrectAnswer = option === ex.correctAnswer;

                    let optionStyle =
                      'bg-stone-50 dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-750 text-stone-800 dark:text-stone-200 border-stone-200 dark:border-stone-700';

                    if (isAnswered) {
                      if (isTheCorrectAnswer) {
                        optionStyle =
                          'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold';
                      } else if (isSelected) {
                        optionStyle =
                          'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-200';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        onClick={() => handleSelectOption(ex.id, option, isTheCorrectAnswer)}
                        disabled={isAnswered}
                        className={`p-3 rounded-xl border text-left text-xs sm:text-sm font-medium transition-all ${optionStyle}`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>

                {/* English Explanation */}
                {isAnswered && (
                  <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-200 space-y-1 animate-in fade-in">
                    <span className="font-bold flex items-center gap-1.5 text-amber-900 dark:text-amber-300">
                      <HelpCircle className="w-3.5 h-3.5" /> Explanation (English):
                    </span>
                    <p className="leading-relaxed">{ex.explanationEnglish}</p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
