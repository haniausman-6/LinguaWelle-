import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Award, BookOpen, CalendarDays, CheckCircle2, ChevronDown, Clock3, Flower2, Layers3, Sparkles, Sprout, TrendingUp } from 'lucide-react';
import type { CEFRLevel } from '../types.ts';
import { getDailySummary } from '../services/dailyAdaptiveService.ts';
import { activityForRecord, activityLabels, formatStudyDate, getLearningSnapshot, localDayKey, subscribeLearningProgress } from '../services/learningProgressService.ts';
import { MilestonesSection } from './MilestonesSection.tsx';

interface ProgressViewProps {
  currentLevel: CEFRLevel;
  onNavigateActivity: (activity: string, params?: any) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({ currentLevel, onNavigateActivity }) => {
  const [snapshot, setSnapshot] = useState(() => getLearningSnapshot(currentLevel));
  const [period, setPeriod] = useState<1 | 7 | 30>(7);
  const [testSource, setTestSource] = useState<'daily' | 'level'>('daily');

  useEffect(() => {
    const refresh = () => setSnapshot(getLearningSnapshot(currentLevel));
    refresh();
    return subscribeLearningProgress(refresh);
  }, [currentLevel]);

  const chartDays = useMemo(() => Array.from({ length: period }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (period - 1 - index));
    const key = localDayKey(date);
    const sessions = testSource === 'daily'
      ? snapshot.completedTests.map(session => ({ date: session.finishedAt || session.createdAt || `${session.date}T12:00:00`, score: getDailySummary(session).overall }))
      : snapshot.levelTests.map(session => ({ date: session.completedAt, score: session.percentage }));
    const datedSessions = sessions.filter(session => {
      const date = new Date(session.date);
      return !Number.isNaN(date.getTime()) && localDayKey(date) === key;
    });
    const scores = datedSessions.map(s => s.score).filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
    return { key, date, count: datedSessions.length, score: scores.length ? Math.round(scores.reduce((n, score) => n + score, 0) / scores.length) : null };
  }), [period, snapshot, testSource]);
  const periodTests = chartDays.reduce((n, d) => n + d.count, 0);
  const chartScores = chartDays.filter(day => day.score !== null);
  const weakTopics = snapshot.mistakes.filter((mistake, index, all) => all.findIndex(m => m.concept.toLowerCase() === mistake.concept.toLowerCase()) === index).slice(0, 4);
  const scoredSkills = snapshot.skillStats.filter(skill => skill.score !== null && skill.count >= 3).sort((a, b) => (b.score || 0) - (a.score || 0));
  const strongest = scoredSkills[0];
  const latestTests = [
    ...snapshot.history.map(session => ({ id: session.id, date: session.finishedAt || session.createdAt || session.date, title: session.extra ? 'Topic practice' : 'Daily practice', finished: !!session.finished, pendingWriting: getDailySummary(session).pendingWriting, score: getDailySummary(session).overall })),
    ...snapshot.levelTests.map(session => ({ id: session.id, date: session.completedAt, title: `${currentLevel} practice test`, finished: true, pendingWriting: false, score: session.percentage })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 8);
  const hasActivity = snapshot.attempts > 0 || snapshot.studiedCards.length > 0 || snapshot.history.length > 0 || snapshot.levelTests.length > 0;

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-6 px-4 py-6 sm:space-y-7 sm:px-7 sm:py-8 lg:px-10">
      <header className="flex items-start justify-between gap-4">
        <div><p className="lw-eyebrow mb-2 text-[#8C739A]">Your learning journal · {currentLevel}</p><h1 className="lw-section-title text-3xl sm:text-4xl">Look how far you’re growing.</h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#76627F]">Your practice, progress, and next steps, all in one place. Every small effort counts.</p></div>
        <span className="hidden rounded-2xl bg-[#E9DDF8] p-4 text-[#9274A4] sm:block" aria-hidden="true"><Flower2 size={30} strokeWidth={1.2} /></span>
      </header>

      {!hasActivity && <section className="lw-panel flex flex-col items-start gap-4 border-[#E4D3ED] bg-[#F7F1FC] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"><div className="flex items-start gap-3"><Sprout className="mt-1 shrink-0 text-[#9274A4]" size={24} /><div><h2 className="font-semibold">Your learning journey starts here. ♡</h2><p className="mt-1 text-sm leading-relaxed text-[#76627F]">Complete your first activity to see your strengths and what to practise next.</p></div></div><button className="lw-button min-h-11 shrink-0" onClick={() => onNavigateActivity('curriculum')}>Start Learning <ArrowRight size={16} /></button></section>}

      <section aria-label="Learning summary" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { icon: BookOpen, value: snapshot.curriculum.masteredTopics, label: 'Path topics mastered', detail: `${snapshot.curriculum.totalTopics} topics in your ${currentLevel} path`, color: '#E9DDF8', ink: '#72598A' },
          { icon: Layers3, value: snapshot.masteredWords, label: 'Words remembered', detail: `${snapshot.studiedCards.length} words studied`, color: '#DDF1E7', ink: '#416C5C' },
          { icon: CheckCircle2, value: snapshot.completedTests.length + snapshot.levelTests.length, label: 'Tests finished', detail: 'See your saved scores below', color: '#DCEBFA', ink: '#436C91' },
          { icon: Sparkles, value: snapshot.achievements.currentStreakDays, label: 'Day study streak', detail: 'Across all your learning levels', color: '#F8DDE8', ink: '#935A73' },
        ].map(stat => {
          const Icon = stat.icon;
          return <div key={stat.label} className="lw-panel min-w-0 p-4 sm:p-5"><span className="mb-3 inline-flex rounded-xl p-2.5" style={{ backgroundColor: stat.color, color: stat.ink }}><Icon size={19} strokeWidth={1.7} /></span><p className="text-3xl font-semibold text-[#45414A]">{stat.value}</p><p className="mt-1.5 text-xs font-semibold sm:text-sm">{stat.label}</p><p className="mt-1 text-[11px] leading-relaxed text-[#76627F] sm:text-xs">{stat.detail}</p></div>;
        })}
      </section>

      <section className="lw-panel space-y-5 p-5 sm:p-6" aria-labelledby="skill-progress-heading">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 id="skill-progress-heading" className="lw-section-title text-2xl">Your skills, at a glance</h2><p className="mt-1.5 text-xs leading-relaxed text-[#76627F]">Recorded practice at {currentLevel}. Scores describe your activities, not a proficiency certificate.</p></div><span className="lw-chip bg-[#F3EDF8] text-[#72598A]">All-time practice</span></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {snapshot.skillStats.map(skill => <button key={skill.id} className="rounded-2xl border border-[#EDE4F0] bg-[#FFFCFD] p-4 text-left transition-colors hover:bg-[#F8F3FC]" onClick={() => onNavigateActivity(skill.activity)}>
            <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">{skill.title}</h3><ArrowRight size={14} className="text-[#A18EAD]" /></div>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="text-xl font-semibold text-[#695674]">{skill.score !== null ? skill.id === 'writing' ? `${skill.score / 10}/10` : `${skill.score}%` : skill.pendingCount ? 'Feedback pending' : skill.count ? 'Practised' : 'Not yet started'}</span><span className="text-[11px] text-[#76627F]">{skill.pendingCount ? `${skill.count ? `${skill.count} ${skill.unit} · ` : ''}${skill.pendingCount} saved ${skill.pendingCount === 1 ? 'draft' : 'drafts'}` : skill.count ? `${skill.count} ${skill.unit}` : 'Start when you’re ready'}</span></div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EEE8F2]" role={skill.score === null ? undefined : 'progressbar'} aria-label={`${skill.title}: ${skill.caption}`} aria-valuemin={skill.score === null ? undefined : 0} aria-valuemax={skill.score === null ? undefined : 100} aria-valuenow={skill.score ?? undefined}><div className="h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${skill.score || 0}%`, backgroundColor: skill.color }} /></div>
            <p className="mt-2 text-[11px] leading-relaxed text-[#76627F]">{skill.pendingCount ? skill.score === null ? 'Your writing is saved in Daily Practice. Open it to return for feedback.' : 'Pending drafts are excluded from this score. Open Daily Practice to return for feedback.' : skill.count ? skill.id === 'speaking' ? 'Conversation practice saved. Fluency is not scored.' : skill.id === 'writing' && skill.score === null ? 'Feedback is saved; no comparable rubric score yet.' : skill.caption : 'No assessment yet — this is not a zero score.'}</p>
          </button>)}
        </div>
      </section>

      <section aria-labelledby="test-trend-heading" className="lw-panel space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 id="test-trend-heading" className="lw-section-title text-2xl">A little better, day by day</h2><p className="mt-1.5 text-xs text-[#76627F]">{testSource === 'daily' ? 'Daily Adaptive Practice' : `${currentLevel} practice test`} scores · {periodTests} {periodTests === 1 ? 'test' : 'tests'} finished in this period</p></div><div className="flex rounded-xl bg-[#F3EDF8] p-1" role="group" aria-label="Progress period">{([{ value: 1, label: 'Today' }, { value: 7, label: '7 days' }, { value: 30, label: '30 days' }] as const).map(option => <button key={option.value} onClick={() => setPeriod(option.value)} aria-pressed={period === option.value} className={`min-h-10 rounded-lg px-3 text-xs font-semibold ${period === option.value ? 'bg-white text-[#72598A] shadow-sm' : 'text-[#76627F]'}`}>{option.label}</button>)}</div></div>
        <label className="flex flex-wrap items-center gap-2 text-xs text-[#76627F]">Test type<select className="lw-input min-h-11 bg-white px-3 text-xs" value={testSource} onChange={event => setTestSource(event.target.value as 'daily' | 'level')}><option value="daily">Daily Adaptive Practice</option><option value="level">{currentLevel} Practice Tests</option></select></label>
        {chartScores.length ? <div><div className="flex gap-3"><div className="flex h-36 flex-col justify-between pb-2 text-[10px] text-[#8C7D96]"><span>100%</span><span>50%</span><span>0%</span></div><ol className="flex h-36 flex-1 items-end gap-1.5 border-b border-[#DED3E5] bg-[linear-gradient(to_top,transparent_49.5%,#F1EAF5_50%,transparent_50.5%)]" aria-label="Average daily test scores">{chartDays.map(day => <li key={day.key} className="flex h-full min-w-0 flex-1 items-end justify-center" title={`${formatStudyDate(day.key)}: ${day.score === null ? 'No scored test' : `${day.score}% from ${day.count} tests`}`}><div className="w-full max-w-12 rounded-t-lg bg-gradient-to-t from-[#BDA3CE] to-[#E2D3F1] transition-[height] duration-500 motion-reduce:transition-none" style={{ height: day.score === null ? '3px' : `${Math.max(2, day.score)}%`, opacity: day.score === null ? 0.4 : 1 }} role="img" aria-label={`${formatStudyDate(day.key)}: ${day.score === null ? 'No scored test' : `${day.score}%`}`} /></li>)}</ol></div><div className="mt-2 flex justify-between pl-10 text-[11px] text-[#76627F]"><span>{formatStudyDate(chartDays[0].key)}</span><span>{period > 1 ? formatStudyDate(chartDays[chartDays.length - 1].key) : 'Today'}</span></div><p className="mt-4 text-xs text-[#76627F]">{testSource === 'daily' ? 'Each bar averages the scored sections of finished tests that day. Writing awaiting feedback is excluded.' : 'Each bar shows the average answer accuracy of completed level tests that day.'}</p></div> : <div className="rounded-2xl border border-dashed border-[#DDD0E8] bg-[#FCFAFD] px-5 py-8 text-center"><TrendingUp size={27} className="mx-auto mb-3 text-[#AA91BC]" strokeWidth={1.5} /><p className="text-sm font-semibold">Your progress will bloom here.</p><p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-[#76627F]">Finish a {testSource === 'daily' ? 'daily practice' : 'level'} test to start this score history. Your existing lesson and vocabulary progress is shown above.</p><button className="lw-button-secondary mt-4 min-h-11" onClick={() => onNavigateActivity(testSource === 'daily' ? 'daily-adaptive' : 'test')}>Open {testSource === 'daily' ? 'daily practice' : 'practice tests'} <ArrowRight size={15} /></button></div>}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="lw-panel p-5 sm:p-6" aria-labelledby="next-steps-heading"><div className="flex items-center gap-2"><Sprout size={20} className="text-[#749F8D]" /><h2 id="next-steps-heading" className="lw-section-title text-2xl">Room to grow</h2></div><p className="mt-2 text-xs leading-relaxed text-[#76627F]">A few focused minutes can make these topics feel easier.</p>{weakTopics.length ? <ul className="mt-4 space-y-2">{weakTopics.map(mistake => <li key={mistake.id}><button className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl bg-[#F9F2F6] px-3 py-3 text-left text-sm" onClick={() => onNavigateActivity('revision', { mistakeId: mistake.id })}><span className="min-w-0 break-words">{mistake.concept}</span><ArrowRight size={15} className="shrink-0 text-[#A77791]" /></button></li>)}</ul> : <div className="mt-5 rounded-2xl bg-[#F0F8F4] p-4"><p className="text-sm font-semibold text-[#416C5C]">{hasActivity ? 'No open mistakes to revise.' : 'Your next steps will appear as you practise.'}</p><p className="mt-1 text-xs leading-relaxed text-[#647B70]">{hasActivity ? 'Keep exploring fresh questions. We’ll collect useful revision here when you need it.' : 'Try an activity, then come back for a more personal recommendation.'}</p></div>}{strongest && <p className="mt-4 text-xs leading-relaxed text-[#76627F]"><span className="font-semibold text-[#72598A]">A growing strength: {strongest.title}.</span> Your recorded {strongest.caption.toLowerCase()} is {strongest.score}%, across {strongest.count} {strongest.unit}.</p>}</section>
        <section className="lw-panel p-5 sm:p-6" aria-labelledby="recent-heading"><div className="flex items-center gap-2"><Clock3 size={19} className="text-[#9A7CAE]" /><h2 id="recent-heading" className="lw-section-title text-2xl">Your recent pages</h2></div><p className="mt-2 text-xs text-[#76627F]">Return to something you’ve been working on.</p>{snapshot.recent.length ? <ul className="mt-3 divide-y divide-[#EEE5F2]">{snapshot.recent.map(record => {
          const activity = activityForRecord(record);
          return <li key={record.id}><button className="flex min-h-16 w-full items-center justify-between gap-3 py-3 text-left" onClick={() => onNavigateActivity(activity.activity, { level: activity.level, topicId: activity.topicId })}><span className="min-w-0"><span className="block truncate text-sm font-semibold">{record.skillOrConcept}</span><span className="mt-1 block text-[11px] text-[#76627F]">{activityLabels[activity.activity]} · {formatStudyDate(record.lastAttemptedAt)}</span></span><ChevronDown size={16} className="-rotate-90 shrink-0 text-[#A18CAD]" /></button></li>;
        })}</ul> : <div className="mt-5 rounded-2xl bg-[#F6F1FA] p-4"><p className="text-sm">A fresh page, ready for you.</p><p className="mt-1 text-xs leading-relaxed text-[#76627F]">The topics you practise will appear here.</p><button className="mt-3 flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[#805A94]" onClick={() => onNavigateActivity('curriculum')}>Explore the learning path <ArrowRight size={14} /></button></div>}</section>
      </div>

      <section className="lw-panel p-5 sm:p-6" aria-labelledby="test-history-heading"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="test-history-heading" className="lw-section-title text-2xl">Your practice history</h2><p className="mt-1.5 text-xs text-[#76627F]">Recent daily and level tests at {currentLevel}. Your scores stay saved as you continue learning.</p></div><button className="lw-button-secondary min-h-11" onClick={() => onNavigateActivity('daily-adaptive')}>Open practice journal <ArrowRight size={14} /></button></div>{latestTests.length ? <ul className="mt-4 divide-y divide-[#EEE5F2]">{latestTests.map(session => {
        return <li className="flex flex-wrap items-center justify-between gap-3 py-4" key={session.id}><div className="flex min-w-0 items-center gap-3"><span className="rounded-xl bg-[#F0E8F8] p-2.5 text-[#9274A4]"><CalendarDays size={17} /></span><div><p className="text-sm font-semibold">{session.title} · {formatStudyDate(session.date)}</p><p className="mt-1 text-xs text-[#76627F]">{session.finished ? 'Finished' : 'Saved in progress'}{session.pendingWriting ? ' · Writing feedback pending' : ''}</p></div></div><span className="lw-chip bg-[#F5EFF9] text-[#72598A]">{session.score === null ? 'Not scored yet' : `${session.score}%`}</span></li>;
      })}</ul> : <p className="mt-4 rounded-xl bg-[#FCF9FD] p-4 text-sm text-[#76627F]">No tests saved yet. Start whenever you feel ready.</p>}</section>

      <details className="group rounded-3xl border border-[#E6DAEC] bg-white/75"><summary className="flex min-h-20 cursor-pointer list-none items-center justify-between gap-3 px-5 py-5 sm:px-6"><span className="flex items-center gap-3"><span className="rounded-xl bg-[#FCE5D8] p-2.5 text-[#A17660]"><Award size={20} /></span><span><span className="block text-base font-semibold">Your milestones</span><span className="mt-1 block text-xs text-[#76627F]">{snapshot.achievements.unlockedMilestonesCount} of {snapshot.achievements.totalMilestonesCount} reached · Explore your achievements</span></span></span><ChevronDown className="shrink-0 text-[#9B86A7] transition-transform group-open:rotate-180" size={19} /></summary><div className="border-t border-[#EEE5F2] p-2 sm:p-4"><MilestonesSection onNavigateActivity={onNavigateActivity} /></div></details>
      <p className="pb-3 text-center text-xs leading-relaxed text-[#8D7B98]">Progress is saved in this browser. Keep using this device and browser to continue your learning journal.</p>
    </div>
  );
};
