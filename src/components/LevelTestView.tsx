import { buildDailyPractice, DAILY_TOPICS } from '../data/dailyPracticeBank.ts';
import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, XCircle, ArrowRight, ArrowLeft, RotateCcw, Sparkles, Loader2, BookOpen } from 'lucide-react';
import type { CEFRLevel } from '../types.ts';
import { LEVEL_TESTS } from '../data/levelCurriculum.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';
import { exerciseProgressStorage } from '../services/exerciseProgressStorage.ts';
import { fetchLearning } from '../services/moduleRequest.ts';
import { createLevelTestSession, isValidTestQuestions, loadLevelTest, saveLevelTest } from '../services/levelTestStorage.ts';

interface LevelTestViewProps {
  currentLevel: CEFRLevel;
  onAdvanceLevel?: (nextLevel: CEFRLevel) => void;
  onNavigateActivity?: (activity: any) => void;
}

export const LevelTestView: React.FC<LevelTestViewProps> = ({ currentLevel, onAdvanceLevel, onNavigateActivity }) => {
  const [session, setSession] = useState(() => loadLevelTest(currentLevel, LEVEL_TESTS[currentLevel] || []));
  const [isGenerating, setIsGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saved, setSaved] = useState(true);
  useEffect(() => {
    setSession(loadLevelTest(currentLevel, LEVEL_TESTS[currentLevel] || []));
    setNotice(null);
  }, [currentLevel]);
  useEffect(() => {
    if (session.level !== currentLevel) return;
    try { saveLevelTest(session); setSaved(true); } catch { setSaved(false); }
  }, [session, currentLevel]);

  const { questions, answers, index, finished } = session;
  const question = questions[index];
  const answered = Object.keys(answers).length;
  const correct = questions.filter((q, i) => answers[i] === q.correctIndex).length;
  const percentage = questions.length ? Math.round(correct / questions.length * 100) : 0;
  const missed = questions.filter((q, i) => answers[i] !== q.correctIndex);
  const selected = answers[index];
  const nextLevel = ({ A1: 'A2', A2: 'B1', B1: 'B2', B2: null } as const)[currentLevel];

  const selectAnswer = (option: number) => {
    if (!question || selected !== undefined || finished) return;
    const isCorrect = option === question.correctIndex;
    setSession(previous => ({ ...previous, answers: { ...previous.answers, [index]: option } }));
    exerciseProgressStorage.recordAttempt({ id: question.id, activityType: 'test', level: currentLevel, skillOrConcept: `${currentLevel} practice test`, questionSnippet: question.question, isCorrect });
    if (!isCorrect) mistakeStorage.recordMistake({ activityType: 'test', category: 'grammar', concept: question.question, userMistake: question.options[option], correction: question.options[question.correctIndex], explanationEnglish: question.explanationEnglish, level: currentLevel, sourceContext: question.question });
  };
  const finishOrNext = () => {
    if (answered === questions.length) {
      setSession(previous => ({ ...previous, finished: true, completedAt: new Date().toISOString() }));
    } else {
      const next = questions.findIndex((_, i) => i > index && answers[i] === undefined);
      setSession(previous => ({ ...previous, index: next >= 0 ? next : questions.findIndex((_, i) => answers[i] === undefined) }));
    }
  };
  const retry = (incorrectOnly = false) => {
    setSession(createLevelTestSession(currentLevel, incorrectOnly ? missed : questions));
    setNotice(incorrectOnly ? 'Let’s revisit the questions you missed. Read each sentence carefully and try again.' : null);
  };
  const generate = async () => {
    if (isGenerating) return;
    setIsGenerating(true); setNotice(null);
    try {
      const response = await fetchLearning('/api/adaptive/generate-test-questions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ level: currentLevel, count: 8, excludeQuestions: questions.map(q => q.question), difficultySublevel: exerciseProgressStorage.getDifficultySublevel(`test-${currentLevel}`, currentLevel) }) });
      const data: unknown = await response.json();
      if (!isValidTestQuestions(data)) throw new Error('The new questions were incomplete. Your current test is still available. Please try again.');
      setSession(createLevelTestSession(currentLevel, data));
      setNotice('Your next practice test is ready.');
    } catch (error) {
      const bank = buildDailyPractice({ level: currentLevel, topics: DAILY_TOPICS[currentLevel].slice(0, 4), count: 16, extra: true, seed: `level-test-${Date.now()}`, previous: questions.map(question => question.question) });
      const fresh = bank.questions.filter(question => question.section === 'grammar' && question.format === 'choice' && question.options.includes(question.answer)).slice(0, 8).map((question, i) => ({ id: `level-bank-${currentLevel}-${Date.now()}-${i}`, level: currentLevel, question: question.prompt, options: question.options, correctIndex: question.options.indexOf(question.answer), explanationEnglish: question.explanation }));
      if (fresh.length) {
        setSession(createLevelTestSession(currentLevel, fresh));
        setNotice('The AI tutor is unavailable, so this test uses the built-in practice bank. Scoring and saved progress work as usual.');
      } else setNotice(error instanceof Error ? error.message : 'New questions are unavailable. You can retry your current set.');
    } finally { setIsGenerating(false); }
  };

  return <div id="level-test-view" className="min-w-0 min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 max-w-4xl mx-auto w-full space-y-6">
    <header className="lw-module-intro lw-panel p-5 sm:p-6">
      <p className="lw-eyebrow">A little practice, a little progress</p>
      <div className="flex flex-wrap items-center justify-between gap-3 mt-2"><h1 className="lw-section-title">{currentLevel} practice tests</h1><span className="lw-chip">Level {currentLevel}</span></div>
      <p className="mt-3 text-sm text-stone-600 max-w-2xl">Check your grammar and vocabulary, one question at a time. Tap an answer, learn from the explanation, then review your results. This is a practice check, not a CEFR certification.</p>
      {onNavigateActivity && <button className="mt-4 text-sm font-semibold text-amber-800 inline-flex items-center gap-2 min-h-11" onClick={() => onNavigateActivity('daily-adaptive')}><BookOpen size={16}/>Looking for a full daily test? Open Daily Adaptive Practice <ArrowRight size={16}/></button>}
    </header>
    {notice && <p className="lw-alert" role="status">{notice}</p>}
    {!saved && <p className="lw-alert" role="alert">This browser could not save your test. Keep this page open until you have finished reviewing it.</p>}
    {!questions.length ? <div className="lw-empty"><h2>Your next test starts here</h2><p>Create a practice set for {currentLevel}.</p><button className="lw-button" disabled={isGenerating} onClick={generate}>Create practice test</button></div> : finished ? <>
      <section className="lw-panel p-5 sm:p-8 text-center space-y-4" aria-labelledby="test-result-title">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-800 grid place-items-center"><Award size={30}/></div>
        <p className="lw-eyebrow">Practice complete</p>
        <h2 id="test-result-title" className="lw-section-title">{percentage >= 70 ? 'One little step closer to fluency.' : 'A useful step in your learning.'}</h2>
        <p className="text-4xl font-semibold text-amber-800">{percentage}%</p>
        <p className="text-sm text-stone-600">{correct} of {questions.length} answers correct. {saved ? 'Your result is saved on this device.' : 'Your result has not been saved.'}</p>
        <p className="text-sm text-stone-600">{missed.length ? 'Your missed questions are ready to review below and have been added to mistake revision.' : 'All answers were correct in this round. More practice across different sessions helps build lasting confidence.'}</p>
        <div className="flex flex-wrap justify-center gap-3">
          {!!missed.length && <button className="lw-button" onClick={() => retry(true)}><RotateCcw size={16}/>Retry missed questions ({missed.length})</button>}
          <button id="generate-fresh-test-btn" className={missed.length ? 'lw-button-secondary' : 'lw-button'} onClick={generate} disabled={isGenerating}>{isGenerating ? <Loader2 className="animate-spin" size={16}/> : <Sparkles size={16}/>} {isGenerating ? 'Preparing questions…' : 'New practice test'}</button>
          <button className="lw-button-secondary" onClick={() => retry()}>Retry whole set</button>
        </div>
        {percentage >= 70 && nextLevel && onAdvanceLevel && <button className="text-sm font-semibold text-amber-800 min-h-11" onClick={() => onAdvanceLevel(nextLevel)}>Explore {nextLevel} when you feel ready →</button>}
      </section>
      <section className="space-y-3" aria-labelledby="review-answers-title"><h2 id="review-answers-title" className="text-xl font-semibold">Review your answers</h2>{questions.map((q, i) => {
        const right = answers[i] === q.correctIndex;
        return <details key={`${q.id}-${i}`} className="lw-panel p-4" open={!right}>
          <summary className="cursor-pointer flex gap-3 items-start font-semibold text-sm min-h-11">{right ? <CheckCircle2 className="text-emerald-700 shrink-0" size={20}/> : <XCircle className="text-rose-700 shrink-0" size={20}/>}<span>{i + 1}. {q.question}<span className="block text-xs mt-1 font-normal">{right ? 'Correct' : 'To revise'}</span></span></summary>
          <div className="mt-3 space-y-2 text-sm text-stone-600">{!right && <p>Your answer: <span lang="de">{q.options[answers[i]]}</span></p>}<p className="font-semibold text-emerald-800">Correct answer: <span lang="de">{q.options[q.correctIndex]}</span></p><p>{q.explanationEnglish}</p></div>
        </details>;
      })}</section>
    </> : question && <section className="lw-panel p-4 sm:p-6 space-y-5" aria-labelledby="test-question-heading">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-semibold">Question {index + 1} of {questions.length}</span><span className="text-stone-500">{answered} answered{saved ? ' · Saved' : ''}</span></div>
      <div role="progressbar" aria-label="Test progress" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answered} className="h-2 rounded-full bg-stone-100 overflow-hidden"><div className="h-full rounded-full bg-amber-600 transition-all" style={{ width: `${answered / questions.length * 100}%` }}/></div>
      <nav aria-label="Test questions" className="flex flex-wrap gap-2">{questions.map((q, i) => <button key={`${q.id}-${i}`} aria-label={`Question ${i + 1}${answers[i] !== undefined ? ', answered' : ''}`} aria-current={i === index ? 'step' : undefined} className={`min-w-11 min-h-11 rounded-xl border text-sm font-semibold ${i === index ? 'bg-amber-700 text-white border-amber-700' : answers[i] !== undefined ? 'bg-emerald-50 border-emerald-200' : 'bg-white border-stone-200'}`} onClick={() => setSession(previous => ({ ...previous, index: i }))}>{i + 1}</button>)}</nav>
      <h2 id="test-question-heading" className="text-xl leading-relaxed font-semibold" lang="de">{question.question}</h2>
      <p className="text-sm text-stone-500">Tap the best answer. Your first answer counts toward this test.</p>
      <div className="space-y-2">{question.options.map((option, i) => {
        const isSelected = selected === i;
        const right = i === question.correctIndex;
        const answeredThis = selected !== undefined;
        return <button key={i} className={`w-full min-h-12 text-left p-3 sm:p-4 border rounded-xl flex gap-3 items-center justify-between text-sm ${answeredThis && right ? 'bg-emerald-50 border-emerald-500 text-emerald-900' : isSelected ? 'bg-rose-50 border-rose-400 text-rose-900' : 'bg-white border-stone-200 hover:bg-stone-50'}`} disabled={answeredThis} onClick={() => selectAnswer(i)}><span lang="de">{option}</span>{answeredThis && right ? <CheckCircle2 className="shrink-0" size={18}/> : isSelected ? <XCircle className="shrink-0" size={18}/> : null}</button>;
      })}</div>
      {selected !== undefined && <div role="status" className="rounded-xl bg-amber-50 p-4 text-sm space-y-2"><strong>{selected === question.correctIndex ? 'Correct — nicely done.' : 'Let’s look at why.'}</strong><p>{question.explanationEnglish}</p></div>}
      <div className="flex flex-wrap justify-between gap-3 pt-2"><button className="lw-button-secondary" disabled={index === 0} onClick={() => setSession(previous => ({ ...previous, index: Math.max(0, previous.index - 1) }))}><ArrowLeft size={16}/>Previous</button><button className="lw-button" disabled={selected === undefined} onClick={finishOrNext}>{answered === questions.length ? 'Finish & see results' : 'Next question'}<ArrowRight size={16}/></button></div>
    </section>}
  </div>;
};
