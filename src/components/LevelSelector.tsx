import React, { useState } from 'react';
import { ChevronDown, Sparkles, Check, Info } from 'lucide-react';
import { CEFRLevel } from '../types.ts';
import { CEFR_LEVELS, LEVEL_OPTIONS } from '../data/levels.ts';

interface LevelSelectorProps {
  currentLevel: CEFRLevel;
  onSelectLevel: (level: CEFRLevel) => void;
  disabled?: boolean;
}

export const LevelSelector: React.FC<LevelSelectorProps> = ({
  currentLevel,
  onSelectLevel,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const activeLevelInfo = CEFR_LEVELS[currentLevel];

  return (
    <div className="relative inline-block text-left" id="level-selector-container">
      {/* Selector Trigger Button */}
      <button
        id="level-selector-trigger-btn"
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-amber-300/80 dark:border-amber-800 bg-amber-50/90 dark:bg-amber-950/50 hover:bg-amber-100/90 dark:hover:bg-amber-900/60 text-amber-950 dark:text-amber-100 transition-all flex items-center gap-2 shadow-2xs active:scale-95 focus:outline-hidden"
        title="Change your German CEFR Level (A1, A2, B1, B2)"
        aria-label="Change German level"
        aria-expanded={isOpen}
      >
        <span className="w-6 h-6 rounded-lg bg-amber-700 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
          {currentLevel}
        </span>
        <div className="text-left leading-tight hidden xs:block">
          <div className="text-xs font-bold text-amber-950 dark:text-amber-100">
            {activeLevelInfo.badgeLabel}
          </div>
          <div className="text-[10px] text-amber-800/80 dark:text-amber-300/80 truncate max-w-[130px] sm:max-w-[160px]">
            {activeLevelInfo.name}
          </div>
        </div>
        <div className="text-xs font-bold text-amber-950 dark:text-amber-100 xs:hidden">
          {currentLevel}
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-amber-800 dark:text-amber-300 transition-transform shrink-0 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />
          <div
            id="level-selector-dropdown"
            className="absolute left-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xl z-50 p-2 space-y-1.5 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="px-3 py-2 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-stone-900 dark:text-stone-100 uppercase tracking-wider block">
                  Select Your Level
                </span>
                <span className="text-[11px] text-stone-500 dark:text-stone-400">
                  Adapts conversation, grammar, &amp; tasks
                </span>
              </div>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border border-amber-300/50">
                CEFR
              </span>
            </div>

            <div className="space-y-1 pt-1" role="menu">
              {LEVEL_OPTIONS.map((level) => {
                const info = CEFR_LEVELS[level];
                const isSelected = level === currentLevel;

                return (
                  <button
                    key={level}
                    id={`level-option-${level.toLowerCase()}`}
                    type="button"
                    onClick={() => {
                      onSelectLevel(level);
                      setIsOpen(false);
                    }}
                    className={`w-full text-left p-2.5 rounded-xl transition-all flex items-start gap-2.5 border active:scale-98 ${
                      isSelected
                        ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100 shadow-2xs'
                        : 'bg-transparent hover:bg-stone-50 dark:hover:bg-stone-800/60 border-transparent text-stone-700 dark:text-stone-300'
                    }`}
                    role="menuitem"
                  >
                    <span
                      className={`w-7 h-7 rounded-lg font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 ${
                        isSelected
                          ? 'bg-amber-700 text-white'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 border border-stone-200 dark:border-stone-700'
                      }`}
                    >
                      {level}
                    </span>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-stone-900 dark:text-stone-100">
                          {info.badgeLabel}
                        </span>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-stone-600 dark:text-stone-400 line-clamp-2 mt-0.5 leading-snug">
                        {info.description}
                      </p>
                      <div className="text-[10px] text-amber-800 dark:text-amber-300/90 font-medium mt-1">
                        Focus: {info.focus}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Micro Guidance */}
            <div className="px-3 py-2 bg-stone-50 dark:bg-stone-800/40 rounded-xl text-[11px] text-stone-500 dark:text-stone-400 flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Switching level recalibrates the AI's vocabulary, sentence length, and grammatical complexity.
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
