import { germanWordLabel, withoutArticle } from '../services/vocabularyDisplay.ts';
import { fetchLearning } from '../services/moduleRequest.ts';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Volume2,
  Sparkles,
  Plus,
  PlusCircle,
  FileUp,
  RotateCw,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Search,
  BookOpen,
  History,
  Trophy,
  Trash2,
  Play,
  RotateCcw,
  Loader2,
  Clock,
  Filter,
  X,
  Image as ImageIcon,
  ArrowRight,
} from 'lucide-react';
import {
  CEFRLevel,
  FlashcardItem,
  VocabularySessionReview,
} from '../types.ts';
import { CEFR_LEVELS } from '../data/levels.ts';
import { speechService } from '../services/speechService.ts';
import { flashcardStorage } from '../services/flashcardStorage.ts';
import { AddVocabularyModal } from './AddVocabularyModal.tsx';
import { ImportVocabularyModal } from './ImportVocabularyModal.tsx';
import { FlashcardPractice } from './FlashcardPractice.tsx';
import { VocabularySessionReviewView } from './VocabularySessionReviewView.tsx';

interface VocabularyViewProps {
  currentLevel: CEFRLevel;
}

type MainTab = 'practice' | 'deck' | 'reviews';

export const VocabularyView: React.FC<VocabularyViewProps> = ({ currentLevel }) => {
  const [activeTab, setActiveTab] = useState<MainTab>('deck');
  const [cards, setCards] = useState<FlashcardItem[]>([]);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isGeneratingAiCards, setIsGeneratingAiCards] = useState(false);
  const [aiGenerateFeedback, setAiGenerateFeedback] = useState<string | null>(null);
  const [userNotification, setUserNotification] = useState<{ message: string; actionText?: string; onAction?: () => void } | null>(null);

  // Active Practice Session State
  const [isPracticing, setIsPracticing] = useState(false);
  const [practiceQueue, setPracticeQueue] = useState<FlashcardItem[]>([]);
  const [activeSessionReview, setActiveSessionReview] = useState<VocabularySessionReview | null>(null);

  // Deck Browser Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMastery, setFilterMastery] = useState<'all' | 'struggling' | 'learning' | 'mastered' | 'user_created'>('all');
  const [playingWord, setPlayingWord] = useState<string | null>(null);
  const [flippedCardIds, setFlippedCardIds] = useState<Set<string>>(new Set());

  // Review history
  const [reviewHistory, setReviewHistory] = useState<VocabularySessionReview[]>([]);

  // Load cards from storage on mount & when currentLevel changes
  const reloadCards = () => {
    const all = flashcardStorage.getAllCards();
    setCards(all);
    setReviewHistory(flashcardStorage.getSessionReviewHistory());
  };

  useEffect(() => {
    reloadCards();
    setIsPracticing(false);
    setActiveSessionReview(null);
    setActiveTab('deck');
    setFlippedCardIds(new Set());
  }, [currentLevel]);

  useEffect(() => () => speechService.cancelSpeech(), []);

  const levelInfo = CEFR_LEVELS[currentLevel];

  // Cards for the current level (plus user cards assigned to current level)
  const currentLevelCards = useMemo(() => {
    return cards.filter((c) => c.level === currentLevel);
  }, [cards, currentLevel]);

  // Total user created cards across all levels & for current level
  const totalUserCards = useMemo(() => cards.filter((c) => c.isUserCreated).length, [cards]);
  const currentLevelUserCards = useMemo(() => currentLevelCards.filter((c) => c.isUserCreated).length, [currentLevelCards]);

  // Mastery stats for the level
  const stats = useMemo(() => {
    const total = currentLevelCards.length;
    const mastered = currentLevelCards.filter((c) => c.masteryStatus === 'mastered').length;
    const struggling = currentLevelCards.filter((c) => c.masteryStatus === 'struggling').length;
    const learning = currentLevelCards.filter((c) => c.masteryStatus === 'learning' || c.masteryStatus === 'new').length;
    const percentMastered = total > 0 ? Math.round((mastered / total) * 100) : 0;
    return { total, mastered, struggling, learning, percentMastered };
  }, [currentLevelCards]);

  // Filtered cards for the deck library browser
  const filteredCards = useMemo(() => {
    // When "user_created" filter is selected, show user's personal flashcards
    const pool = filterMastery === 'user_created'
      ? cards.filter((c) => c.isUserCreated)
      : currentLevelCards;

    return pool.filter((card) => {
      // Mastery filter
      if (filterMastery === 'struggling' && card.masteryStatus !== 'struggling') return false;
      if (filterMastery === 'mastered' && card.masteryStatus !== 'mastered') return false;
      if (filterMastery === 'learning' && card.masteryStatus !== 'learning' && card.masteryStatus !== 'new') return false;

      // Search query
      if (!searchQuery.trim()) return true;
      const query = searchQuery.toLowerCase();
      return (
        card.german.toLowerCase().includes(query) ||
        card.english.toLowerCase().includes(query) ||
        (card.plural && card.plural.toLowerCase().includes(query)) ||
        card.exampleSentence.toLowerCase().includes(query)
      );
    });
  }, [cards, currentLevelCards, filterMastery, searchQuery]);

  // Pronunciation speaker
  const handleSpeak = (text: string) => {
    setPlayingWord(text);
    speechService.speak(text, {
      rate: 0.88,
      onEnd: () => setPlayingWord(null),
      onError: () => setPlayingWord(null),
    });
  };

  // Toggle card flip in deck browser
  const toggleFlip = (cardId: string) => {
    setFlippedCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) {
        next.delete(cardId);
      } else {
        next.add(cardId);
      }
      return next;
    });
  };

  // Start Practice Session with smart repetition prioritization
  const startPractice = (filter: 'all' | 'struggling' | 'user_created' = 'all') => {
    const queue = flashcardStorage.getPracticeQueue(currentLevel, 8, filter);
    if (queue.length === 0) {
      // If no cards match filter, fallback to all cards for the level
      const allLevelCards = currentLevelCards.slice(0, 8);
      setPracticeQueue(allLevelCards);
    } else {
      setPracticeQueue(queue);
    }
    setActiveSessionReview(null);
    setIsPracticing(true);
    setActiveTab('practice');
  };

  // Handle session finish
  const handlePracticeFinish = (review: VocabularySessionReview) => {
    setActiveSessionReview(review);
    setIsPracticing(false);
    reloadCards();
  };

  // Generate more AI cards on demand
  const handleGenerateAiCards = async () => {
    setIsGeneratingAiCards(true);
    setAiGenerateFeedback(null);
    try {
      const res = await fetchLearning('/api/vocabulary/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level: currentLevel, count: 6 }),
      });

      if (!res.ok) {
        throw new Error('Could not generate flashcards from server.');
      }

      const newCards: FlashcardItem[] = await res.json();
      if (!Array.isArray(newCards) || newCards.some(card => !card.id || typeof card.german !== 'string' || typeof card.english !== 'string' || typeof card.exampleSentence !== 'string')) throw new Error('The new cards were incomplete. Your collection has not changed. Please try again.');
      if (newCards.length > 0) {
        flashcardStorage.addBatchCards(newCards);
        reloadCards();
        setAiGenerateFeedback(`Added ${newCards.length} new AI flashcards calibrated for ${currentLevel}!`);
      } else {
        setAiGenerateFeedback('No new cards generated. Please try again.');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to generate flashcards.';
      setAiGenerateFeedback(msg);
    } finally {
      setIsGeneratingAiCards(false);
      setTimeout(() => setAiGenerateFeedback(null), 5000);
    }
  };

  // Generate brand new AI cards and immediately launch practice
  const handleGenerateAiCardsAndPractice = async () => {
    setIsGeneratingAiCards(true);
    setAiGenerateFeedback(null);
    try {
      const res = await fetchLearning('/api/vocabulary/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ level: currentLevel, count: 6 }),
      });

      if (!res.ok) {
        throw new Error('Could not generate flashcards from server.');
      }

      const newCards: FlashcardItem[] = await res.json();
      if (!Array.isArray(newCards) || newCards.some(card => !card.id || typeof card.german !== 'string' || typeof card.english !== 'string' || typeof card.exampleSentence !== 'string')) throw new Error('The new cards were incomplete. Your collection has not changed. Please try again.');
      if (newCards.length > 0) {
        flashcardStorage.addBatchCards(newCards);
        reloadCards();
        setPracticeQueue(newCards);
        setActiveSessionReview(null);
        setIsPracticing(true);
        setActiveTab('practice');
        setAiGenerateFeedback(`Generated ${newCards.length} fresh flashcards! Starting new practice session.`);
      } else {
        setAiGenerateFeedback('No new cards generated. Please try again.');
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Failed to generate flashcards.';
      setAiGenerateFeedback(msg);
    } finally {
      setIsGeneratingAiCards(false);
      setTimeout(() => setAiGenerateFeedback(null), 5000);
    }
  };

  const handleDeleteCard = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const removed = cards.find(card => card.id === id);
    if (!removed) return;
    flashcardStorage.deleteCard(id);
    reloadCards();
    setUserNotification({ message: `${germanWordLabel(removed)} was removed from your collection.`, actionText: 'Undo', onAction: () => { flashcardStorage.addBatchCards([removed]); reloadCards(); setUserNotification(null); } });
  };

  return (
    <div id="vocabulary-view" className="min-w-0 min-h-0 flex-1 overflow-y-auto p-3 sm:p-6 max-w-6xl mx-auto w-full space-y-6">
      {/* Top Banner & Level Info */}
      <div className="lw-module-intro bg-white dark:bg-stone-900 p-4 sm:p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
                Vocabulary
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
                CEFR {currentLevel} • {levelInfo.name}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1 max-w-2xl">
              Build your German word collection. Tap a card to see its meaning, start a short review, or add words from your own notes.
            </p>
          </div>

          {/* Quick Primary Actions */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {/* Primary Entry Point: Add My Vocabulary */}
            <button
              id="open-add-vocab-modal-btn"
              onClick={() => setIsAddModalOpen(true)}
              className="min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs transition-all active:scale-95"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add My Vocabulary</span>
            </button>

            {/* Clear & Separated Entry Point: Import from Image / Document */}
            <button
              id="open-import-vocab-modal-btn"
              onClick={() => setIsImportModalOpen(true)}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 border border-amber-300/80 dark:border-amber-700/60 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all shadow-2xs active:scale-95"
            >
              <FileUp className="w-4 h-4 text-amber-700 dark:text-amber-400" />
              <span>Import from Image / Document</span>
            </button>

            {/* Start Practice Session */}
            <button
              id="start-practice-btn"
              onClick={() => startPractice('all')}
              className="min-h-[44px] px-3.5 py-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-750 text-stone-800 dark:text-stone-200 border border-stone-300/80 dark:border-stone-700 text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors active:scale-95"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Practice</span>
            </button>

            {/* AI Generator on demand */}
            <button
              id="generate-ai-vocab-btn"
              disabled={isGeneratingAiCards}
              onClick={handleGenerateAiCards}
              title="Generate new level-appropriate German flashcards with AI"
              className="min-h-[44px] px-3 py-2.5 rounded-xl text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 text-xs sm:text-sm font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              {isGeneratingAiCards ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
                  <span className="hidden sm:inline">Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span className="hidden sm:inline">AI Deck</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* User Action Feedback Toast */}
        {userNotification && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3 shadow-2xs animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="font-medium">{userNotification.message}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {userNotification.actionText && userNotification.onAction && (
                <button
                  onClick={() => {
                    userNotification.onAction?.();
                    setUserNotification(null);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-2xs transition-all active:scale-95"
                >
                  {userNotification.actionText}
                </button>
              )}
              <button
                onClick={() => setUserNotification(null)}
                className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* AI Generate Feedback Message */}
        {aiGenerateFeedback && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2 animate-in fade-in">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{aiGenerateFeedback}</span>
          </div>
        )}

        {/* Spaced Repetition Mastery Stats Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-stone-100 dark:border-stone-800">
          <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200/70 dark:border-stone-800">
            <div className="text-xs text-stone-500 dark:text-stone-400">Total Cards</div>
            <div className="text-xl font-black text-stone-900 dark:text-stone-100">
              {stats.total}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/60 dark:border-emerald-900/40">
            <div className="text-xs text-emerald-800 dark:text-emerald-300 flex items-center justify-between">
              <span>Mastered</span>
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
            <div className="text-xl font-black text-emerald-700 dark:text-emerald-400">
              {stats.mastered} <span className="text-xs font-normal">({stats.percentMastered}%)</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/40">
            <div className="text-xs text-blue-800 dark:text-blue-300 flex items-center justify-between">
              <span>Learning / New</span>
              <BookOpen className="w-3.5 h-3.5" />
            </div>
            <div className="text-xl font-black text-blue-700 dark:text-blue-400">
              {stats.learning}
            </div>
          </div>

          <div
            role={stats.struggling > 0 ? 'button' : undefined}
            tabIndex={stats.struggling > 0 ? 0 : undefined}
            onKeyDown={event => { if (stats.struggling > 0 && ['Enter', ' '].includes(event.key)) { event.preventDefault(); startPractice('struggling'); } }}
            onClick={() => stats.struggling > 0 && startPractice('struggling')}
            className={`p-3 rounded-xl border transition-all ${
              stats.struggling > 0
                ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 cursor-pointer hover:border-rose-400'
                : 'bg-stone-50 dark:bg-stone-850 border-stone-200/70 dark:border-stone-800'
            }`}
          >
            <div className="text-xs text-rose-800 dark:text-rose-300 flex items-center justify-between">
              <span>Needs Practice</span>
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            </div>
            <div className="text-xl font-black text-rose-700 dark:text-rose-400 flex items-center justify-between">
              <span>{stats.struggling}</span>
              {stats.struggling > 0 && (
                <span className="text-[10px] font-bold underline">Practice Now</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-stone-800 pb-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            id="tab-deck-btn"
            onClick={() => {
              setIsPracticing(false);
              setActiveTab('deck');
            }}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'deck'
                ? 'bg-amber-700 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>My words ({currentLevelCards.length})</span>
          </button>

          <button
            id="tab-practice-btn"
            onClick={() => {
              if (!isPracticing && !activeSessionReview) {
                startPractice('all');
              } else {
                setActiveTab('practice');
              }
            }}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'practice'
                ? 'bg-amber-700 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Play className="w-4 h-4" />
            <span>{isPracticing ? 'Current review' : 'Review words'}</span>
          </button>

          {reviewHistory.length > 0 && (
            <button
              id="tab-reviews-btn"
              onClick={() => {
                setIsPracticing(false);
                setActiveSessionReview(null);
                setActiveTab('reviews');
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-1.5 ${
                activeTab === 'reviews'
                  ? 'bg-amber-700 text-white shadow-2xs'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Past reviews ({reviewHistory.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* --- TAB 1: PRACTICE MODE OR SESSION REVIEW --- */}
      {activeTab === 'practice' && (
        <div>
          {isPracticing ? (
            <FlashcardPractice
              cards={practiceQueue}
              level={currentLevel}
              onFinish={handlePracticeFinish}
              onCancel={() => {
                setIsPracticing(false);
                setActiveTab('deck');
              }}
            />
          ) : activeSessionReview ? (
            <VocabularySessionReviewView
              review={activeSessionReview}
              onRestartPractice={(filter) => startPractice(filter || 'all')}
              onBackToDeck={() => {
                setActiveSessionReview(null);
                setActiveTab('deck');
              }}
              onGenerateNewWords={handleGenerateAiCardsAndPractice}
              isGeneratingNew={isGeneratingAiCards}
            />
          ) : (
            <div className="text-center py-12 bg-white dark:bg-stone-900 rounded-3xl border border-stone-200 dark:border-stone-800 space-y-4">
              <Trophy className="w-12 h-12 text-amber-600 mx-auto" />
              <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                Ready for your vocabulary session?
              </h3>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-md mx-auto">
                Practice includes German → English, English → German, Article recall, Fill-in-the-blank, and Sentence production.
              </p>
              <button
                onClick={() => startPractice('all')}
                className="px-6 py-3 rounded-2xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-sm shadow-md"
              >
                Start Practice (8 Cards)
              </button>
            </div>
          )}
        </div>
      )}

      {/* --- TAB 2: CARD DECK LIBRARY BROWSER --- */}
      {activeTab === 'deck' && (
        <div className="space-y-4">
          {/* Search & Mastery Filters */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-stone-900 p-3 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
              <input
                aria-label="Search vocabulary"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search word, meaning, plural..."
                className="w-full h-10 pl-9 pr-3 rounded-xl text-xs sm:text-sm bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
            </div>

            {/* Filter Chips */}
            <div className="flex items-center gap-1.5 flex-wrap w-full sm:w-auto">
              {(
                [
                  { id: 'all', label: `All (${currentLevelCards.length})` },
                  { id: 'user_created', label: `My Words (${totalUserCards})` },
                  { id: 'struggling', label: `Struggling (${stats.struggling})` },
                  { id: 'learning', label: 'Learning' },
                  { id: 'mastered', label: `Mastered (${stats.mastered})` },
                ] as const
              ).map((chip) => (
                <button
                  key={chip.id}
                  id={`filter-${chip.id}-btn`}
                  onClick={() => setFilterMastery(chip.id)}
                  className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold transition-all ${
                    filterMastery === chip.id
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 shadow-2xs'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Personal Vocabulary Active Banner */}
          {filterMastery === 'user_created' && (
            <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs animate-in fade-in">
              <div>
                <h3 className="text-sm font-bold text-amber-950 dark:text-amber-100 flex items-center gap-2">
                  <span>Your Personal Vocabulary Collection</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-200/80 dark:bg-amber-900/80 text-amber-900 dark:text-amber-200">
                    {filteredCards.length} {filteredCards.length === 1 ? 'card' : 'cards'}
                  </span>
                </h3>
                <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                  Flashcards created manually or extracted with AI from your photos and documents.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {filteredCards.length > 0 && (
                  <button
                    id="practice-my-words-banner-btn"
                    onClick={() => startPractice('user_created')}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs active:scale-95"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Practice My Words ({filteredCards.length})</span>
                  </button>
                )}
                <button
                  id="add-word-banner-btn"
                  onClick={() => setIsAddModalOpen(true)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-stone-50 dark:hover:bg-stone-800 shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Word</span>
                </button>
                <button
                  id="import-media-banner-btn"
                  onClick={() => setIsImportModalOpen(true)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-stone-50 dark:hover:bg-stone-800 shadow-2xs"
                >
                  <FileUp className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                  <span>Import Media</span>
                </button>
              </div>
            </div>
          )}

          {/* Cards Grid */}
          {filteredCards.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCards.map((card) => {
                const isFlipped = flippedCardIds.has(card.id);
                return (
                  <div
                    key={card.id}
                    tabIndex={0}
                    aria-label={`${germanWordLabel(card)}. Press Enter or Space to ${isFlipped ? 'show the word' : 'reveal the meaning'}.`}
                    onKeyDown={event => { if (event.target === event.currentTarget && ['Enter', ' '].includes(event.key)) { event.preventDefault(); toggleFlip(card.id); } }}
                    onClick={() => toggleFlip(card.id)}
                    className={`p-4 rounded-2xl border transition-all shadow-xs flex flex-col justify-between cursor-pointer select-none relative group min-h-[220px] ${
                      isFlipped
                        ? 'bg-amber-50/70 dark:bg-stone-850 border-amber-300 dark:border-stone-700'
                        : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:border-amber-400 dark:hover:border-amber-700'
                    }`}
                  >
                    {/* Top Row: Word Type & Mastery Badge */}
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                            {card.wordType}
                          </span>
                          {card.isUserCreated && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                              My Word
                            </span>
                          )}
                          {card.masteryStatus === 'struggling' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-300/40">
                              Struggling
                            </span>
                          )}
                          {card.masteryStatus === 'mastered' && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40">
                              Mastered
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => handleSpeak(card.german)}
                            aria-label={`Listen to ${card.german}`}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => toggleFlip(card.id)}
                            title="Flip card"
                            aria-label={`Flip ${card.german}`}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
                          >
                            <RotateCw className="w-3.5 h-3.5" />
                          </button>
                          {card.isUserCreated && (
                            <button
                              onClick={(e) => handleDeleteCard(card.id, e)}
                              title="Delete personal flashcard"
                              aria-label={`Delete ${card.german}`}
                              className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Content: Front vs Back */}
                      {!isFlipped ? (
                        <div className="mt-3 space-y-1.5">
                          <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                            {card.article ? (
                              <span className={card.article === 'der' ? 'text-blue-600' : card.article === 'die' ? 'text-rose-600' : 'text-emerald-600'}>
                                {card.article}{' '}
                              </span>
                            ) : null}
                            {card.article ? withoutArticle(card.german) : card.german}
                          </h3>

                          <div className="text-xs font-semibold text-amber-900 dark:text-amber-300">
                            Tap to reveal the meaning
                          </div>

                          {card.plural && (
                            <div className="text-[11px] text-stone-500 dark:text-stone-400">
                              Plural: <span className="font-medium text-stone-700 dark:text-stone-300">{card.plural}</span>
                            </div>
                          )}

                          {card.exampleSentence && (
                            <div className="mt-2 text-xs text-stone-600 dark:text-stone-400 italic line-clamp-2">
                              "{card.exampleSentence}"
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="mt-3 space-y-2 text-xs animate-in fade-in duration-150">
                          <div>
                            <span className="text-[10px] uppercase font-semibold text-stone-400">Meaning:</span>
                            <div className="font-bold text-sm text-stone-900 dark:text-stone-100">
                              {card.english}
                            </div>
                          </div>

                          {card.conjugationInfo && (
                            <div className="text-[11px] text-stone-600 dark:text-stone-300">
                              <span className="font-semibold text-stone-500">Conjugation:</span> {card.conjugationInfo}
                            </div>
                          )}

                          {card.comparativeSuperlative && (
                            <div className="text-[11px] text-stone-600 dark:text-stone-300">
                              <span className="font-semibold text-stone-500">Forms:</span> {card.comparativeSuperlative}
                            </div>
                          )}

                          {card.usageNote && (
                            <div className="text-[11px] text-amber-800 dark:text-amber-300/90 bg-amber-50 dark:bg-amber-950/40 p-1.5 rounded-lg border border-amber-200/50">
                              💡 {card.usageNote}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Bottom Metadata */}
                    <div className="mt-4 pt-2 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-[11px] text-stone-400">
                      <span>Reviewed: {card.timesReviewed}x</span>
                      <span className="text-amber-700 dark:text-amber-400 font-medium">
                        {isFlipped ? 'Show Front' : 'Show Details'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 space-y-4 shadow-2xs">
              {filterMastery === 'user_created' ? (
                <>
                  <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 flex items-center justify-center mx-auto">
                    <PlusCircle className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    No Personal Flashcards Yet
                  </h4>
                  <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 max-w-md mx-auto">
                    Add words you encounter in books, conversations, or everyday life. You can enter them manually with AI completion or scan photos and documents.
                  </p>
                  <div className="flex items-center justify-center gap-2.5 flex-wrap pt-2">
                    <button
                      id="empty-add-vocab-btn"
                      onClick={() => setIsAddModalOpen(true)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add My Vocabulary</span>
                    </button>
                    <button
                      id="empty-import-vocab-btn"
                      onClick={() => setIsImportModalOpen(true)}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 border border-stone-300 dark:border-stone-700 text-xs sm:text-sm font-semibold flex items-center gap-2 active:scale-95"
                    >
                      <FileUp className="w-4 h-4" />
                      <span>Import from Image / Document</span>
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-stone-500 text-sm">
                    No flashcards match your current search or filter.
                  </p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      setFilterMastery('all');
                    }}
                    className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    Clear Filters
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* --- TAB 3: REVIEW HISTORY --- */}
      {activeTab === 'reviews' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
              Past Session Reviews
            </h3>
            <span className="text-xs text-stone-500">
              {reviewHistory.length} saved sessions
            </span>
          </div>

          <div className="space-y-3">
            {reviewHistory.map((rev, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200">
                      CEFR {rev.level}
                    </span>
                    <span className="text-xs text-stone-400">
                      {new Date(rev.completedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                    {rev.totalPracticed} Cards Reviewed • {rev.correctCount} Correct • {rev.wrongCount} Struggled
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setActiveSessionReview(rev);
                      setActiveTab('practice');
                    }}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 text-xs font-semibold"
                  >
                    View Report
                  </button>
                  {rev.struggledWords.length > 0 && (
                    <button
                      onClick={() => {
                        setPracticeQueue(rev.struggledWords);
                        setIsPracticing(true);
                        setActiveTab('practice');
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold"
                    >
                      Retry {rev.struggledWords.length} Missed
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Custom Vocabulary Modal */}
      <AddVocabularyModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        currentLevel={currentLevel}
        onCardAdded={(newCard, shouldImmediatelyPractice) => {
          reloadCards();
          setUserNotification({
            message: `Added "${newCard.german}" to your personal vocabulary collection!`,
            actionText: 'Practice Now',
            onAction: () => startPractice('user_created'),
          });
          if (shouldImmediatelyPractice) {
            startPractice('user_created');
          }
        }}
      />

      {/* Import Vocabulary from Image / Document Modal */}
      <ImportVocabularyModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        currentLevel={currentLevel}
        onImportSuccess={(importedCards) => {
          reloadCards();
          setUserNotification({
            message: `Successfully imported ${importedCards.length} flashcards from your material!`,
            actionText: 'Practice My Words',
            onAction: () => startPractice('user_created'),
          });
        }}
      />
    </div>
  );
};
