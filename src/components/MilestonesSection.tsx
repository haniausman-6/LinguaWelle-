import React, { useState, useEffect } from 'react';
import {
  Award,
  Compass,
  BookOpen,
  PenTool,
  MessageSquare,
  FileText,
  Flame,
  Target,
  CheckCircle2,
  Clock,
  ArrowRight,
  Sparkles,
  Filter,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { AchievementMilestone, MilestoneCategory, UserLearningStats } from '../types.ts';
import { achievementService } from '../services/achievementService.ts';

interface MilestonesSectionProps {
  onNavigateActivity?: (activity: string, params?: any) => void;
}

export const MilestonesSection: React.FC<MilestonesSectionProps> = ({ onNavigateActivity }) => {
  const [milestones, setMilestones] = useState<AchievementMilestone[]>(() =>
    achievementService.getMilestones()
  );
  const [stats, setStats] = useState<UserLearningStats>(() => achievementService.getUserStats());
  const [categoryFilter, setCategoryFilter] = useState<MilestoneCategory | 'all' | 'unlocked' | 'in_progress'>('all');

  const refresh = () => {
    setMilestones(achievementService.getMilestones());
    setStats(achievementService.getUserStats());
  };

  useEffect(() => {
    refresh();
    const unsub = achievementService.subscribe(refresh);
    return unsub;
  }, []);

  const getMilestoneIcon = (iconName: string) => {
    switch (iconName) {
      case 'compass':
        return <Compass className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />;
      case 'book':
        return <BookOpen className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />;
      case 'pen':
        return <PenTool className="w-5 h-5 text-rose-600 dark:text-rose-400" />;
      case 'message':
        return <MessageSquare className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
      case 'file-text':
        return <FileText className="w-5 h-5 text-violet-600 dark:text-violet-400" />;
      case 'flame':
        return <Flame className="w-5 h-5 text-amber-500" />;
      case 'target':
        return <Target className="w-5 h-5 text-blue-600 dark:text-blue-400" />;
      default:
        return <Award className="w-5 h-5 text-amber-600 dark:text-amber-400" />;
    }
  };

  const getActionTarget = (milestoneId: string): { activity: string; label: string } | null => {
    switch (milestoneId) {
      case 'complete_a1':
      case 'complete_a2':
      case 'complete_b1':
      case 'complete_b2':
        return { activity: 'curriculum', label: 'Open Curriculum' };
      case 'master_100_vocab':
        return { activity: 'vocabulary', label: 'Practice Vocabulary' };
      case 'complete_100_exercises':
        return { activity: 'exercises', label: 'Do Exercises' };
      case 'first_writing_task':
        return { activity: 'writing', label: 'Write Text' };
      case 'first_speaking_session':
        return { activity: 'dialogue', label: 'Speak with Lukas' };
      case 'reading_milestone':
        return { activity: 'reading', label: 'Read Passage' };
      case 'learning_streak':
        return { activity: 'exercises', label: 'Daily Practice' };
      default:
        return null;
    }
  };

  const filteredMilestones = milestones.filter((m) => {
    if (categoryFilter === 'unlocked') return m.isUnlocked;
    if (categoryFilter === 'in_progress') return !m.isUnlocked;
    if (categoryFilter !== 'all') return m.category === categoryFilter;
    return true;
  });

  const completionPercent =
    milestones.length > 0 ? Math.round((stats.unlockedMilestonesCount / milestones.length) * 100) : 0;

  return (
    <div id="milestones-progress-section" className="bg-white dark:bg-stone-900 rounded-3xl p-6 sm:p-7 border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
      {/* Section Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-stone-100 dark:border-stone-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 border border-amber-300 dark:border-amber-700">
              <Award className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
              <span>Lernmeilensteine &amp; Kompetenzen</span>
            </span>
            <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">
              • Authentic activity-based progression
            </span>
          </div>
          <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            Educational Milestones &amp; Long-Term Achievements
          </h3>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 max-w-2xl leading-relaxed">
            Meaningful language-learning milestones awarded strictly from verified exercises, mastered vocabulary, written submissions, and spoken dialogues. No artificial badges or game-like leaderboards.
          </p>
        </div>

        {/* Global Streak & Unlocked Pill */}
        <div className="flex items-center gap-2.5 self-start md:self-auto shrink-0">
          <div className="px-3.5 py-2 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <div className="text-left leading-tight">
              <span className="text-[10px] uppercase font-bold text-amber-800 dark:text-amber-300 block">
                Practice Streak
              </span>
              <span className="text-xs font-black text-amber-950 dark:text-amber-100">
                {stats.currentStreakDays} {stats.currentStreakDays === 1 ? 'Day' : 'Days'}
              </span>
            </div>
          </div>

          <div className="px-3.5 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <div className="text-left leading-tight">
              <span className="text-[10px] uppercase font-bold text-emerald-800 dark:text-emerald-300 block">
                Milestones Reached
              </span>
              <span className="text-xs font-black text-emerald-950 dark:text-emerald-100">
                {stats.unlockedMilestonesCount} / {stats.totalMilestonesCount} ({completionPercent}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Bar for Total Milestones */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-stone-700 dark:text-stone-300">
            Overall Milestone Progression
          </span>
          <span className="font-bold text-amber-800 dark:text-amber-300">
            {stats.unlockedMilestonesCount} of {stats.totalMilestonesCount} completed ({completionPercent}%)
          </span>
        </div>
        <div className="w-full bg-stone-100 dark:bg-stone-800 h-2.5 rounded-full overflow-hidden">
          <div
            className="bg-amber-600 dark:bg-amber-500 h-full rounded-full transition-all duration-500"
            style={{ width: `${completionPercent}%` }}
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs pt-1">
        <span className="text-stone-400 font-bold mr-1 flex items-center gap-1">
          <Filter className="w-3.5 h-3.5" /> Filter:
        </span>
        {[
          { key: 'all', label: 'All Milestones (10)' },
          { key: 'cefr-level', label: 'CEFR Levels (A1–B2)' },
          { key: 'core-skills', label: 'Core Skills' },
          { key: 'practice-volume', label: 'Exercise Volume' },
          { key: 'consistency', label: 'Consistency' },
          { key: 'unlocked', label: `Unlocked (${stats.unlockedMilestonesCount})` },
          {
            key: 'in_progress',
            label: `In Progress (${stats.totalMilestonesCount - stats.unlockedMilestonesCount})`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setCategoryFilter(tab.key as any)}
            className={`px-3 py-1.5 rounded-xl font-semibold transition-all ${
              categoryFilter === tab.key
                ? 'bg-amber-700 text-white shadow-2xs'
                : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-750'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Milestone Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
        {filteredMilestones.map((m) => {
          const action = getActionTarget(m.id);
          const percent =
            m.targetProgress > 0
              ? Math.min(100, Math.round((m.currentProgress / m.targetProgress) * 100))
              : 0;

          return (
            <div
              key={m.id}
              className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                m.isUnlocked
                  ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 shadow-2xs'
                  : 'bg-stone-50/70 dark:bg-stone-800/40 border-stone-200 dark:border-stone-800'
              }`}
            >
              <div className="space-y-2.5">
                {/* Header: Icon, Titles & Status */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`p-2.5 rounded-xl shrink-0 ${
                        m.isUnlocked
                          ? 'bg-emerald-100 dark:bg-emerald-900/60'
                          : 'bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700'
                      }`}
                    >
                      {getMilestoneIcon(m.iconName)}
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 leading-snug">
                        {m.title}
                      </h4>
                      <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                        {m.germanTitle}
                      </p>
                    </div>
                  </div>

                  {m.isUnlocked ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 flex items-center gap-1 shrink-0">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>Unlocked</span>
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300 shrink-0">
                      {percent}%
                    </span>
                  )}
                </div>

                {/* Description */}
                <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                  {m.description}
                </p>

                {/* Pedagogical Competency Note */}
                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-stone-850/80 border border-stone-100 dark:border-stone-750 text-[11px] text-stone-600 dark:text-stone-300 space-y-0.5">
                  <span className="font-bold text-stone-800 dark:text-stone-200 block">
                    Pedagogical Competency:
                  </span>
                  <p className="leading-snug">{m.competencyNote}</p>
                </div>
              </div>

              {/* Footer: Progress Meter and Direct Navigation Action */}
              <div className="pt-2 border-t border-stone-200/60 dark:border-stone-800/80 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                    Progress: {m.currentProgress} / {m.targetProgress} {m.progressUnit}
                  </span>
                  {m.isUnlocked && m.unlockedAt && (
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                      Achieved {new Date(m.unlockedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>

                <div className="w-full bg-stone-200 dark:bg-stone-700 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      m.isUnlocked
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-amber-600 dark:bg-amber-500'
                    }`}
                    style={{ width: `${percent}%` }}
                  />
                </div>

                {!m.isUnlocked && action && onNavigateActivity && (
                  <div className="pt-1 flex justify-end">
                    <button
                      onClick={() => onNavigateActivity(action.activity)}
                      className="px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-semibold flex items-center gap-1 transition-colors active:scale-95"
                    >
                      <span>{action.label}</span>
                      <ArrowRight className="w-3 h-3 text-stone-500" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
