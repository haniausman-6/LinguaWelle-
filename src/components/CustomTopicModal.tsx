import { useAccessibleDialog } from '../hooks/useAccessibleDialog.ts';
import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  X,
  Send,
  Loader2,
  Lightbulb,
  MessageCircle,
  Compass,
} from 'lucide-react';
import { CEFRLevel } from '../types.ts';

interface CustomTopicModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLevel: CEFRLevel;
  onSubmitTopic: (topic: string) => Promise<void>;
  isLoading?: boolean;
  initialTopic?: string;
}

const EXAMPLE_TOPICS = [
  'My favorite book',
  'My future career',
  'Traveling to Germany',
  'Technology & AI',
  'My daily routine',
  'German food & cooking',
  'Music and movies',
  'Weekend plans & hobbies',
];

export const CustomTopicModal: React.FC<CustomTopicModalProps> = ({
  isOpen,
  onClose,
  currentLevel,
  onSubmitTopic,
  isLoading = false,
  initialTopic = '',
}) => {
  const [topic, setTopic] = useState(initialTopic);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTopic(initialTopic);
      setError(null);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
    }
  }, [isOpen, initialTopic]);

  useAccessibleDialog(isOpen, onClose, 'custom-topic-modal', !isLoading);

  if (!isOpen) return null;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = topic.trim();
    if (!trimmed) {
      setError('Please enter a topic or select one of the suggested ideas below.');
      inputRef.current?.focus();
      return;
    }
    setError(null);
    try {
      await onSubmitTopic(trimmed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not initialize topic conversation.';
      setError(msg);
    }
  };

  const handleSelectExample = (example: string) => {
    setTopic(example);
    setError(null);
    inputRef.current?.focus();
  };

  return (
    <div
      id="custom-topic-modal-backdrop"
      className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading) {
          onClose();
        }
      }}
    >
      <div
        id="custom-topic-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-topic-title"
        className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between bg-stone-50/70 dark:bg-stone-850/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="custom-topic-title"
                className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100"
              >
                Choose Your Own Topic
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Eigenes Gesprächsthema wählen
              </p>
            </div>
          </div>
          <button
            id="close-custom-topic-modal-btn"
            disabled={isLoading}
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="custom-topic-input"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 uppercase tracking-wider"
              >
                What would you like to talk about?
              </label>
              <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 font-semibold border border-amber-300/60 dark:border-amber-800">
                Level: {currentLevel}
              </span>
            </div>

            <div className="relative">
              <input
                ref={inputRef}
                id="custom-topic-input"
                type="text"
                disabled={isLoading}
                value={topic}
                onChange={(e) => {
                  setTopic(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g., My favorite book, Traveling to Germany, Future career..."
                className="w-full h-12 px-4 rounded-xl text-sm sm:text-base bg-stone-50 dark:bg-stone-800/80 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-600 focus:border-transparent transition-all"
              />
              {topic && !isLoading && (
                <button
                  type="button"
                  onClick={() => {
                    setTopic('');
                    inputRef.current?.focus();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 p-1"
                  aria-label="Clear topic input"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {error && (
              <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium">
                {error}
              </p>
            )}

            <p className="mt-2 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              Lukas will start a natural German dialogue around your chosen topic, ask follow-up questions, and adapt sentence complexity strictly to your <strong className="text-stone-700 dark:text-stone-300">{currentLevel}</strong> level. Any mistakes will be gently corrected with English explanations.
            </p>
          </div>

          {/* Suggested Ideas / Examples */}
          <div className="pt-1">
            <div className="flex items-center gap-1.5 mb-2 text-xs font-semibold text-stone-600 dark:text-stone-400">
              <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
              <span>Suggested inspiration (tap to use):</span>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto no-scrollbar">
              {EXAMPLE_TOPICS.map((example) => (
                <button
                  key={example}
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleSelectExample(example)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-all text-left flex items-center gap-1.5 active:scale-95 ${
                    topic === example
                      ? 'bg-amber-100 dark:bg-amber-950/70 border-amber-400 dark:border-amber-700 text-amber-950 dark:text-amber-200 font-semibold'
                      : 'bg-stone-100/80 dark:bg-stone-800/60 border-stone-200/80 dark:border-stone-700/60 text-stone-700 dark:text-stone-300 hover:bg-stone-200/70 dark:hover:bg-stone-750'
                  }`}
                >
                  <Compass className="w-3 h-3 opacity-60 shrink-0" />
                  <span>{example}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isLoading}
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors disabled:opacity-50 active:scale-95"
            >
              Cancel
            </button>
            <button
              id="start-custom-topic-btn"
              type="submit"
              disabled={isLoading || !topic.trim()}
              className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-amber-700 hover:bg-amber-800 text-white shadow-xs transition-all flex items-center gap-2 disabled:opacity-50 disabled:pointer-events-none active:scale-95"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Starting Topic with Lukas...</span>
                </>
              ) : (
                <>
                  <MessageCircle className="w-4 h-4" />
                  <span>Start Conversation</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
