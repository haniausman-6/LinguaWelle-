import {
  TrackedMistake,
  LearningActivitySource,
  MistakeCategory,
  CEFRLevel,
  UnderlyingLearningWeakness,
  WeaknessStatus,
} from '../types.ts';
import { weaknessAnalysisService } from './weaknessAnalysisService.ts';
import { REVISION_EXAMPLES, isUnattemptedExampleMistake } from '../data/revisionExamples.ts';
export { isUnattemptedExampleMistake };

const STORAGE_KEY = 'deutsch_tracked_mistakes_v2';
const WEAKNESSES_STORAGE_KEY = 'deutsch_learning_weaknesses_v2';

export class MistakeStorageService {
  private static instance: MistakeStorageService;

  private constructor() {
    this.ensureInitialized();
  }

  public static getInstance(): MistakeStorageService {
    if (!MistakeStorageService.instance) {
      MistakeStorageService.instance = new MistakeStorageService();
    }
    return MistakeStorageService.instance;
  }

  private ensureInitialized(): void {
    if (typeof window === 'undefined') return;
    try {
      const existing = localStorage.getItem(STORAGE_KEY);
      let mistakes: TrackedMistake[] = [];

      if (!existing) {
        // A new learner has not made any mistakes yet. Examples live in revisionExamples.ts.
        localStorage.setItem(STORAGE_KEY, '[]');
      } else {
        const parsed = JSON.parse(existing);
        if (!Array.isArray(parsed)) return;
        mistakes = parsed as TrackedMistake[];
        let updated = false;
        mistakes.forEach((m) => {
          if (!m.weaknessKey || !m.weaknessTitle) {
            const diag = weaknessAnalysisService.diagnoseMistake({
              concept: m.concept,
              userMistake: m.userMistake,
              correction: m.correction,
              explanationEnglish: m.explanationEnglish,
              level: m.level,
              sourceContext: m.sourceContext,
              category: m.category,
            });
            m.weaknessKey = diag.key;
            m.weaknessTitle = diag.title;
            m.weaknessProblemArea = diag.problemArea;
            m.weaknessPatternExplanation = diag.patternExplanationEnglish;
            m.weaknessStatus =
              m.timesIncorrect >= 2
                ? 'recurring_weakness'
                : m.masteryStatus === 'mastered'
                ? 'mastered'
                : 'accidental';
            updated = true;
          }
        });
        if (updated) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(mistakes));
        }
      }

      this.rebuildWeaknessesFromMistakes();
    } catch (e) {
      console.warn('LocalStorage error initializing mistake storage:', e);
    }
  }

  public getAllMistakes(): TrackedMistake[] {
    if (typeof window === 'undefined') return [];
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return [];
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.error('Failed to parse tracked mistakes from storage:', e);
      return [];
    }
  }

  public saveAllMistakes(mistakes: TrackedMistake[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mistakes));
      this.notifySubscribers();
    } catch (e) {
      console.error('Failed to save tracked mistakes to storage:', e);
    }
  }

  /** Actual attempts only. Keep the original raw records intact for existing users. */
  public getLearnerMistakes(): TrackedMistake[] {
    const weaknesses = this.readStoredWeaknesses();
    return this.getAllMistakes().filter(mistake => !isUnattemptedExampleMistake(mistake)
      || weaknesses.some(weakness => weakness.lastPracticedAt && weakness.associatedMistakeIds?.includes(mistake.id)));
  }

  public getExampleMistakes(): TrackedMistake[] {
    return REVISION_EXAMPLES.map(example => ({ ...example }));
  }

  private readStoredWeaknesses(): UnderlyingLearningWeakness[] {
    if (typeof window === 'undefined') return [];
    try {
      const parsed = JSON.parse(localStorage.getItem(WEAKNESSES_STORAGE_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  }

  private isUntouchedExampleWeakness(weakness: UnderlyingLearningWeakness): boolean {
    if (weakness.lastPracticedAt || !weakness.associatedMistakeIds?.length) return false;
    const exampleIds = new Set(this.getAllMistakes().filter(isUnattemptedExampleMistake).map(mistake => mistake.id));
    return weakness.associatedMistakeIds.every(id => exampleIds.has(id));
  }

  public getAllWeaknesses(level?: CEFRLevel): UnderlyingLearningWeakness[] {
    if (typeof window === 'undefined') return [];
    try {
      const list = this.readStoredWeaknesses().filter(weakness => !this.isUntouchedExampleWeakness(weakness));
      if (!level) return list;
      return list.filter((w) => w.level === level);
    } catch (e) {
      console.error('Failed to load weaknesses from storage:', e);
      return [];
    }
  }

  public saveAllWeaknesses(weaknesses: UnderlyingLearningWeakness[]): void {
    if (typeof window === 'undefined') return;
    try {
      // Untouched teaching examples from older versions stay stored, but do not count
      // as personal weaknesses. Updating real progress must not delete those records.
      const exampleRecords = this.readStoredWeaknesses().filter(weakness =>
        this.isUntouchedExampleWeakness(weakness) && !weaknesses.some(item => item.id === weakness.id));
      localStorage.setItem(WEAKNESSES_STORAGE_KEY, JSON.stringify([...weaknesses, ...exampleRecords]));
      this.notifySubscribers();
    } catch (e) {
      console.error('Failed to save weaknesses to storage:', e);
    }
  }

  public getWeaknessByKey(key: string, level?: CEFRLevel): UnderlyingLearningWeakness | undefined {
    return this.getAllWeaknesses().find((w) => w.key === key && (!level || w.level === level));
  }

  public getRecurringWeaknesses(level?: CEFRLevel): UnderlyingLearningWeakness[] {
    return this.getAllWeaknesses(level).filter((w) => w.status === 'recurring_weakness');
  }

  public getAccidentalWeaknesses(level?: CEFRLevel): UnderlyingLearningWeakness[] {
    return this.getAllWeaknesses(level).filter((w) => w.status === 'accidental');
  }

  public getMasteredWeaknesses(level?: CEFRLevel): UnderlyingLearningWeakness[] {
    return this.getAllWeaknesses(level).filter((w) => w.status === 'mastered');
  }

  public getMistakesByLevel(level: CEFRLevel): TrackedMistake[] {
    return this.getLearnerMistakes().filter((m) => m.level === level);
  }

  public getUnmasteredMistakes(level?: CEFRLevel): TrackedMistake[] {
    const all = this.getLearnerMistakes();
    const filtered = level ? all.filter((m) => m.level === level) : all;
    return filtered.filter((m) => m.masteryStatus !== 'mastered');
  }

  /**
   * Rebuild or sync weaknesses from existing mistake records.
   */
  private rebuildWeaknessesFromMistakes(): void {
    const mistakes = this.getLearnerMistakes();
    const previous = this.readStoredWeaknesses();
    const map = new Map<string, UnderlyingLearningWeakness>();

    mistakes.forEach((m) => {
      const key = m.weaknessKey || 'general_grammar_remediation';
      const mapKey = `${key}_${m.level}`;

      let weakness = map.get(mapKey);
      if (!weakness) {
        const diag = weaknessAnalysisService.diagnoseMistake({
          concept: m.concept,
          userMistake: m.userMistake,
          correction: m.correction,
          explanationEnglish: m.explanationEnglish,
          level: m.level,
          sourceContext: m.sourceContext,
          category: m.category,
        });

        weakness = {
          id: `weakness-${key}-${m.level}`,
          key,
          problemArea: diag.problemArea,
          title: diag.title,
          level: m.level,
          patternExplanationEnglish: diag.patternExplanationEnglish,
          goldenRuleEnglish: diag.goldenRuleEnglish,
          status: 'accidental',
          timesEncountered: 0,
          consecutiveCorrect: 0,
          lastMistakeAt: m.timestamp,
          associatedMistakeIds: [],
          examplesFromUser: [],
          drillPriority: 'medium',
        };
        map.set(mapKey, weakness);
      }

      weakness.timesEncountered += m.timesIncorrect || 1;
      weakness.associatedMistakeIds.push(m.id);
      weakness.examplesFromUser.push({
        userMistake: m.userMistake,
        correction: m.correction,
        context: m.sourceContext,
        activityType: m.activityType,
        timestamp: m.timestamp,
      });

      if (m.lastReviewedAt && (!weakness.lastPracticedAt || m.lastReviewedAt > weakness.lastPracticedAt)) {
        weakness.lastPracticedAt = m.lastReviewedAt;
      }
      if (m.timestamp > weakness.lastMistakeAt) {
        weakness.lastMistakeAt = m.timestamp;
      }

      // Status determination
      if (m.consecutiveCorrect >= 3) {
        weakness.consecutiveCorrect = Math.max(weakness.consecutiveCorrect, m.consecutiveCorrect);
        weakness.status = 'mastered';
        weakness.drillPriority = 'completed';
      } else if (weakness.timesEncountered >= 2 || m.timesIncorrect >= 2) {
        weakness.status = 'recurring_weakness';
        weakness.drillPriority = 'high';
      }
    });

    // Preserve real revision work that may have been recorded against a weakness directly.
    for (const weakness of map.values()) {
      const saved = previous.find(item => item.id === weakness.id);
      if (saved?.lastPracticedAt && (!weakness.lastPracticedAt || saved.lastPracticedAt >= weakness.lastPracticedAt)
        && saved.lastPracticedAt >= weakness.lastMistakeAt) {
        weakness.lastPracticedAt = saved.lastPracticedAt;
        weakness.consecutiveCorrect = saved.consecutiveCorrect;
        weakness.status = saved.status;
        weakness.drillPriority = saved.drillPriority;
      }
    }
    this.saveAllWeaknesses(Array.from(map.values()));
  }

  /**
   * Record a mistake from any learning activity.
   * Diagnoses the underlying learning weakness, distinguishes between
   * single accidental mistakes vs recurring weaknesses, and manages targeted practice priority.
   */
  public recordMistake(data: {
    activityType: LearningActivitySource;
    category?: MistakeCategory;
    concept: string;
    userMistake: string;
    correction: string;
    explanationEnglish: string;
    level: CEFRLevel;
    sourceContext?: string;
  }): TrackedMistake {
    const mistakes = this.getAllMistakes();
    const cleanConcept = data.concept.trim().toLowerCase();
    const cleanCorrection = data.correction.trim().toLowerCase();

    // 1. Diagnose underlying learning weakness
    const diagnosis = weaknessAnalysisService.diagnoseMistake({
      concept: data.concept,
      userMistake: data.userMistake,
      correction: data.correction,
      explanationEnglish: data.explanationEnglish,
      level: data.level,
      sourceContext: data.sourceContext,
      category: data.category,
    });

    // 2. Check if an existing mistake matches the same concept/correction at this level
    const existingIndex = mistakes.findIndex((m) => {
      if (m.level !== data.level || isUnattemptedExampleMistake(m)) return false;
      const matchConcept = m.concept.trim().toLowerCase() === cleanConcept;
      const matchCorrection = m.correction.trim().toLowerCase() === cleanCorrection;
      return matchConcept || matchCorrection;
    });

    let result: TrackedMistake;

    if (existingIndex >= 0) {
      const existing = mistakes[existingIndex];
      existing.timesIncorrect += 1;
      existing.consecutiveCorrect = 0; // Reset consecutive correct
      existing.masteryStatus = 'struggling';
      existing.userMistake = data.userMistake || existing.userMistake;
      existing.timestamp = new Date().toISOString();
      if (data.explanationEnglish) {
        existing.explanationEnglish = data.explanationEnglish;
      }
      if (data.sourceContext) {
        existing.sourceContext = data.sourceContext;
      }
      existing.weaknessKey = diagnosis.key;
      existing.weaknessTitle = diagnosis.title;
      existing.weaknessProblemArea = diagnosis.problemArea;
      existing.weaknessPatternExplanation = diagnosis.patternExplanationEnglish;
      existing.weaknessStatus = 'recurring_weakness'; // Repeated error becomes recurring weakness
      mistakes[existingIndex] = existing;
      result = existing;
    } else {
      let category: MistakeCategory = data.category || 'grammar';
      if (!data.category) {
        const text = `${data.concept} ${data.explanationEnglish}`.toLowerCase();
        if (text.includes('word order') || text.includes('verb-at-end') || text.includes('position')) {
          category = 'word-order';
        } else if (text.includes('article') || text.includes('der/die/das')) {
          category = 'article';
        } else if (text.includes('case') || text.includes('akkusativ') || text.includes('dativ')) {
          category = 'case-endings';
        } else if (text.includes('vocabulary') || text.includes('meaning')) {
          category = 'vocabulary';
        } else if (text.includes('conjugat') || text.includes('tense')) {
          category = 'verb-conjugation';
        } else if (text.includes('preposition')) {
          category = 'preposition';
        }
      }

      result = {
        id: `mstk-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        activityType: data.activityType,
        category,
        concept: data.concept.trim(),
        userMistake: data.userMistake.trim(),
        correction: data.correction.trim(),
        explanationEnglish: data.explanationEnglish.trim(),
        level: data.level,
        timestamp: new Date().toISOString(),
        consecutiveCorrect: 0,
        timesIncorrect: 1,
        masteryStatus: 'struggling',
        sourceContext: data.sourceContext?.trim(),
        weaknessKey: diagnosis.key,
        weaknessTitle: diagnosis.title,
        weaknessProblemArea: diagnosis.problemArea,
        weaknessPatternExplanation: diagnosis.patternExplanationEnglish,
        weaknessStatus: 'accidental', // First occurrence marked accidental pending pattern confirmation
      };
      mistakes.unshift(result);
    }

    this.saveAllMistakes(mistakes);

    // 3. Update or create the underlying weakness registry entry
    this.updateWeaknessRegistryOnMistake(result, diagnosis);

    return result;
  }

  /**
   * Updates the aggregated UnderlyingLearningWeakness record
   */
  private updateWeaknessRegistryOnMistake(
    mistake: TrackedMistake,
    diagnosis: ReturnType<typeof weaknessAnalysisService.diagnoseMistake>
  ): void {
    const weaknesses = this.getAllWeaknesses();
    const mapKey = `${diagnosis.key}_${mistake.level}`;
    const existingIdx = weaknesses.findIndex((w) => w.key === diagnosis.key && w.level === mistake.level);

    if (existingIdx >= 0) {
      const w = weaknesses[existingIdx];
      w.timesEncountered += 1;
      w.consecutiveCorrect = 0; // reset streak on new mistake
      w.lastMistakeAt = new Date().toISOString();
      if (!w.associatedMistakeIds.includes(mistake.id)) {
        w.associatedMistakeIds.push(mistake.id);
      }
      w.examplesFromUser.unshift({
        userMistake: mistake.userMistake,
        correction: mistake.correction,
        context: mistake.sourceContext,
        activityType: mistake.activityType,
        timestamp: mistake.timestamp,
      });
      // Keep up to 6 user examples
      if (w.examplesFromUser.length > 6) {
        w.examplesFromUser = w.examplesFromUser.slice(0, 6);
      }

      // Elevate to recurring weakness if encountered 2+ times or repeatedly failed
      if (w.timesEncountered >= 2 || mistake.timesIncorrect >= 2) {
        w.status = 'recurring_weakness';
        w.drillPriority = 'high'; // Prioritize targeted practice
        mistake.weaknessStatus = 'recurring_weakness';
      }

      weaknesses[existingIdx] = w;
    } else {
      // First occurrence of this weakness
      const newWeakness: UnderlyingLearningWeakness = {
        id: `weakness-${diagnosis.key}-${mistake.level}`,
        key: diagnosis.key,
        problemArea: diagnosis.problemArea,
        title: diagnosis.title,
        level: mistake.level,
        patternExplanationEnglish: diagnosis.patternExplanationEnglish,
        goldenRuleEnglish: diagnosis.goldenRuleEnglish,
        status: mistake.timesIncorrect >= 2 ? 'recurring_weakness' : 'accidental',
        timesEncountered: 1,
        consecutiveCorrect: 0,
        lastMistakeAt: mistake.timestamp,
        associatedMistakeIds: [mistake.id],
        examplesFromUser: [
          {
            userMistake: mistake.userMistake,
            correction: mistake.correction,
            context: mistake.sourceContext,
            activityType: mistake.activityType,
            timestamp: mistake.timestamp,
          },
        ],
        drillPriority: mistake.timesIncorrect >= 2 ? 'high' : 'medium',
      };
      weaknesses.unshift(newWeakness);
    }

    this.saveAllWeaknesses(weaknesses);
  }

  /**
   * Record the outcome of a targeted revision attempt.
   * If correct:
   *   - Increments consecutive correct answers.
   *   - Once 3 consecutive correct is reached: marks as mastered,
   *     and automatically REDUCES targeted practice frequency.
   * If incorrect:
   *   - Resets consecutive correct to 0.
   *   - Elevates weakness to recurring weakness.
   *   - Increases targeted practice frequency.
   */
  public recordRevisionAttempt(mistakeId: string, isCorrect: boolean): TrackedMistake | null {
    const mistakes = this.getAllMistakes();
    const index = mistakes.findIndex((m) => m.id === mistakeId);
    if (index === -1) return null;

    const mistake = mistakes[index];
    mistake.lastReviewedAt = new Date().toISOString();

    if (isCorrect) {
      mistake.consecutiveCorrect += 1;
      if (mistake.consecutiveCorrect >= 3) {
        mistake.masteryStatus = 'mastered';
        mistake.weaknessStatus = 'mastered';
      } else if (mistake.consecutiveCorrect >= 1) {
        mistake.masteryStatus = 'learning';
      }
    } else {
      mistake.consecutiveCorrect = 0;
      mistake.timesIncorrect += 1;
      mistake.masteryStatus = 'struggling';
      mistake.weaknessStatus = 'recurring_weakness';
    }

    mistakes[index] = mistake;
    this.saveAllMistakes(mistakes);

    // Also update associated weakness
    if (mistake.weaknessKey) {
      this.recordWeaknessRevisionAttempt(mistake.weaknessKey, isCorrect, mistake.level);
    }

    return mistake;
  }

  /**
   * Updates weakness progression directly.
   */
  public recordWeaknessRevisionAttempt(
    weaknessKey: string,
    isCorrect: boolean,
    level?: CEFRLevel
  ): UnderlyingLearningWeakness | null {
    const weaknesses = this.getAllWeaknesses();
    const idx = weaknesses.findIndex((w) => w.key === weaknessKey && (!level || w.level === level));
    if (idx === -1) return null;

    const weakness = weaknesses[idx];
    weakness.lastPracticedAt = new Date().toISOString();

    if (isCorrect) {
      weakness.consecutiveCorrect += 1;
      if (weakness.consecutiveCorrect >= 3) {
        // Mastered: REDUCE TARGETED PRACTICE
        weakness.status = 'mastered';
        weakness.drillPriority = 'completed';
      } else if (weakness.consecutiveCorrect >= 1) {
        weakness.drillPriority = 'medium';
      }
    } else {
      // Continued difficulty: increase targeted practice frequency
      weakness.consecutiveCorrect = 0;
      weakness.timesEncountered += 1;
      weakness.status = 'recurring_weakness';
      weakness.drillPriority = 'high';
    }

    weaknesses[idx] = weakness;
    this.saveAllWeaknesses(weaknesses);
    return weakness;
  }

  /**
   * Spaced repetition revision queue:
   * 1. Priority to high-priority recurring weaknesses
   * 2. Medium-priority learning weaknesses and accidental mistakes
   * 3. Mastered skills are reduced in frequency (only included when explicitly requested)
   */
  public getRevisionQueue(
    level?: CEFRLevel,
    options: { includeMastered?: boolean; limit?: number } = {}
  ): TrackedMistake[] {
    const { includeMastered = false, limit = 10 } = options;
    const all = this.getLearnerMistakes();

    const filtered = level ? all.filter((m) => m.level === level) : all;

    const struggling = filtered.filter((m) => m.masteryStatus === 'struggling' || m.weaknessStatus === 'recurring_weakness');
    const learning = filtered.filter((m) => m.masteryStatus === 'learning' && m.weaknessStatus !== 'recurring_weakness');
    const mastered = filtered.filter((m) => m.masteryStatus === 'mastered');

    // Sort struggling: highest timesIncorrect first (targeted practice intensification)
    struggling.sort((a, b) => b.timesIncorrect - a.timesIncorrect || (new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));

    learning.sort((a, b) => {
      const timeA = a.lastReviewedAt ? new Date(a.lastReviewedAt).getTime() : 0;
      const timeB = b.lastReviewedAt ? new Date(b.lastReviewedAt).getTime() : 0;
      return timeA - timeB;
    });

    const queue: TrackedMistake[] = [...struggling, ...learning];

    if (includeMastered) {
      queue.push(...mastered);
    }

    return queue.slice(0, limit);
  }

  public getStats(level?: CEFRLevel) {
    const list = level ? this.getMistakesByLevel(level) : this.getLearnerMistakes();
    const struggling = list.filter((m) => m.masteryStatus === 'struggling').length;
    const learning = list.filter((m) => m.masteryStatus === 'learning').length;
    const mastered = list.filter((m) => m.masteryStatus === 'mastered').length;

    const byActivity: Record<string, number> = {};
    list.forEach((m) => {
      byActivity[m.activityType] = (byActivity[m.activityType] || 0) + 1;
    });

    return {
      total: list.length,
      struggling,
      learning,
      mastered,
      unmastered: struggling + learning,
      byActivity,
    };
  }

  public getWeaknessStats(level?: CEFRLevel) {
    const list = this.getAllWeaknesses(level);
    const recurring = list.filter((w) => w.status === 'recurring_weakness').length;
    const accidental = list.filter((w) => w.status === 'accidental').length;
    const mastered = list.filter((w) => w.status === 'mastered').length;

    const byProblemArea: Record<string, number> = {};
    list.forEach((w) => {
      byProblemArea[w.problemArea] = (byProblemArea[w.problemArea] || 0) + 1;
    });

    return {
      total: list.length,
      recurring,
      accidental,
      mastered,
      unmastered: recurring + accidental,
      byProblemArea,
    };
  }

  public deleteMistake(id: string): void {
    const mistakes = this.getAllMistakes().filter((m) => m.id !== id);
    this.saveAllMistakes(mistakes);
    this.rebuildWeaknessesFromMistakes();
  }

  public clearMastered(level?: CEFRLevel): void {
    const mistakes = this.getAllMistakes().filter((m) => {
      if (level && m.level !== level) return true;
      return m.masteryStatus !== 'mastered';
    });
    this.saveAllMistakes(mistakes);

    const weaknesses = this.getAllWeaknesses().filter((w) => {
      if (level && w.level !== level) return true;
      return w.status !== 'mastered';
    });
    this.saveAllWeaknesses(weaknesses);
  }

  private notifySubscribers(): void {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('deutsch-mistakes-updated'));
    }
  }

  public subscribe(callback: () => void): () => void {
    if (typeof window === 'undefined') return () => {};
    const handler = () => callback();
    window.addEventListener('deutsch-mistakes-updated', handler);
    return () => {
      window.removeEventListener('deutsch-mistakes-updated', handler);
    };
  }
}

export const mistakeStorage = MistakeStorageService.getInstance();

