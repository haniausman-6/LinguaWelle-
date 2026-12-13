import {
  CEFRLevel,
  DailyPracticePlan,
  DailyPracticeItem,
  TrackedMistake,
  ExerciseProgressRecord,
} from '../types.ts';
import { mistakeStorage } from './mistakeStorage.ts';
import { flashcardStorage } from './flashcardStorage.ts';
import { exerciseProgressStorage } from './exerciseProgressStorage.ts';
import { LEVEL_GRAMMAR } from '../data/levelCurriculum.ts';
import { REVISION_EXAMPLES } from '../data/revisionExamples.ts';

const PLAN_STORAGE_KEY = 'deutsch_daily_practice_plan_v1';
const LEVEL_PLANS_STORAGE_KEY = 'linguawelle_daily_plans_by_level_v1';

function validPlan(value: unknown): value is DailyPracticePlan {
  const plan = value as DailyPracticePlan;
  return !!plan && ['A1', 'A2', 'B1', 'B2'].includes(plan.level) && typeof plan.dateString === 'string' && Array.isArray(plan.items) && plan.items.every(item => item && typeof item.id === 'string') && Array.isArray(plan.completedItemIds);
}

function localDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export class DailyPracticeService {
  private static instance: DailyPracticeService;
  private cachedPlan: DailyPracticePlan | null = null;
  private plansByLevel: Partial<Record<CEFRLevel, DailyPracticePlan>> = {};
  private listeners: Set<() => void> = new Set();

  private constructor() {
    this.loadPlan();
  }

  public static getInstance(): DailyPracticeService {
    if (!DailyPracticeService.instance) {
      DailyPracticeService.instance = new DailyPracticeService();
    }
    return DailyPracticeService.instance;
  }

  private loadPlan(): void {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(LEVEL_PLANS_STORAGE_KEY);
      const stored = raw ? JSON.parse(raw) : {};
      if (stored && typeof stored === 'object') {
        for (const value of Object.values(stored)) if (validPlan(value)) this.plansByLevel[value.level] = value;
      }
    } catch (error) { console.warn('Could not read study plans:', error); }
    try {
      const raw = localStorage.getItem(PLAN_STORAGE_KEY);
      const legacy = raw ? JSON.parse(raw) : null;
      if (validPlan(legacy)) {
        if (!this.plansByLevel[legacy.level]) this.plansByLevel[legacy.level] = legacy;
        this.cachedPlan = this.activePlan(this.plansByLevel[legacy.level] || legacy);
      }
    } catch (error) { console.warn('Could not read the previous study plan:', error); }
  }

  private savePlan(plan: DailyPracticePlan): void {
    this.cachedPlan = this.activePlan(plan);
    this.plansByLevel[plan.level] = plan;
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(LEVEL_PLANS_STORAGE_KEY, JSON.stringify(this.plansByLevel));
      // Retain the legacy current-plan key for existing integrations.
      localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
    } catch (error) { console.warn('Could not save study plans:', error); }
    this.notifyListeners();
  }

  /** Hide untouched demonstration mistakes from older plans without rewriting them. */
  private activePlan(plan: DailyPracticePlan): DailyPracticePlan {
    const exampleIds = new Set(REVISION_EXAMPLES.map(example => example.id));
    const genuineIds = new Set(mistakeStorage.getLearnerMistakes().map(mistake => mistake.id));
    const items = plan.items.filter(item => {
      const mistakeId = item.mistakeId || (item.id.startsWith('daily-weakpoint-') ? item.id.slice('daily-weakpoint-'.length) : '');
      return !exampleIds.has(mistakeId) || genuineIds.has(mistakeId);
    });
    if (items.length === plan.items.length) return plan;
    const revision = items.find(item => item.category === 'weak_point_revision');
    return {
      ...plan,
      items,
      headline: /^Today's (Focus:|Daily Path:)/.test(plan.headline)
        ? `Today's study plan: ${plan.level}` : plan.headline,
      summary: /^(We noticed |Your error rate is low!)/.test(plan.summary)
        ? 'A balanced plan based on your saved learning. Choose an activity and take one small step today.' : plan.summary,
      focusArea: /^(Targeted Revision \(|Balanced )/.test(plan.focusArea)
        ? revision?.targetConcept ? `Targeted Revision (${revision.targetConcept})` : `Balanced ${plan.level} practice` : plan.focusArea,
    };
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (e) {
        console.error('Error in daily practice listener:', e);
      }
    });
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Generates or retrieves today's personalized practice plan
   */
  public getPlan(level: CEFRLevel, forceRefresh = false): DailyPracticePlan {
    const today = localDate();
    this.cachedPlan = this.plansByLevel[level] ? this.activePlan(this.plansByLevel[level]!) : null;

    // If cached plan matches today's date and same level, reuse it unless forceRefresh
    if (
      !forceRefresh &&
      this.cachedPlan &&
      this.cachedPlan.dateString === today &&
      this.cachedPlan.level === level
    ) {
      return this.cachedPlan;
    }

    const newPlan = this.generatePlanForToday(level, today);
    if (forceRefresh) newPlan.completedItemIds = [];
    this.savePlan(newPlan);
    return newPlan;
  }

  /**
   * Constructs the adaptive plan by inspecting user history
   */
  private generatePlanForToday(level: CEFRLevel, todayString: string): DailyPracticePlan {
    const unmasteredMistakes: TrackedMistake[] = mistakeStorage
      .getUnmasteredMistakes()
      .filter((m) => m.level === level || !m.level);

    const allRecords: ExerciseProgressRecord[] = exerciseProgressStorage.getAllRecords();
    const flashcards = flashcardStorage.getCardsByLevel(level);

    const items: DailyPracticeItem[] = [];

    // 1. Weak Point Revision (Prioritized if unmastered mistakes exist)
    if (unmasteredMistakes.length > 0) {
      const topMistake = unmasteredMistakes[0];
      items.push({
        id: `daily-weakpoint-${topMistake.id}`,
        category: 'weak_point_revision',
        activityType: 'exercises',
        targetModule: 'revision',
        title: `Targeted Revision: ${this.truncate(topMistake.concept, 36)}`,
        germanTitle: 'Gezielte Fehlerkorrektur',
        description: `Review your previous mistake on "${topMistake.userMistake}" with a fresh exercise.`,
        reason: `Based on your recent mistake in ${topMistake.activityType}. Reinforce this rule so it becomes second nature.`,
        estimatedMinutes: 3,
        priority: 'high',
        level,
        mistakeId: topMistake.id,
        targetConcept: topMistake.concept,
      });
    }

    // 2. Vocabulary Reinforcement or Expansion
    const strugglingCards = flashcards.filter(
      (c) => c.masteryStatus === 'struggling' || c.masteryStatus === 'learning'
    );
    const masteredCardsCount = flashcards.filter((c) => c.masteryStatus === 'mastered').length;

    if (strugglingCards.length > 0) {
      items.push({
        id: `daily-vocab-review-${level}`,
        category: 'vocabulary_review',
        activityType: 'flashcards',
        targetModule: 'vocabulary',
        title: `Spaced Vocabulary Practice (${strugglingCards.length} words)`,
        germanTitle: 'Wortschatz-Wiederholung',
        description: `Review words that need recall reinforcement at ${level} level.`,
        reason: `You have ${strugglingCards.length} words in active learning or struggling status.`,
        estimatedMinutes: 4,
        priority: 'medium',
        level,
      });
    } else if (masteredCardsCount >= 6) {
      items.push({
        id: `daily-vocab-expand-${level}`,
        category: 'vocabulary_review',
        activityType: 'flashcards',
        targetModule: 'vocabulary',
        title: `Expand Active Vocabulary (${level})`,
        germanTitle: 'Neuer Wortschatz',
        description: `Learn fresh AI-calibrated words to expand your ${level} repertoire.`,
        reason: `You have learned ${masteredCardsCount} words in this deck. Add new vocabulary while keeping up with revision.`,
        estimatedMinutes: 4,
        priority: 'normal',
        level,
      });
    } else {
      items.push({
        id: `daily-vocab-core-${level}`,
        category: 'vocabulary_review',
        activityType: 'flashcards',
        targetModule: 'vocabulary',
        title: `Essential ${level} Vocabulary Deck`,
        germanTitle: 'Grundwortschatz üben',
        description: `Practice key German words, articles (der/die/das), and context sentences.`,
        reason: `Build the core lexical foundation needed for ${level} conversations.`,
        estimatedMinutes: 4,
        priority: 'medium',
        level,
      });
    }

    // 3. Grammar Challenge
    const grammarTopics = LEVEL_GRAMMAR[level] || [];
    const strugglingGrammarTopic = grammarTopics.find((t) => {
      const record = exerciseProgressStorage.getRecord(`grammar-${t.id}`);
      return record && (record.masteryStatus === 'needs_review' || record.timesIncorrect > 0);
    });

    const selectedGrammarTopic = strugglingGrammarTopic || grammarTopics[0];
    if (selectedGrammarTopic) {
      const topicRecord = exerciseProgressStorage.getRecord(`grammar-${selectedGrammarTopic.id}`);
      const sublevel = topicRecord?.difficultySublevel || 1;
      const isMastered = topicRecord?.masteryStatus === 'mastered';

      items.push({
        id: `daily-grammar-${selectedGrammarTopic.id}`,
        category: 'grammar_challenge',
        activityType: 'grammatik',
        targetModule: 'grammar',
        title: `${selectedGrammarTopic.germanTitle} (Level ${sublevel})`,
        germanTitle: selectedGrammarTopic.germanTitle,
        description: selectedGrammarTopic.explanationEnglish,
        reason: isMastered
          ? `You have mastered the basics of this rule! Practicing sublevel ${sublevel} challenge.`
          : `Core grammar concept for ${level} sentences. Practice real German sentence mechanics.`,
        estimatedMinutes: 4,
        priority: strugglingGrammarTopic ? 'high' : 'medium',
        level,
        targetConcept: selectedGrammarTopic.title,
        difficultySublevel: sublevel,
      });
    }

    // 4. Production / Dialogue / Reading (Rotate based on least recently practiced)
    const recentActivityCounts = {
      writing: allRecords.filter((r) => r.activityType === 'schreiben').length,
      speaking: allRecords.filter((r) => r.activityType === 'sprechen').length,
      reading: allRecords.filter((r) => r.activityType === 'lesen').length,
    };

    // Find the skill with the fewest recent attempts
    if (recentActivityCounts.writing <= recentActivityCounts.speaking && recentActivityCounts.writing <= recentActivityCounts.reading) {
      items.push({
        id: `daily-writing-${level}`,
        category: 'writing_task',
        activityType: 'schreiben',
        targetModule: 'writing',
        title: `Practical Writing Task (${level})`,
        germanTitle: 'Schreibübung',
        description: `Draft a short real-world German text (email, note, or opinion) with immediate AI feedback.`,
        reason: `Writing is one of your least recently practiced skills. Active output accelerates retention.`,
        estimatedMinutes: 5,
        priority: 'normal',
        level,
      });
    } else if (recentActivityCounts.speaking <= recentActivityCounts.reading) {
      items.push({
        id: `daily-speaking-${level}`,
        category: 'spoken_dialogue',
        activityType: 'sprechen',
        targetModule: 'dialogue',
        title: `Voice Conversation with Lukas`,
        germanTitle: 'Sprechtraining',
        description: `Engage in spoken dialogue with natural audio replies and instant pronunciation feedback.`,
        reason: `Conversational fluency requires regular speech practice. Speak out loud in a safe environment.`,
        estimatedMinutes: 5,
        priority: 'normal',
        level,
      });
    } else {
      items.push({
        id: `daily-reading-${level}`,
        category: 'reading_comprehension',
        activityType: 'lesen',
        targetModule: 'reading',
        title: `Reading Comprehension (${level})`,
        germanTitle: 'Leseverstehen',
        description: `Read an authentic German passage with bilingual vocabulary glossaries and questions.`,
        reason: `Reading improves pattern recognition and contextual vocabulary retention.`,
        estimatedMinutes: 4,
        priority: 'normal',
        level,
      });
    }

    // Calculate headline and summary
    const hasHighPriority = items.some((i) => i.priority === 'high');
    const headline = hasHighPriority
      ? `Today's Focus: Strengthen Weak Points & Expand ${level}`
      : `Today's Daily Path: Core ${level} Practice`;

    const summary = unmasteredMistakes.length > 0
      ? `We noticed ${unmasteredMistakes.length} weak points from previous sessions. Today's session prioritizes correcting them with new exercise variations.`
      : `Today offers a balanced starting point: a little vocabulary, grammar, and communication practice.`;

    const focusArea = unmasteredMistakes.length > 0
      ? `Targeted Revision (${unmasteredMistakes[0].concept})`
      : `Balanced ${level} Advancement`;

    return {
      id: `plan-${level}-${todayString}`,
      dateString: todayString,
      level,
      headline,
      summary,
      focusArea,
      items,
      completedItemIds: this.cachedPlan?.level === level && this.cachedPlan.dateString === todayString
        ? this.cachedPlan.completedItemIds.filter(id => items.some(item => item.id === id)) : [],
      lastGeneratedAt: new Date().toISOString(),
    };
  }

  public markItemCompleted(itemId: string): void {
    if (!this.cachedPlan) return;
    if (!this.cachedPlan.completedItemIds.includes(itemId)) {
      // Completion updates retain the original plan items, including legacy examples.
      // activePlan supplies the corrected presentation whenever the plan is read.
      const storedPlan = this.plansByLevel[this.cachedPlan.level] || this.cachedPlan;
      const updated: DailyPracticePlan = {
        ...storedPlan,
        completedItemIds: [...storedPlan.completedItemIds, itemId],
      };
      this.savePlan(updated);
    }
  }

  public isItemCompleted(itemId: string): boolean {
    return !!this.cachedPlan?.completedItemIds.includes(itemId);
  }

  public getCompletionPercentage(): number {
    if (!this.cachedPlan || this.cachedPlan.items.length === 0) return 0;
    const completed = this.cachedPlan.items.filter(item => this.cachedPlan!.completedItemIds.includes(item.id)).length;
    const total = this.cachedPlan.items.length;
    return Math.min(100, Math.round((completed / total) * 100));
  }

  public getNextIncompleteItem(): DailyPracticeItem | null {
    if (!this.cachedPlan) return null;
    return (
      this.cachedPlan.items.find(
        (item) => !this.cachedPlan?.completedItemIds.includes(item.id)
      ) || null
    );
  }

  private truncate(str: string, maxLen: number): string {
    if (!str) return '';
    return str.length > maxLen ? `${str.slice(0, maxLen)}...` : str;
  }
}

export const dailyPracticeService = DailyPracticeService.getInstance();
