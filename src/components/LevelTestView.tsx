import React, { useState, useEffect } from 'react';
import {
  Award,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowRight,
  RotateCcw,
  Sparkles,
  Loader2,
  TrendingUp,
} from 'lucide-react';
import { CEFRLevel, LevelTestQuestion } from '../types.ts';
import { LEVEL_TESTS } from '../data/levelCurriculum.ts';
import { CEFR_LEVELS } from '../data/levels.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';
import { exerciseProgressStorage } from '../services/exerciseProgressStorage.ts';

interface LevelTestViewProps {
  currentLevel: CEFRLevel;
  onAdvanceLevel?: (nextLevel: CEFRLevel) => void;
  onNavigateActivity?: (activity: any) => void;
}

export const LevelTestView: React.FC<LevelTestViewProps> = ({
  currentLevel,
  onAdvanceLevel,
  onNavigateActivity,
}) => {
  const [questions, setQuestions] = useState<LevelTestQuestion[]>(() => {
    return LEVEL_TESTS[currentLevel] || [];
  });
  const levelInfo = CEFR_LEVELS[currentLevel];

  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<Record<number, number>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isGeneratingTest, setIsGeneratingTest] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const difficultySublevel = exerciseProgressStorage.getDifficultySublevel(`test-${currentLevel}`, currentLevel);

  // Sync questions when level changes
  useEffect(() => {
    setQuestions(LEVEL_TESTS[currentLevel] || []);
    setCurrentIndex(0);
    setUserAnswers({});
    setIsSubmitted(false);
    setNotice(null);
  }, [currentLevel]);

  const currentQ = questions[currentIndex];

  const handleSelectOption = (optIndex: number) => {
    if (userAnswers[currentIndex] !== undefined) return;
    setUserAnswers((prev) => ({ ...prev, [currentIndex]: optIndex }));

    if (!currentQ) return;

    const isCorrect = optIndex === currentQ.correctIndex;

    // Track progress in storage
    exerciseProgressStorage.recordAttempt({
      id: currentQ.id || `test-${currentLevel}-q${currentIndex}`,
      activityType: 'test',
      level: currentLevel,
      skillOrConcept: `Einstufungstest (${currentLevel})`,
      questionSnippet: currentQ.question,
      isCorrect,
    });

    if (!isCorrect) {
      mistakeStorage.recordMistake({
        activityType: 'test',
        category: 'grammar',
        concept: `Einstufungstest: ${currentQ.question.slice(0, 50)}...`,
        userMistake: currentQ.options[optIndex],
        correction: currentQ.options[currentQ.correctIndex],
        explanationEnglish: currentQ.explanationEnglish,
        level: currentLevel,
        sourceContext: currentQ.question,
      });
    }
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setIsSubmitted(true);
    }
  };

  const handleReset = () => {
    setCurrentIndex(0);
    setUserAnswers({});
    setIsSubmitted(false);
  };

  // Generate a BRAND NEW set of diagnostic test questions
  const handleGenerateFreshTest = async () => {
    setIsGeneratingTest(true);
    setNotice(null);

    try {
      const mastered = exerciseProgressStorage.getMasteredSnippets('test', currentLevel);
      const existing = questions.map((q) => q.question);
      const excludeQuestions = Array.from(new Set([...mastered, ...existing]));

      const res = await fetch('/api/adaptive/generate-test-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: currentLevel,
          count: 3,
          excludeQuestions,
          difficultySublevel,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to generate test questions');
      }

      const newQuestions: LevelTestQuestion[] = await res.json();
      setQuestions(newQuestions);
      setCurrentIndex(0);
      setUserAnswers({});
      setIsSubmitted(false);
      setNotice(`✨ Generated ${newQuestions.length} brand new diagnostic questions!`);
    } catch (e) {
      console.error('Error generating fresh test questions:', e);
      setNotice('Could not generate new test questions. Please try again.');
    } finally {
      setIsGeneratingTest(false);
      setTimeout(() => setNotice(null), 5000);
    }
  };

  const correctCount = questions.filter(
    (q, idx) => userAnswers[idx] === q.correctIndex
  ).length;

  const scorePercentage = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const isPassed = scorePercentage >= 70;

  const nextLevelMap: Record<CEFRLevel, CEFRLevel | null> = {
    A1: 'A2',
    A2: 'B1',
    B1: 'B2',
    B2: null,
  };
  const nextLevel = nextLevelMap[currentLevel];

  return (
    <div id="level-test-view" className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-4xl mx-auto w-full space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-stone-900 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
              {levelInfo.name} Einstufungstest ({currentLevel})
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300">
              CEFR {currentLevel}
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-300 dark:border-stone-700 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-amber-700 dark:text-amber-400" />
              <span>Nuance Sub-level {difficultySublevel}/5</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            Formal CEFR competency test. Questions test grammar mastery, syntax, and sentence mechanics. When completed, generate fresh questions without recycling old ones.
          </p>
        </div>

        {!isSubmitted && (
          <div className="text-xs text-stone-500 self-start sm:self-auto font-medium">
            Question {currentIndex + 1} of {questions.length}
          </div>
        )}
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2 shadow-2xs animate-in fade-in">
          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {!isSubmitted && currentQ ? (
        <div className="bg-white dark:bg-stone-900 p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-5">
          {/* Progress Bar */}
          <div className="w-full bg-stone-100 dark:bg-stone-800 h-2 rounded-full overflow-hidden">
            <div
              className="bg-amber-700 h-full transition-all duration-300"
              style={{
                width: `${((currentIndex + (userAnswers[currentIndex] !== undefined ? 1 : 0)) / questions.length) * 100}%`,
              }}
            />
          </div>

          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
              Diagnostic Question {currentIndex + 1}
            </span>
            <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 mt-1">
              {currentQ.question}
            </h3>
          </div>

          {/* Options */}
          <div className="space-y-2">
            {currentQ.options.map((opt, optIdx) => {
              const isSelected = userAnswers[currentIndex] === optIdx;
              const isAnswered = userAnswers[currentIndex] !== undefined;
              const isCorrectOpt = optIdx === currentQ.correctIndex;

              let style =
                'bg-stone-50 dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-750 text-stone-800 dark:text-stone-200 border-stone-200 dark:border-stone-700';

              if (isAnswered) {
                if (isCorrectOpt) {
                  style =
                    'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold';
                } else if (isSelected) {
                  style =
                    'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-200';
                }
              }

              return (
                <button
                  key={optIdx}
                  onClick={() => handleSelectOption(optIdx)}
                  disabled={isAnswered}
                  className={`w-full p-3.5 rounded-xl border text-left text-xs sm:text-sm font-medium transition-all flex items-center justify-between ${style}`}
                >
                  <span>{opt}</span>
                  {isAnswered && isCorrectOpt && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  )}
                  {isAnswered && isSelected && !isCorrectOpt && (
                    <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Explanation in English if answered */}
          {userAnswers[currentIndex] !== undefined && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-200 space-y-1 animate-in fade-in">
              <span className="font-bold flex items-center gap-1.5 text-amber-900 dark:text-amber-300">
                <HelpCircle className="w-3.5 h-3.5" /> Explanation (English):
              </span>
              <p className="leading-relaxed">{currentQ.explanationEnglish}</p>
            </div>
          )}

          {/* Next Button */}
          {userAnswers[currentIndex] !== undefined && (
            <div className="pt-2 flex justify-end">
              <button
                onClick={handleNext}
                className="px-5 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-all active:scale-95"
              >
                <span>{currentIndex + 1 === questions.length ? 'Submit & View Score' : 'Next Question'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Results View */
        <div className="bg-white dark:bg-stone-900 p-6 sm:p-8 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs text-center space-y-5 max-w-xl mx-auto animate-in fade-in">
          <div
            className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center font-bold text-2xl shadow-xs ${
              isPassed
                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300'
            }`}
          >
            {isPassed ? <Award className="w-8 h-8" /> : '✓'}
          </div>

          <div>
            <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100">
              {isPassed ? `Congratulations! You Passed CEFR ${currentLevel}` : `CEFR ${currentLevel} Review Needed`}
            </h3>
            <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
              You scored <span className="font-bold text-amber-800 dark:text-amber-400">{scorePercentage}%</span> ({correctCount}/{questions.length} correct).
            </p>
          </div>

          <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 text-xs text-stone-700 dark:text-stone-300 text-left space-y-2">
            <span className="font-bold text-stone-900 dark:text-stone-100 block">
              Level Assessment Summary (English):
            </span>
            {isPassed ? (
              <p>
                Your performance demonstrates solid competence in {currentLevel} grammar structures and vocabulary. You can advance to the next CEFR level, or generate fresh test questions to challenge yourself with new material!
              </p>
            ) : (
              <p>
                Targeted mistakes have been saved to your Weak Points revision hub. We recommend reviewing the {currentLevel} Grammar and Vocabulary sections, practicing conversation with Lukas, and trying new diagnostic questions.
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 flex-wrap">
            {/* Action 1: Generate Fresh Test Questions */}
            <button
              id="generate-fresh-test-btn"
              disabled={isGeneratingTest}
              onClick={handleGenerateFreshTest}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all active:scale-95 disabled:opacity-50"
            >
              {isGeneratingTest ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Generating New Questions...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Generate Fresh Test (No Repeats)</span>
                </>
              )}
            </button>

            <button
              onClick={handleReset}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-200 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry This Set</span>
            </button>

            {isPassed && nextLevel && onAdvanceLevel && (
              <button
                onClick={() => onAdvanceLevel(nextLevel)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs"
              >
                <span>Advance to CEFR {nextLevel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
