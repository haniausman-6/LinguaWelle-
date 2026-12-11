import { FlashcardItem, CEFRLevel, VocabularySessionReview } from '../types.ts';
import { DEFAULT_FLASHCARDS } from '../data/defaultFlashcards.ts';

const STORAGE_KEY = 'deutsch_flashcards_v2';
const REVIEW_HISTORY_KEY = 'deutsch_flashcard_reviews_v1';

export class FlashcardStorageService {
  private static instance: FlashcardStorageService;

  private constructor() {
    this.ensureInitialized();
  }

  public static getInstance(): FlashcardStorageService {
    if (!FlashcardStorageService.instance) {
      FlashcardStorageService.instance = new FlashcardStorageService();
    }
    return FlashcardStorageService.instance;
  }

  private ensureInitialized(): void {
    if (typeof window === 'undefined') return;
    try {
      const existing = localStorage.getItem(STORAGE_KEY);
      if (!existing) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_FLASHCARDS));
      }
    } catch (e) {
      console.warn('LocalStorage error initializing flashcards:', e);
    }
  }

  public getAllCards(): FlashcardItem[] {
    if (typeof window === 'undefined') return DEFAULT_FLASHCARDS;
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return DEFAULT_FLASHCARDS;
      return JSON.parse(data) as FlashcardItem[];
    } catch (e) {
      console.error('Failed to parse flashcards from storage:', e);
      return DEFAULT_FLASHCARDS;
    }
  }

  public saveAllCards(cards: FlashcardItem[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cards));
    } catch (e) {
      console.error('Failed to save flashcards to storage:', e);
    }
  }

  public getCardsByLevel(level: CEFRLevel): FlashcardItem[] {
    return this.getAllCards().filter((c) => c.level === level);
  }

  public addCard(cardData: Omit<FlashcardItem, 'id' | 'consecutiveCorrect' | 'timesReviewed' | 'timesIncorrect' | 'masteryStatus'>): FlashcardItem {
    const cards = this.getAllCards();
    const newCard: FlashcardItem = {
      ...cardData,
      id: `user-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      consecutiveCorrect: 0,
      timesReviewed: 0,
      timesIncorrect: 0,
      masteryStatus: 'new',
      isUserCreated: true,
      createdAt: new Date().toISOString(),
    };
    cards.unshift(newCard);
    this.saveAllCards(cards);
    return newCard;
  }

  public addBatchCards(newCards: FlashcardItem[]): void {
    const cards = this.getAllCards();
    // Avoid duplicate german words
    const existingWords = new Set(cards.map((c) => c.german.trim().toLowerCase()));
    const filtered = newCards.filter((nc) => !existingWords.has(nc.german.trim().toLowerCase()));
    const combined = [...filtered, ...cards];
    this.saveAllCards(combined);
  }

  public updateCard(updatedCard: FlashcardItem): void {
    const cards = this.getAllCards();
    const index = cards.findIndex((c) => c.id === updatedCard.id);
    if (index >= 0) {
      cards[index] = updatedCard;
      this.saveAllCards(cards);
    }
  }

  public deleteCard(id: string): void {
    const cards = this.getAllCards().filter((c) => c.id !== id);
    this.saveAllCards(cards);
  }

  /**
   * Smart spaced-repetition result recorder
   */
  public recordReviewResult(id: string, isCorrect: boolean): FlashcardItem | null {
    const cards = this.getAllCards();
    const card = cards.find((c) => c.id === id);
    if (!card) return null;

    card.timesReviewed += 1;
    card.lastReviewedAt = new Date().toISOString();

    if (isCorrect) {
      card.consecutiveCorrect += 1;
      if (card.consecutiveCorrect >= 3) {
        card.masteryStatus = 'mastered';
      } else {
        card.masteryStatus = 'learning';
      }
    } else {
      card.consecutiveCorrect = 0;
      card.timesIncorrect += 1;
      card.masteryStatus = 'struggling';
    }

    this.saveAllCards(cards);
    return card;
  }

  /**
   * Smart Repetition Practice Queue
   * - Frequently repeats words the learner struggles with (Priority 1)
   * - Introduces new unreviewed words (Priority 2)
   * - Reinforces in-progress learning words (Priority 3)
   * - Drastically reduces frequency of mastered words (Priority 4)
   */
  public getPracticeQueue(
    level: CEFRLevel,
    limit = 10,
    filter: 'all' | 'struggling' | 'user_created' | 'unmastered' = 'all'
  ): FlashcardItem[] {
    const allLevelCards = this.getAllCards().filter((c) => {
      if (filter === 'user_created') {
        return Boolean(c.isUserCreated);
      }
      return c.level === level;
    });

    if (allLevelCards.length === 0) {
      return [];
    }

    if (filter === 'struggling') {
      const struggling = allLevelCards.filter((c) => c.masteryStatus === 'struggling');
      return struggling.slice(0, limit);
    }

    if (filter === 'unmastered') {
      const unmastered = allLevelCards.filter((c) => c.masteryStatus !== 'mastered');
      return unmastered.slice(0, limit);
    }

    // Smart weighted prioritization:
    const strugglingCards = allLevelCards.filter((c) => c.masteryStatus === 'struggling');
    const newCards = allLevelCards.filter((c) => c.masteryStatus === 'new');
    const learningCards = allLevelCards.filter((c) => c.masteryStatus === 'learning');
    const masteredCards = allLevelCards.filter((c) => c.masteryStatus === 'mastered');

    // Shuffle helper
    const shuffle = <T>(arr: T[]): T[] => [...arr].sort(() => 0.5 - Math.random());

    const result: FlashcardItem[] = [];

    // 1. Struggling words first (up to 50% of the session)
    result.push(...shuffle(strugglingCards).slice(0, Math.ceil(limit * 0.5)));

    // 2. New words next
    const remainingAfterStruggling = limit - result.length;
    result.push(...shuffle(newCards).slice(0, Math.ceil(remainingAfterStruggling * 0.6)));

    // 3. Learning words
    const remainingAfterNew = limit - result.length;
    result.push(...shuffle(learningCards).slice(0, remainingAfterNew));

    // 4. If still under limit, add mastered words as light refresher (reduced frequency)
    if (result.length < limit && masteredCards.length > 0) {
      const remainingNeeded = limit - result.length;
      result.push(...shuffle(masteredCards).slice(0, remainingNeeded));
    }

    // 5. If still under limit, fill with any remaining unpicked cards from the filtered pool
    if (result.length < limit) {
      const existingIds = new Set(result.map((c) => c.id));
      const remainingPool = allLevelCards.filter((c) => !existingIds.has(c.id));
      result.push(...shuffle(remainingPool).slice(0, limit - result.length));
    }

    // Final shuffle to avoid predictable order while maintaining high priority representation
    return shuffle(result).slice(0, limit);
  }

  public saveSessionReview(review: VocabularySessionReview): void {
    if (typeof window === 'undefined') return;
    try {
      const existing = localStorage.getItem(REVIEW_HISTORY_KEY);
      const history: VocabularySessionReview[] = existing ? JSON.parse(existing) : [];
      history.unshift(review);
      // Keep last 10 session reviews
      localStorage.setItem(REVIEW_HISTORY_KEY, JSON.stringify(history.slice(0, 10)));
    } catch (e) {
      console.warn('Failed to save session review history:', e);
    }
  }

  public getSessionReviewHistory(): VocabularySessionReview[] {
    if (typeof window === 'undefined') return [];
    try {
      const existing = localStorage.getItem(REVIEW_HISTORY_KEY);
      return existing ? JSON.parse(existing) : [];
    } catch (e) {
      console.warn('Failed to retrieve session review history:', e);
      return [];
    }
  }
}

export const flashcardStorage = FlashcardStorageService.getInstance();
