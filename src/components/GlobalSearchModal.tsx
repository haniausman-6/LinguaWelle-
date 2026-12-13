import { useAccessibleDialog } from '../hooks/useAccessibleDialog.ts';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  X,
  Volume2,
  BookOpen,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowRight,
  RotateCcw,
  Star,
  ExternalLink,
  Layers,
  ChevronRight,
  TrendingUp,
  Tag,
  Clock,
  HelpCircle,
  Eye,
  Check,
} from 'lucide-react';
import {
  CEFRLevel,
  GlobalSearchResultItem,
  GlobalSearchVocabularyItem,
  GlobalSearchGrammarItem,
  GlobalSearchExerciseItem,
  ActivityType,
} from '../types.ts';
import { globalSearchService } from '../services/globalSearchService.ts';
import { speechService } from '../services/speechService.ts';
import { flashcardStorage } from '../services/flashcardStorage.ts';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLevel: CEFRLevel;
  onNavigateActivity: (activity: ActivityType, params?: Record<string, any>) => void;
}

type FilterCategory = 'all' | 'vocabulary' | 'grammar' | 'my_collection' | 'exercises';

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  currentLevel,
  onNavigateActivity,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterCategory>('all');
  const [levelFilter, setLevelFilter] = useState<CEFRLevel | 'all'>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [isFlippedCard, setIsFlippedCard] = useState(false);
  const [playingWord, setPlayingWord] = useState<string | null>(null);
  const [cardAddedNotice, setCardAddedNotice] = useState<string | null>(null);
  const [exerciseAnswers, setExerciseAnswers] = useState<Record<string, string>>({});

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Load recent searches on mount
  useEffect(() => {
    if (isOpen) {
      setRecentSearches(globalSearchService.getRecentSearches());
      // Focus input on open
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      setIsFlippedCard(false);
    }
  }, [isOpen]);

  // Compute search results
  const results = useMemo(() => {
    if (!isOpen) return [];
    const lvl = levelFilter === 'all' ? undefined : levelFilter;
    return globalSearchService.search(searchQuery, activeFilter, lvl);
  }, [searchQuery, activeFilter, levelFilter, isOpen]);

  // Keep selected item valid
  const activeItem = useMemo(() => {
    if (!results || results.length === 0) return null;
    if (selectedItemId) {
      const found = results.find((r) => r.id === selectedItemId);
      if (found) return found;
    }
    return results[0];
  }, [results, selectedItemId]);

  // Reset card flip when selection changes
  useEffect(() => {
    setIsFlippedCard(false);
  }, [selectedItemId]);

  useAccessibleDialog(isOpen, onClose, 'global-search-modal-container', true);

  if (!isOpen) return null;

  // Speak German audio
  const handleSpeak = (text: string) => {
    setPlayingWord(text);
    speechService.speak(text, {
      rate: 0.88,
      onEnd: () => setPlayingWord(null),
      onError: () => setPlayingWord(null),
    });
  };

  // Perform search submission
  const handleSearchSubmit = (queryToUse?: string) => {
    const q = queryToUse !== undefined ? queryToUse : searchQuery;
    if (q.trim()) {
      globalSearchService.addRecentSearch(q.trim());
      setRecentSearches(globalSearchService.getRecentSearches());
    }
  };

  // Quick search pill clicked
  const handleQuickSearch = (term: string, cat: FilterCategory = 'all') => {
    setSearchQuery(term);
    setActiveFilter(cat);
    handleSearchSubmit(term);
    searchInputRef.current?.focus();
  };

  // Clear recent searches
  const handleClearRecents = () => {
    globalSearchService.clearRecentSearches();
    setRecentSearches([]);
  };

  // Add word to user's personal flashcards if not already added
  const handleAddToPersonalCollection = (vocab: GlobalSearchVocabularyItem) => {
    if (vocab.flashcardId) {
      // Already has a flashcard entry in flashcardStorage
      setCardAddedNotice(`"${vocab.german}" is already in your study deck!`);
      setTimeout(() => setCardAddedNotice(null), 3000);
      return;
    }

    // Add to flashcards
    flashcardStorage.addCard({
      german: vocab.german,
      english: vocab.english,
      level: vocab.level,
      wordType: vocab.wordType,
      article: vocab.article,
      plural: vocab.plural,
      exampleSentence: vocab.exampleSentence || `${vocab.german} ist wichtig auf Deutsch.`,
      exampleSentenceEnglish: vocab.exampleSentenceEnglish,
      usageNote: vocab.usageNote,
      conjugationInfo: vocab.conjugationInfo,
      verbAttributes: vocab.verbAttributes,
      comparativeSuperlative: vocab.comparativeSuperlative,
    });

    setCardAddedNotice(`✓ Added "${vocab.german}" to your personal vocabulary deck!`);
    setTimeout(() => setCardAddedNotice(null), 3000);
  };

  // Get color styles for German articles
  const getArticleBadge = (article?: string) => {
    if (!article) return null;
    const lower = article.toLowerCase().trim();
    if (lower === 'der') {
      return (
        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
          der (Masc)
        </span>
      );
    }
    if (lower === 'die') {
      return (
        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
          die (Fem)
        </span>
      );
    }
    if (lower === 'das') {
      return (
        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
          das (Neut)
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
        {article}
      </span>
    );
  };

  // Get mastery badge
  const getMasteryBadge = (status?: string, timesReviewed?: number) => {
    switch (status) {
      case 'mastered':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
            <Check className="w-2.5 h-2.5" />
            <span>Mastered ({timesReviewed || 0} reviews)</span>
          </span>
        );
      case 'learning':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
            <TrendingUp className="w-2.5 h-2.5" />
            <span>Learning in Progress</span>
          </span>
        );
      case 'struggling':
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-200 dark:border-rose-800 flex items-center gap-1">
            <AlertCircle className="w-2.5 h-2.5" />
            <span>Needs Practice</span>
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400 border border-stone-200 dark:border-stone-700">
            New / Not Started
          </span>
        );
    }
  };

  const userStats = globalSearchService.getUserCollectionStats();

  return (
    <div
      id="global-search-modal-backdrop"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-0 sm:p-4 bg-stone-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="global-search-modal-container"
        role="dialog"
        aria-modal="true"
        aria-label="Search lessons and vocabulary"
        className="bg-white dark:bg-stone-900 w-full sm:max-w-5xl h-full sm:h-[88vh] sm:rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
      >
        {/* Top Search Input Bar */}
        <div className="p-3 sm:p-4 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 shrink-0 space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 flex items-center">
              <Search className="w-5 h-5 text-amber-700 dark:text-amber-400 absolute left-3.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                id="global-search-input"
                aria-label="Search lessons, exercises and vocabulary"
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSelectedItemId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSearchSubmit();
                  }
                }}
                placeholder="Search words, phrases, grammar topics, concepts (e.g. 'Bahnhof', 'Perfekt', 'weil', 'Akkusativ')..."
                className="w-full pl-10 pr-10 py-2.5 sm:py-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/80 text-stone-900 dark:text-stone-100 placeholder-stone-400 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-600 transition-all font-sans"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-3 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 p-1"
                  title="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              id="global-search-close-btn"
              onClick={onClose}
              className="p-2.5 rounded-xl text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0"
              title="Close search (Esc)"
              aria-label="Close search"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Filter Categories and Level Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'All Content', icon: Layers },
                { id: 'vocabulary', label: 'Vocabulary', icon: BookOpen },
                { id: 'grammar', label: 'Grammar Topics', icon: Sliders },
                {
                  id: 'my_collection',
                  label: 'My Collection',
                  icon: Star,
                  badge: userStats.totalInCollection,
                },
                { id: 'exercises', label: 'Exercises', icon: CheckCircle2 },
              ].map((tab) => {
                const Icon = tab.icon;
                const isSelected = activeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveFilter(tab.id as FilterCategory);
                      setSelectedItemId(null);
                    }}
                    className={`min-h-[32px] px-3 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 border ${
                      isSelected
                        ? 'bg-amber-700 text-white border-amber-700 shadow-2xs'
                        : 'bg-stone-50 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:border-amber-300'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                          isSelected
                            ? 'bg-amber-800 text-amber-100'
                            : 'bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-300'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Level Quick Filter Pill */}
            <div className="flex items-center gap-1 text-xs shrink-0 pl-2 border-l border-stone-200 dark:border-stone-800">
              <span className="text-[11px] font-bold text-stone-400 hidden md:inline">Level:</span>
              {(['all', 'A1', 'A2', 'B1', 'B2'] as const).map((lvl) => {
                const isSelected = levelFilter === lvl;
                return (
                  <button
                    key={lvl}
                    onClick={() => setLevelFilter(lvl)}
                    className={`px-2 py-0.5 rounded-lg text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 font-bold'
                        : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                    }`}
                  >
                    {lvl.toUpperCase()}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {cardAddedNotice && (
          <div className="bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200 dark:border-emerald-800 px-4 py-2 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{cardAddedNotice}</span>
          </div>
        )}

        {/* Modal Main Content Area */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Left Column: Search Results List or Suggestions */}
          <div className="w-full md:w-5/12 lg:w-4/12 border-b md:border-b-0 md:border-r border-stone-200 dark:border-stone-800 overflow-y-auto p-3 space-y-2 h-1/2 md:h-full">
            {/* If no query, show helpful suggestions and user collection snapshot */}
            {!searchQuery.trim() && (
              <div className="space-y-4 pb-2">
                {/* Recent Searches */}
                {recentSearches.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-bold text-stone-400 uppercase tracking-wider">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Recent Searches</span>
                      </span>
                      <button
                        onClick={handleClearRecents}
                        className="text-[11px] text-stone-400 hover:text-rose-500 font-normal normal-case"
                      >
                        Clear
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {recentSearches.map((term, i) => (
                        <button
                          key={i}
                          onClick={() => handleQuickSearch(term)}
                          className="px-2.5 py-1 rounded-lg text-xs bg-stone-100 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 transition-colors"
                        >
                          {term}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Popular Topics & Keywords */}
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-stone-400 uppercase tracking-wider block">
                    Popular Topics:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'der Bahnhof', cat: 'vocabulary' as FilterCategory },
                      { label: 'Akkusativ (der -> den)', cat: 'grammar' as FilterCategory },
                      { label: 'Perfekt mit sein / haben', cat: 'grammar' as FilterCategory },
                      { label: 'weil & dass Nebensätze', cat: 'grammar' as FilterCategory },
                      { label: 'die Fahrkarte', cat: 'vocabulary' as FilterCategory },
                      { label: 'Konjunktiv II', cat: 'grammar' as FilterCategory },
                      { label: 'Zweiteilige Konnektoren', cat: 'grammar' as FilterCategory },
                      { label: 'Relativsätze', cat: 'grammar' as FilterCategory },
                    ].map((topic, i) => (
                      <button
                        key={i}
                        onClick={() => handleQuickSearch(topic.label, topic.cat)}
                        className="px-2.5 py-1 rounded-lg text-xs bg-stone-50 dark:bg-stone-800/60 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-stone-700 dark:text-stone-300 border border-stone-200/80 dark:border-stone-700 transition-colors text-left"
                      >
                        {topic.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* User Collection Snapshot Card */}
                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs space-y-1.5">
                  <div className="flex items-center justify-between font-bold text-amber-900 dark:text-amber-200">
                    <span className="flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
                      <span>My Vocabulary Collection</span>
                    </span>
                    <span className="font-mono">{userStats.totalInCollection} words</span>
                  </div>
                  <p className="text-[11px] text-stone-600 dark:text-stone-400">
                    {userStats.masteredCount} mastered • {userStats.strugglingCount} need practice • {userStats.userCreatedCount} custom cards
                  </p>
                  <button
                    onClick={() => setActiveFilter('my_collection')}
                    className="text-amber-800 dark:text-amber-400 hover:underline font-bold text-[11px] pt-0.5 flex items-center gap-1"
                  >
                    <span>Browse My Collection</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            {/* Results Count Header */}
            <div className="flex items-center justify-between px-1 text-xs text-stone-400">
              <span>{results.length} result{results.length === 1 ? '' : 's'}</span>
              {activeFilter !== 'all' && (
                <span className="capitalize text-amber-700 dark:text-amber-400 font-semibold">
                  {activeFilter.replace('_', ' ')}
                </span>
              )}
            </div>

            {/* Results List */}
            {results.length === 0 ? (
              <div className="p-6 text-center text-xs text-stone-400 space-y-2">
                <Search className="w-8 h-8 mx-auto text-stone-300 dark:text-stone-600" />
                <p>No matches found for "{searchQuery}".</p>
                <p className="text-[11px] text-stone-500">
                  Try searching a German word (e.g. "Wasser"), English meaning (e.g. "train"), or a grammar rule (e.g. "weil").
                </p>
              </div>
            ) : (
              results.map((item) => {
                const isSelected = activeItem?.id === item.id;

                if (item.type === 'vocabulary') {
                  const vocab = item as GlobalSearchVocabularyItem;
                  return (
                    <button
                      type="button"
                      key={vocab.id}
                      aria-pressed={isSelected}
                      aria-controls="global-search-detail"
                      onClick={() => setSelectedItemId(vocab.id)}
                      className={`block w-full p-3 rounded-xl border text-left cursor-pointer transition-all active:scale-[0.99] space-y-1.5 ${
                        isSelected
                          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700 shadow-2xs'
                          : 'bg-white dark:bg-stone-800/60 border-stone-200 dark:border-stone-800 hover:border-amber-300'
                      }`}
                    >
                      <span className="flex items-start justify-between gap-1.5">
                        <span className="font-bold text-stone-900 dark:text-stone-100 text-sm flex items-center gap-1.5 flex-wrap">
                          <span>{vocab.german}</span>
                          {vocab.isUserCreated && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-100 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200 font-bold flex items-center gap-0.5">
                              <Star className="w-2.5 h-2.5 fill-amber-500" /> My Card
                            </span>
                          )}
                        </span>
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 shrink-0">
                          {vocab.level}
                        </span>
                      </span>

                      <span className="text-xs text-stone-600 dark:text-stone-300 flex items-center justify-between">
                        <span className="truncate">{vocab.english}</span>
                        {vocab.article && (
                          <span className="text-[11px] font-semibold text-stone-400 shrink-0 ml-1">
                            {vocab.article}
                          </span>
                        )}
                      </span>

                      <span className="flex items-center justify-between text-[11px] pt-0.5">
                        {getMasteryBadge(vocab.masteryStatus, vocab.timesReviewed)}
                        <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                      </span>
                    </button>
                  );
                }

                if (item.type === 'grammar') {
                  const grammar = item as GlobalSearchGrammarItem;
                  return (
                    <button
                      type="button"
                      key={grammar.id}
                      aria-pressed={isSelected}
                      aria-controls="global-search-detail"
                      onClick={() => setSelectedItemId(grammar.id)}
                      className={`block w-full p-3 rounded-xl border text-left cursor-pointer transition-all active:scale-[0.99] space-y-1.5 ${
                        isSelected
                          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700 shadow-2xs'
                          : 'bg-white dark:bg-stone-800/60 border-stone-200 dark:border-stone-800 hover:border-amber-300'
                      }`}
                    >
                      <span className="flex items-start justify-between gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400 flex items-center gap-1">
                          <Sliders className="w-3 h-3" />
                          <span>Grammar Topic</span>
                        </span>
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 shrink-0">
                          {grammar.level}
                        </span>
                      </span>

                      <span className="block font-bold text-stone-900 dark:text-stone-100 text-xs sm:text-sm">
                        {grammar.germanTitle || grammar.title}
                      </span>

                      <span className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">
                        {grammar.explanationEnglish}
                      </span>

                      <span className="flex items-center justify-between text-[11px] text-stone-400 pt-0.5">
                        <span>{grammar.relatedExercises.length} practice exercise(s)</span>
                        <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                      </span>
                    </button>
                  );
                }

                if (item.type === 'exercise') {
                  const ex = item as GlobalSearchExerciseItem;
                  return (
                    <button
                      type="button"
                      key={ex.id}
                      aria-pressed={isSelected}
                      aria-controls="global-search-detail"
                      onClick={() => setSelectedItemId(ex.id)}
                      className={`block w-full p-3 rounded-xl border text-left cursor-pointer transition-all active:scale-[0.99] space-y-1.5 ${
                        isSelected
                          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-400 dark:border-amber-700 shadow-2xs'
                          : 'bg-white dark:bg-stone-800/60 border-stone-200 dark:border-stone-800 hover:border-amber-300'
                      }`}
                    >
                      <span className="flex items-start justify-between gap-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Exercise Drill</span>
                        </span>
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 shrink-0">
                          {ex.level}
                        </span>
                      </span>

                      <span className="font-semibold text-stone-900 dark:text-stone-100 text-xs line-clamp-2">
                        "{ex.question}"
                      </span>

                      <span className="block text-[11px] text-stone-500 dark:text-stone-400">
                        {ex.instructionEnglish}
                      </span>
                    </button>
                  );
                }

                return null;
              })
            )}
          </div>

          {/* Right Column: Full Detailed Specification Panel */}
          <div id="global-search-detail" className="w-full md:w-7/12 lg:w-8/12 overflow-y-auto p-4 sm:p-6 bg-stone-50/50 dark:bg-stone-900/50 flex-1 space-y-5">
            {!activeItem ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 text-stone-400 space-y-2">
                <Search className="w-12 h-12 text-stone-300 dark:text-stone-700" />
                <p className="text-sm font-semibold text-stone-600 dark:text-stone-300">
                  Select an item to view comprehensive learning details
                </p>
                <p className="text-xs text-stone-400 max-w-sm">
                  Search German words for articles, plurals, usages, example sentences, and related flashcards; or search grammar topics for rules and exercises.
                </p>
              </div>
            ) : activeItem.type === 'vocabulary' ? (
              /* ================= VOCABULARY DETAIL PANEL ================= */
              (() => {
                const vocab = activeItem as GlobalSearchVocabularyItem;
                return (
                  <div className="space-y-5 animate-in fade-in duration-150">
                    {/* Header: German Word, Audio, Meaning & Badges */}
                    <div className="bg-white dark:bg-stone-800 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-xs space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {getArticleBadge(vocab.article)}
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
                            CEFR {vocab.level}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-stone-100 text-stone-700 dark:bg-stone-700 dark:text-stone-300 capitalize">
                            {vocab.wordType}
                          </span>
                          {vocab.isUserCreated && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-200 flex items-center gap-1">
                              <Star className="w-3 h-3 fill-amber-500" />
                              <span>In Your Personal Collection</span>
                            </span>
                          )}
                        </div>

                        {getMasteryBadge(vocab.masteryStatus, vocab.timesReviewed)}
                      </div>

                      {/* Main German Headword */}
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 tracking-tight flex items-center gap-2">
                            <span>{vocab.german}</span>
                            <button
                              onClick={() => handleSpeak(vocab.german)}
                              className="p-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900 transition-colors"
                              title="Listen to native pronunciation"
                              aria-label={`Listen to ${vocab.german}`}
                            >
                              <Volume2 className={`w-5 h-5 ${playingWord === vocab.german ? 'animate-pulse text-amber-600' : ''}`} />
                            </button>
                          </h2>
                          <p className="text-base sm:text-lg text-stone-700 dark:text-stone-200 mt-1 font-medium">
                            {vocab.english}
                          </p>
                        </div>

                        {/* Flashcard Practice Action */}
                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <button
                            onClick={() => {
                              onClose();
                              onNavigateActivity('vocabulary');
                            }}
                            className="px-3.5 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Practice in Flashcards</span>
                          </button>
                          {!vocab.isUserCreated && !vocab.flashcardId && (
                            <button
                              onClick={() => handleAddToPersonalCollection(vocab)}
                              className="text-xs text-amber-800 dark:text-amber-400 hover:underline flex items-center gap-1 font-semibold"
                            >
                              <Star className="w-3 h-3" />
                              <span>Add to Personal Deck</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Plural Form & Grammar Attributes */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-stone-100 dark:border-stone-700/60 text-xs">
                        {vocab.plural && (
                          <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-100 dark:border-stone-800">
                            <span className="font-bold text-stone-500 uppercase tracking-wider text-[10px] block">
                              Plural Form:
                            </span>
                            <span className="font-semibold text-stone-900 dark:text-stone-100 text-sm">
                              {vocab.plural}
                            </span>
                          </div>
                        )}

                        {vocab.conjugationInfo && (
                          <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-100 dark:border-stone-800">
                            <span className="font-bold text-stone-500 uppercase tracking-wider text-[10px] block">
                              Conjugation Forms:
                            </span>
                            <span className="font-semibold text-stone-900 dark:text-stone-100">
                              {vocab.conjugationInfo}
                            </span>
                          </div>
                        )}

                        {vocab.verbAttributes && (
                          <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-100 dark:border-stone-800">
                            <span className="font-bold text-stone-500 uppercase tracking-wider text-[10px] block">
                              Verb Attributes:
                            </span>
                            <span className="text-stone-700 dark:text-stone-300">
                              {vocab.verbAttributes}
                            </span>
                          </div>
                        )}

                        {vocab.comparativeSuperlative && (
                          <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-100 dark:border-stone-800">
                            <span className="font-bold text-stone-500 uppercase tracking-wider text-[10px] block">
                              Comparative &amp; Superlative:
                            </span>
                            <span className="font-semibold text-stone-900 dark:text-stone-100">
                              {vocab.comparativeSuperlative}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Example Sentences */}
                    {vocab.exampleSentence && (
                      <div className="bg-white dark:bg-stone-800 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-xs space-y-2">
                        <span className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                          <span>Example Sentence (Beispielsatz):</span>
                        </span>
                        <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/70 border border-stone-100 dark:border-stone-800 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm sm:text-base font-semibold text-stone-900 dark:text-stone-100">
                              "{vocab.exampleSentence}"
                            </p>
                            <button
                              onClick={() => handleSpeak(vocab.exampleSentence)}
                              className="p-1 rounded text-stone-400 hover:text-amber-700 shrink-0"
                              title="Listen to example sentence"
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                          </div>
                          {vocab.exampleSentenceEnglish && (
                            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 italic">
                              "{vocab.exampleSentenceEnglish}"
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Important Usages, Prepositions & Collocations */}
                    {vocab.usageNote && (
                      <div className="bg-white dark:bg-stone-800 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-xs space-y-2">
                        <span className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5">
                          <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
                          <span>Important Usages &amp; Collocations:</span>
                        </span>
                        <div className="p-3.5 rounded-xl bg-blue-50/50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 text-xs sm:text-sm text-stone-800 dark:text-stone-200 leading-relaxed">
                          {vocab.usageNote}
                        </div>
                      </div>
                    )}

                    {/* Interactive Flashcard Preview & Flip Drill */}
                    <div className="bg-white dark:bg-stone-800 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-amber-700" />
                          <span>Interactive Flashcard Memory Test:</span>
                        </span>
                        <button
                          onClick={() => setIsFlippedCard((prev) => !prev)}
                          className="text-xs font-semibold text-amber-800 dark:text-amber-400 hover:underline flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{isFlippedCard ? 'Show Front' : 'Flip to Reveal Meaning'}</span>
                        </button>
                      </div>

                      <div
                        onClick={() => setIsFlippedCard((prev) => !prev)}
                        className={`p-6 rounded-2xl border-2 text-center cursor-pointer transition-all duration-200 select-none shadow-xs ${
                          isFlippedCard
                            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800'
                            : 'bg-stone-50 dark:bg-stone-900 border-stone-200 dark:border-stone-700 hover:border-amber-300'
                        }`}
                      >
                        {!isFlippedCard ? (
                          <div className="space-y-2">
                            <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                              German Front (Tap to test memory)
                            </span>
                            <div className="text-2xl font-extrabold text-stone-900 dark:text-stone-100">
                              {vocab.german}
                            </div>
                            {vocab.article && (
                              <div className="text-xs text-stone-500">
                                Gender: <span className="font-bold font-mono">{vocab.article}</span>
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-2 animate-in zoom-in-95 duration-100">
                            <span className="text-[11px] font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wider block">
                              English Meaning &amp; Usage
                            </span>
                            <div className="text-xl font-bold text-stone-900 dark:text-stone-100">
                              {vocab.english}
                            </div>
                            {vocab.plural && (
                              <div className="text-xs text-stone-600 dark:text-stone-300">
                                Plural: <span className="font-bold">{vocab.plural}</span>
                              </div>
                            )}
                            {vocab.exampleSentence && (
                              <p className="text-xs text-stone-500 dark:text-stone-400 italic pt-1">
                                "{vocab.exampleSentence}"
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Related Vocabulary */}
                    {vocab.relatedWords && vocab.relatedWords.length > 0 && (
                      <div className="bg-white dark:bg-stone-800 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-xs space-y-2.5">
                        <span className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5">
                          <Tag className="w-3.5 h-3.5 text-amber-700" />
                          <span>Related Vocabulary in Curriculum:</span>
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {vocab.relatedWords.map((rw, i) => (
                            <button
                              key={i}
                              onClick={() => {
                                handleQuickSearch(rw.german, 'vocabulary');
                              }}
                              className="p-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-900/60 hover:border-amber-400 text-left transition-colors flex items-center justify-between"
                            >
                              <div>
                                <div className="font-bold text-xs text-stone-900 dark:text-stone-100">
                                  {rw.german}
                                </div>
                                <div className="text-[11px] text-stone-500 dark:text-stone-400">
                                  {rw.english}
                                </div>
                              </div>
                              <ArrowRight className="w-3.5 h-3.5 text-stone-400" />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : activeItem.type === 'grammar' ? (
              /* ================= GRAMMAR DETAIL PANEL ================= */
              (() => {
                const grammar = activeItem as GlobalSearchGrammarItem;
                return (
                  <div className="space-y-5 animate-in fade-in duration-150">
                    <div className="bg-white dark:bg-stone-800 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-xs space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
                          CEFR {grammar.level} Grammar
                        </span>
                        <button
                          onClick={() => {
                            onClose();
                            onNavigateActivity('grammar', { topicId: grammar.id });
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>Open in Grammar Module</span>
                        </button>
                      </div>

                      <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-stone-100">
                        {grammar.germanTitle || grammar.title}
                      </h2>
                      {grammar.germanTitle && grammar.title !== grammar.germanTitle && (
                        <p className="text-sm font-semibold text-stone-600 dark:text-stone-400">
                          {grammar.title}
                        </p>
                      )}

                      {/* Pedagogical Explanation in English */}
                      <div className="space-y-1.5 pt-2">
                        <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">
                          Grammar Explanation (English):
                        </span>
                        <p className="text-xs sm:text-sm text-stone-800 dark:text-stone-200 leading-relaxed p-3.5 rounded-xl bg-stone-50 dark:bg-stone-900/60 border border-stone-100 dark:border-stone-800">
                          {grammar.explanationEnglish}
                        </p>
                      </div>

                      {/* Key Rule Box */}
                      {grammar.keyRule && (
                        <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 space-y-1">
                          <span className="text-xs font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider block">
                            Key Rule / Syntax Formula:
                          </span>
                          <p className="text-xs sm:text-sm font-mono font-semibold text-stone-900 dark:text-stone-100">
                            {grammar.keyRule}
                          </p>
                        </div>
                      )}

                      {/* Examples with Highlighting */}
                      {grammar.examples && grammar.examples.length > 0 && (
                        <div className="space-y-2 pt-2">
                          <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">
                            Illustrative Examples:
                          </span>
                          <div className="space-y-2">
                            {grammar.examples.map((ex, idx) => (
                              <div
                                key={idx}
                                className="p-3 rounded-xl bg-stone-50 dark:bg-stone-900/70 border border-stone-200/70 dark:border-stone-800 flex items-start justify-between gap-2"
                              >
                                <div className="space-y-0.5">
                                  <div className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100">
                                    {ex.german}
                                  </div>
                                  <div className="text-xs text-stone-500 dark:text-stone-400">
                                    = {ex.english}
                                  </div>
                                </div>
                                <button
                                  onClick={() => handleSpeak(ex.german)}
                                  className="p-1 text-stone-400 hover:text-amber-700 shrink-0"
                                  title="Listen to German example"
                                >
                                  <Volume2 className="w-4 h-4" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Available Exercises for this Grammar Topic */}
                    {grammar.relatedExercises && grammar.relatedExercises.length > 0 && (
                      <div className="bg-white dark:bg-stone-800 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-xs space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Available Practice Exercises ({grammar.relatedExercises.length}):</span>
                          </span>
                          <button
                            onClick={() => {
                              onClose();
                              onNavigateActivity('exercises');
                            }}
                            className="text-xs font-semibold text-amber-800 dark:text-amber-400 hover:underline flex items-center gap-1"
                          >
                            <span>Open in Exercises Tab</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="space-y-3">
                          {grammar.relatedExercises.map((exercise) => {
                            const selectedOption = exerciseAnswers[exercise.id];
                            const isCorrect = selectedOption === exercise.correctAnswer;

                            return (
                              <div
                                key={exercise.id}
                                className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-900/60 space-y-2 text-xs"
                              >
                                <div className="font-bold text-stone-900 dark:text-stone-100 text-sm">
                                  {exercise.question}
                                </div>
                                <p className="text-stone-500 dark:text-stone-400">
                                  {exercise.instructionEnglish}
                                </p>

                                {exercise.options && exercise.options.length > 0 && (
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
                                    {exercise.options.map((opt, oIdx) => {
                                      const isChosen = selectedOption === opt;
                                      const isAnswer = opt === exercise.correctAnswer;
                                      return (
                                        <button
                                          key={oIdx}
                                          onClick={() =>
                                            setExerciseAnswers((prev) => ({
                                              ...prev,
                                              [exercise.id]: opt,
                                            }))
                                          }
                                          className={`py-1.5 px-2 rounded-lg text-xs font-semibold border text-center transition-all ${
                                            selectedOption
                                              ? isAnswer
                                                ? 'bg-emerald-100 border-emerald-400 text-emerald-900 font-bold'
                                                : isChosen
                                                ? 'bg-rose-100 border-rose-300 text-rose-900'
                                                : 'bg-white dark:bg-stone-800 border-stone-200 dark:border-stone-700 opacity-60'
                                              : 'bg-white dark:bg-stone-800 border-stone-200 dark:border-stone-700 hover:border-amber-400 text-stone-800 dark:text-stone-200'
                                          }`}
                                        >
                                          {opt}
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}

                                {selectedOption && (
                                  <div
                                    className={`p-2.5 rounded-lg text-[11px] leading-relaxed ${
                                      isCorrect
                                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200'
                                        : 'bg-amber-50 text-amber-950 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-200'
                                    }`}
                                  >
                                    <span className="font-bold">
                                      {isCorrect ? 'Richtig! ' : 'Erklärung: '}
                                    </span>
                                    {exercise.explanationEnglish}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              /* ================= EXERCISE DRILL PANEL ================= */
              (() => {
                const ex = activeItem as GlobalSearchExerciseItem;
                const selectedOption = exerciseAnswers[ex.id];
                const isCorrect = selectedOption === ex.correctAnswer;

                return (
                  <div className="bg-white dark:bg-stone-800 p-5 rounded-2xl border border-stone-200 dark:border-stone-700 shadow-xs space-y-4 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-800">
                        CEFR {ex.level} Exercise
                      </span>
                      <button
                        onClick={() => {
                          onClose();
                          onNavigateActivity('exercises');
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all active:scale-95 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Go to Exercises Tab</span>
                      </button>
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                        {ex.question}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {ex.instructionEnglish}
                      </p>
                    </div>

                    {ex.options && (
                      <div className="grid grid-cols-2 gap-2 pt-2">
                        {ex.options.map((opt, i) => {
                          const isChosen = selectedOption === opt;
                          const isAnswer = opt === ex.correctAnswer;
                          return (
                            <button
                              key={i}
                              onClick={() =>
                                setExerciseAnswers((prev) => ({
                                  ...prev,
                                  [ex.id]: opt,
                                }))
                              }
                              className={`p-3 rounded-xl text-xs font-bold border transition-all text-center ${
                                selectedOption
                                  ? isAnswer
                                    ? 'bg-emerald-100 border-emerald-400 text-emerald-900'
                                    : isChosen
                                    ? 'bg-rose-100 border-rose-300 text-rose-900'
                                    : 'bg-white dark:bg-stone-800 border-stone-200 dark:border-stone-700 opacity-60'
                                  : 'bg-stone-50 dark:bg-stone-800/80 border-stone-200 dark:border-stone-700 hover:border-amber-400 text-stone-800 dark:text-stone-200'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {selectedOption && (
                      <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
                        <span className="font-bold">
                          {isCorrect ? 'Ausgezeichnet! ' : 'Erklärung: '}
                        </span>
                        {ex.explanationEnglish}
                      </div>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        </div>

        {/* Modal Bottom Footer Bar with Shortcuts */}
        <div className="p-3 border-t border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900 text-stone-400 text-xs flex items-center justify-between px-4 shrink-0">
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline">
              <kbd className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 font-mono text-[10px]">Esc</kbd> to close
            </span>
            <span className="hidden md:inline">
              <kbd className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-800 font-mono text-[10px]">Enter</kbd> to search
            </span>
          </div>

          <div className="text-[11px] text-stone-500">
            Global Search across Vocabulary, Flashcards, Grammar &amp; Exercises
          </div>
        </div>
      </div>
    </div>
  );
};
