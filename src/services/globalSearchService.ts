import {
  CEFRLevel,
  FlashcardItem,
  ExerciseItem,
  GrammarTopic,
  GlobalSearchResultItem,
  GlobalSearchVocabularyItem,
  GlobalSearchGrammarItem,
  GlobalSearchExerciseItem,
  GlobalSearchResultType,
} from '../types.ts';
import { flashcardStorage } from './flashcardStorage.ts';
import { LEVEL_VOCABULARY, LEVEL_GRAMMAR, LEVEL_EXERCISES } from '../data/levelCurriculum.ts';
import { CURRICULUM_TOPICS } from '../data/curriculumData.ts';
import { mistakeStorage } from './mistakeStorage.ts';

const RECENT_SEARCHES_KEY = 'deutsch_recent_searches_v1';

/**
 * Normalizes text for tolerant German search:
 * - Lowercases
 * - Removes leading articles (der, die, das, ein, eine)
 * - Removes punctuation
 * - Normalizes umlauts (ä -> ae, ö -> oe, ü -> ue, ß -> ss)
 */
export function normalizeForSearch(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .trim()
    .replace(/^(der|die|das|ein|eine|to)\s+/i, '')
    .replace(/[.,/#!$%^&*;:{}=\-_`~()?"'«»]/g, '')
    .replace(/\s+/g, ' ');
}

export function normalizeUmlauts(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss');
}

class GlobalSearchService {
  private static instance: GlobalSearchService;

  private constructor() {}

  public static getInstance(): GlobalSearchService {
    if (!GlobalSearchService.instance) {
      GlobalSearchService.instance = new GlobalSearchService();
    }
    return GlobalSearchService.instance;
  }

  /**
   * Builds a unified, deduplicated list of all vocabulary items
   * Combining user's flashcards, custom words, and curriculum vocabulary
   * No duplicate entries are created.
   */
  public getAllUnifiedVocabulary(): GlobalSearchVocabularyItem[] {
    const flashcards = flashcardStorage.getAllCards();
    const vocabMap = new Map<string, GlobalSearchVocabularyItem>();

    // 1. Index all flashcard items (includes defaults + user custom cards + mastery status)
    for (const card of flashcards) {
      const normKey = normalizeForSearch(card.german);
      if (!normKey) continue;

      const vocabItem: GlobalSearchVocabularyItem = {
        id: `vocab-${card.id}`,
        type: 'vocabulary',
        german: card.german,
        english: card.english,
        level: card.level,
        wordType: card.wordType,
        article: card.article,
        plural: card.plural,
        exampleSentence: card.exampleSentence,
        exampleSentenceEnglish: card.exampleSentenceEnglish,
        usageNote: card.usageNote,
        conjugationInfo: card.conjugationInfo,
        verbAttributes: card.verbAttributes,
        comparativeSuperlative: card.comparativeSuperlative,
        isUserCreated: Boolean(card.isUserCreated),
        masteryStatus: card.masteryStatus || 'new',
        timesReviewed: card.timesReviewed || 0,
        consecutiveCorrect: card.consecutiveCorrect || 0,
        timesIncorrect: card.timesIncorrect || 0,
        lastReviewedAt: card.lastReviewedAt,
        flashcardId: card.id,
      };

      vocabMap.set(normKey, vocabItem);
    }

    // 2. Index curriculum vocabulary from LEVEL_VOCABULARY (A1-B2) without duplicating
    const allLevels: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2'];
    for (const lvl of allLevels) {
      const levelList = LEVEL_VOCABULARY[lvl] || [];
      for (const item of levelList) {
        const normKey = normalizeForSearch(item.german);
        if (!normKey) continue;

        if (vocabMap.has(normKey)) {
          // Enrich existing card with missing info if any
          const existing = vocabMap.get(normKey)!;
          if (!existing.plural && item.plural) {
            existing.plural = item.plural;
          }
          if (!existing.exampleSentence && item.contextSentence) {
            existing.exampleSentence = item.contextSentence;
          }
        } else {
          // Extract article if present in German string
          let detectedArticle: string | undefined = undefined;
          const artMatch = item.german.match(/^(der|die|das)\s+/i);
          if (artMatch) {
            detectedArticle = artMatch[1].toLowerCase();
          }

          vocabMap.set(normKey, {
            id: `curric-vocab-${lvl}-${normKey}`,
            type: 'vocabulary',
            german: item.german,
            english: item.english,
            level: item.level || lvl,
            wordType: detectedArticle ? 'noun' : 'phrase',
            article: detectedArticle,
            plural: item.plural,
            exampleSentence: item.contextSentence,
            masteryStatus: 'new',
            timesReviewed: 0,
            consecutiveCorrect: 0,
            timesIncorrect: 0,
            isUserCreated: false,
          });
        }
      }
    }

    const items = Array.from(vocabMap.values());

    // 3. Attach related words & related exercises
    const allExercises = this.getAllExercises();

    for (const item of items) {
      // Find related words by level or matching topic/prefix
      const itemStem = normalizeForSearch(item.german).slice(0, 4);
      const related = items
        .filter((other) => {
          if (other.id === item.id) return false;
          // Same root or same level & noun/verb
          const otherStem = normalizeForSearch(other.german).slice(0, 4);
          if (itemStem.length >= 3 && otherStem === itemStem) return true;
          return other.level === item.level && other.wordType === item.wordType;
        })
        .slice(0, 4)
        .map((r) => ({ german: r.german, english: r.english, level: r.level }));

      item.relatedWords = related;

      // Find related exercises mentioning this word
      const normGerman = normalizeForSearch(item.german);
      const matchedExs = allExercises.filter((ex) => {
        const qNorm = normalizeForSearch(ex.question);
        return qNorm.includes(normGerman) || ex.correctAnswer.toLowerCase() === normGerman;
      });
      item.relatedExerciseIds = matchedExs.map((e) => e.id);
    }

    return items;
  }

  /**
   * Retrieves all grammar topics across A1-B2 linked with available exercises
   */
  public getAllGrammarTopics(): GlobalSearchGrammarItem[] {
    const allLevels: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2'];
    const grammarMap = new Map<string, GlobalSearchGrammarItem>();

    // Topic to Exercise mappings
    const topicExerciseMap: Record<string, string[]> = {
      'a1-word-order': ['ex-a1-2'],
      'a1-accusative': ['ex-a1-1'],
      'a2-perfekt': ['ex-a2-1'],
      'a2-subordinate-weil': ['ex-a2-2'],
      'b1-konjunktiv-ii': ['ex-b1-1'],
      'b1-relativsaetze': ['ex-b1-2'],
      'b2-connectors': ['ex-b2-1'],
      'b2-nomen-verb': ['ex-b2-2'],
    };

    // 1. From LEVEL_GRAMMAR
    for (const lvl of allLevels) {
      const topics: GrammarTopic[] = LEVEL_GRAMMAR[lvl] || [];
      const exercisesForLevel: ExerciseItem[] = LEVEL_EXERCISES[lvl] || [];

      for (const t of topics) {
        const linkedExIds = topicExerciseMap[t.id] || [];
        const relatedExercises = exercisesForLevel.filter(
          (ex) =>
            linkedExIds.includes(ex.id) ||
            ex.explanationEnglish.toLowerCase().includes(t.title.toLowerCase().slice(0, 8))
        );

        // Fallback: if no specific match, attach level exercises
        const finalExercises =
          relatedExercises.length > 0 ? relatedExercises : exercisesForLevel.slice(0, 2);

        grammarMap.set(t.id, {
          id: t.id,
          type: 'grammar',
          level: t.level,
          title: t.title,
          germanTitle: t.germanTitle,
          explanationEnglish: t.explanationEnglish,
          keyRule: t.keyRule,
          examples: t.examples || [],
          relatedExercises: finalExercises,
        });
      }
    }

    // 2. Also incorporate curriculum grammar topics from CURRICULUM_TOPICS
    const currGrammar = CURRICULUM_TOPICS.filter((t) => t.section === 'grammar');
    for (const cg of currGrammar) {
      if (!grammarMap.has(cg.id)) {
        const exercisesForLevel = LEVEL_EXERCISES[cg.level] || [];
        grammarMap.set(cg.id, {
          id: cg.id,
          type: 'grammar',
          level: cg.level,
          title: cg.title,
          germanTitle: cg.germanTitle,
          explanationEnglish: cg.description,
          keyRule: cg.learningGoals.join('; '),
          examples: [
            {
              german: cg.sampleSentence,
              english: cg.sampleTranslation,
            },
          ],
          relatedExercises: exercisesForLevel.slice(0, 2),
        });
      }
    }

    return Array.from(grammarMap.values());
  }

  /**
   * Retrieves all available exercises across levels
   */
  public getAllExercises(): GlobalSearchExerciseItem[] {
    const allLevels: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2'];
    const result: GlobalSearchExerciseItem[] = [];

    const grammarTopics = this.getAllGrammarTopics();

    for (const lvl of allLevels) {
      const exs = LEVEL_EXERCISES[lvl] || [];
      for (const ex of exs) {
        // Find matching grammar topic title if applicable
        const matchingGrammar = grammarTopics.find(
          (g) =>
            g.level === lvl &&
            (g.relatedExercises.some((re) => re.id === ex.id) ||
              g.title.toLowerCase().includes(ex.instructionEnglish.toLowerCase().slice(0, 6)))
        );

        result.push({
          id: ex.id,
          type: 'exercise',
          level: ex.level,
          exerciseType: ex.type,
          question: ex.question,
          instructionEnglish: ex.instructionEnglish,
          options: ex.options,
          correctAnswer: ex.correctAnswer,
          explanationEnglish: ex.explanationEnglish,
          relatedGrammarTopicTitle: matchingGrammar?.title,
        });
      }
    }

    return result;
  }

  /**
   * Fast global search query evaluator
   */
  public search(
    query: string,
    filter: 'all' | 'vocabulary' | 'grammar' | 'my_collection' | 'exercises' = 'all',
    targetLevel?: CEFRLevel
  ): GlobalSearchResultItem[] {
    const trimmed = query.trim();
    const normQ = normalizeForSearch(trimmed);
    const umlautQ = normalizeUmlauts(normQ);

    const allVocab = this.getAllUnifiedVocabulary();
    const allGrammar = this.getAllGrammarTopics();
    const allExercises = this.getAllExercises();

    let vocabPool = allVocab;
    let grammarPool = allGrammar;
    let exercisePool = allExercises;

    // Filter by user collection if requested
    if (filter === 'my_collection') {
      vocabPool = allVocab.filter((v) => v.isUserCreated || v.timesReviewed > 0);
      grammarPool = [];
      exercisePool = [];
    } else if (filter === 'vocabulary') {
      grammarPool = [];
      exercisePool = [];
    } else if (filter === 'grammar') {
      vocabPool = [];
      exercisePool = [];
    } else if (filter === 'exercises') {
      vocabPool = [];
      grammarPool = [];
    }

    // Filter by level if specified
    if (targetLevel) {
      vocabPool = vocabPool.filter((v) => v.level === targetLevel);
      grammarPool = grammarPool.filter((g) => g.level === targetLevel);
      exercisePool = exercisePool.filter((e) => e.level === targetLevel);
    }

    // If query is empty, return suggested/default items based on filter
    if (!normQ) {
      if (filter === 'my_collection') {
        return vocabPool.slice(0, 15);
      }
      if (filter === 'vocabulary') {
        return vocabPool.slice(0, 15);
      }
      if (filter === 'grammar') {
        return grammarPool.slice(0, 10);
      }
      if (filter === 'exercises') {
        return exercisePool.slice(0, 10);
      }

      // Default mix: user collection + core grammar + vocabulary
      const userWords = allVocab.filter((v) => v.isUserCreated || v.timesReviewed > 0).slice(0, 4);
      const sampleVocab = allVocab.filter((v) => !v.isUserCreated).slice(0, 5);
      const sampleGrammar = allGrammar.slice(0, 4);
      return [...userWords, ...sampleGrammar, ...sampleVocab];
    }

    const scoredResults: { item: GlobalSearchResultItem; score: number }[] = [];

    // 1. Search Vocabulary
    for (const v of vocabPool) {
      const normGerman = normalizeForSearch(v.german);
      const umlautGerman = normalizeUmlauts(normGerman);
      const normEnglish = normalizeForSearch(v.english);
      const normExample = normalizeForSearch(v.exampleSentence);
      const normUsage = normalizeForSearch(v.usageNote || '');
      const normPlural = normalizeForSearch(v.plural || '');

      let score = 0;

      // Exact matches
      if (normGerman === normQ || umlautGerman === umlautQ) {
        score += 100;
      } else if (normEnglish === normQ) {
        score += 90;
      }
      // Starts with
      else if (normGerman.startsWith(normQ) || umlautGerman.startsWith(umlautQ)) {
        score += 75;
      } else if (normEnglish.startsWith(normQ)) {
        score += 65;
      }
      // Substring in German word or English meaning
      else if (normGerman.includes(normQ) || umlautGerman.includes(umlautQ)) {
        score += 50;
      } else if (normEnglish.includes(normQ)) {
        score += 45;
      } else if (normPlural.includes(normQ)) {
        score += 40;
      } else if (normUsage.includes(normQ)) {
        score += 30;
      } else if (normExample.includes(normQ)) {
        score += 25;
      }

      // Bonus for words in user collection
      if (score > 0 && (v.isUserCreated || v.timesReviewed > 0)) {
        score += 10;
      }

      if (score > 0) {
        scoredResults.push({ item: v, score });
      }
    }

    // 2. Search Grammar
    for (const g of grammarPool) {
      const normTitle = normalizeForSearch(g.title);
      const normGermanTitle = normalizeForSearch(g.germanTitle);
      const normExplanation = normalizeForSearch(g.explanationEnglish);
      const normRule = normalizeForSearch(g.keyRule);

      let score = 0;

      if (normTitle === normQ || normGermanTitle === normQ) {
        score += 95;
      } else if (normTitle.includes(normQ) || normGermanTitle.includes(normQ)) {
        score += 70;
      } else if (normRule.includes(normQ)) {
        score += 45;
      } else if (normExplanation.includes(normQ)) {
        score += 35;
      } else {
        // Check examples
        const matchExample = g.examples.some(
          (ex) =>
            normalizeForSearch(ex.german).includes(normQ) ||
            normalizeForSearch(ex.english).includes(normQ)
        );
        if (matchExample) {
          score += 30;
        }
      }

      if (score > 0) {
        scoredResults.push({ item: g, score });
      }
    }

    // 3. Search Exercises
    for (const ex of exercisePool) {
      const normQuestion = normalizeForSearch(ex.question);
      const normInstruction = normalizeForSearch(ex.instructionEnglish);
      const normAnswer = normalizeForSearch(ex.correctAnswer);
      const normExplanation = normalizeForSearch(ex.explanationEnglish);

      let score = 0;

      if (normAnswer === normQ) {
        score += 80;
      } else if (normQuestion.includes(normQ)) {
        score += 50;
      } else if (normInstruction.includes(normQ)) {
        score += 40;
      } else if (normExplanation.includes(normQ)) {
        score += 30;
      }

      if (score > 0) {
        scoredResults.push({ item: ex, score });
      }
    }

    // Sort by score descending
    scoredResults.sort((a, b) => b.score - a.score);

    return scoredResults.map((r) => r.item);
  }

  /**
   * Recent searches management
   */
  public getRecentSearches(): string[] {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  public addRecentSearch(query: string): void {
    if (typeof window === 'undefined') return;
    const trimmed = query.trim();
    if (!trimmed || trimmed.length < 2) return;

    try {
      const recents = this.getRecentSearches().filter((q) => q.toLowerCase() !== trimmed.toLowerCase());
      recents.unshift(trimmed);
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(recents.slice(0, 8)));
    } catch (e) {
      console.warn('Failed to save recent search:', e);
    }
  }

  public clearRecentSearches(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch (e) {
      console.warn('Failed to clear recent searches:', e);
    }
  }

  /**
   * User Vocabulary Collection Stats
   */
  public getUserCollectionStats(): {
    totalInCollection: number;
    userCreatedCount: number;
    masteredCount: number;
    strugglingCount: number;
    learningCount: number;
  } {
    const all = this.getAllUnifiedVocabulary();
    const collection = all.filter((v) => v.isUserCreated || v.timesReviewed > 0);
    return {
      totalInCollection: collection.length,
      userCreatedCount: collection.filter((v) => v.isUserCreated).length,
      masteredCount: collection.filter((v) => v.masteryStatus === 'mastered').length,
      strugglingCount: collection.filter((v) => v.masteryStatus === 'struggling').length,
      learningCount: collection.filter((v) => v.masteryStatus === 'learning').length,
    };
  }
}

export const globalSearchService = GlobalSearchService.getInstance();
