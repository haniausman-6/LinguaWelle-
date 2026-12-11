import React from 'react';
import {
  Trophy,
  RotateCcw,
  BookOpen,
  AlertTriangle,
  Sparkles,
  Volume2,
  CheckCircle2,
  ArrowRight,
  BookmarkPlus,
  HelpCircle,
} from 'lucide-react';
import { VocabularySessionReview, FlashcardItem } from '../types.ts';

interface VocabularySessionReviewViewProps {
  review: VocabularySessionReview;
  onRestartPractice: (filter?: 'all' | 'struggling') => void;
  onBackToDeck: () => void;
  onGenerateNewWords?: () => void;
  isGeneratingNew?: boolean;
}

export const VocabularySessionReviewView: React.FC<VocabularySessionReviewViewProps> = ({
  review,
  onRestartPractice,
  onBackToDeck,
  onGenerateNewWords,
  isGeneratingNew = false,
}) => {
  const playAudio = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'de-DE';
    utterance.rate = 0.88;
    window.speechSynthesis.speak(utterance);
  };

  const accuracyPercent = review.totalPracticed > 0
    ? Math.round((review.correctCount / review.totalPracticed) * 100)
    : 100;

  return (
    <div id="vocabulary-session-review-container" className="max-w-3xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Top Banner / Performance Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-br from-stone-900 to-stone-950 text-white shadow-xl border border-stone-800 relative overflow-hidden">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-semibold mb-2">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>Session Completed • CEFR {review.level}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-50">
              Vocabulary Session Review
            </h2>
            <p className="text-xs sm:text-sm text-stone-400 mt-1 max-w-md">
              Here is your comprehensive study breakdown, including new items, words needing attention, useful phrases, and key grammar notes.
            </p>
          </div>

          <div className="flex items-center gap-4 bg-white/10 dark:bg-black/30 p-4 rounded-xl backdrop-blur-xs border border-white/10 shrink-0">
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-black text-amber-400">
                {accuracyPercent}%
              </div>
              <div className="text-[11px] font-medium text-stone-300 uppercase tracking-wider">
                Accuracy
              </div>
            </div>
            <div className="h-8 w-px bg-white/20" />
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-black text-stone-100">
                {review.totalPracticed}
              </div>
              <div className="text-[11px] font-medium text-stone-300 uppercase tracking-wider">
                Cards Reviewed
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="relative z-10 mt-6 pt-4 border-t border-white/10 flex flex-wrap gap-2.5">
          {onGenerateNewWords && (
            <button
              id="generate-new-vocabulary-btn"
              disabled={isGeneratingNew}
              onClick={onGenerateNewWords}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition-all active:scale-95"
            >
              <Sparkles className="w-4 h-4 text-amber-200" />
              <span>{isGeneratingNew ? 'Generating Brand New Words...' : 'Generate Brand New Words (No Repeats)'}</span>
            </button>
          )}

          {review.struggledWords.length > 0 && (
            <button
              id="practice-struggling-words-btn"
              onClick={() => onRestartPractice('struggling')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-sm transition-all active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Review {review.struggledWords.length} Struggling Words</span>
            </button>
          )}

          <button
            id="practice-next-session-btn"
            onClick={() => onRestartPractice('all')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-100 text-xs sm:text-sm font-semibold flex items-center gap-2 border border-stone-700 transition-all active:scale-95"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>Practice Another Batch</span>
          </button>

          <button
            id="back-to-deck-btn"
            onClick={onBackToDeck}
            className="min-h-[44px] px-4 py-2 rounded-xl text-stone-300 hover:text-white hover:bg-white/10 text-xs sm:text-sm font-medium transition-colors"
          >
            Card Deck Library
          </button>
        </div>
      </div>

      {/* 1. Words the learner got wrong (Struggled Words) */}
      {review.struggledWords.length > 0 && (
        <section id="review-struggled-words" className="p-5 sm:p-6 rounded-2xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-900/40 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 flex items-center justify-center font-bold">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-rose-900 dark:text-rose-200">
                Words to Practice Again ({review.struggledWords.length})
              </h3>
              <p className="text-xs text-rose-700 dark:text-rose-300/80">
                These cards have been scheduled for frequent smart repetition.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {review.struggledWords.map((card) => (
              <div
                key={card.id}
                className="p-3.5 rounded-xl bg-white dark:bg-stone-900 border border-rose-200 dark:border-rose-900/60 shadow-2xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-stone-900 dark:text-stone-100">
                    {card.article ? `${card.article} ` : ''}{card.german}
                  </span>
                  <button
                    onClick={() => playAudio(card.german)}
                    aria-label={`Listen to ${card.german}`}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-xs font-medium text-stone-600 dark:text-stone-400">
                  {card.english}
                </div>
                {card.plural && (
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">
                    Plural: <span className="font-semibold">{card.plural}</span>
                  </div>
                )}
                {card.usageNote && (
                  <div className="text-[11px] text-amber-800 dark:text-amber-300/90 bg-amber-50 dark:bg-amber-950/30 p-1.5 rounded-lg border border-amber-200/50 dark:border-amber-800/40">
                    💡 {card.usageNote}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 2. New Vocabulary Encountered */}
      {review.newVocabulary.length > 0 && (
        <section id="review-new-vocabulary" className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 flex items-center justify-center font-bold">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                New Vocabulary ({review.newVocabulary.length})
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Words practiced during this session
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {review.newVocabulary.map((card) => (
              <div
                key={card.id}
                className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200/70 dark:border-stone-800 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-stone-900 dark:text-stone-100">
                      {card.article ? `${card.article} ` : ''}{card.german}
                    </span>
                    <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded-md bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300">
                      {card.wordType}
                    </span>
                  </div>
                  <button
                    onClick={() => playAudio(card.german)}
                    aria-label={`Listen to ${card.german}`}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-xs text-stone-600 dark:text-stone-300">
                  {card.english}
                </div>
                {card.exampleSentence && (
                  <div className="text-xs text-stone-500 dark:text-stone-400 italic pt-1 border-t border-stone-200/50 dark:border-stone-800">
                    "{card.exampleSentence}"
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Useful Phrases from the Session */}
      {review.usefulPhrases.length > 0 && (
        <section id="review-useful-phrases" className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Useful Phrases & Real Contexts
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Authentic phrases ready to use in conversation
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {review.usefulPhrases.map((phrase, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200/70 dark:border-stone-800 flex items-start justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <span>{phrase.german}</span>
                    <button
                      onClick={() => playAudio(phrase.german)}
                      aria-label="Listen to phrase"
                      className="p-1 rounded text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                    >
                      <Volume2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="text-xs text-stone-600 dark:text-stone-400">
                    {phrase.english}
                  </div>
                  {phrase.note && (
                    <div className="text-[11px] text-stone-500 dark:text-stone-400">
                      Context: {phrase.note}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Important Usage & Grammar Notes */}
      {review.usageNotes.length > 0 && (
        <section id="review-usage-notes" className="p-5 sm:p-6 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200 flex items-center justify-center font-bold">
              <BookmarkPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-amber-950 dark:text-amber-100">
                Key Usage & Grammar Notes
              </h3>
              <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                Important rules to remember for your next conversation
              </p>
            </div>
          </div>

          <ul className="space-y-2 text-xs sm:text-sm text-stone-800 dark:text-stone-200">
            {review.usageNotes.map((note, idx) => (
              <li key={idx} className="flex items-start gap-2 bg-white/70 dark:bg-stone-900/60 p-2.5 rounded-lg border border-amber-200/60 dark:border-amber-900/30">
                <span className="text-amber-600 dark:text-amber-400 font-bold shrink-0">•</span>
                <span>{note}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};
