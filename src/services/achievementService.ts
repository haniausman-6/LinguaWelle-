import {
  AchievementMilestone,
  UserLearningStats,
  LearningActivitySource,
  MilestoneCategory,
} from '../types.ts';
import { exerciseProgressStorage } from './exerciseProgressStorage.ts';
import { flashcardStorage } from './flashcardStorage.ts';
import { curriculumService } from './curriculumService.ts';

const ACTIVITY_DATES_KEY = 'deutsch_activity_dates_v1';
const SPEAKING_COUNT_KEY = 'deutsch_speaking_sessions_count_v1';
const UNLOCKED_MILESTONES_KEY = 'deutsch_unlocked_milestones_v1';

const activityDay = (date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

class AchievementService {
  private static instance: AchievementService;
  private listeners: Set<() => void> = new Set();
  private activityDates: Set<string> = new Set();
  private speakingSessionsCount: number = 0;
  private unlockedTimestamps: Map<string, string> = new Map();

  private constructor() {
    this.loadState();
    this.ensureInitialDate();
    this.wireStorageListeners();
  }

  public static getInstance(): AchievementService {
    if (!AchievementService.instance) {
      AchievementService.instance = new AchievementService();
    }
    return AchievementService.instance;
  }

  private loadState(): void {
    if (typeof window === 'undefined') return;
    try {
      // Activity Dates
      const rawDates = localStorage.getItem(ACTIVITY_DATES_KEY);
      if (rawDates) {
        const parsed = JSON.parse(rawDates);
        if (Array.isArray(parsed)) {
          this.activityDates = new Set(parsed);
        }
      }

      // Speaking count
      const rawSpeaking = localStorage.getItem(SPEAKING_COUNT_KEY);
      if (rawSpeaking) {
        this.speakingSessionsCount = parseInt(rawSpeaking, 10) || 0;
      }

      // Unlocked timestamps
      const rawUnlocked = localStorage.getItem(UNLOCKED_MILESTONES_KEY);
      if (rawUnlocked) {
        const parsed = JSON.parse(rawUnlocked);
        if (parsed && typeof parsed === 'object') {
          this.unlockedTimestamps = new Map(Object.entries(parsed));
        }
      }
    } catch (e) {
      console.warn('Failed to load achievement state:', e);
    }
  }

  private saveState(): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(ACTIVITY_DATES_KEY, JSON.stringify(Array.from(this.activityDates)));
      localStorage.setItem(SPEAKING_COUNT_KEY, this.speakingSessionsCount.toString());
      const obj = Object.fromEntries(this.unlockedTimestamps.entries());
      localStorage.setItem(UNLOCKED_MILESTONES_KEY, JSON.stringify(obj));
    } catch (e) {
      console.warn('Failed to save achievement state:', e);
    }
  }

  private ensureInitialDate(): void {
    // Restore activity only from dated attempts; opening the app is not practice.
    const allRecords = exerciseProgressStorage.getAllRecords();
    if (allRecords.length > 0 && this.activityDates.size === 0) {
      allRecords.forEach((r) => {
        if (r.lastAttemptedAt) {
          const date = new Date(r.lastAttemptedAt);
          if (!Number.isNaN(date.getTime())) this.activityDates.add(activityDay(date));
        }
      });
      this.saveState();
    }
  }

  private wireStorageListeners(): void {
    // Listen to changes in exercise records and flashcards to refresh achievement metrics
    exerciseProgressStorage.subscribe(() => {
      this.recordActivity('exercises');
      this.notifyListeners();
    });
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (e) {
        console.error('Error in achievement listener:', e);
      }
    });
  }

  /**
   * Log an actual learning interaction on a given date to update activity records and streaks.
   */
  public recordActivity(activityType?: LearningActivitySource): void {
    const today = activityDay(new Date());
    const hadToday = this.activityDates.has(today);
    this.activityDates.add(today);

    if (activityType === 'sprechen') {
      this.speakingSessionsCount += 1;
    }

    this.saveState();
    if (!hadToday) {
      this.notifyListeners();
    }
  }

  public recordSpeakingSession(): void {
    this.recordActivity('sprechen');
    this.saveState();
    this.notifyListeners();
  }

  /**
   * Calculate consecutive practice streak in days.
   */
  public calculateStreak(): { currentStreak: number; longestStreak: number } {
    if (this.activityDates.size === 0) {
      return { currentStreak: 0, longestStreak: 0 };
    }

    const dateStrings = Array.from(this.activityDates).sort().reverse();
    const today = activityDay(new Date());
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayDate = activityDay(yesterday);

    const hasToday = dateStrings.includes(today);
    const hasYesterday = dateStrings.includes(yesterdayDate);

    // If neither today nor yesterday has activity, current streak is 0
    if (!hasToday && !hasYesterday) {
      return { currentStreak: 0, longestStreak: this.calculateLongestStreak() };
    }

    // Start counting backwards from the most recent active date
    let currentStreak = 0;
    let anchor = new Date(hasToday ? today : yesterdayDate);

    while (true) {
      const dateStr = anchor.toISOString().slice(0, 10);
      if (this.activityDates.has(dateStr)) {
        currentStreak++;
        // Go 1 day back
        anchor = new Date(anchor.getTime() - 86400000);
      } else {
        break;
      }
    }

    const longestStreak = Math.max(currentStreak, this.calculateLongestStreak());
    return { currentStreak, longestStreak };
  }

  private calculateLongestStreak(): number {
    if (this.activityDates.size === 0) return 0;
    const sorted = Array.from(this.activityDates).sort();

    let maxStreak = 1;
    let currentRun = 1;

    for (let i = 1; i < sorted.length; i++) {
      const prev = new Date(sorted[i - 1]).getTime();
      const curr = new Date(sorted[i]).getTime();
      const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        currentRun++;
        if (currentRun > maxStreak) {
          maxStreak = currentRun;
        }
      } else if (diffDays > 1) {
        currentRun = 1;
      }
    }

    return maxStreak;
  }

  /**
   * Get all milestones dynamically evaluated against authentic learning history.
   */
  public getMilestones(): AchievementMilestone[] {
    const allRecords = exerciseProgressStorage.getAllRecords();
    const allFlashcards = flashcardStorage.getAllCards();

    // 1. Level progress metrics
    const a1Progress = curriculumService.getLevelProgress('A1');
    const a2Progress = curriculumService.getLevelProgress('A2');
    const b1Progress = curriculumService.getLevelProgress('B1');
    const b2Progress = curriculumService.getLevelProgress('B2');

    // 2. Vocabulary mastery count
    const masteredVocabCount = allFlashcards.filter((c) => c.masteryStatus === 'mastered').length;

    // 3. Total exercise completions (sum of attempts)
    const totalExercises = allRecords.reduce((sum, r) => sum + (r.timesAttempted || 1), 0);

    // 4. Writing tasks completed
    const writingTasksCount = allRecords.filter(
      (r) => r.activityType === 'schreiben' || r.id.startsWith('writing-')
    ).length;

    // 5. Speaking sessions completed
    const speakingRecordsCount = allRecords.filter((r) => r.activityType === 'sprechen').length;
    const totalSpeaking = Math.max(this.speakingSessionsCount, speakingRecordsCount);

    // 6. Reading milestone (comprehension passages completed)
    const readingPassagesCount = allRecords.filter(
      (r) => r.activityType === 'lesen' || r.id.startsWith('reading-')
    ).length;

    // 7. Streak
    const { currentStreak, longestStreak } = this.calculateStreak();

    // Definition of the 10 requested milestones
    const definitions: Array<{
      id: string;
      title: string;
      germanTitle: string;
      description: string;
      category: MilestoneCategory;
      currentProgress: number;
      targetProgress: number;
      progressUnit: string;
      competencyNote: string;
      iconName: AchievementMilestone['iconName'];
    }> = [
      {
        id: 'complete_a1',
        title: 'Complete A1 Beginner',
        germanTitle: 'A1 Grundstufe abgeschlossen',
        description: 'Master the CEFR A1 curriculum roadmap covering foundational everyday communication.',
        category: 'cefr-level',
        currentProgress: a1Progress.completionPercentage,
        targetProgress: 100,
        progressUnit: '%',
        competencyNote:
          'Demonstrates competence in understanding basic familiar words, personal details, asking simple questions, and basic present tense.',
        iconName: 'compass',
      },
      {
        id: 'complete_a2',
        title: 'Complete A2 Elementary',
        germanTitle: 'A2 Elementarstufe abgeschlossen',
        description: 'Master the CEFR A2 curriculum roadmap covering past tense, two-way prepositions, and routine discourse.',
        category: 'cefr-level',
        currentProgress: a2Progress.completionPercentage,
        targetProgress: 100,
        progressUnit: '%',
        competencyNote:
          'Demonstrates competence in communicating in routine daily tasks, describing background, Perfekt past tense, and dual-case spatial prepositions.',
        iconName: 'compass',
      },
      {
        id: 'complete_b1',
        title: 'Complete B1 Intermediate',
        germanTitle: 'B1 Mittelstufe abgeschlossen',
        description: 'Master the CEFR B1 curriculum roadmap covering complex sentence connectors, passive voice, and Konjunktiv II.',
        category: 'cefr-level',
        currentProgress: b1Progress.completionPercentage,
        targetProgress: 100,
        progressUnit: '%',
        competencyNote:
          'Demonstrates independent language usage across German-speaking countries, expressing opinions, hypothetical scenarios, and cohesive texts.',
        iconName: 'compass',
      },
      {
        id: 'complete_b2',
        title: 'Complete B2 Upper Intermediate',
        germanTitle: 'B2 Fortgeschritten abgeschlossen',
        description: 'Master the CEFR B2 curriculum roadmap with sophisticated syntax, idiomatic nuance, and abstract discourse.',
        category: 'cefr-level',
        currentProgress: b2Progress.completionPercentage,
        targetProgress: 100,
        progressUnit: '%',
        competencyNote:
          'Demonstrates fluent and spontaneous interaction, understanding complex academic and professional arguments, and nuanced stylistic registers.',
        iconName: 'compass',
      },
      {
        id: 'master_100_vocab',
        title: 'Master 100 Vocabulary Items',
        germanTitle: '100 Wörter gemeistert',
        description: 'Solidify an active mental lexicon of 100 German vocabulary items through spaced repetition.',
        category: 'core-skills',
        currentProgress: masteredVocabCount,
        targetProgress: 100,
        progressUnit: 'words',
        competencyNote:
          'Retaining 100 words with grammatical gender and plural forms establishes the bedrock for rapid sentence production without lexical hesitation.',
        iconName: 'book',
      },
      {
        id: 'complete_100_exercises',
        title: 'Complete 100 Exercises',
        germanTitle: '100 Übungen absolviert',
        description: 'Complete 100 practice exercises across grammar challenges, syntax drills, and curriculum checks.',
        category: 'practice-volume',
        currentProgress: totalExercises,
        targetProgress: 100,
        progressUnit: 'exercises',
        competencyNote:
          '100 deliberate practice repetitions build subconscious syntactic muscle memory for German word order (V2 rule) and case endings.',
        iconName: 'target',
      },
      {
        id: 'first_writing_task',
        title: 'First German Writing Task',
        germanTitle: 'Erste Schreibaufgabe abgeschlossen',
        description: 'Draft and submit your first authentic German text with AI linguistic analysis and feedback.',
        category: 'core-skills',
        currentProgress: writingTasksCount,
        targetProgress: 1,
        progressUnit: 'task',
        competencyNote:
          'Active written production bridges receptive comprehension and creative expression, training accurate noun capitalization and clause connectors.',
        iconName: 'pen',
      },
      {
        id: 'first_speaking_session',
        title: 'First Speaking Session',
        germanTitle: 'Erste Sprechstunde mit Lukas',
        description: 'Complete your first voice dialogue session with Lukas in spoken conversational German.',
        category: 'core-skills',
        currentProgress: totalSpeaking,
        targetProgress: 1,
        progressUnit: 'session',
        competencyNote:
          'Spoken conversation overcomes conversational hesitation, training natural speech cadence, phonetics (ch, r, umlauts), and spontaneous retrieval.',
        iconName: 'message',
      },
      {
        id: 'reading_milestone',
        title: 'Reading Comprehension Milestone',
        germanTitle: 'Lesemeilenstein erreicht',
        description: 'Complete 3 German reading passages with verified comprehension checks.',
        category: 'core-skills',
        currentProgress: readingPassagesCount,
        targetProgress: 3,
        progressUnit: 'passages',
        competencyNote:
          'Reading authentic German passages contextualizes grammatical structures and strengthens contextual vocabulary inference.',
        iconName: 'file-text',
      },
      {
        id: 'learning_streak',
        title: 'Maintain a 3-Day Learning Streak',
        germanTitle: '3-Tage Lernserie gehalten',
        description: 'Practice German on 3 consecutive days to build a consistent language-learning habit.',
        category: 'consistency',
        currentProgress: currentStreak,
        targetProgress: 3,
        progressUnit: 'days',
        competencyNote:
          'Daily consistency is neurologically proven to accelerate language retention far more effectively than irregular cramming sessions.',
        iconName: 'flame',
      },
    ];

    let stateUpdated = false;
    const nowIso = new Date().toISOString();

    const milestones: AchievementMilestone[] = definitions.map((def) => {
      const isUnlocked = def.currentProgress >= def.targetProgress;
      let unlockedAt = this.unlockedTimestamps.get(def.id);

      if (isUnlocked && !unlockedAt) {
        unlockedAt = nowIso;
        this.unlockedTimestamps.set(def.id, unlockedAt);
        stateUpdated = true;
      }

      return {
        ...def,
        isUnlocked,
        unlockedAt: isUnlocked ? unlockedAt : undefined,
      };
    });

    if (stateUpdated) {
      this.saveState();
    }

    return milestones;
  }

  /**
   * Get aggregated learning statistics for the user profile area.
   */
  public getUserStats(): UserLearningStats {
    const milestones = this.getMilestones();
    const allRecords = exerciseProgressStorage.getAllRecords();
    const allFlashcards = flashcardStorage.getAllCards();
    const { currentStreak, longestStreak } = this.calculateStreak();

    const totalExercisesCompleted = allRecords.reduce((sum, r) => sum + (r.timesAttempted || 1), 0);
    const masteredVocabularyCount = allFlashcards.filter((c) => c.masteryStatus === 'mastered').length;
    const totalWritingTasksCompleted = allRecords.filter(
      (r) => r.activityType === 'schreiben' || r.id.startsWith('writing-')
    ).length;
    const speakingRecordsCount = allRecords.filter((r) => r.activityType === 'sprechen').length;
    const totalSpeakingSessionsCompleted = Math.max(this.speakingSessionsCount, speakingRecordsCount);
    const totalReadingPassagesCompleted = allRecords.filter(
      (r) => r.activityType === 'lesen' || r.id.startsWith('reading-')
    ).length;

    const completedLevelCount = ['A1', 'A2', 'B1', 'B2'].filter(
      (lvl) => curriculumService.getLevelProgress(lvl as any).completionPercentage >= 100
    ).length;

    const unlockedMilestonesCount = milestones.filter((m) => m.isUnlocked).length;

    const sortedDates = Array.from(this.activityDates).sort().reverse();
    const lastActiveDate = sortedDates[0];

    return {
      totalExercisesCompleted,
      masteredVocabularyCount,
      totalWritingTasksCompleted,
      totalSpeakingSessionsCompleted,
      totalReadingPassagesCompleted,
      currentStreakDays: currentStreak,
      longestStreakDays: longestStreak,
      lastActiveDate,
      completedLevelCount,
      totalMilestonesCount: milestones.length,
      unlockedMilestonesCount,
    };
  }
}

export const achievementService = AchievementService.getInstance();
