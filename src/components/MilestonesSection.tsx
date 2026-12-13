import React, { useEffect, useState } from 'react';
import { ArrowRight, Award, BookOpen, CheckCircle2, Compass, FileText, Flame, MessageSquare, PenTool, Target } from 'lucide-react';
import type { AchievementMilestone, MilestoneCategory } from '../types.ts';
import { achievementService } from '../services/achievementService.ts';

interface MilestonesSectionProps {
  onNavigateActivity?: (activity: string, params?: any) => void;
}

const actions: Record<string, { activity: string; label: string }> = {
  complete_a1: { activity: 'curriculum', label: 'Open learning path' },
  complete_a2: { activity: 'curriculum', label: 'Open learning path' },
  complete_b1: { activity: 'curriculum', label: 'Open learning path' },
  complete_b2: { activity: 'curriculum', label: 'Open learning path' },
  master_100_vocab: { activity: 'vocabulary', label: 'Practise vocabulary' },
  complete_100_exercises: { activity: 'exercises', label: 'Try an exercise' },
  first_writing_task: { activity: 'writing', label: 'Open writing notebook' },
  first_speaking_session: { activity: 'dialogue', label: 'Start a conversation' },
  reading_milestone: { activity: 'reading', label: 'Read a passage' },
  learning_streak: { activity: 'daily-adaptive', label: 'Practise today' },
};
const icons: Record<string, typeof Award> = {
  compass: Compass, book: BookOpen, pen: PenTool, message: MessageSquare,
  'file-text': FileText, flame: Flame, target: Target,
};

export const MilestonesSection: React.FC<MilestonesSectionProps> = ({ onNavigateActivity }) => {
  const [milestones, setMilestones] = useState<AchievementMilestone[]>(() => achievementService.getMilestones());
  const [categoryFilter, setCategoryFilter] = useState<MilestoneCategory | 'all' | 'unlocked' | 'in_progress'>('all');
  useEffect(() => {
    const refresh = () => setMilestones(achievementService.getMilestones());
    refresh();
    return achievementService.subscribe(refresh);
  }, []);

  const unlocked = milestones.filter(m => m.isUnlocked).length;
  const filteredMilestones = milestones.filter(m => categoryFilter === 'all' ||
    (categoryFilter === 'unlocked' ? m.isUnlocked : categoryFilter === 'in_progress' ? !m.isUnlocked : m.category === categoryFilter));

  return (
    <div id="milestones-progress-section" className="space-y-5 p-3 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><h3 className="text-base font-semibold">Small wins worth celebrating</h3><p className="mt-1.5 max-w-xl text-xs leading-relaxed text-[#76627F]">Milestones follow the learning you save on this device, across all levels. {unlocked} of {milestones.length} unlocked.</p></div><label className="flex items-center gap-2 text-xs font-medium text-[#76627F]">Show<select className="lw-input min-h-11 max-w-full bg-white px-3 text-xs" value={categoryFilter} onChange={event => setCategoryFilter(event.target.value as typeof categoryFilter)}><option value="all">All milestones</option><option value="unlocked">Unlocked</option><option value="in_progress">Still growing</option><option value="cefr-level">Learning levels</option><option value="core-skills">Language skills</option><option value="practice-volume">Practice habits</option><option value="consistency">Consistency</option></select></label></div>
      <div className="grid gap-3 sm:grid-cols-2">
        {filteredMilestones.map(milestone => {
          const Icon = icons[milestone.iconName] || Award;
          const action = actions[milestone.id];
          const percent = milestone.targetProgress > 0 ? Math.min(100, Math.round(milestone.currentProgress / milestone.targetProgress * 100)) : 0;
          return <article key={milestone.id} className={`flex min-w-0 flex-col rounded-2xl border p-4 ${milestone.isUnlocked ? 'border-[#C8E2D7] bg-[#F3FAF6]' : 'border-[#E6DCEE] bg-[#FBF8FD]'}`}>
            <div className="flex items-start gap-3"><span className={`shrink-0 rounded-xl p-2.5 ${milestone.isUnlocked ? 'bg-[#DDF1E7] text-[#527C69]' : 'bg-[#E9DDF8] text-[#8D70A2]'}`}><Icon size={19} strokeWidth={1.7} /></span><div className="min-w-0 flex-1"><h4 className="text-sm font-semibold leading-snug">{milestone.title}</h4><p className="mt-1 text-[11px] text-[#76627F]">{milestone.germanTitle}</p></div>{milestone.isUnlocked && <CheckCircle2 aria-label="Unlocked" size={18} className="shrink-0 text-[#5B8C72]" />}</div>
            <p className="mt-3 text-xs leading-relaxed text-[#76627F]">{milestone.description}</p>
            <div className="mt-auto pt-4"><div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#76627F]"><span>{milestone.currentProgress} / {milestone.targetProgress} {milestone.progressUnit}</span><span>{milestone.isUnlocked ? 'Unlocked' : `${percent}%`}</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#EAE2F0]" role="progressbar" aria-label={milestone.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><div className={`h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${milestone.isUnlocked ? 'bg-[#9BC8B4]' : 'bg-[#B8A0D2]'}`} style={{ width: `${percent}%` }} /></div>
            {milestone.isUnlocked && milestone.unlockedAt && <p className="mt-2 text-[11px] text-[#527C69]">Reached {new Date(milestone.unlockedAt).toLocaleDateString()}</p>}
            {!milestone.isUnlocked && action && onNavigateActivity && <button className="mt-2 flex min-h-11 items-center gap-1.5 text-xs font-semibold text-[#805A94]" onClick={() => onNavigateActivity(action.activity, milestone.id.startsWith('complete_') ? { level: milestone.id.slice(-2).toUpperCase() } : undefined)}>{action.label} <ArrowRight size={13} /></button>}
            {milestone.competencyNote && <details className="mt-2 text-[11px] text-[#76627F]"><summary className="flex min-h-9 cursor-pointer items-center underline decoration-[#CDBAD9] underline-offset-4">What this milestone means</summary><p className="mt-1 leading-relaxed">{milestone.competencyNote}</p></details>}
            </div>
          </article>;
        })}
      </div>
      {filteredMilestones.length === 0 && <div className="rounded-2xl border border-dashed border-[#DDD0E8] p-6 text-center"><p className="text-sm font-semibold">Your first milestone is ahead of you.</p><p className="mt-1.5 text-xs text-[#76627F]">Keep practising a little at a time. Every activity helps.</p><button className="mt-3 min-h-11 text-sm font-semibold text-[#805A94]" onClick={() => setCategoryFilter('all')}>Explore all milestones</button></div>}
    </div>
  );
};
