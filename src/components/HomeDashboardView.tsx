import React, { useEffect, useState } from 'react';
import {
  ArrowRight, BookOpen, Check, CheckCircle2, ChevronRight, Clock3,
  Compass, Flower2, Headphones, Layers3, MessageCircle, NotebookPen,
  Sparkles, Sprout, TrendingUp, Waves,
} from 'lucide-react';
import type { CEFRLevel, DailyPracticeItem } from '../types.ts';
import { dailyPracticeService } from '../services/dailyPracticeService.ts';
import {
  activityForRecord, activityLabels, getLearningSnapshot, subscribeLearningProgress,
  type ContinueActivity,
} from '../services/learningProgressService.ts';

interface HomeDashboardViewProps {
  currentLevel: CEFRLevel;
  onSelectLevel: (level: CEFRLevel) => void;
  onNavigateActivity: (activity: any, params?: any) => void;
  onStartTodayPractice: () => void;
  onStartSpecificPracticeItem?: (item: DailyPracticeItem) => void;
  onOpenSearch?: () => void;
  lastActivity?: ContinueActivity | null;
}

const categories = [
  { id: 'vocabulary', title: 'Vocabulary', german: 'Wortschatz', description: 'Make new words feel familiar.', icon: Layers3, background: '#DDF1E7', ink: '#416C5C', note: 'Words that stay with you' },
  { id: 'grammar', title: 'Grammar', german: 'Grammatik', description: 'Understand the rules, one step at a time.', icon: BookOpen, background: '#E9DDF8', ink: '#72598A', note: 'A little clarity goes a long way' },
  { id: 'exercises', title: 'Practice Exercises', german: 'Übungen', description: 'Put what you know into practice.', icon: CheckCircle2, background: '#DCEBFA', ink: '#436C91', note: 'Learn by doing' },
  { id: 'test', title: 'Practice Tests', german: 'Lernkontrolle', description: 'See your strengths and your next steps.', icon: Compass, background: '#FCE5D8', ink: '#885C49', note: 'Your progress, made visible' },
  { id: 'dialogue', title: 'Speaking', german: 'Sprechen', description: 'Find your voice in everyday conversations.', icon: MessageCircle, background: '#F8DDE8', ink: '#935A73', note: 'Say a little more today' },
  { id: 'writing', title: 'Writing', german: 'Schreiben', description: 'Turn your thoughts into German.', icon: NotebookPen, background: '#E5E7FB', ink: '#66658F', note: 'A fresh page is waiting' },
];

function StudyJournal({ level }: { level: CEFRLevel }) {
  return (
    <div className="relative mx-auto w-full max-w-[310px] py-7 px-5 sm:py-10" aria-hidden="true">
      <div className="absolute inset-x-4 inset-y-6 rounded-[50%] bg-white/45" />
      <span className="absolute top-1 right-4 rotate-12 text-[#A583B5]"><Sparkles size={26} strokeWidth={1.3} /></span>
      <span className="absolute left-0 bottom-9 -rotate-12 text-[#A86685]"><Flower2 size={38} strokeWidth={1.2} /></span>
      <div className="relative rotate-[-6deg] rounded-[20px] border border-[#DACBE7] bg-[#E9DDF8] p-5 pb-7 shadow-[0_14px_32px_-18px_rgba(118,98,127,0.5)]">
        <div className="absolute -top-3 left-1/2 h-7 w-20 -translate-x-1/2 rotate-3 border border-white/30 bg-[#F8DDE8]/85" />
        <div className="flex items-center justify-between border-b border-[#D6C4E5] pb-3 text-[#72598A]">
          <Waves size={20} strokeWidth={1.3} />
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em]">Mein Lernjournal</span>
          <span className="text-xs font-bold">{level}</span>
        </div>
        <p className="my-5 text-[1.65rem] leading-[1.3] text-[#594368]" style={{ fontFamily: 'var(--font-display, Georgia, serif)' }}>Small steps.<br />Beautiful progress.</p>
        <div className="space-y-3.5 text-xs text-[#65536F]">
          {['Meet a new word', 'Try something new', 'Celebrate a little win'].map((line, index) => (
            <div className="flex items-center gap-2.5 border-b border-[#D6C4E5]/70 pb-2.5" key={line}>
              <span className="flex h-4 w-4 items-center justify-center rounded-md border border-[#AA91BD] bg-white/40">{index === 0 && <Check size={12} />}</span>
              <span>{line}</span>
            </div>
          ))}
        </div>
        <div className="absolute -right-4 -bottom-4 rotate-[10deg] rounded-xl border border-[#E8C7D4] bg-[#FFF3F7] px-4 py-3 shadow-sm">
          <span className="text-[18px] text-[#8B5F76]" style={{ fontFamily: 'var(--font-handwriting, cursive)' }}>Du schaffst das ♡</span>
        </div>
      </div>
    </div>
  );
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  currentLevel, onSelectLevel, onNavigateActivity, onStartTodayPractice,
  onStartSpecificPracticeItem, lastActivity,
}) => {
  const [snapshot, setSnapshot] = useState(() => getLearningSnapshot(currentLevel));
  const [plan, setPlan] = useState(() => dailyPracticeService.getPlan(currentLevel));

  useEffect(() => {
    const refresh = () => {
      setSnapshot(getLearningSnapshot(currentLevel));
      setPlan(dailyPracticeService.getPlan(currentLevel));
    };
    refresh();
    return subscribeLearningProgress(refresh);
  }, [currentLevel]);

  const unfinishedSession = snapshot.history.find(session => !session.finished);
  const recentRecord = snapshot.records[0];
  const returnTo = lastActivity && activityLabels[lastActivity.activity]
    ? lastActivity
    : unfinishedSession
      ? { activity: 'daily-adaptive', level: currentLevel, title: 'Your saved daily practice' }
      : recentRecord ? activityForRecord(recentRecord) : null;
  const hasStarted = snapshot.attempts > 0 || snapshot.studiedCards.length > 0 || !!unfinishedSession || !!returnTo;
  const nextTopic = snapshot.curriculum.recommendedNextTopic;
  const nextPlanItem = plan.items.find(item => !plan.completedItemIds.includes(item.id));
  const planDone = plan.items.filter(item => plan.completedItemIds.includes(item.id)).length;
  const planMinutes = plan.items.filter(item => !plan.completedItemIds.includes(item.id)).reduce((total, item) => total + item.estimatedMinutes, 0);
  const dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

  const continueLearning = () => {
    if (returnTo) {
      onNavigateActivity(returnTo.activity, { level: returnTo.level, ...(returnTo.topicId ? { topicId: returnTo.topicId } : {}) });
    } else {
      onNavigateActivity('curriculum');
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-7 px-4 py-5 sm:space-y-9 sm:px-7 sm:py-8 lg:px-10">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#76627F]">
        <span className="flex items-center gap-1.5"><Sprout size={15} /> Your German learning space</span>
        <time dateTime={new Date().toISOString().slice(0, 10)}>{dateLabel}</time>
      </div>

      <section aria-labelledby="welcome-title" className="relative isolate overflow-hidden rounded-[28px] border border-[#EED9E6] bg-gradient-to-br from-[#FFF4F7] via-[#F9EFF8] to-[#F0EBFC] px-5 py-7 sm:px-9 sm:py-8">
        <div className="relative grid items-center gap-3 md:grid-cols-[1.25fr_0.9fr] md:gap-8">
          <div className="max-w-xl">
            <p className="lw-eyebrow mb-4 flex items-center gap-2 text-[#8B5F76]"><span className="h-px w-5 bg-[#B9809C]" /> Learn languages, beautifully.</p>
            <h1 id="welcome-title" className="text-[2.3rem] leading-[1.13] tracking-[-0.025em] text-[#45414A] sm:text-[3.25rem] lg:text-[3.6rem]" style={{ fontFamily: 'var(--font-display, Georgia, serif)', fontWeight: 500 }}>
              A little German.<br /><span className="italic text-[#91709E]">A world of possibility.</span>
            </h1>
            <p className="mt-5 max-w-[440px] text-[15px] leading-relaxed text-[#695F70]">Your welcoming place to learn German, from A1 to B2. Build your vocabulary, understand grammar, and grow more confident every day.</p>
            <div className="mt-6 flex flex-col gap-3 min-[430px]:flex-row">
              <button className="lw-button min-h-12 justify-center px-5" onClick={hasStarted && returnTo ? continueLearning : () => onNavigateActivity('curriculum')}>
                {hasStarted && returnTo ? 'Continue Learning' : 'Start Learning'} <ArrowRight size={17} />
              </button>
              <button className="lw-button-secondary min-h-12 justify-center px-5" onClick={() => onNavigateActivity('daily-adaptive')}>Take a Practice Test</button>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-[#76627F]">{hasStarted && returnTo ? `Pick up where you left off in ${activityLabels[returnTo.activity] || 'your learning path'}.` : 'New to German? Your learning path shows you where to begin.'}</p>
          </div>
          <div className="hidden md:block"><StudyJournal level={currentLevel} /></div>
        </div>
      </section>

      <section aria-label="Your learning overview" className="grid gap-3 sm:grid-cols-[1.15fr_1fr_1fr]">
        <div className="lw-panel flex min-w-0 items-center gap-4 p-4 sm:p-5">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E9DDF8] text-base font-bold text-[#72598A]">{currentLevel}</span>
          <div className="min-w-0"><p className="text-sm font-semibold">Your learning level</p><p className="mt-0.5 text-xs text-[#76627F]">{currentLevel === 'A1' ? 'The beginning of something lovely' : currentLevel === 'A2' ? 'Build on your foundations' : currentLevel === 'B1' ? 'Grow your everyday confidence' : 'Express yourself with more nuance'}</p>
            {!hasStarted && currentLevel !== 'A1' && <button onClick={() => onSelectLevel('A1')} className="mt-1.5 min-h-8 text-xs font-semibold text-[#805A94] underline underline-offset-4">New to German? Start at A1</button>}
          </div>
        </div>
        <button className="lw-panel flex items-center justify-between gap-3 p-4 text-left sm:p-5" onClick={() => onNavigateActivity('vocabulary')}>
          <div><p className="text-2xl font-semibold text-[#486C5E]">{snapshot.studiedCards.length}<span className="ml-2 text-xs font-normal text-[#76627F]">words studied</span></p><p className="mt-0.5 text-xs text-[#76627F]">{snapshot.masteredWords > 0 ? `${snapshot.masteredWords} ready for spaced revision` : 'Every new word opens a door'}</p></div><Layers3 size={19} className="shrink-0 text-[#729F8D]" />
        </button>
        <button className="lw-panel flex items-center justify-between gap-3 p-4 text-left sm:p-5" onClick={() => onNavigateActivity('progress')}>
          <div><p className="text-2xl font-semibold text-[#805A94]">{snapshot.topicsStudied}<span className="ml-2 text-xs font-normal text-[#76627F]">topics practised</span></p><p className="mt-0.5 flex items-center gap-1 text-xs text-[#76627F]">See your learning progress <ArrowRight size={12} /></p></div><TrendingUp size={19} className="shrink-0 text-[#9D83AF]" />
        </button>
      </section>

      <section aria-labelledby="learning-areas-title" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="lw-eyebrow mb-1.5 text-[#8C739A]">Make yourself at home</p><h2 id="learning-areas-title" className="lw-section-title text-[1.65rem]">What would you like to learn?</h2></div>
          <button onClick={() => onNavigateActivity('curriculum')} className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#805A94]">View your learning path <ArrowRight size={15} /></button>
        </div>
        <div className="grid grid-cols-1 gap-3 min-[500px]:grid-cols-2 xl:grid-cols-3">
          {categories.map(category => {
            const Icon = category.icon;
            return (
              <button key={category.id} onClick={() => onNavigateActivity(category.id)} className="group lw-panel relative flex min-w-0 items-start gap-4 overflow-hidden p-5 text-left transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transform-none sm:min-h-[145px]">
                <span className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: category.background, color: category.ink }}><Icon size={23} strokeWidth={1.6} /></span>
                <div className="min-w-0 pr-2"><p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.13em]" style={{ color: category.ink }}>{category.german}</p><h3 className="text-base font-semibold text-[#45414A]">{category.id === 'test' ? `${currentLevel} Practice Tests` : category.title}</h3><p className="mt-1.5 text-xs leading-relaxed text-[#76627F]">{category.description}</p></div>
                <ChevronRight size={17} className="absolute right-3 top-5 text-[#B4A8BC] transition-transform group-hover:translate-x-0.5" />
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
          <span className="text-xs text-[#76627F]">A little more to explore</span>
          <button className="flex min-h-11 items-center gap-2 font-medium text-[#66618A]" onClick={() => onNavigateActivity('reading')}><BookOpen size={16} /> Reading <ArrowRight size={13} /></button>
          <button className="flex min-h-11 items-center gap-2 font-medium text-[#527B7B]" onClick={() => onNavigateActivity('listening')}><Headphones size={16} /> Listening <ArrowRight size={13} /></button>
        </div>
      </section>

      <section aria-label="Your next study steps" className="grid gap-4 lg:grid-cols-2">
        <div className="relative overflow-hidden rounded-3xl border border-[#DDD0EE] bg-[#F4EFFB] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4"><span className="lw-chip bg-white/80 text-[#72598A]"><Sparkles size={14} /> A little practice, every day</span><Flower2 size={22} className="text-[#B29BC6]" strokeWidth={1.2} /></div>
          <h2 className="mt-4 text-2xl text-[#574362]" style={{ fontFamily: 'var(--font-display, Georgia, serif)' }}>Daily Adaptive Practice</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#76627F]">A personal mix of grammar, words, translation, and writing. Your next session builds on what you’ve learned.</p>
          <div className="mt-5 flex flex-wrap items-center gap-3"><button className="lw-button-secondary min-h-11 bg-white" onClick={() => onNavigateActivity('daily-adaptive')}>{unfinishedSession ? 'Resume saved practice' : 'Open daily practice'} <ArrowRight size={15} /></button><span className="text-xs text-[#76627F]">Progress saves as you go</span></div>
        </div>
        <div className="lw-panel p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="lw-eyebrow text-[#8C739A]">Your gentle study plan</p><span className="text-xs text-[#76627F]">{planDone}/{plan.items.length} completed</span></div>
          <h2 className="mt-3 text-2xl" style={{ fontFamily: 'var(--font-display, Georgia, serif)' }}>{nextPlanItem ? 'One small step for today' : 'You made time for yourself.'}</h2>
          {nextPlanItem ? <><p className="mt-2 text-sm font-semibold text-[#695674]">{nextPlanItem.germanTitle}</p><p className="mt-1.5 text-sm leading-relaxed text-[#76627F]">{nextPlanItem.description}</p><div className="mt-4 flex flex-wrap gap-3"><button className="lw-button-secondary min-h-11" onClick={() => onStartSpecificPracticeItem ? onStartSpecificPracticeItem(nextPlanItem) : onNavigateActivity(nextPlanItem.targetModule)}>{planDone ? 'Next activity' : 'Begin an activity'} <ArrowRight size={15} /></button><button className="min-h-11 text-sm font-semibold text-[#805A94]" onClick={onStartTodayPractice}>See today’s plan</button></div><p className="mt-3 flex items-center gap-1 text-xs text-[#76627F]"><Clock3 size={13} /> About {planMinutes} minutes for your full plan</p></> : <><p className="mt-2 text-sm leading-relaxed text-[#76627F]">Today’s study plan is complete. Take a look at your progress, or explore something new.</p><button className="lw-button-secondary mt-4 min-h-11" onClick={() => onNavigateActivity('progress')}>See my progress <ArrowRight size={15} /></button><button className="ml-4 min-h-11 text-sm text-[#805A94]" onClick={onStartTodayPractice}>View completed plan</button></>}
        </div>
      </section>

      {nextTopic && !hasStarted && <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-[#D8C7E4] px-5 py-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-semibold">Not sure where to begin?</p><p className="mt-1 text-sm text-[#76627F]">Your {currentLevel} learning path starts with {nextTopic.title.toLowerCase()}.</p></div><button className="lw-button-secondary min-h-11 shrink-0" onClick={() => onNavigateActivity('curriculum')}>Show me the way <Compass size={16} /></button></div>}
      <p className="flex items-center justify-center gap-2 pb-2 text-center text-lg text-[#91759F]" style={{ fontFamily: 'var(--font-handwriting, cursive)' }}><Sprout size={18} strokeWidth={1.4} /> One little step closer to fluency. ♡</p>
    </div>
  );
};
