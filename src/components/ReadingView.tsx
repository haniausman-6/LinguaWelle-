import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Volume2,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Sparkles,
  Loader2,
  Award,
  TrendingUp,
  RotateCcw,
} from 'lucide-react';
import { CEFRLevel, ReadingPassage } from '../types.ts';
import { LEVEL_READINGS } from '../data/levelCurriculum.ts';
import { CEFR_LEVELS } from '../data/levels.ts';
import { speechService } from '../services/speechService.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';
import { exerciseProgressStorage } from '../services/exerciseProgressStorage.ts';
import { achievementService } from '../services/achievementService.ts';

interface ReadingViewProps {
  currentLevel: CEFRLevel;
}

export const ReadingView: React.FC<ReadingViewProps> = ({ currentLevel }) => {
  const levelInfo = CEFR_LEVELS[currentLevel];

  // Dynamic reading passage support
  const [reading, setReading] = useState<ReadingPassage>(() => {
    return LEVEL_READINGS[currentLevel];
  });
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGeneratingNew, setIsGeneratingNew] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);
  const [, setProgressTick] = useState(0);

  // Subscribe to progress
  useEffect(() => {
    const unsub = exerciseProgressStorage.subscribe(() => {
      setProgressTick((prev) => prev + 1);
    });
    return unsub;
  }, []);

  // Sync when level changes
  useEffect(() => {
    setReading(LEVEL_READINGS[currentLevel]);
    setSelectedAnswers({});
    setFeedbackNotice(null);
  }, [currentLevel]);

  const difficultySublevel = exerciseProgressStorage.getDifficultySublevel(`reading-${currentLevel}`, currentLevel);

  const handleSelectAnswer = (qIndex: number, optionIndex: number) => {
    if (selectedAnswers[qIndex] !== undefined) return;
    setSelectedAnswers((prev) => ({ ...prev, [qIndex]: optionIndex }));

    const q = reading.questions[qIndex];
    if (!q) return;

    const isCorrect = optionIndex === q.correctIndex;

    // Track mastery progress
    exerciseProgressStorage.recordAttempt({
      id: `reading-${reading.id}-q${qIndex}`,
      activityType: 'lesen',
      level: currentLevel,
      skillOrConcept: `Leseverstehen: ${reading.title}`,
      questionSnippet: q.question,
      isCorrect,
    });

    achievementService.recordActivity('lesen');

    if (!isCorrect) {
      mistakeStorage.recordMistake({
        activityType: 'lesen',
        category: 'comprehension',
        concept: `Leseverstehen: ${reading.title}`,
        userMistake: q.options[optionIndex],
        correction: q.options[q.correctIndex],
        explanationEnglish: q.explanationEnglish,
        level: currentLevel,
        sourceContext: q.question,
      });
    }
  };

  const handleReadAloud = () => {
    if (isPlaying) {
      speechService.cancelSpeech();
      setIsPlaying(false);
      return;
    }
    setIsPlaying(true);
    speechService.speak(reading.germanText, {
      rate: currentLevel === 'A1' ? 0.8 : currentLevel === 'A2' ? 0.88 : 0.95,
      onEnd: () => setIsPlaying(false),
      onError: () => setIsPlaying(false),
    });
  };

  const handleGenerateFreshPassage = async () => {
    setIsGeneratingNew(true);
    setFeedbackNotice(null);

    try {
      const res = await fetch('/api/adaptive/generate-reading', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: currentLevel,
          excludeTitles: [reading.title],
          difficultySublevel,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to generate reading passage');
      }

      const newPassage: ReadingPassage = await res.json();
      setReading(newPassage);
      setSelectedAnswers({});
      setFeedbackNotice(`✨ Fresh reading passage generated: "${newPassage.title}"!`);
    } catch (e) {
      console.error('Error generating adaptive reading:', e);
      setFeedbackNotice('Could not generate a new passage right now. Please try again.');
    } finally {
      setIsGeneratingNew(false);
      setTimeout(() => setFeedbackNotice(null), 5000);
    }
  };

  if (!reading) return null;

  const answeredCount = Object.keys(selectedAnswers).length;
  const isFinished = answeredCount === reading.questions.length && reading.questions.length > 0;
  const correctCount = reading.questions.filter((q, idx) => selectedAnswers[idx] === q.correctIndex).length;
  const isAced = isFinished && correctCount === reading.questions.length;

  return (
    <div id="reading-view" className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-5xl mx-auto w-full space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-stone-900 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
              {levelInfo.name} Leseverstehen ({currentLevel})
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300">
              {currentLevel}
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-300 dark:border-stone-700 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-amber-700 dark:text-amber-400" />
              <span>Nuance Sub-level {difficultySublevel}/5</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            Authentic German reading comprehension calibrated precisely to CEFR {currentLevel} sentence complexity. Once completed, generate fresh passages so learning never stops!
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <button
            id="generate-fresh-reading-btn"
            disabled={isGeneratingNew}
            onClick={handleGenerateFreshPassage}
            className="px-3 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all active:scale-95 disabled:opacity-50"
            title="Generate a brand new passage testing the same CEFR level"
          >
            {isGeneratingNew ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Generating Passage...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate Fresh Passage</span>
              </>
            )}
          </button>

          <button
            onClick={handleReadAloud}
            className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 shadow-xs ${
              isPlaying
                ? 'bg-amber-800 text-white animate-pulse'
                : 'bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span>{isPlaying ? 'Stop' : 'Listen'}</span>
          </button>
        </div>
      </div>

      {feedbackNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2 shadow-2xs animate-in fade-in">
          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackNotice}</span>
        </div>
      )}

      {/* Completion & Next Material Banner */}
      {isFinished && (
        <div
          className={`p-4 sm:p-5 rounded-2xl border shadow-xs animate-in fade-in flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isAced
              ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800'
              : 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800'
          }`}
        >
          <div className="flex items-center gap-3">
            <Award className={`w-8 h-8 shrink-0 ${isAced ? 'text-emerald-600' : 'text-amber-600'}`} />
            <div>
              <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {isAced
                  ? 'Passage Mastered! Ready for new reading material'
                  : `Comprehension Questions Answered (${correctCount}/${reading.questions.length})`}
              </h4>
              <p className="text-xs text-stone-600 dark:text-stone-300">
                {isAced
                  ? 'You aced every question on this text. Generate a fresh passage to practice new vocabulary and situations.'
                  : 'Great practice. You can generate a fresh passage to test your skills in another context.'}
              </p>
            </div>
          </div>

          <button
            disabled={isGeneratingNew}
            onClick={handleGenerateFreshPassage}
            className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate Next Passage (No Repeats)</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Reading Passage + Glossary */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white dark:bg-stone-900 p-5 sm:p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                Text für Niveau {currentLevel}
              </span>
              <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 mt-0.5">
                {reading.title}
              </h3>
            </div>

            <div className="p-4 rounded-xl bg-stone-50/70 dark:bg-stone-800/40 border border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 text-sm sm:text-base leading-relaxed whitespace-pre-line font-serif">
              {reading.germanText}
            </div>
          </div>

          {/* Vocabulary Glossary in English */}
          <div className="bg-white dark:bg-stone-900 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-amber-700" />
              English Vocabulary Glossary
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {Object.entries(reading.englishGlossary).map(([term, definition], idx) => (
                <div
                  key={idx}
                  className="p-2 rounded-lg bg-stone-50 dark:bg-stone-800 text-xs flex items-center justify-between border border-stone-100 dark:border-stone-800"
                >
                  <span className="font-bold text-stone-900 dark:text-stone-100">{term}</span>
                  <span className="text-stone-500 dark:text-stone-400">= {definition}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Reading Comprehension Questions */}
        <div className="lg:col-span-5 space-y-4">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-400 block px-1">
            Comprehension Questions
          </span>

          {reading.questions.map((q, qIndex) => {
            const userAnswer = selectedAnswers[qIndex];
            const isAnswered = userAnswer !== undefined;
            const isCorrect = isAnswered && userAnswer === q.correctIndex;

            return (
              <div
                key={qIndex}
                className="bg-white dark:bg-stone-900 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100">
                    {qIndex + 1}. {q.question}
                  </h4>
                  {isAnswered && (
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0 ${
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

                <div className="space-y-1.5">
                  {q.options.map((opt, optIndex) => {
                    const isSelected = userAnswer === optIndex;
                    const isTheCorrectOne = optIndex === q.correctIndex;
                    let style =
                      'bg-stone-50 dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-750 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700';

                    if (isAnswered) {
                      if (isTheCorrectOne) {
                        style =
                          'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold';
                      } else if (isSelected) {
                        style =
                          'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-200';
                      }
                    }

                    return (
                      <button
                        key={optIndex}
                        onClick={() => handleSelectAnswer(qIndex, optIndex)}
                        disabled={isAnswered}
                        className={`w-full p-2.5 rounded-xl border text-left text-xs font-medium transition-all ${style}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {isAnswered && (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-200 space-y-1">
                    <span className="font-bold flex items-center gap-1 text-amber-900 dark:text-amber-300">
                      <HelpCircle className="w-3.5 h-3.5" /> Explanation (English):
                    </span>
                    <p>{q.explanationEnglish}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
