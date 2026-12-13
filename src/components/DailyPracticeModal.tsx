import { useAccessibleDialog } from '../hooks/useAccessibleDialog.ts';
import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Play,
  RotateCcw,
  BookOpen,
  Sliders,
  FileText,
  PenTool,
  MessageSquare,
  Award,
  ChevronRight,
  PartyPopper,
  Headphones,
} from 'lucide-react';
import { CEFRLevel, DailyPracticePlan, DailyPracticeItem } from '../types.ts';
import { dailyPracticeService } from '../services/dailyPracticeService.ts';

interface DailyPracticeModalProps {
  isOpen: boolean;
  currentLevel: CEFRLevel;
  onClose: () => void;
  onLaunchActivity: (activityType: any, item?: DailyPracticeItem) => void;
}

export const DailyPracticeModal: React.FC<DailyPracticeModalProps> = ({
  isOpen,
  currentLevel,
  onClose,
  onLaunchActivity,
}) => {
  const [plan, setPlan] = useState<DailyPracticePlan>(() =>
    dailyPracticeService.getPlan(currentLevel)
  );

  const [currentIndex, setCurrentIndex] = useState(() => {
    const p = dailyPracticeService.getPlan(currentLevel);
    const firstIncomplete = p.items.findIndex(
      (item) => !p.completedItemIds.includes(item.id)
    );
    return firstIncomplete >= 0 ? firstIncomplete : 0;
  });

  useEffect(() => {
    if (!isOpen) return;
    const updated = dailyPracticeService.getPlan(currentLevel);
    setPlan(updated);
    const next = updated.items.findIndex(item => !updated.completedItemIds.includes(item.id));
    setCurrentIndex(next >= 0 ? next : 0);
    return dailyPracticeService.subscribe(() => setPlan(dailyPracticeService.getPlan(currentLevel)));
  }, [isOpen, currentLevel]);

  useAccessibleDialog(isOpen, onClose, 'daily-practice-modal-content', true);

  if (!isOpen) return null;

  const currentItem = plan.items[currentIndex];
  const allCompleted = plan.items.every((i) => plan.completedItemIds.includes(i.id));

  const handleMarkCompleteAndNext = (itemId: string) => {
    dailyPracticeService.markItemCompleted(itemId);
    const updated = dailyPracticeService.getPlan(currentLevel);
    setPlan(updated);

    if (currentIndex < plan.items.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'weak_point_revision':
        return RotateCcw;
      case 'vocabulary_review':
        return BookOpen;
      case 'grammar_challenge':
        return Sliders;
      case 'reading_comprehension':
        return FileText;
      case 'writing_task':
        return PenTool;
      case 'listening_comprehension':
      case 'listening':
        return Headphones;
      case 'spoken_dialogue':
        return MessageSquare;
      default:
        return Award;
    }
  };

  return (
    <div
      id="daily-practice-modal-overlay"
      className="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
    >
      <div
        id="daily-practice-modal-content"
        role="dialog"
        aria-modal="true"
        aria-label="Today’s study plan"
        className="w-full max-w-xl bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between gap-4 bg-stone-50/50 dark:bg-stone-850/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                Today’s study plan
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                A manageable next step at {currentLevel}
              </p>
            </div>
          </div>

          <button
            id="close-daily-practice-modal-btn"
            aria-label="Close study plan"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
          {/* Step indicators */}
          <div className="flex items-center gap-2 justify-between">
            {plan.items.map((item, idx) => {
              const isDone = plan.completedItemIds.includes(item.id);
              const isCurrent = idx === currentIndex;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Step ${idx + 1}: ${item.title}${isDone ? ", completed" : ""}`}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`flex-1 min-h-3 rounded-full transition-all ${
                    isDone
                      ? 'bg-emerald-500'
                      : isCurrent
                      ? 'bg-amber-600 ring-2 ring-amber-400/40'
                      : 'bg-stone-200 dark:bg-stone-800'
                  }`}
                  title={`Step ${idx + 1}: ${item.title}`}
                />
              );
            })}
          </div>

          {allCompleted ? (
            /* Celebration Screen when all done */
            <div className="text-center py-6 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mx-auto shadow-sm">
                <PartyPopper className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100">
                  Ausgezeichnet! Today's Practice Complete!
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 max-w-sm mx-auto">
                  You checked off every activity in today’s plan. Your exercise answers and vocabulary reviews keep their own progress records.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
                <button
                  onClick={onClose}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm transition-all shadow-sm"
                >
                  Return to Dashboard
                </button>
                <button
                  onClick={() => {
                    const refreshed = dailyPracticeService.getPlan(currentLevel, true);
                    setPlan(refreshed);
                    setCurrentIndex(0);
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 font-semibold text-xs sm:text-sm hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                >
                  Practice Another Session
                </button>
              </div>
            </div>
          ) : currentItem ? (
            /* Active Step Display */
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                  Step {currentIndex + 1} of {plan.items.length}
                </span>
                <span className="text-stone-400">~{currentItem.estimatedMinutes} minutes</span>
              </div>

              <div className="p-5 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="p-3 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 shrink-0">
                    {React.createElement(getCategoryIcon(currentItem.category), {
                      className: 'w-6 h-6',
                    })}
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                      {currentItem.title}
                    </h3>
                    <p className="text-xs text-stone-500 font-medium">
                      {currentItem.germanTitle}
                    </p>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                  {currentItem.description}
                </p>

                {/* AI Rationale */}
                <div className="p-3 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-750 text-xs text-stone-600 dark:text-stone-400">
                  <span className="font-bold text-amber-700 dark:text-amber-400 block mb-0.5">
                    Why this is in your plan:
                  </span>
                  {currentItem.reason}
                </div>
              </div>

              {/* Action Buttons for this Step */}
              <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <button
                    id="launch-daily-step-activity-btn"
                    onClick={() => {
                      onLaunchActivity(currentItem.targetModule, currentItem);
                      onClose();
                    }}
                    className="min-h-[46px] px-6 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95"
                  >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Start This Activity</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleMarkCompleteAndNext(currentItem.id)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-semibold transition-colors flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Mark as done</span>
                  </button>

                  {currentIndex < plan.items.length - 1 && (
                    <button
                      onClick={() => setCurrentIndex((prev) => prev + 1)}
                      className="min-h-[44px] px-3 py-2 rounded-xl text-stone-400 hover:text-stone-600 text-xs font-medium"
                    >
                      Skip
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};
