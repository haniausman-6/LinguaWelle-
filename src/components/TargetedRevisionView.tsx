import React, { useState, useEffect, useRef } from 'react';
import {
  RotateCcw,
  Sparkles,
  CheckCircle2,
  XCircle,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  BookOpen,
  Trash2,
  Filter,
  Check,
  Zap,
  Target,
  Layers,
  ChevronRight,
  Loader2,
  Brain,
  Flame,
  ShieldCheck,
  TrendingUp,
  Info,
  SlidersHorizontal,
} from 'lucide-react';
import {
  TrackedMistake,
  TargetedRevisionExercise,
  CEFRLevel,
  LearningActivitySource,
  UnderlyingLearningWeakness,
  WeaknessProblemArea,
  WeaknessStatus,
} from '../types.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';
import {
  fetchTargetedRevisionExercise,
  fetchTargetedWeaknessExercise,
  canCreditRevision,
  revisionAnswerMatches,
} from '../services/revisionService.ts';

interface TargetedRevisionViewProps {
  currentLevel: CEFRLevel;
  onNavigateActivity?: (activity: string) => void;
}

const ACTIVITY_LABELS: Record<LearningActivitySource, { name: string; icon: string }> = {
  schreiben: { name: 'Schreiben (Writing)', icon: 'pen' },
  flashcards: { name: 'Flashcards', icon: 'layers' },
  lesen: { name: 'Lesen (Reading)', icon: 'book' },
  grammatik: { name: 'Grammatik', icon: 'zap' },
  wortschatz: { name: 'Wortschatz', icon: 'layers' },
  satzbildung: { name: 'Satzbildung (Syntax)', icon: 'target' },
  uebersetzung: { name: 'Übersetzung', icon: 'book' },
  sprechen: { name: 'Sprechen (Dialogue)', icon: 'message' },
  hoeren: { name: 'Hörverstehen (Listening)', icon: 'headphones' },
  test: { name: 'Einstufungstest', icon: 'award' },
  exercises: { name: 'Übungen & Drills', icon: 'zap' },
  curriculum: { name: 'Lehrplan (Curriculum)', icon: 'compass' },
};

const PROBLEM_AREA_LABELS: Record<WeaknessProblemArea, { name: string; short: string }> = {
  prepositions: { name: 'Prepositions', short: 'Prepositions' },
  'akkusativ-vs-dativ': { name: 'Akkusativ vs. Dativ', short: 'Akk / Dat' },
  'verb-position': { name: 'Verb Position', short: 'Verb Position' },
  'verb-conjugation': { name: 'Verb Conjugation', short: 'Conjugation' },
  'article-selection': { name: 'Article Selection', short: 'Articles' },
  'word-order': { name: 'Word Order', short: 'Word Order' },
  'separable-verbs': { name: 'Separable Verbs', short: 'Separable Verbs' },
  'adjective-endings': { name: 'Adjective Endings', short: 'Adj Endings' },
  tenses: { name: 'Tenses', short: 'Tenses' },
  'sentence-structure': { name: 'Sentence Structure', short: 'Syntax' },
  'vocabulary-meaning-usage': { name: 'Vocabulary Meaning & Usage', short: 'Vocabulary' },
};

export const TargetedRevisionView: React.FC<TargetedRevisionViewProps> = ({
  currentLevel,
  onNavigateActivity,
}) => {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<'weaknesses' | 'mistakes'>('weaknesses');

  // Stored data
  const [mistakes, setMistakes] = useState<TrackedMistake[]>([]);
  const [weaknesses, setWeaknesses] = useState<UnderlyingLearningWeakness[]>([]);

  // Filters
  const [levelFilter, setLevelFilter] = useState<CEFRLevel | 'all'>(currentLevel);
  const [weaknessStatusFilter, setWeaknessStatusFilter] = useState<'all' | 'recurring' | 'accidental' | 'mastered'>('all');
  const [problemAreaFilter, setProblemAreaFilter] = useState<WeaknessProblemArea | 'all'>('all');
  const [mistakeStatusFilter, setMistakeStatusFilter] = useState<'all' | 'struggling' | 'learning' | 'mastered'>('all');
  const [activityFilter, setActivityFilter] = useState<string>('all');

  // Interactive Practice State
  const [isPracticing, setIsPracticing] = useState(false);
  const [practiceMode, setPracticeMode] = useState<'weakness' | 'mistake-queue'>('weakness');
  const [activeWeaknessTarget, setActiveWeaknessTarget] = useState<UnderlyingLearningWeakness | null>(null);
  const [practiceQueue, setPracticeQueue] = useState<TrackedMistake[]>([]);
  const [queueIndex, setQueueIndex] = useState(0);

  const [currentExercise, setCurrentExercise] = useState<TargetedRevisionExercise | null>(null);
  const [orderTokens, setOrderTokens] = useState<number[]>([]);
  const previousQuestionKeys = useRef<string[]>([]);
  const creditedQuestionKeys = useRef<string[]>([]);
  const requestVersion = useRef(0);
  const [isLoadingExercise, setIsLoadingExercise] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswerChecked, setIsAnswerChecked] = useState(false);
  const [isOptionCorrect, setIsOptionCorrect] = useState<boolean | null>(null);
  const [justMasteredWeakness, setJustMasteredWeakness] = useState<boolean>(false);
  const [sessionResults, setSessionResults] = useState<{ label: string; isCorrect: boolean }[]>([]);
  const [isSessionFinished, setIsSessionFinished] = useState(false);
  const [visitedWeaknessKeys, setVisitedWeaknessKeys] = useState<string[]>([]);
  const [exerciseError, setExerciseError] = useState<string | null>(null);

  // Sync data from MistakeStorageService
  const loadData = () => {
    const allMistakes = mistakeStorage.getLearnerMistakes();
    const allWeaknesses = mistakeStorage.getAllWeaknesses();
    setMistakes(allMistakes);
    setWeaknesses(allWeaknesses);
  };

  useEffect(() => {
    loadData();
    const unsubscribe = mistakeStorage.subscribe(loadData);
    return unsubscribe;
  }, []);

  useEffect(() => {
    requestVersion.current += 1;
    setLevelFilter(currentLevel);
    setIsPracticing(false);
    setCurrentExercise(null);
  }, [currentLevel]);

  // Filtered Weaknesses
  const filteredWeaknesses = weaknesses.filter((w) => {
    if (levelFilter !== 'all' && w.level !== levelFilter) return false;
    if (problemAreaFilter !== 'all' && w.problemArea !== problemAreaFilter) return false;
    if (weaknessStatusFilter === 'recurring' && w.status !== 'recurring_weakness') return false;
    if (weaknessStatusFilter === 'accidental' && w.status !== 'accidental') return false;
    if (weaknessStatusFilter === 'mastered' && w.status !== 'mastered') return false;
    return true;
  });

  // Filtered Mistakes
  const filteredMistakes = mistakes.filter((m) => {
    if (levelFilter !== 'all' && m.level !== levelFilter) return false;
    if (mistakeStatusFilter !== 'all' && m.masteryStatus !== mistakeStatusFilter) return false;
    if (activityFilter !== 'all' && m.activityType !== activityFilter) return false;
    return true;
  });

  const weaknessStats = mistakeStorage.getWeaknessStats(levelFilter === 'all' ? undefined : levelFilter);
  const mistakeStats = mistakeStorage.getStats(levelFilter === 'all' ? undefined : levelFilter);

  // Practice Handler: Launch a specific underlying weakness drill
  const handlePracticeWeakness = async (weakness: UnderlyingLearningWeakness, newSession = true) => {
    const request = ++requestVersion.current;
    setPracticeMode('weakness');
    setActiveWeaknessTarget(weakness);
    setPracticeQueue([]);
    setQueueIndex(0);
    if (newSession) setSessionResults([]);
    setVisitedWeaknessKeys(previous => newSession ? [weakness.key] : [...new Set([...previous, weakness.key])]);
    setIsSessionFinished(false);
    setJustMasteredWeakness(false);
    setIsPracticing(true);

    setIsLoadingExercise(true);
    setCurrentExercise(null);
    setExerciseError(null);
    setSelectedOption(null);
    setOrderTokens([]);
    setIsAnswerChecked(false);
    setIsOptionCorrect(null);

    try {
      const exercise = await fetchTargetedWeaknessExercise(weakness, [...previousQuestionKeys.current, ...(weakness.revisionQuestionKeys || [])]);
      if (request !== requestVersion.current) return;
      if (exercise.questionKey) previousQuestionKeys.current.push(exercise.questionKey);
      setCurrentExercise(exercise);
    } catch (e) {
      console.error('Error generating weakness exercise:', e);
      if (request === requestVersion.current) setExerciseError(e instanceof Error ? e.message : 'We could not prepare this exercise. Try again or return to your saved mistakes.');
    } finally {
      if (request === requestVersion.current) setIsLoadingExercise(false);
    }
  };

  // Practice Handler: Practice the recurring weakness queue
  const handleStartRecurringWeaknessQueue = async () => {
    const recurring = weaknesses.filter(
      (w) => (levelFilter === 'all' || w.level === levelFilter) && w.status === 'recurring_weakness'
    );
    if (recurring.length > 0) {
      await handlePracticeWeakness(recurring[0]);
    } else if (weaknesses.length > 0) {
      await handlePracticeWeakness(weaknesses[0]);
    }
  };

  // Practice Handler: Single mistake
  const handlePracticeSingleMistake = async (mistake: TrackedMistake) => {
    setPracticeMode('mistake-queue');
    setActiveWeaknessTarget(null);
    setPracticeQueue([mistake]);
    setQueueIndex(0);
    setSessionResults([]);
    setIsSessionFinished(false);
    setJustMasteredWeakness(false);
    setIsPracticing(true);
    await loadExerciseForMistake(mistake);
  };

  const loadExerciseForMistake = async (mistake: TrackedMistake) => {
    const request = ++requestVersion.current;
    setIsLoadingExercise(true);
    setCurrentExercise(null);
    setExerciseError(null);
    setSelectedOption(null);
    setOrderTokens([]);
    setIsAnswerChecked(false);
    setIsOptionCorrect(null);
    setJustMasteredWeakness(false);

    try {
      const exercise = await fetchTargetedRevisionExercise(mistake, [...previousQuestionKeys.current, ...(mistake.revisionQuestionKeys || [])]);
      if (request !== requestVersion.current) return;
      if (exercise.questionKey) previousQuestionKeys.current.push(exercise.questionKey);
      setCurrentExercise(exercise);
    } catch (e) {
      console.error('Error loading targeted revision exercise:', e);
      if (request === requestVersion.current) setExerciseError(e instanceof Error ? e.message : 'We could not prepare this exercise. Your saved mistake is still available. Please try again.');
    } finally {
      if (request === requestVersion.current) setIsLoadingExercise(false);
    }
  };

  const handleSelectOption = (option: string) => {
    if (isAnswerChecked || !currentExercise) return;
    setSelectedOption(option);
  };

  const selectOrderTokens = (indices: number[]) => {
    if (!currentExercise || isAnswerChecked) return;
    setOrderTokens(indices);
    setSelectedOption(indices.map(index => currentExercise.options?.[index] || '').join(' '));
  };

  const handleCheckAnswer = () => {
    if (!currentExercise || !selectedOption || isAnswerChecked) return;

    if (currentExercise.answerFormat === 'order' && orderTokens.length !== currentExercise.options?.length) return;
    const isCorrect = revisionAnswerMatches(currentExercise, selectedOption);
    setIsAnswerChecked(true);
    setIsOptionCorrect(isCorrect);

    if (practiceMode === 'weakness' && activeWeaknessTarget) {
      const eligible = canCreditRevision(currentExercise, activeWeaknessTarget, creditedQuestionKeys.current);
      const updated = eligible ? mistakeStorage.recordWeaknessRevisionAttempt(
        activeWeaknessTarget.key,
        isCorrect,
        activeWeaknessTarget.level,
        currentExercise.questionKey
      ) : null;
      if (eligible && currentExercise.questionKey) creditedQuestionKeys.current.push(currentExercise.questionKey);
      if (updated) {
        setActiveWeaknessTarget({ ...updated });
        if (isCorrect && updated.consecutiveCorrect >= 3) {
          setJustMasteredWeakness(true);
        }
      }
      setSessionResults((prev) => [
        ...prev,
        { label: activeWeaknessTarget.title, isCorrect },
      ]);
    } else {
      const currentMistake = practiceQueue[queueIndex];
      if (currentMistake) {
        const eligible = canCreditRevision(currentExercise, { key: currentMistake.weaknessKey || '', level: currentMistake.level }, creditedQuestionKeys.current);
        const updated = eligible ? mistakeStorage.recordRevisionAttempt(currentMistake.id, isCorrect, currentExercise.questionKey) : null;
        if (eligible && currentExercise.questionKey) creditedQuestionKeys.current.push(currentExercise.questionKey);
        if (updated && isCorrect && updated.consecutiveCorrect >= 3) {
          setJustMasteredWeakness(true);
        }
        setSessionResults((prev) => [
          ...prev,
          { label: currentMistake.weaknessTitle || currentMistake.concept, isCorrect },
        ]);
      }
    }
  };

  const handleRegenerateCurrentDrill = async () => {
    if (practiceMode === 'weakness' && activeWeaknessTarget) {
      await handlePracticeWeakness(activeWeaknessTarget, false);
    } else if (practiceQueue[queueIndex]) {
      await loadExerciseForMistake(practiceQueue[queueIndex]);
    }
  };

  const handleNextInQueue = async () => {
    if (practiceMode === 'weakness' && activeWeaknessTarget) {
      // Find next recurring weakness
      const remaining = weaknesses.filter(
        (w) =>
          (levelFilter === 'all' || w.level === levelFilter) &&
          w.key !== activeWeaknessTarget.key &&
          !visitedWeaknessKeys.includes(w.key) &&
          w.status !== 'mastered'
      );
      if (remaining.length > 0) {
        await handlePracticeWeakness(remaining[0], false);
      } else {
        setIsSessionFinished(true);
      }
    } else {
      const nextIdx = queueIndex + 1;
      if (nextIdx < practiceQueue.length) {
        setQueueIndex(nextIdx);
        await loadExerciseForMistake(practiceQueue[nextIdx]);
      } else {
        setIsSessionFinished(true);
      }
    }
  };

  const handleExitPractice = () => {
    requestVersion.current += 1;
    setIsPracticing(false);
    setCurrentExercise(null);
    setIsSessionFinished(false);
    setJustMasteredWeakness(false);
    loadData();
  };

  const handleDeleteMistake = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Remove this mistake from your revision history?')) return;
    mistakeStorage.deleteMistake(id);
    loadData();
  };

  const handleClearMastered = () => {
    if (!window.confirm('Remove mastered mistakes from the revision history? Your exercise scores will stay saved.')) return;
    mistakeStorage.clearMastered(levelFilter === 'all' ? undefined : levelFilter);
    loadData();
  };

  return (
    <div id="targeted-revision-view" className="min-w-0 min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 max-w-5xl mx-auto w-full space-y-6">
      {/* Header Banner */}
      <div className="lw-module-intro bg-white dark:bg-stone-900 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <span>Mistake revision</span>
              </h2>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-0.5 max-w-2xl">
                Turn mistakes into useful practice. See the rule behind an error, read a clear explanation, and try another exercise. Recurring patterns help you choose what to review next.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          {!isPracticing && weaknessStats.recurring > 0 && (
            <button
              onClick={handleStartRecurringWeaknessQueue}
              className="px-4 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 active:scale-95 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs transition-all"
            >
              <Zap className="w-4 h-4" />
              <span>Practise recurring patterns ({weaknessStats.recurring})</span>
            </button>
          )}

          {!isPracticing && weaknessStats.mastered > 0 && (
            <button
              onClick={handleClearMastered}
              className="p-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-600 dark:text-stone-300 text-xs font-semibold transition-colors"
              title="Clear mastered records from active list"
            >
              Clear Mastered ({weaknessStats.mastered})
            </button>
          )}
        </div>
      </div>

      {exerciseError && <div className="lw-alert" role="alert"><p>{exerciseError}</p><button className="lw-button-secondary mt-3" onClick={handleRegenerateCurrentDrill}>Try again</button><button className="lw-button-secondary mt-3 ml-2" onClick={handleExitPractice}>Back to revision</button></div>}
      {!isPracticing && <details className="lw-panel p-4">
        <summary className="cursor-pointer min-h-11 font-semibold text-sm">Sample corrections · see how revision works</summary>
        <p className="text-sm text-stone-500 mt-2 mb-4">These are learning examples, not your mistakes. Reading them does not change your scores.</p>
        <div className="space-y-3">{mistakeStorage.getExampleMistakes().filter(example => example.level === currentLevel).map(example => <article key={example.id} className="rounded-xl bg-stone-50 p-4 text-sm space-y-2">
          <h3 className="font-semibold">{example.concept}</h3><p className="text-stone-600">Example: <span lang="de">{example.userMistake}</span></p><p className="text-emerald-800 font-semibold" lang="de">{example.correction}</p><p className="text-stone-600">{example.explanationEnglish}</p>
        </article>)}</div>
      </details>}
      {/* Interactive Practice Mode */}
      {isPracticing ? (
        <div className="bg-white dark:bg-stone-900 p-5 sm:p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-sm space-y-6 animate-in fade-in">
          {/* Practice Session Completion Screen */}
          {isSessionFinished ? (
            <div className="text-center py-8 space-y-5">
              <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100">
                  Targeted Revision Drill Completed!
                </h3>
                <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
                  You scored {sessionResults.filter((r) => r.isCorrect).length} out of {sessionResults.length} in this revision session.
                </p>
              </div>

              <div className="max-w-md mx-auto p-4 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 text-xs text-left space-y-2">
                <span className="font-bold text-stone-800 dark:text-stone-200 block">
                  Adaptive Weakness Monitoring:
                </span>
                <p className="text-stone-600 dark:text-stone-400">
                  ✓ <strong>3 consecutive correct answers</strong> mark the weakness as <strong>Mastered</strong>, automatically reducing targeted practice frequency.
                </p>
                <p className="text-stone-600 dark:text-stone-400">
                  ✓ Persistent errors trigger intensified drills testing fresh contexts to remediate the underlying rule.
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  onClick={handleExitPractice}
                  className="px-5 py-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-sm font-semibold"
                >
                  Return to Weaknesses
                </button>
                <button
                  onClick={handleStartRecurringWeaknessQueue}
                  className="px-5 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-sm font-bold shadow-xs"
                >
                  Practice Another Weakness
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Practice Top Navigation */}
              <div className="flex items-center justify-between gap-3 border-b border-stone-100 dark:border-stone-800 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300">
                    Targeted Diagnostic Drill
                  </span>
                  {activeWeaknessTarget && (
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                      Area: {PROBLEM_AREA_LABELS[activeWeaknessTarget.problemArea]?.name || activeWeaknessTarget.problemArea}
                    </span>
                  )}
                </div>

                <button
                  onClick={handleExitPractice}
                  className="text-xs font-semibold text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 hover:underline"
                >
                  Exit Practice
                </button>
              </div>

              {/* Underlying Weakness Banner */}
              {activeWeaknessTarget && (
                <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                          Underlying Learning Weakness:
                        </span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-100">
                          Level {activeWeaknessTarget.level}
                        </span>
                      </div>
                      <h4 className="text-sm sm:text-base font-bold text-amber-950 dark:text-amber-200 mt-0.5">
                        {activeWeaknessTarget.title}
                      </h4>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[11px] font-semibold text-stone-500 block">
                        Mastery Streak:
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          activeWeaknessTarget.consecutiveCorrect >= 3
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : activeWeaknessTarget.status === 'recurring_weakness'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {activeWeaknessTarget.consecutiveCorrect}/3 consecutive correct
                        {activeWeaknessTarget.consecutiveCorrect >= 3 && ' (Practice Reduced)'}
                      </span>
                    </div>
                  </div>

                  {/* Pattern explanation in English */}
                  <p className="text-xs text-stone-700 dark:text-stone-300 leading-relaxed pt-1 border-t border-amber-200/50 dark:border-amber-900/50">
                    <strong className="text-amber-900 dark:text-amber-300">Why this mistake happens: </strong>
                    {activeWeaknessTarget.patternExplanationEnglish}
                  </p>
                </div>
              )}

              {/* Loading State */}
              {isLoadingExercise ? (
                <div className="py-12 text-center space-y-3">
                  <Loader2 className="w-8 h-8 text-amber-700 animate-spin mx-auto" />
                  <p className="text-sm font-semibold text-stone-700 dark:text-stone-300">
                    Generating a brand new targeted exercise for this underlying weakness...
                  </p>
                  <p className="text-xs text-stone-500">
                    Preparing another way to practise this rule.
                  </p>
                </div>
              ) : currentExercise ? (
                <div className="space-y-5">
                  {currentExercise.masteryEligible !== true && <p className="lw-alert" role="status">This generated review is extra practice. It does not change mastery for a specific grammar topic.</p>}
                  {/* Instructions & Question */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                      <HelpCircle className="w-3.5 h-3.5 text-amber-700" />
                      <span>{currentExercise.instructionEnglish}</span>
                    </div>
                    <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700">
                      <p className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 font-mono leading-relaxed">
                        {currentExercise.question}
                      </p>
                    </div>
                  </div>

                  {/* Options */}
                  {currentExercise.answerFormat === 'order' ? <div className="space-y-3">
                    <p className="text-xs text-stone-500">{orderTokens.length} of {currentExercise.options?.length || 0} blocks placed</p>
                    <div className="flex flex-wrap gap-2 min-h-16 rounded-xl border border-amber-300 bg-amber-50 p-3" role="group" aria-label="Your German sentence">
                      {!orderTokens.length && <span className="text-sm text-stone-500">Tap the blocks below to build your sentence.</span>}
                      {orderTokens.map((token, index) => <button type="button" key={`${token}-${index}`} className="lw-button-secondary" disabled={isAnswerChecked} aria-label={`Remove ${currentExercise.options?.[token]} from your sentence`} onClick={() => selectOrderTokens(orderTokens.filter((_, position) => position !== index))}>{currentExercise.options?.[token]}</button>)}
                    </div>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Available sentence blocks">
                      {(currentExercise.options || []).map((token, index) => <button type="button" key={index} className="lw-button-secondary" disabled={isAnswerChecked || orderTokens.includes(index)} onClick={() => selectOrderTokens([...orderTokens, index])}>{token}</button>)}
                    </div>
                    {isAnswerChecked && <p className="text-sm text-emerald-800"><strong>Correct sentence:</strong> <span lang="de">{currentExercise.correctAnswer}</span></p>}
                  </div> : <div className="space-y-2.5">
                    {(currentExercise.options || []).map((opt, idx) => {
                      const isSelected = selectedOption === opt;
                      const isTheCorrect = revisionAnswerMatches(currentExercise, opt);

                      let btnStyle =
                        'bg-white dark:bg-stone-850 hover:bg-stone-50 dark:hover:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200';

                      if (isAnswerChecked) {
                        if (isTheCorrect) {
                          btnStyle =
                            'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold';
                        } else if (isSelected) {
                          btnStyle =
                            'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-200';
                        }
                      } else if (isSelected) {
                        btnStyle =
                          'bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-950 dark:text-amber-100 font-bold';
                      }

                      return (
                        <button
                          key={idx}
                          onClick={() => handleSelectOption(opt)}
                          disabled={isAnswerChecked}
                          className={`w-full p-3.5 rounded-xl border text-left text-xs sm:text-sm font-medium transition-all flex items-center justify-between ${btnStyle}`}
                        >
                          <span>{opt}</span>
                          {isAnswerChecked && isTheCorrect && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                          {isAnswerChecked && isSelected && !isTheCorrect && (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>}

                  {/* Result & 100% English Explanation */}
                  {isAnswerChecked && (
                    <div
                      className={`p-4 rounded-xl border text-xs sm:text-sm space-y-2.5 animate-in fade-in ${
                        isOptionCorrect
                          ? 'bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-950 dark:text-emerald-100'
                          : 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-950 dark:text-rose-100'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-bold">
                          {isOptionCorrect ? (
                            <>
                              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                              <span>Correct! Great reinforcement of this grammar rule.</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-5 h-5 text-rose-600" />
                              <span>Incorrect — Review the underlying rule below.</span>
                            </>
                          )}
                        </div>

                        {justMasteredWeakness && (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center gap-1 shadow-xs">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Mastered! Practice Reduced</span>
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 text-stone-800 dark:text-stone-200 text-xs sm:text-sm leading-relaxed">
                        <span className="font-bold block text-stone-900 dark:text-stone-100">
                          English Explanation &amp; Pattern Rule:
                        </span>
                        <p>{currentExercise.explanationEnglish}</p>
                      </div>

                      {currentExercise.hintEnglish && (
                        <p className="text-[11px] text-stone-600 dark:text-stone-400 italic">
                          💡 Rule mnemonic: {currentExercise.hintEnglish}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Action Controls */}
                  <div className="flex items-center justify-between pt-2">
                    {!isAnswerChecked ? (
                      <button
                        onClick={handleCheckAnswer}
                        disabled={!selectedOption || (currentExercise.answerFormat === 'order' && orderTokens.length !== currentExercise.options?.length)}
                        className="px-5 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold shadow-xs transition-all ml-auto"
                      >
                        Check Answer
                      </button>
                    ) : (
                      <div className="flex items-center justify-between w-full gap-2">
                        <button
                          onClick={handleRegenerateCurrentDrill}
                          className="px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                          title="Generate a brand new exercise testing the same weak point"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Try New Sentence for this Rule</span>
                        </button>

                        <button
                          onClick={handleNextInQueue}
                          className="px-5 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-xs transition-all"
                        >
                          <span>Next Targeted Exercise</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : (
        /* Main Hub: Tabbed between Underlying Weaknesses and Logged Mistakes */
        <div className="space-y-6">
          {/* Top Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs">
              <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                Diagnosed Weaknesses
              </span>
              <span className="text-2xl font-bold text-stone-900 dark:text-stone-100 mt-1 block">
                {weaknessStats.total}
              </span>
              <span className="text-[11px] text-stone-500">Root learning patterns</span>
            </div>

            <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-rose-200 dark:border-rose-900/50 shadow-2xs">
              <span className="text-[11px] font-bold text-rose-600 uppercase tracking-wider block">
                Recurring Weaknesses
              </span>
              <span className="text-2xl font-bold text-rose-700 dark:text-rose-400 mt-1 block">
                {weaknessStats.recurring}
              </span>
              <span className="text-[11px] text-rose-600/80">Active targeted drills</span>
            </div>

            <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-amber-200 dark:border-amber-900/50 shadow-2xs">
              <span className="text-[11px] font-bold text-amber-600 uppercase tracking-wider block">
                Saved mistakes
              </span>
              <span className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1 block">
                {mistakeStats.total}
              </span>
              <span className="text-[11px] text-amber-600/80">Across all activities</span>
            </div>

            <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-900/50 shadow-2xs">
              <span className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider block">
                Mastered Patterns
              </span>
              <span className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 block">
                {weaknessStats.mastered}
              </span>
              <span className="text-[11px] text-emerald-600/80">Targeted practice reduced</span>
            </div>
          </div>

          {/* View Mode Tabs */}
          <div className="flex flex-wrap gap-3 items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab('weaknesses')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
                  activeTab === 'weaknesses'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
                }`}
              >
                <Brain className="w-4 h-4" />
                <span>Learning patterns ({weaknesses.length})</span>
              </button>

              <button
                onClick={() => setActiveTab('mistakes')}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all ${
                  activeTab === 'mistakes'
                    ? 'bg-amber-700 text-white shadow-xs'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
                }`}
              >
                <Target className="w-4 h-4" />
                <span>Saved mistakes ({mistakes.length})</span>
              </button>
            </div>

            {/* Level Selector */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-stone-400 hidden sm:inline">Level:</span>
              {(['all', 'A1', 'A2', 'B1', 'B2'] as const).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setLevelFilter(lvl)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    levelFilter === lvl
                      ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
                  }`}
                >
                  {lvl === 'all' ? 'All' : lvl}
                </button>
              ))}
            </div>
          </div>

          {activeTab === 'weaknesses' ? (
            /* ================= TAB 1: UNDERLYING WEAKNESSES ================= */
            <div className="space-y-4">
              {/* Problem Area & Status Filters */}
              <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-stone-400 mr-1 flex items-center gap-1">
                      <Filter className="w-3.5 h-3.5" /> Status:
                    </span>
                    {(
                      [
                        { key: 'all', label: 'All Patterns' },
                        { key: 'recurring', label: 'Recurring Weaknesses' },
                        { key: 'accidental', label: 'Monitored (1 Miss)' },
                        { key: 'mastered', label: 'Mastered' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.key}
                        onClick={() => setWeaknessStatusFilter(st.key)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          weaknessStatusFilter === st.key
                            ? 'bg-amber-700 text-white'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Problem Areas chips */}
                <div className="flex flex-wrap items-center gap-2 pb-1 text-xs">
                  <span className="text-stone-400 font-bold shrink-0">Problem Area:</span>
                  <button
                    onClick={() => setProblemAreaFilter('all')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 ${
                      problemAreaFilter === 'all'
                        ? 'bg-stone-800 text-white dark:bg-stone-200 dark:text-stone-900'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
                    }`}
                  >
                    All Areas
                  </button>
                  {Object.entries(PROBLEM_AREA_LABELS).map(([areaKey, val]) => (
                    <button
                      key={areaKey}
                      onClick={() => setProblemAreaFilter(areaKey as WeaknessProblemArea)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 ${
                        problemAreaFilter === areaKey
                          ? 'bg-stone-800 text-white dark:bg-stone-200 dark:text-stone-900'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
                      }`}
                    >
                      {val.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Weaknesses List */}
              {filteredWeaknesses.length === 0 ? (
                <div className="bg-white dark:bg-stone-900 p-8 rounded-2xl border border-stone-200 dark:border-stone-800 text-center space-y-4">
                  <div className="w-14 h-14 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 flex items-center justify-center mx-auto">
                    <ShieldCheck className="w-7 h-7" />
                  </div>
                  <div className="max-w-md mx-auto">
                    <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                      Your learning journey starts here.
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1 leading-relaxed">
                      Complete a lesson or practice test to build your personal revision list. Mistakes will appear here with explanations and a next step.
                    </p>
                    {onNavigateActivity && <button className="lw-button mt-4" onClick={() => onNavigateActivity('exercises')}>Start a practice exercise <ArrowRight size={16}/></button>}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredWeaknesses.map((w) => {
                    const isRecurring = w.status === 'recurring_weakness';
                    const isMastered = w.status === 'mastered';

                    return (
                      <div
                        key={w.key}
                        className={`bg-white dark:bg-stone-900 p-5 rounded-2xl border transition-all space-y-4 ${
                          isRecurring
                            ? 'border-rose-200 dark:border-rose-900/60 shadow-2xs hover:border-rose-300'
                            : isMastered
                            ? 'border-emerald-200 dark:border-emerald-900/60 shadow-2xs'
                            : 'border-stone-200 dark:border-stone-800 shadow-2xs'
                        }`}
                      >
                        {/* Header: Area badge, status, and streak */}
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300">
                              Level {w.level}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                              {PROBLEM_AREA_LABELS[w.problemArea]?.name || w.problemArea}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1.5 ${
                                isRecurring
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300'
                                  : isMastered
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300'
                              }`}
                            >
                              {isRecurring && <Flame className="w-3.5 h-3.5 text-rose-600" />}
                              {isMastered && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />}
                              <span>
                                {isRecurring
                                  ? 'RECURRING WEAKNESS'
                                  : isMastered
                                  ? 'MASTERED (Drills Reduced)'
                                  : 'MONITORED'}
                              </span>
                            </span>
                          </div>
                        </div>

                        {/* Title and English Explanation */}
                        <div>
                          <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                            {w.title}
                          </h3>
                          <div className="mt-2 p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/40 text-xs sm:text-sm text-stone-800 dark:text-stone-200 space-y-1">
                            <span className="font-bold text-amber-950 dark:text-amber-300 flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                              Underlying Pattern &amp; Rule (English Explanation):
                            </span>
                            <p className="leading-relaxed">{w.patternExplanationEnglish}</p>
                          </div>
                        </div>

                        {/* Recent User Examples */}
                        {w.examplesFromUser && w.examplesFromUser.length > 0 && (
                          <div className="space-y-2">
                            <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider block">
                              Observed from your practice:
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                              {w.examplesFromUser.slice(0, 2).map((ex, idx) => (
                                <div
                                  key={idx}
                                  className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 space-y-1"
                                >
                                  <div className="flex items-center justify-between text-[10px] text-stone-400">
                                    <span className="uppercase font-bold">
                                      {ACTIVITY_LABELS[ex.activityType]?.name || ex.activityType}
                                    </span>
                                    <span>{new Date(ex.timestamp).toLocaleDateString()}</span>
                                  </div>
                                  <div className="text-rose-700 dark:text-rose-400 line-through font-mono text-xs">
                                    {ex.userMistake}
                                  </div>
                                  <div className="text-emerald-700 dark:text-emerald-300 font-bold font-mono text-xs">
                                    {ex.correction}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Progress Footer & Practice Button */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100 dark:border-stone-800">
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1">
                              {[1, 2, 3].map((step) => (
                                <div
                                  key={step}
                                  className={`w-5 h-2 rounded-full transition-colors ${
                                    step <= w.consecutiveCorrect
                                      ? 'bg-emerald-600'
                                      : 'bg-stone-200 dark:bg-stone-700'
                                  }`}
                                  title={`${w.consecutiveCorrect}/3 correct`}
                                />
                              ))}
                            </div>
                            <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                              {w.consecutiveCorrect}/3 correct in a row
                              {isMastered && ' — Drills reduced'}
                            </span>
                          </div>

                          <button
                            onClick={() => handlePracticeWeakness(w)}
                            className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 active:scale-95 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs transition-all"
                          >
                            <Zap className="w-3.5 h-3.5" />
                            <span>Practice Fresh Targeted Drill</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* ================= TAB 2: RAW MISTAKE HISTORY ================= */
            <div className="space-y-4">
              {/* Mistake Filters */}
              <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-stone-400 mr-1 flex items-center gap-1">
                      <Filter className="w-3.5 h-3.5" /> Mastery:
                    </span>
                    {(
                      [
                        { key: 'all', label: 'All Mistakes' },
                        { key: 'struggling', label: 'Struggling' },
                        { key: 'learning', label: 'Learning' },
                        { key: 'mastered', label: 'Mastered' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.key}
                        onClick={() => setMistakeStatusFilter(st.key)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                          mistakeStatusFilter === st.key
                            ? 'bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Activity Source Filters */}
                <div className="flex flex-wrap items-center gap-2 pb-1 text-xs">
                  <span className="text-stone-400 font-bold shrink-0">Activity:</span>
                  <button
                    onClick={() => setActivityFilter('all')}
                    className={`px-2 py-0.5 rounded text-xs font-medium shrink-0 ${
                      activityFilter === 'all'
                        ? 'bg-stone-800 text-white dark:bg-stone-200 dark:text-stone-900'
                        : 'text-stone-600 dark:text-stone-400 hover:underline'
                    }`}
                  >
                    All Activities
                  </button>
                  {Object.entries(ACTIVITY_LABELS).map(([actKey, val]) => (
                    <button
                      key={actKey}
                      onClick={() => setActivityFilter(actKey)}
                      className={`px-2 py-0.5 rounded text-xs font-medium shrink-0 ${
                        activityFilter === actKey
                          ? 'bg-stone-800 text-white dark:bg-stone-200 dark:text-stone-900'
                          : 'text-stone-600 dark:text-stone-400 hover:underline'
                      }`}
                    >
                      {val.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mistakes List */}
              {filteredMistakes.length === 0 ? (
                <div className="bg-white dark:bg-stone-900 p-8 rounded-2xl border border-stone-200 dark:border-stone-800 text-center space-y-4">
                  <div className="w-14 h-14 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-700 flex items-center justify-center mx-auto">
                    <Target className="w-7 h-7" />
                  </div>
                  <div className="max-w-md mx-auto">
                    <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                      No tracked mistakes matching filters.
                    </h3>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredMistakes.map((m) => {
                    const isStruggling = m.masteryStatus === 'struggling';
                    const isMastered = m.masteryStatus === 'mastered';

                    return (
                      <div
                        key={m.id}
                        className="bg-white dark:bg-stone-900 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-3 hover:border-amber-200 dark:hover:border-amber-900 transition-colors"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300">
                              {m.level}
                            </span>
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                              {ACTIVITY_LABELS[m.activityType]?.name || m.activityType}
                            </span>
                            {m.weaknessTitle && (
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/50">
                                Diagnosed: {m.weaknessTitle}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                                isStruggling
                                  ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300'
                                  : isMastered
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                              }`}
                            >
                              {isStruggling && <AlertCircle className="w-3 h-3" />}
                              {isMastered && <Check className="w-3 h-3" />}
                              <span>
                                {m.masteryStatus.toUpperCase()} ({m.consecutiveCorrect}/3 correct)
                              </span>
                            </span>

                            <button
                              onClick={(e) => handleDeleteMistake(m.id, e)}
                              className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              title="Remove from tracking"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Concept Title */}
                        <div>
                          <h4 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                            {m.concept}
                          </h4>
                          {m.sourceContext && (
                            <p className="text-xs text-stone-500 dark:text-stone-400 italic mt-0.5 font-mono">
                              Context: "{m.sourceContext}"
                            </p>
                          )}
                        </div>

                        {/* What you wrote vs Correct German */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm">
                          <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/40">
                            <span className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider block mb-0.5">
                              Your mistake:
                            </span>
                            <span className="line-through text-rose-900 dark:text-rose-200 font-medium font-mono">
                              {m.userMistake}
                            </span>
                          </div>

                          <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40">
                            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block mb-0.5">
                              Correct German form:
                            </span>
                            <span className="text-emerald-950 dark:text-emerald-200 font-bold font-mono">
                              {m.correction}
                            </span>
                          </div>
                        </div>

                        {/* 100% English Explanation */}
                        <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 text-xs text-stone-700 dark:text-stone-300 space-y-1">
                          <span className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                            Rule &amp; Explanation (English):
                          </span>
                          <p className="leading-relaxed">{m.explanationEnglish}</p>
                        </div>

                        {/* Action Bar */}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-stone-400">
                            Missed {m.timesIncorrect} time{m.timesIncorrect > 1 ? 's' : ''}
                            {m.lastReviewedAt ? ` • Last practiced ${new Date(m.lastReviewedAt).toLocaleDateString()}` : ''}
                          </span>

                          <button
                            onClick={() => handlePracticeSingleMistake(m)}
                            className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/80 text-amber-900 dark:text-amber-200 border border-amber-300 text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-all"
                          >
                            <Zap className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                            <span>Practice New Drill</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
