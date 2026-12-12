import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  BookOpen,
  Sliders,
  FileText,
  PenTool,
  MessageSquare,
  Award,
  RotateCcw,
  CheckCircle2,
  Clock,
  ArrowRight,
  TrendingUp,
  AlertCircle,
  Play,
  Flame,
  Layers,
  ChevronRight,
  RefreshCw,
  Compass,
  Headphones,
  Zap,
  Search,
} from 'lucide-react';
import { CEFRLevel, DailyPracticePlan, DailyPracticeItem, TrackedMistake, ExerciseProgressRecord, CurriculumLevelProgress } from '../types.ts';
import { CEFR_LEVELS } from '../data/levels.ts';
import { dailyPracticeService } from '../services/dailyPracticeService.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';
import { flashcardStorage } from '../services/flashcardStorage.ts';
import { exerciseProgressStorage } from '../services/exerciseProgressStorage.ts';
import { curriculumService } from '../services/curriculumService.ts';
import { MilestonesSection } from './MilestonesSection.tsx';

interface HomeDashboardViewProps {
  currentLevel: CEFRLevel;
  onSelectLevel: (level: CEFRLevel) => void;
  onNavigateActivity: (activity: any, params?: any) => void;
  onStartTodayPractice: () => void;
  onStartSpecificPracticeItem?: (item: DailyPracticeItem) => void;
  onOpenSearch?: () => void;
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  currentLevel,
  onSelectLevel,
  onNavigateActivity,
  onStartTodayPractice,
  onStartSpecificPracticeItem,
  onOpenSearch,
}) => {
  const [plan, setPlan] = useState<DailyPracticePlan>(() =>
    dailyPracticeService.getPlan(currentLevel)
  );
  const [unmasteredMistakes, setUnmasteredMistakes] = useState<TrackedMistake[]>([]);
  const [recentRecords, setRecentRecords] = useState<ExerciseProgressRecord[]>([]);
  const [vocabStats, setVocabStats] = useState({ total: 0, mastered: 0, percent: 0 });
  const [completionPercent, setCompletionPercent] = useState(0);
  const [curriculumProgress, setCurriculumProgress] = useState<CurriculumLevelProgress>(() =>
    curriculumService.getLevelProgress(currentLevel)
  );

  // Sync state whenever subscriptions trigger or level changes
  const reloadData = () => {
    const p = dailyPracticeService.getPlan(currentLevel);
    setPlan(p);
    setCompletionPercent(dailyPracticeService.getCompletionPercentage());
    setCurriculumProgress(curriculumService.getLevelProgress(currentLevel));

    const mistakes = mistakeStorage
      .getUnmasteredMistakes()
      .filter((m) => m.level === currentLevel || !m.level);
    setUnmasteredMistakes(mistakes);

    const cards = flashcardStorage.getCardsByLevel(currentLevel);
    const mastered = cards.filter((c) => c.masteryStatus === 'mastered').length;
    setVocabStats({
      total: cards.length,
      mastered,
      percent: cards.length > 0 ? Math.round((mastered / cards.length) * 100) : 0,
    });

    const allRecords = exerciseProgressStorage.getAllRecords();
    const sorted = [...allRecords].sort(
      (a, b) => new Date(b.lastAttemptedAt).getTime() - new Date(a.lastAttemptedAt).getTime()
    );
    setRecentRecords(sorted.slice(0, 4));
  };

  useEffect(() => {
    reloadData();
    const unsubPlan = dailyPracticeService.subscribe(reloadData);
    const unsubMistakes = mistakeStorage.subscribe(reloadData);
    const unsubProgress = exerciseProgressStorage.subscribe(reloadData);

    return () => {
      unsubPlan();
      unsubMistakes();
      unsubProgress();
    };
  }, [currentLevel]);

  const handleRefreshPlan = () => {
    const refreshed = dailyPracticeService.getPlan(currentLevel, true);
    setPlan(refreshed);
  };

  // Friendly time-of-day greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return { de: 'Guten Morgen!', en: 'Good morning' };
    if (hour < 18) return { de: 'Guten Tag!', en: 'Good afternoon' };
    return { de: 'Guten Abend!', en: 'Good evening' };
  };

  const greeting = getGreeting();
  const levelInfo = CEFR_LEVELS[currentLevel];
  const nextItem = dailyPracticeService.getNextIncompleteItem();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">

      <section aria-label="Getting started" className="rounded-3xl bg-gradient-to-br from-amber-900 via-stone-900 to-stone-950 text-white p-5 sm:p-8 space-y-4">
        <p className="text-amber-200 text-xs font-bold uppercase tracking-wide">Welcome to LinguaWelle · German A1–B2</p>
        <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">Your German learning journey starts here.</h1>
        <p className="text-stone-200 max-w-2xl leading-relaxed">Learn German step by step with clear grammar lessons, vocabulary, speaking and personalized practice. Choose an activity below to begin.</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <button onClick={() => onNavigateActivity('curriculum')} className="min-h-12 rounded-xl bg-amber-600 hover:bg-amber-500 px-5 font-bold flex items-center justify-center gap-2">Start Learning <ArrowRight className="w-4 h-4"/></button>
          <button onClick={() => onNavigateActivity('daily-adaptive')} className="min-h-12 rounded-xl bg-white text-stone-900 hover:bg-stone-100 px-5 font-bold">Take a Practice Test</button>
          <button onClick={() => onNavigateActivity('revision')} className="min-h-12 rounded-xl border border-stone-500 hover:bg-white/10 px-5 font-semibold">Continue Learning</button>
        </div>
        <p className="text-xs text-stone-300">New here? Start with Learning Path. Already studying? Continue with your saved progress.</p>
      </section>
      <section aria-label="Explore learning areas" className="space-y-3">
        <div><h2 className="text-xl font-bold">What would you like to practise?</h2><p className="text-sm text-stone-600 dark:text-stone-400">Every section includes activities matched to your selected level.</p></div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            {id:'vocabulary',title:'Vocabulary',help:'Learn and revise words',icon:BookOpen},
            {id:'grammar',title:'Grammar',help:'Understand the rules',icon:Sliders},
            {id:'exercises',title:'Practice',help:'Interactive exercises',icon:CheckCircle2},
            {id:'test',title:'Tests',help:'Check your level',icon:Award},
            {id:'dialogue',title:'Speaking',help:'Talk with your tutor',icon:MessageSquare},
            {id:'writing',title:'Writing',help:'Write and get feedback',icon:PenTool},
            {id:'reading',title:'Reading',help:'Build comprehension',icon:FileText},
            {id:'listening',title:'Listening',help:'Listen and answer',icon:Headphones},
          ].map(a => { const Icon=a.icon;return <button key={a.id} onClick={()=>onNavigateActivity(a.id)} className="min-h-28 rounded-2xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4 text-left hover:border-amber-500 focus-visible:ring-2 focus-visible:ring-amber-500 flex flex-col gap-2"><Icon className="w-5 h-5 text-amber-600"/><strong className="text-sm">{a.title}</strong><span className="text-xs text-stone-600 dark:text-stone-400">{a.help}</span></button>})}
        </div>
      </section>
      {/* 1. Header: Welcome, Level Badge & Quick Switcher */}
      <div className="bg-gradient-to-br from-stone-900 via-stone-850 to-stone-900 text-stone-100 rounded-3xl p-6 sm:p-8 shadow-sm border border-stone-800 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Personalized AI Learning Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {greeting.de} <span className="font-normal text-stone-300 text-lg sm:text-2xl">— {greeting.en}</span>
            </h1>
            <p className="text-stone-300 text-sm max-w-xl leading-relaxed">
              Your daily German practice is calibrated to your mistakes, weak areas, and active retention goals.
            </p>
          </div>

          {/* Level Switcher Card */}
          <div className="bg-stone-800/80 backdrop-blur border border-stone-700/80 rounded-2xl p-4 shrink-0 flex flex-col gap-2 min-w-[240px]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                Current Level
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">
                {levelInfo.badgeLabel}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 pt-1">
              {(['A1', 'A2', 'B1', 'B2'] as CEFRLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  id={`dashboard-level-btn-${lvl}`}
                  onClick={() => onSelectLevel(lvl)}
                  className={`min-h-[40px] rounded-xl text-xs font-bold transition-all active:scale-95 ${
                    currentLevel === lvl
                      ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-400/40'
                      : 'bg-stone-700/70 hover:bg-stone-700 text-stone-300 hover:text-white'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-stone-400 truncate mt-1">
              {levelInfo.focus}
            </p>
          </div>
        </div>

        {/* Quick Global Search Bar trigger */}
        {onOpenSearch && (
          <div className="mt-5 pt-4 border-t border-stone-800/80 flex items-center justify-between gap-3 flex-wrap">
            <button
              id="dashboard-search-trigger-btn"
              onClick={onOpenSearch}
              className="flex-1 max-w-xl flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-stone-800/90 hover:bg-stone-750 border border-stone-700/80 text-stone-300 hover:text-white transition-all text-xs sm:text-sm text-left shadow-2xs group active:scale-[0.99] cursor-pointer"
            >
              <Search className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform shrink-0" />
              <span className="flex-1 text-stone-300">
                Quickly search words, phrases, grammar rules, or exercises...
              </span>
              <kbd className="hidden sm:inline-block px-2 py-0.5 rounded-md text-[11px] font-mono bg-stone-700/80 text-stone-300 border border-stone-600">
                ⌘K
              </kbd>
            </button>
            <div className="flex items-center gap-1.5 text-xs text-stone-400 hidden sm:flex">
              <span>Popular:</span>
              {['der Bahnhof', 'Akkusativ', 'Perfekt', 'weil'].map((t) => (
                <button
                  key={t}
                  onClick={onOpenSearch}
                  className="px-2 py-1 rounded-lg bg-stone-800/60 hover:bg-amber-600/30 text-stone-300 hover:text-amber-200 text-[11px] transition-colors"
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 2. Today's Recommended Practice Hero Banner */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl p-6 sm:p-8 border border-stone-200 dark:border-stone-800 shadow-xs relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-stone-100 dark:border-stone-800">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 text-xs font-bold uppercase tracking-wide">
                Today's Recommended Practice
              </span>
              <span className="text-xs text-stone-400 dark:text-stone-500 font-medium">
                • {plan.items.length} bite-sized activities (~12–15 min total)
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100">
              {plan.headline}
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 max-w-2xl">
              {plan.summary}
            </p>
          </div>

          {/* Start Today's Practice CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
            <button
              id="start-todays-practice-btn"
              onClick={onStartTodayPractice}
              className="min-h-[48px] px-6 py-3 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-md shadow-amber-600/20 transition-all active:scale-95"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>
                {completionPercent > 0 && completionPercent < 100
                  ? 'Continue Today’s Practice'
                  : completionPercent === 100
                  ? 'Restart Today’s Session'
                  : 'Start Today’s Practice'}
              </span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>

            <button
              id="refresh-daily-plan-btn"
              onClick={handleRefreshPlan}
              className="min-h-[48px] px-3.5 py-2.5 rounded-2xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-600 dark:text-stone-400 text-xs font-medium transition-colors flex items-center justify-center gap-1.5"
              title="Recalculate recommendations from latest history"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="sm:hidden lg:inline">Refresh Plan</span>
            </button>
          </div>
        </div>

        {/* Progress Bar for Today's Routine */}
        <div className="mt-5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-stone-700 dark:text-stone-300">
              Daily Practice Progress
            </span>
            <span className="font-bold text-amber-700 dark:text-amber-400">
              {plan.completedItemIds.length} of {plan.items.length} completed ({completionPercent}%)
            </span>
          </div>
          <div className="w-full h-2.5 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-600 rounded-full transition-all duration-500"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
        </div>

        {/* Recommended Activities Grid (Step-by-Step Breakdown) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 mt-6">
          {plan.items.map((item, idx) => {
            const isCompleted = plan.completedItemIds.includes(item.id);
            const isNext = nextItem?.id === item.id;

            return (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                  isCompleted
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                    : isNext
                    ? 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 shadow-xs'
                    : 'bg-stone-50/70 dark:bg-stone-800/40 border-stone-200/80 dark:border-stone-800'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                        item.priority === 'high'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                          : item.priority === 'medium'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                          : 'bg-stone-200 text-stone-700 dark:bg-stone-700 dark:text-stone-300'
                      }`}
                    >
                      Step {idx + 1} • {item.priority === 'high' ? 'Weak Point' : 'Practice'}
                    </span>
                    <span className="text-[11px] text-stone-400 font-medium flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {item.estimatedMinutes}m
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                      {item.germanTitle}
                    </p>
                  </div>

                  <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed bg-white/70 dark:bg-stone-900/60 p-2.5 rounded-xl border border-stone-100 dark:border-stone-800">
                    <span className="font-semibold text-stone-700 dark:text-stone-300">Why: </span>
                    {item.reason}
                  </p>
                </div>

                <div className="pt-2 flex items-center justify-between border-t border-stone-200/50 dark:border-stone-800/60">
                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" />
                      Completed
                    </span>
                  ) : (
                    <span className="text-xs text-stone-400 font-medium">
                      {isNext ? '👉 Recommended next' : 'Ready'}
                    </span>
                  )}

                  <button
                    id={`practice-item-btn-${item.id}`}
                    onClick={() => {
                      if (onStartSpecificPracticeItem) {
                        onStartSpecificPracticeItem(item);
                      } else {
                        onNavigateActivity(item.targetModule);
                      }
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-all active:scale-95 ${
                      isCompleted
                        ? 'bg-stone-200 hover:bg-stone-300 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300'
                        : 'bg-amber-600 hover:bg-amber-700 text-white shadow-2xs'
                    }`}
                  >
                    <span>{isCompleted ? 'Repeat' : 'Start'}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Structured German Curriculum Roadmap Overview */}
      <div id="dashboard-curriculum-overview-card" className="bg-gradient-to-r from-stone-900 via-indigo-950 to-stone-900 text-white rounded-3xl p-6 sm:p-7 shadow-xs border border-stone-800 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 border border-indigo-400/30">
                <Compass className="w-3.5 h-3.5 text-indigo-400" />
                <span>Curriculum Roadmap</span>
              </span>
              <span className="text-xs text-stone-300 font-medium">
                Level {currentLevel} • {curriculumProgress.masteredTopics}/{curriculumProgress.totalTopics} Topics Mastered
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold text-white">
              Structured {currentLevel} German Learning Path
            </h3>
            <p className="text-xs text-stone-300 max-w-2xl leading-relaxed">
              Sequenced from foundational topics to advanced competencies across Vocabulary, Grammar, Reading, Writing, Speaking, Listening, and Tests.
            </p>
          </div>

          <button
            id="open-curriculum-roadmap-btn"
            onClick={() => onNavigateActivity('curriculum')}
            className="px-5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition-all shrink-0 active:scale-95"
          >
            <span>Open Full Curriculum</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar & Status Badges */}
        <div className="space-y-2 pt-1 border-t border-stone-800/80">
          <div className="flex items-center justify-between text-xs">
            <span className="text-stone-300 font-medium">
              Curriculum Mastery: {curriculumProgress.completionPercentage}%
            </span>
            <span className="text-indigo-300 font-semibold">
              {curriculumProgress.masteredTopics} Mastered • {curriculumProgress.learningTopics} In Progress • {curriculumProgress.needsPracticeTopics} Needs Practice
            </span>
          </div>
          <div className="w-full bg-stone-800 h-2.5 rounded-full overflow-hidden">
            <div
              className="bg-indigo-400 h-full rounded-full transition-all duration-500"
              style={{ width: `${curriculumProgress.completionPercentage}%` }}
            />
          </div>
        </div>

        {/* 3 Quick Jump Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          {/* Currently Learning */}
          <div className="bg-stone-800/60 border border-stone-700/60 p-3 rounded-xl space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1">
              <Zap className="w-3 h-3" /> Currently Learning
            </span>
            <p className="text-xs font-bold text-white truncate">
              {curriculumProgress.currentlyLearningTopic?.germanTitle || 'None yet'}
            </p>
            <p className="text-[11px] text-stone-400 truncate">
              {curriculumProgress.currentlyLearningTopic?.title || 'Ready to start'}
            </p>
          </div>

          {/* Recommended Next */}
          <div
            onClick={() => {
              if (curriculumProgress.recommendedNextTopic) {
                onNavigateActivity(curriculumProgress.recommendedNextTopic.targetActivity, {
                  topicId: curriculumProgress.recommendedNextTopic.id,
                  level: currentLevel,
                });
              } else {
                onNavigateActivity('curriculum');
              }
            }}
            className="bg-indigo-900/40 border border-indigo-700/50 hover:bg-indigo-900/60 p-3 rounded-xl space-y-1 cursor-pointer transition-colors"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-300 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-indigo-400" /> Recommended Next
            </span>
            <p className="text-xs font-bold text-white truncate">
              {curriculumProgress.recommendedNextTopic?.germanTitle || 'Continue'}
            </p>
            <span className="text-[11px] text-indigo-300 flex items-center gap-1">
              <span>Click to start topic</span>
              <ArrowRight className="w-2.5 h-2.5" />
            </span>
          </div>

          {/* Needs Practice */}
          <div
            onClick={() => onNavigateActivity(curriculumProgress.needsPracticeTopics > 0 ? 'revision' : 'curriculum')}
            className="bg-stone-800/60 border border-stone-700/60 hover:bg-stone-800 p-3 rounded-xl space-y-1 cursor-pointer transition-colors"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1">
              <AlertCircle className="w-3 h-3" /> Needs Practice
            </span>
            <p className="text-xs font-bold text-white truncate">
              {curriculumProgress.needsPracticeTopics > 0
                ? `${curriculumProgress.needsPracticeTopics} topics with mistakes`
                : 'Zero active weak points!'}
            </p>
            <span className="text-[11px] text-stone-400 flex items-center gap-1">
              <span>{curriculumProgress.needsPracticeTopics > 0 ? 'Review weak points' : 'Curriculum all clear'}</span>
            </span>
          </div>
        </div>
      </div>

      {/* 3. Progress Overview Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
              Level Vocab
            </span>
            <BookOpen className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
            {vocabStats.mastered} <span className="text-sm font-normal text-stone-400">/ {vocabStats.total}</span>
          </div>
          <p className="text-[11px] text-stone-500 font-medium">
            {vocabStats.percent}% mastered for {currentLevel}
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
              Weak Points
            </span>
            <AlertCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black text-rose-600 dark:text-rose-400">
            {unmasteredMistakes.length}
          </div>
          <p className="text-[11px] text-stone-500 font-medium">
            {unmasteredMistakes.length > 0 ? 'Active mistakes to resolve' : 'All clear! Clean record'}
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
              Exercises
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-stone-900 dark:text-stone-100">
            {recentRecords.length > 0 ? recentRecords.length : '0'}
          </div>
          <p className="text-[11px] text-stone-500 font-medium">
            Unique topics practiced
          </p>
        </div>

        <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
              Today's Goal
            </span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-600 dark:text-amber-400">
            {completionPercent}%
          </div>
          <p className="text-[11px] text-stone-500 font-medium">
            {plan.completedItemIds.length}/{plan.items.length} tasks completed
          </p>
        </div>
      </div>

      {/* 4. Two-Column Row: Current Weak Areas vs. Recent Completed Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Weak Areas Based on Real Mistakes */}
        <div className="lg:col-span-7 bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                  Current Weak Areas &amp; Mistakes
                </h3>
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Automatically recorded from your actual errors across all exercises
              </p>
            </div>

            <button
              id="open-full-revision-hub-btn"
              onClick={() => onNavigateActivity('revision')}
              className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1"
            >
              <span>Revision Hub</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {unmasteredMistakes.length > 0 ? (
            <div className="space-y-3">
              {unmasteredMistakes.slice(0, 3).map((mistake) => (
                <div
                  key={mistake.id}
                  className="p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-rose-200 dark:bg-rose-900 text-rose-800 dark:text-rose-200">
                        {mistake.activityType}
                      </span>
                      <span className="text-xs font-bold text-stone-900 dark:text-stone-100">
                        {mistake.concept}
                      </span>
                    </div>
                    <div className="text-xs text-stone-600 dark:text-stone-400 flex flex-wrap items-center gap-2">
                      <span className="line-through text-rose-600 dark:text-rose-400">
                        {mistake.userMistake}
                      </span>
                      <span>→</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {mistake.correction}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 italic">
                      {mistake.explanationEnglish}
                    </p>
                  </div>

                  <button
                    id={`practice-weak-point-${mistake.id}`}
                    onClick={() => onNavigateActivity('revision')}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 shadow-2xs active:scale-95"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Practice New Version</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                No active weak points recorded!
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 max-w-sm mx-auto">
                Whenever you get an exercise wrong in any module, the AI will record it here and formulate fresh practice sets.
              </p>
            </div>
          )}
        </div>

        {/* Right Column: Recently Completed Activities */}
        <div className="lg:col-span-5 bg-white dark:bg-stone-900 rounded-3xl p-6 border border-stone-200 dark:border-stone-800 shadow-xs space-y-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
              Recently Completed Activities
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Your latest exercises and mastery status
            </p>
          </div>

          {recentRecords.length > 0 ? (
            <div className="space-y-2.5">
              {recentRecords.map((rec) => (
                <div
                  key={rec.id}
                  className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                      {rec.skillOrConcept}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] uppercase font-bold text-stone-400">
                        {rec.activityType}
                      </span>
                      <span className="text-[10px] text-stone-400">• Sublevel {rec.difficultySublevel}</span>
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      rec.masteryStatus === 'mastered'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    {rec.masteryStatus === 'mastered' ? 'Mastered' : 'In Progress'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-stone-400 space-y-1">
              <Layers className="w-8 h-8 mx-auto opacity-50" />
              <p className="text-xs">No recent exercises logged yet.</p>
              <p className="text-[11px] text-stone-400">Start an activity below to begin tracking!</p>
            </div>
          )}

          {/* AI Next Step Advice */}
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs text-amber-900 dark:text-amber-200 space-y-0.5">
              <span className="font-bold block">AI Recommendation:</span>
              <span>
                {unmasteredMistakes.length > 0
                  ? `Focus on reviewing your ${unmasteredMistakes[0].concept} error first before taking on advanced new topics.`
                  : `Your fundamentals are solid! Try a voice conversation with Lukas or a practical writing task next.`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Educational Milestones & Long-Term Achievements */}
      <MilestonesSection onNavigateActivity={onNavigateActivity} />

      {/* 6. Quick-Access Hub for Main Learning Sections */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
              Explore All Learning Sections
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Jump directly to any module independently anytime
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              id: 'curriculum',
              title: 'Lehrplan',
              subtitle: 'Structured Curriculum',
              icon: Compass,
              color: 'text-indigo-600 dark:text-indigo-400',
              bg: 'hover:border-indigo-400',
            },
            {
              id: 'vocabulary',
              title: 'Wortschatz',
              subtitle: 'Vocabulary Flashcards',
              icon: BookOpen,
              color: 'text-emerald-600 dark:text-emerald-400',
              bg: 'hover:border-emerald-400',
            },
            {
              id: 'grammar',
              title: 'Grammatik',
              subtitle: 'Rules & Challenges',
              icon: Sliders,
              color: 'text-blue-600 dark:text-blue-400',
              bg: 'hover:border-blue-400',
            },
            {
              id: 'reading',
              title: 'Lesen',
              subtitle: 'Passages & Glossaries',
              icon: FileText,
              color: 'text-violet-600 dark:text-violet-400',
              bg: 'hover:border-violet-400',
            },
            {
              id: 'writing',
              title: 'Schreiben',
              subtitle: 'Tasks & AI Feedback',
              icon: PenTool,
              color: 'text-rose-600 dark:text-rose-400',
              bg: 'hover:border-rose-400',
            },
            {
              id: 'listening',
              title: 'Hören',
              subtitle: 'Listening Audio & Quiz',
              icon: Headphones,
              color: 'text-teal-600 dark:text-teal-400',
              bg: 'hover:border-teal-400',
            },
            {
              id: 'dialogue',
              title: 'Sprechen',
              subtitle: 'Conversation with Lukas',
              icon: MessageSquare,
              color: 'text-amber-600 dark:text-amber-400',
              bg: 'hover:border-amber-400',
            },
            {
              id: 'test',
              title: 'Tests',
              subtitle: 'Diagnostic Evaluations',
              icon: Award,
              color: 'text-rose-600 dark:text-rose-400',
              bg: 'hover:border-rose-400',
            },
          ].map((sec) => {
            const Icon = sec.icon;
            return (
              <button
                key={sec.id}
                id={`quick-access-btn-${sec.id}`}
                onClick={() => onNavigateActivity(sec.id)}
                className={`p-4 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-left transition-all active:scale-95 flex flex-col justify-between gap-3 shadow-2xs ${sec.bg}`}
              >
                <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800 w-fit">
                  <Icon className={`w-5 h-5 ${sec.color}`} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                    {sec.title}
                  </h4>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-1">
                    {sec.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
