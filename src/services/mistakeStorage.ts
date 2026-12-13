import {
  TrackedMistake,
  LearningActivitySource,
  MistakeCategory,
  CEFRLevel,
  UnderlyingLearningWeakness,
  WeaknessStatus,
} from '../types.ts';
import { weaknessAnalysisService } from './weaknessAnalysisService.ts';
import { readDailyHistory, type DailySession } from './dailyAdaptiveService.ts';
import { REVISION_EXAMPLES, isUnattemptedExampleMistake } from '../data/revisionExamples.ts';
export { isUnattemptedExampleMistake };

const STORAGE_KEY = 'deutsch_tracked_mistakes_v2';
const WEAKNESSES_STORAGE_KEY = 'deutsch_learning_weaknesses_v2';
const REVISION_CREDIT_KEY = 'deutsch_revision_credit_v3';
const sameSavedAnswer = (left: string, right: string) => left.normalize('NFC').trim().replace(/\s+/g, ' ') === right.normalize('NFC').trim().replace(/\s+/g, ' ');
const equivalentDiagnosis = (previous: string | undefined, current: string) => previous === current || ({
  tenses_perfekt_auxiliary_selection: ['grammar_perfekt'],
  verb_position_v2_main_clause: ['grammar_verbposition'],
  adjective_endings_declension: ['grammar_adjektivdeklination', 'grammar_adjektivendungen'],
  article_selection_gender_assignment: ['grammar_artikel'],
  separable_verbs_prefix_position: ['grammar_trennbare_verben'],
} as Record<string, string[]>)[previous || '']?.includes(current) === true;
const evidenceVersion = (mistake: TrackedMistake) => JSON.stringify([mistake.id, mistake.timestamp, mistake.timesIncorrect, mistake.concept, mistake.userMistake, mistake.correction, mistake.sourceContext]);
interface RevisionCredit {
  basis: string;
  consecutiveCorrect: number;
  totalIncorrect: number;
  lastPracticedAt: string;
  questionKeys: string[];
}

interface EvidenceEntry {
  raw: TrackedMistake;
  evidence: TrackedMistake;
  diagnosis: ReturnType<typeof weaknessAnalysisService.diagnoseMistake>;
}
interface MistakeReadSnapshot {
  entries: EvidenceEntry[];
  credits: Record<string, RevisionCredit>;
  groupBasis: Map<string, string>;
}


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
      if (!localStorage.getItem(STORAGE_KEY)) localStorage.setItem(STORAGE_KEY, '[]');
      // Legacy diagnosis fields are normalized on copies when read. Opening the
      // website must not rewrite a learner's original evidence or counters.
    } catch (error) {
      console.warn('LocalStorage error initializing mistake storage:', error);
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

  private readRevisionCredit(): Record<string, RevisionCredit> {
    try {
      const parsed = JSON.parse(localStorage.getItem(REVISION_CREDIT_KEY) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch { return {}; }
  }

  private recoverDailyEvidence(mistake: TrackedMistake, history: DailySession[]): TrackedMistake {
    if (!mistake.sourceContext || !['A1', 'A2', 'B1', 'B2'].includes(mistake.level)) return { ...mistake };
    const candidates = history.flatMap(session => session.questions.flatMap((question, index) => {
      const answer = session.answers[index];
      return question.prompt === mistake.sourceContext && answer?.correct === false
        && sameSavedAnswer(answer.answer, mistake.userMistake) && !sameSavedAnswer(answer.answer, question.answer)
        ? [{ topic: question.topic, answer: answer.answer, correction: question.answer, explanation: question.explanation }] : [];
    }));
    if (!candidates.length || new Set(candidates.map(candidate => JSON.stringify([candidate.topic, candidate.answer, candidate.correction]))).size !== 1) return { ...mistake };
    const evidence = candidates[0];
    return { ...mistake, concept: evidence.topic, sourceTopic: evidence.topic, userMistake: evidence.answer,
      correction: evidence.correction, explanationEnglish: evidence.explanation };
  }

  private readSnapshot(): MistakeReadSnapshot {
    const histories = new Map<CEFRLevel, DailySession[]>();
    const grouped = new Map<string, string[]>();
    const entries = this.rawLearnerMistakes().map(raw => {
      if (!histories.has(raw.level)) histories.set(raw.level, readDailyHistory(raw.level));
      const evidence = this.recoverDailyEvidence(raw, histories.get(raw.level)!);
      const diagnosis = weaknessAnalysisService.diagnoseMistake(evidence);
      const group = `${raw.level}:${diagnosis.key}`;
      grouped.set(group, [...(grouped.get(group) || []), evidenceVersion(raw)]);
      return { raw, evidence, diagnosis };
    });
    return { entries, credits: this.readRevisionCredit(), groupBasis: new Map([...grouped].map(([key, versions]) => [key, versions.sort().join('|')])) };
  }

  private normalizeMistake(entry: EvidenceEntry, snapshot: MistakeReadSnapshot): TrackedMistake {
    const { raw, evidence, diagnosis } = entry;
    const ambiguous = sameSavedAnswer(evidence.userMistake, evidence.correction) || diagnosis.key.startsWith('general_');
    const diagnosisChanged = !equivalentDiagnosis(raw.weaknessKey, diagnosis.key) || raw.concept !== evidence.concept
      || raw.correction !== evidence.correction || ambiguous;
    const credit = snapshot.credits[`mistake:${raw.id}:${diagnosis.key}`];
    const individualCredit = credit?.basis === evidenceVersion(raw) ? credit : undefined;
    const groupCredit = snapshot.credits[`weakness:${raw.level}:${diagnosis.key}`];
    const validGroupCredit = groupCredit?.basis === snapshot.groupBasis.get(`${raw.level}:${diagnosis.key}`) ? groupCredit : undefined;
    const currentCredit = validGroupCredit && (!individualCredit || validGroupCredit.lastPracticedAt >= individualCredit.lastPracticedAt) ? validGroupCredit : individualCredit;
    const consecutiveCorrect = ambiguous ? 0 : currentCredit ? currentCredit.consecutiveCorrect : diagnosisChanged ? 0 : (raw.consecutiveCorrect || 0);
    const timesIncorrect = (raw.timesIncorrect || 1) + (credit?.totalIncorrect || 0);
    return { ...evidence, sourceTopic: diagnosis.sourceTopic, diagnosisChanged,
      weaknessKey: diagnosis.key, weaknessTitle: diagnosis.title, weaknessProblemArea: diagnosis.problemArea,
      weaknessPatternExplanation: diagnosis.patternExplanationEnglish,
      consecutiveCorrect, timesIncorrect,
      masteryStatus: consecutiveCorrect >= 3 ? 'mastered' : consecutiveCorrect > 0 ? 'learning' : 'struggling',
      weaknessStatus: consecutiveCorrect >= 3 ? 'mastered' : timesIncorrect >= 2 ? 'recurring_weakness' : 'accidental',
      lastReviewedAt: currentCredit?.lastPracticedAt || (diagnosisChanged ? undefined : raw.lastReviewedAt),
      revisionQuestionKeys: [...new Set([...(credit?.questionKeys || []), ...(groupCredit?.questionKeys || [])])],
    };
  }

  private rawLearnerMistakes(): TrackedMistake[] {
    const weaknesses = this.readStoredWeaknesses();
    return this.getAllMistakes().filter(mistake => mistake && typeof mistake.id === 'string'
      && [mistake.concept, mistake.userMistake, mistake.correction, mistake.explanationEnglish].every(value => typeof value === 'string')
      && (!isUnattemptedExampleMistake(mistake) || weaknesses.some(weakness => weakness.lastPracticedAt && weakness.associatedMistakeIds?.includes(mistake.id))));
  }

  private groupEvidenceVersion(key: string, level: CEFRLevel): string {
    return this.readSnapshot().groupBasis.get(`${level}:${key}`) || '';
  }

  /** Actual attempts with current diagnoses; underlying legacy records remain unchanged. */
  public getLearnerMistakes(): TrackedMistake[] {
    const snapshot = this.readSnapshot();
    return snapshot.entries.map(entry => this.normalizeMistake(entry, snapshot));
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
    const snapshot = this.readSnapshot();
    const mistakes = snapshot.entries.map(entry => this.normalizeMistake(entry, snapshot)).filter(mistake => !level || mistake.level === level);
    const rawById = new Map(snapshot.entries.map(entry => [entry.raw.id, entry.raw]));
    const currentById = new Map(mistakes.map(mistake => [mistake.id, mistake]));
    const saved = this.readStoredWeaknesses();
    const credits = snapshot.credits;
    const grouped = new Map<string, TrackedMistake[]>();
    for (const mistake of mistakes) {
      const key = `${mistake.level}:${mistake.weaknessKey}`;
      grouped.set(key, [...(grouped.get(key) || []), mistake]);
    }
    return [...grouped.values()].map(records => {
      records.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      const first = records[0];
      const diagnosis = weaknessAnalysisService.diagnoseMistake(first);
      const key = diagnosis.key;
      const basis = snapshot.groupBasis.get(`${first.level}:${key}`) || '';
      const credit = credits[`weakness:${first.level}:${key}`];
      const currentCredit = credit?.basis === basis ? credit : undefined;
      const coherent = saved.filter(weakness => weakness.level === first.level && equivalentDiagnosis(weakness.key, key)
        && weakness.associatedMistakeIds?.length && weakness.associatedMistakeIds.every(id => {
          const record = currentById.get(id);
          return record?.weaknessKey === key && !record.diagnosisChanged;
        }));
      const lastMistakeAt = first.timestamp;
      const legacyCandidates = [
        ...records.filter(record => record.lastReviewedAt && record.lastReviewedAt >= lastMistakeAt).map(record => ({ time: record.lastReviewedAt!, count: record.consecutiveCorrect })),
        ...coherent.filter(weakness => weakness.lastPracticedAt && weakness.lastPracticedAt >= lastMistakeAt).map(weakness => ({ time: weakness.lastPracticedAt!, count: weakness.consecutiveCorrect })),
      ].sort((a, b) => b.time.localeCompare(a.time));
      const ambiguous = key.startsWith('general_');
      const consecutiveCorrect = ambiguous ? 0 : currentCredit ? currentCredit.consecutiveCorrect : (legacyCandidates[0]?.count || 0);
      const rawIncorrect = records.reduce((total, record) => total + (rawById.get(record.id)?.timesIncorrect || 1), 0);
      const trackedRevisionIncorrect = records.reduce((total, record) => total + Math.max(0, record.timesIncorrect - (rawById.get(record.id)?.timesIncorrect || 1)), 0);
      const timesEncountered = rawIncorrect + Math.max(trackedRevisionIncorrect, credit?.totalIncorrect || 0);
      const examples: UnderlyingLearningWeakness['examplesFromUser'] = records.map(record => ({ userMistake: record.userMistake, correction: record.correction,
        context: record.sourceContext, activityType: record.activityType, timestamp: record.timestamp,
        sourceTopic: record.sourceTopic, concept: record.concept, explanationEnglish: record.explanationEnglish }));
      // Historical examples are shown only when their own evidence supports this group.
      for (const weakness of saved) {
        if (weakness.level !== first.level) continue;
        for (const example of weakness.examplesFromUser || []) {
          const concept = example.concept || (coherent.includes(weakness) && weakness.associatedMistakeIds?.length === 1 ? currentById.get(weakness.associatedMistakeIds[0])?.concept : undefined);
          if (!concept || !example.userMistake || !example.correction) continue;
          const diagnostic = weaknessAnalysisService.diagnoseMistake({ concept, sourceTopic: example.sourceTopic,
            userMistake: example.userMistake, correction: example.correction, explanationEnglish: example.explanationEnglish || '',
            sourceContext: example.context, level: first.level });
          if (diagnostic.key === key && !examples.some(item => item.userMistake === example.userMistake && item.correction === example.correction && item.context === example.context)) {
            examples.push({ ...example, concept, sourceTopic: diagnostic.sourceTopic, explanationEnglish: example.explanationEnglish || '' });
          }
        }
      }
      return { id: `weakness-${key}-${first.level}`, key, sourceTopic: diagnosis.sourceTopic, level: first.level,
        title: diagnosis.title, problemArea: diagnosis.problemArea, patternExplanationEnglish: diagnosis.patternExplanationEnglish,
        goldenRuleEnglish: diagnosis.goldenRuleEnglish, timesEncountered, consecutiveCorrect,
        status: consecutiveCorrect >= 3 ? 'mastered' : timesEncountered >= 2 ? 'recurring_weakness' : 'accidental',
        drillPriority: consecutiveCorrect >= 3 ? 'completed' : consecutiveCorrect > 0 ? 'medium' : timesEncountered >= 2 ? 'high' : 'medium',
        lastMistakeAt, lastPracticedAt: ambiguous ? undefined : currentCredit?.lastPracticedAt || legacyCandidates[0]?.time,
        associatedMistakeIds: records.map(record => record.id), examplesFromUser: examples.slice(0, 6),
        revisionQuestionKeys: credit?.questionKeys || [],
      } as UnderlyingLearningWeakness;
    });
  }

  public saveAllWeaknesses(weaknesses: UnderlyingLearningWeakness[]): void {
    if (typeof window === 'undefined') return;
    try {
      // Untouched teaching examples from older versions stay stored, but do not count
      // as personal weaknesses. Updating real progress must not delete those records.
      const exampleRecords = this.readStoredWeaknesses().filter(weakness => !weaknesses.some(item => item.id === weakness.id));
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
    sourceTopic?: string;
  }): TrackedMistake {
    const mistakes = this.getAllMistakes();
    const cleanConcept = data.concept.trim().toLowerCase();

    // 1. Diagnose underlying learning weakness
    const diagnosis = weaknessAnalysisService.diagnoseMistake({
      concept: data.concept,
      userMistake: data.userMistake,
      correction: data.correction,
      explanationEnglish: data.explanationEnglish,
      level: data.level,
      sourceContext: data.sourceContext,
      sourceTopic: data.sourceTopic,
      category: data.category,
    });

    // Aggregate repeated errors by their source concept, never by a shared answer word.
    const existingIndex = mistakes.findIndex((m) => {
      if (m.level !== data.level || isUnattemptedExampleMistake(m)) return false;
      return !!cleanConcept && m.concept.trim().toLowerCase() === cleanConcept;
    });

    let result: TrackedMistake;

    if (existingIndex >= 0) {
      const existing = mistakes[existingIndex];
      existing.timesIncorrect += 1;
      existing.consecutiveCorrect = 0; // Reset consecutive correct
      existing.masteryStatus = 'struggling';
      // The example is one atomic first-attempt record. A new wrong form must never
      // inherit the previous sentence's target ending or context.
      existing.concept = data.concept.trim();
      existing.activityType = data.activityType;
      existing.userMistake = data.userMistake.trim();
      existing.correction = data.correction.trim();
      existing.explanationEnglish = data.explanationEnglish.trim();
      existing.sourceContext = data.sourceContext?.trim();
      existing.sourceTopic = diagnosis.sourceTopic;
      if (data.category) existing.category = data.category;
      existing.timestamp = new Date().toISOString();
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
        sourceTopic: diagnosis.sourceTopic,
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
    const current = this.getAllWeaknesses(mistake.level).find(weakness => weakness.key === diagnosis.key);
    if (!current) return;
    // The derived count already contains the newly recorded error. Do not count it twice.
    this.saveAllWeaknesses([{ ...current, consecutiveCorrect: 0, lastPracticedAt: undefined,
      status: current.timesEncountered >= 2 ? 'recurring_weakness' : 'accidental',
      drillPriority: current.timesEncountered >= 2 ? 'high' : 'medium',
      sourceTopic: diagnosis.sourceTopic }]);
  }

  private applyRevisionCredit(id: string, basis: string, previousCount: number, isCorrect: boolean, questionKey?: string): boolean {
    const ledger = this.readRevisionCredit();
    const previous = ledger[id];
    if (questionKey && previous?.questionKeys?.includes(questionKey)) return false;
    const count = previous?.basis === basis ? previous.consecutiveCorrect : previousCount;
    ledger[id] = { basis, consecutiveCorrect: isCorrect ? count + 1 : 0,
      totalIncorrect: (previous?.totalIncorrect || 0) + Number(!isCorrect),
      lastPracticedAt: new Date().toISOString(),
      questionKeys: questionKey ? [...(previous?.questionKeys || []), questionKey].slice(-100) : previous?.questionKeys || [],
    };
    try {
      localStorage.setItem(REVISION_CREDIT_KEY, JSON.stringify(ledger));
      return true;
    } catch (error) {
      console.warn('Could not save revision progress:', error);
      return false;
    }
  }

  /** Credit only the currently diagnosed skill, keeping the original error record intact. */
  public recordRevisionAttempt(mistakeId: string, isCorrect: boolean, questionKey?: string): TrackedMistake | null {
    const raw = this.getAllMistakes().find(mistake => mistake.id === mistakeId);
    const current = this.getLearnerMistakes().find(mistake => mistake.id === mistakeId);
    if (!raw || !current?.weaknessKey || current.weaknessKey.startsWith('general_')) return null;
    const weakness = this.getWeaknessByKey(current.weaknessKey, current.level);
    if (questionKey && (current.revisionQuestionKeys?.includes(questionKey) || weakness?.revisionQuestionKeys?.includes(questionKey))) return current;
    const recorded = this.applyRevisionCredit(`mistake:${raw.id}:${current.weaknessKey}`, evidenceVersion(raw), current.consecutiveCorrect, isCorrect, questionKey);
    if (!recorded) return current;
    if (weakness) this.applyRevisionCredit(`weakness:${current.level}:${current.weaknessKey}`, this.groupEvidenceVersion(current.weaknessKey, current.level), weakness.consecutiveCorrect, isCorrect, questionKey);
    this.notifySubscribers();
    return this.getLearnerMistakes().find(mistake => mistake.id === mistakeId) || null;
  }

  /** Old or ambiguous diagnostic keys never receive credit from a different drill. */
  public recordWeaknessRevisionAttempt(
    weaknessKey: string,
    isCorrect: boolean,
    level?: CEFRLevel,
    questionKey?: string,
  ): UnderlyingLearningWeakness | null {
    if (weaknessKey.startsWith('general_')) return null;
    const weakness = this.getWeaknessByKey(weaknessKey, level);
    if (!weakness) return null;
    if (questionKey && weakness.revisionQuestionKeys?.includes(questionKey)) return weakness;
    if (!this.applyRevisionCredit(`weakness:${weakness.level}:${weakness.key}`, this.groupEvidenceVersion(weakness.key, weakness.level), weakness.consecutiveCorrect, isCorrect, questionKey)) return weakness;
    this.notifySubscribers();
    return this.getWeaknessByKey(weakness.key, weakness.level) || null;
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
  }

  public clearMastered(level?: CEFRLevel): void {
    const masteredIds = new Set(this.getLearnerMistakes().filter(mistake => (!level || mistake.level === level) && mistake.masteryStatus === 'mastered').map(mistake => mistake.id));
    const mistakes = this.getAllMistakes().filter(mistake => !masteredIds.has(mistake.id));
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

