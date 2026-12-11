import { CEFRLevel, LearningActivitySource, ExerciseMasteryStatus, ExerciseProgressRecord } from '../types.ts';

const STORAGE_KEY = 'antigravity_exercise_progress_records_v1';

class ExerciseProgressStorage {
  private records: Map<string, ExerciseProgressRecord> = new Map();
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: ExerciseProgressRecord[] = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.records = new Map(parsed.map((r) => [r.id, r]));
        }
      }
    } catch (err) {
      console.warn('Failed to load exercise progress records:', err);
      this.records = new Map();
    }
  }

  private saveToStorage(): void {
    try {
      const arr = Array.from(this.records.values());
      localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
      this.notifyListeners();
    } catch (err) {
      console.warn('Failed to save exercise progress records:', err);
    }
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (e) {
        console.error('Error in exercise progress listener:', e);
      }
    });
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getAllRecords(): ExerciseProgressRecord[] {
    return Array.from(this.records.values());
  }

  public getRecord(id: string): ExerciseProgressRecord | undefined {
    return this.records.get(id);
  }

  public getStatus(id: string): ExerciseMasteryStatus {
    const record = this.records.get(id);
    return record ? record.masteryStatus : 'new';
  }

  public recordAttempt(params: {
    id: string;
    activityType: LearningActivitySource;
    level: CEFRLevel;
    skillOrConcept: string;
    questionSnippet: string;
    isCorrect: boolean;
  }): ExerciseProgressRecord {
    const existing = this.records.get(params.id);
    const now = new Date().toISOString();

    if (existing) {
      const timesAttempted = existing.timesAttempted + 1;
      const timesCorrect = existing.timesCorrect + (params.isCorrect ? 1 : 0);
      const timesIncorrect = existing.timesIncorrect + (params.isCorrect ? 0 : 1);
      const consecutiveCorrect = params.isCorrect ? existing.consecutiveCorrect + 1 : 0;

      let masteryStatus: ExerciseMasteryStatus = existing.masteryStatus;
      let difficultySublevel = existing.difficultySublevel || 1;

      if (params.isCorrect) {
        if (consecutiveCorrect >= 2) {
          masteryStatus = 'mastered';
          // Gradually increase difficulty sublevel when user consistently performs well
          difficultySublevel = Math.min(difficultySublevel + 1, 5);
        } else {
          masteryStatus = 'learning';
        }
      } else {
        masteryStatus = 'needs_review';
      }

      const updated: ExerciseProgressRecord = {
        ...existing,
        timesAttempted,
        timesCorrect,
        timesIncorrect,
        consecutiveCorrect,
        masteryStatus,
        difficultySublevel,
        lastAttemptedAt: now,
        questionSnippet: params.questionSnippet || existing.questionSnippet,
      };

      this.records.set(params.id, updated);
      this.saveToStorage();
      return updated;
    }

    // First attempt
    const newRecord: ExerciseProgressRecord = {
      id: params.id,
      activityType: params.activityType,
      level: params.level,
      skillOrConcept: params.skillOrConcept,
      questionSnippet: params.questionSnippet,
      timesAttempted: 1,
      timesCorrect: params.isCorrect ? 1 : 0,
      timesIncorrect: params.isCorrect ? 0 : 1,
      consecutiveCorrect: params.isCorrect ? 1 : 0,
      masteryStatus: params.isCorrect ? 'learning' : 'needs_review',
      difficultySublevel: 1,
      lastAttemptedAt: now,
    };

    this.records.set(params.id, newRecord);
    this.saveToStorage();
    return newRecord;
  }

  /**
   * Mark an exercise/topic as mastered (e.g., when a user successfully completes/aces a set)
   */
  public markAsMastered(
    id: string,
    activityType: LearningActivitySource,
    level: CEFRLevel,
    skillOrConcept: string,
    questionSnippet: string
  ): ExerciseProgressRecord {
    const existing = this.records.get(id);
    const now = new Date().toISOString();

    const record: ExerciseProgressRecord = {
      id,
      activityType,
      level,
      skillOrConcept,
      questionSnippet,
      timesAttempted: (existing?.timesAttempted || 0) + 1,
      timesCorrect: (existing?.timesCorrect || 0) + 1,
      timesIncorrect: existing?.timesIncorrect || 0,
      consecutiveCorrect: (existing?.consecutiveCorrect || 0) + 1,
      masteryStatus: 'mastered',
      difficultySublevel: Math.min((existing?.difficultySublevel || 1) + 1, 5),
      lastAttemptedAt: now,
    };

    this.records.set(id, record);
    this.saveToStorage();
    return record;
  }

  /**
   * Returns list of question snippets already mastered, so new exercises never duplicate them
   */
  public getMasteredSnippets(activityType?: LearningActivitySource, level?: CEFRLevel): string[] {
    const snippets: string[] = [];
    for (const r of this.records.values()) {
      if (r.masteryStatus === 'mastered') {
        if (activityType && r.activityType !== activityType) continue;
        if (level && r.level !== level) continue;
        if (r.questionSnippet) {
          snippets.push(r.questionSnippet);
        }
      }
    }
    return snippets;
  }

  /**
   * Returns current difficulty sublevel for a skill/concept (1 to 5)
   */
  public getDifficultySublevel(skillOrConcept: string, level: CEFRLevel): number {
    let maxLevel = 1;
    for (const r of this.records.values()) {
      if (r.level === level && r.skillOrConcept.toLowerCase() === skillOrConcept.toLowerCase()) {
        if (r.difficultySublevel > maxLevel) {
          maxLevel = r.difficultySublevel;
        }
      }
    }
    return maxLevel;
  }

  /**
   * Get stats summary for a given CEFR level or overall
   */
  public getStats(level?: CEFRLevel) {
    const items = Array.from(this.records.values()).filter((r) => !level || r.level === level);
    const total = items.length;
    const mastered = items.filter((r) => r.masteryStatus === 'mastered').length;
    const learning = items.filter((r) => r.masteryStatus === 'learning').length;
    const needsReview = items.filter((r) => r.masteryStatus === 'needs_review').length;
    const percentMastered = total > 0 ? Math.round((mastered / total) * 100) : 0;

    return {
      total,
      mastered,
      learning,
      needsReview,
      percentMastered,
    };
  }
}

export const exerciseProgressStorage = new ExerciseProgressStorage();
