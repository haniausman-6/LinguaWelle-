import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Flower2, History, Layers3, LoaderCircle, PencilLine, RefreshCw, RotateCcw, Save, Sparkles, Target, Trophy } from 'lucide-react';
import type { CEFRLevel, FlashcardItem } from '../types.ts';
import { flashcardStorage } from '../services/flashcardStorage.ts';
import { exerciseProgressStorage } from '../services/exerciseProgressStorage.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';
import {
  DAILY_TOPICS, answersMatch, questionKey, evaluateDailyWriting, generateDailySession, getDailySummary,
  getDueDailyCards, getTopicStats, localDate, matchDailyWeakTopics, persistDailySession, readDailyHistory, sectionCounts, validWritingAssessment,
  type DailyQuestion, type DailySection, type DailySession,
} from '../services/dailyAdaptiveService.ts';

const sectionInfo: Record<DailySection, { title: string; german: string; intro: string; icon: typeof BookOpen }> = {
  grammar: { title: 'Grammar', german: 'Grammatik', intro: 'Read the sentence, choose an answer, then check it. The topics are mixed, just like real German.', icon: BookOpen },
  vocabulary: { title: 'Vocabulary', german: 'Wortschatz', intro: 'Recall the meaning before you flip. Be honest with your rating so the right words come back.', icon: Layers3 },
  translation: { title: 'Translation', german: 'Übersetzung', intro: 'Choose the sentence that carries the same meaning. Notice the whole sentence, not just individual words.', icon: RefreshCw },
  writing: { title: 'Writing', german: 'Schreiben', intro: 'Write your response in German. Your draft saves as you type, so you can take your time.', icon: PencilLine },
  revision: { title: 'Mistake revision', german: 'Fehlerrevision', intro: 'Try a new sentence using a skill that needs a little more practice.', icon: Target },
};
const dailySections: DailySection[] = ['grammar', 'vocabulary', 'translation', 'writing', 'revision'];
const primary = 'lw-button inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed';
const secondary = 'lw-button-secondary inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed';
const panel = 'lw-panel rounded-3xl border border-purple-100 bg-white p-5 sm:p-7';
const formatScore = (score: number | null) => score === null ? 'Not assessed' : `${score}%`;
const formatDate = (date: string) => {
  const parsed = new Date(date.length === 10 ? `${date}T12:00:00` : date);
  return Number.isFinite(parsed.getTime()) ? parsed.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : date;
};

function germanWord(card: FlashcardItem): string {
  if (!card.article || /^(der|die|das)\s/i.test(card.german)) return card.german;
  return `${card.article} ${card.german}`;
}

function WritingFeedback({ session }: { session: DailySession }) {
  const assessment = session.assessment;
  if (!validWritingAssessment(assessment)) return null;
  return <div className="space-y-5" aria-live="polite">
    <div className="rounded-2xl bg-[#DDF1E7] p-5">
      <p className="font-semibold flex items-center gap-2"><CheckCircle2 className="h-5 w-5" /> Your writing feedback</p>
      <p className="mt-2 text-3xl font-bold">{assessment.scores.reduce((sum, score) => sum + score, 0)}<span className="text-lg font-normal"> / 10</span></p>
      <p className="mt-1 text-sm">Practice feedback to help you improve.</p>
    </div>
    <dl className="grid gap-2 sm:grid-cols-2">
      {['Grammar', 'Vocabulary', 'Sentence structure', 'Task completion', 'Spelling & punctuation'].map((criterion, index) => <div key={criterion} className="flex justify-between gap-3 rounded-xl border border-purple-100 p-3 text-sm"><dt>{criterion}</dt><dd className="font-bold">{assessment.scores[index]}/2</dd></div>)}
    </dl>
    <div><h4 className="font-semibold mb-2">What to improve</h4><p className="text-sm leading-7 whitespace-pre-wrap">{assessment.feedback}</p></div>
    {!!assessment.mistakes?.length && <ul className="space-y-3">{assessment.mistakes.map((mistake, index) => <li key={index} className="rounded-2xl bg-rose-50 p-4 text-sm"><p><span className="font-semibold">Your sentence:</span> {mistake.original}</p><p className="mt-1"><span className="font-semibold">Try:</span> <span lang="de">{mistake.correction}</span></p><p className="mt-2 leading-6">{mistake.explanation}</p></li>)}</ul>}
    <details className="rounded-2xl border border-purple-100 p-4"><summary className="cursor-pointer font-semibold min-h-7">Read a natural {session.level || 'German'} model answer</summary><p lang="de" className="mt-4 whitespace-pre-wrap leading-8">{assessment.model}</p></details>
  </div>;
}

export function DailyAdaptiveView({ level }: { level: CEFRLevel }) {
  const initialHistory = useMemo(() => readDailyHistory(level), [level]);
  const [history, setHistory] = useState(initialHistory);
  const [session, setSession] = useState<DailySession | undefined>(() => initialHistory.find(entry => !entry.finished));
  const initialPosition = session?.position;
  const [section, setSection] = useState<DailySection>(initialPosition?.section || 'grammar');
  const [index, setIndex] = useState(initialPosition?.index || 0);
  const [selected, setSelected] = useState<string[]>(DAILY_TOPICS[level].slice(0, 5));
  const [busy, setBusy] = useState<'generate' | 'writing' | null>(null);
  const [error, setError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState('');
  const [tokens, setTokens] = useState<number[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [reviewResults, setReviewResults] = useState(false);
  const requestController = useRef<AbortController | null>(null);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const feedbackContainer = useRef<HTMLDivElement>(null);
  const feedbackRequested = useRef(false);
  const feedbackFrame = useRef<number | null>(null);
  const historyRef = useRef(history);
  const sessionRef = useRef(session);
  historyRef.current = history;
  sessionRef.current = session;

  useEffect(() => () => requestController.current?.abort(), []);
  useEffect(() => { setDraft(''); setTokens([]); setFlipped(false); setMessage(''); }, [section, index, session?.id]);
  const stats = useMemo(() => getTopicStats(level, history), [level, history]);
  const weak = useMemo(() => [...new Set([
    ...Object.entries(stats).filter(([, stat]) => stat.attempts > 0 && stat.accuracy < .8).sort((a, b) => a[1].accuracy - b[1].accuracy).map(([topic]) => topic),
    ...matchDailyWeakTopics(level, mistakeStorage.getUnmasteredMistakes(level).flatMap(mistake => [mistake.concept, mistake.weaknessTitle || ''])),
  ])], [level, stats]);
  const completed = history.filter(entry => entry.finished);
  const unfinished = history.find(entry => !entry.finished);
  const questions = session?.questions.map((question, originalIndex) => ({ question, originalIndex })).filter(item => item.question.section === section) || [];
  const item = questions[index];
  const result = item ? session?.answers[item.originalIndex] : undefined;
  const card = session?.cards[index];
  const sections = session?.extra ? ['grammar'] as DailySection[] : dailySections;
  const summary = session ? getDailySummary(session) : null;
  const isResults = !!session?.finished && !reviewResults;
  const count = Math.max(20, selected.length * 2);
  const dueCount = !session ? getDueDailyCards(flashcardStorage.getAllCards(), level).length : 0;
  const currentCounts = session ? sectionCounts(session, section) : { done: 0, total: 0 };
  const totalItems = section === 'vocabulary' ? session?.cards.length || 0 : questions.length;
  const wordCount = session?.text.trim().split(/\s+/).filter(Boolean).length || 0;
  const sessionNumber = session ? [...history].reverse().findIndex(entry => entry.id === session.id) + 1 : completed.length + 1;
  const difficultyLabel = Object.values(stats).some(stat => stat.difficulty > 1) ? `Personalized ${level} · mixed strengths` : `Moderate ${level}`;

  useEffect(() => {
    if (!feedbackRequested.current) return;
    feedbackRequested.current = false;
    const feedback = feedbackContainer.current;
    if (!feedback) return;
    feedbackFrame.current = requestAnimationFrame(() => {
      feedbackFrame.current = null;
      if (!feedback.isConnected) return;
      feedback.focus({ preventScroll: true });
      feedback.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    return () => {
      if (feedbackFrame.current !== null) cancelAnimationFrame(feedbackFrame.current);
      feedbackFrame.current = null;
    };
  }, [result, section, index, session?.id]);

  function cancelFeedbackFocus() {
    feedbackRequested.current = false;
    if (feedbackFrame.current !== null) cancelAnimationFrame(feedbackFrame.current);
    feedbackFrame.current = null;
  }

  function save(next: DailySession) {
    const saved = persistDailySession(level, next, historyRef.current);
    historyRef.current = saved.history;
    setHistory(saved.history);
    sessionRef.current = next;
    setSession(next);
    setSaveError(saved.error || '');
  }

  function navigateSection(nextSection: DailySection, nextIndex = 0) {
    cancelFeedbackFocus();
    setSection(nextSection);
    setIndex(nextIndex);
    setError('');
    if (session && !session.finished) save({ ...session, position: { section: nextSection, index: nextIndex } });
    requestAnimationFrame(() => questionHeading.current?.focus({ preventScroll: true }));
  }

  async function generate(extra = false) {
    if (!selected.length || busy) return;
    setBusy('generate'); setError(''); setSaveError('');
    const controller = new AbortController();
    requestController.current = controller;
    try {
      const cards = flashcardStorage.getAllCards();
      const translations = history.filter(entry => entry.finished).map(entry => getDailySummary(entry).translation).filter((score): score is number => score !== null).slice(0, 3);
      const generated = await generateDailySession({
        level, topics: selected, count: extra ? Math.max(6, selected.length * 2) : count,
        stats, weak, extra, seed: `${Date.now()}-${history.length}`,
        translationDifficulty: translations.length === 3 && translations.every(score => score >= 80) ? 2 : 1,
        vocabulary: cards.filter(entry => entry.timesReviewed > 0 || entry.isUserCreated).slice(0, 100),
        previous: history.slice(0, 6).flatMap(entry => entry.questions.flatMap(question => [questionKey(question), `Sentence:${question.example}`])),
      }, cards, controller.signal);
      if (controller.signal.aborted) return;
      save(generated); setSection('grammar'); setIndex(0); setReviewResults(false);
    } catch {
      if (!controller.signal.aborted) setError('Your session could not start. Please try again; your previous practice is safe.');
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  }

  function checkAnswer() {
    if (!session || !item || !draft.trim() || (session.finished && !reviewResults)) return;
    feedbackRequested.current = true;
    const correct = answersMatch(item.question, draft);
    if (result) {
      save({ ...session, answers: { ...session.answers, [item.originalIndex]: { ...result, retry: draft, retryCorrect: correct, revealed: true } } });
    } else {
      const activityType = item.question.section === 'translation' ? 'uebersetzung' : 'grammatik';
      exerciseProgressStorage.recordAttempt({ id: `${session.id}-${item.originalIndex}`, activityType, level, skillOrConcept: item.question.topic, questionSnippet: item.question.prompt, isCorrect: correct });
      if (!correct) mistakeStorage.recordMistake({ activityType, concept: item.question.topic, userMistake: draft, correction: item.question.answer, explanationEnglish: item.question.explanation, level, sourceContext: item.question.prompt });
      save({ ...session, answers: { ...session.answers, [item.originalIndex]: { answer: draft, correct } } });
    }
    setDraft(''); setTokens([]);
  }

  function revealSolution() {
    if (!session || !item || !result) return;
    feedbackRequested.current = true;
    save({ ...session, answers: { ...session.answers, [item.originalIndex]: { ...result, revealed: true } } });
  }

  function reviewCard(known: boolean) {
    if (!session || !card || typeof session.vocab[card.id] === 'boolean') return;
    flashcardStorage.recordReviewResult(card.id, known);
    save({ ...session, vocab: { ...session.vocab, [card.id]: known } });
  }

  async function assessWriting() {
    if (!session?.text.trim() || busy) return;
    setBusy('writing'); setError('');
    const controller = new AbortController();
    requestController.current = controller;
    try {
      const assessment = await evaluateDailyWriting(level, session, controller.signal);
      if (controller.signal.aborted) return;
      const latest = sessionRef.current;
      if (!latest || latest.id !== session.id) return;
      save({ ...latest, assessment, writingSkipped: false });
      exerciseProgressStorage.recordAttempt({ id: `${session.id}-writing`, activityType: 'schreiben', level, skillOrConcept: session.writing.title, questionSnippet: session.writing.instructions, isCorrect: assessment.scores.reduce((sum, value) => sum + value, 0) >= 8 });
      for (const mistake of assessment.mistakes || []) {
        if (mistake.topic && mistake.original && mistake.correction && mistake.explanation) mistakeStorage.recordMistake({ activityType: 'schreiben', concept: mistake.topic, userMistake: mistake.original, correction: mistake.correction, explanationEnglish: mistake.explanation, level });
      }
    } catch {
      if (!controller.signal.aborted) {
        const latest = sessionRef.current;
        if (!latest || latest.id !== session.id) return;
        save({ ...latest, writingSkipped: true });
        setError('Writing feedback is temporarily unavailable. Your draft is saved. You can finish this session and return for feedback later.');
      }
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  }

  function submitSection() {
    if (!session) return;
    if (currentCounts.done < currentCounts.total) {
      setMessage(`There ${currentCounts.total - currentCounts.done === 1 ? 'is' : 'are'} ${currentCounts.total - currentCounts.done} ${section === 'vocabulary' ? 'card' : 'question'}${currentCounts.total - currentCounts.done === 1 ? '' : 's'} left in this section.`);
      return;
    }
    save({ ...session, submittedSections: [...new Set([...(session.submittedSections || []), section])] });
    setMessage(`${sectionInfo[section].title} complete. One little step closer to fluency!`);
  }

  function nextSection() {
    const next = sections[sections.indexOf(section) + 1];
    if (next) navigateSection(next);
  }

  function openSession(entry: DailySession) {
    cancelFeedbackFocus();
    setSession(entry); setReviewResults(false); setError('');
    setSection(entry.position?.section || 'grammar'); setIndex(entry.position?.index || 0);
  }

  function renderQuestion(question: DailyQuestion) {
    const canAnswer = !result || (!result.correct && !result.revealed && !result.retry);
    return <div className="space-y-5">
      <div><p className="lw-eyebrow text-xs font-semibold tracking-widest uppercase text-[#76627F]">Question {index + 1} of {questions.length}</p><h3 ref={questionHeading} tabIndex={-1} className="mt-3 text-xl sm:text-2xl leading-relaxed font-semibold focus:outline-none break-words">{question.prompt}</h3></div>
      {canAnswer && <form onSubmit={event => { event.preventDefault(); checkAnswer(); }} className="space-y-4">
        {question.format === 'choice' ? <fieldset><legend className="sr-only">Choose your answer</legend><div className="grid gap-2.5">{question.options.map((option, optionIndex) => <label key={optionIndex} className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border p-4 transition-colors ${draft === option ? 'border-[#76627F] bg-[#E9DDF8]/60 ring-1 ring-[#76627F]' : 'border-purple-100 bg-white hover:bg-purple-50'}`}><input type="radio" name="daily-answer" value={option} checked={draft === option} onChange={() => setDraft(option)} className="h-4 w-4 shrink-0 accent-[#76627F]" /><span className="min-w-0 break-words leading-6">{option}</span></label>)}</div></fieldset>
          : question.format === 'order' ? <div className="space-y-3"><p className="text-sm text-[#76627F]">Tap the blocks in order. Tap a chosen block to remove it.</p><div className="min-h-24 rounded-2xl border-2 border-dashed border-purple-200 bg-purple-50/40 p-3 flex flex-wrap items-start gap-2" aria-label="Your sentence">{tokens.length ? tokens.map((token, tokenIndex) => <button type="button" key={token} className="min-h-11 rounded-xl bg-white border border-purple-200 px-3 py-2 text-left" onClick={() => { const updated = tokens.filter((_, i) => i !== tokenIndex); setTokens(updated); setDraft(updated.map(i => question.options[i]).join(' ')); }} aria-label={`Remove ${question.options[token]}`}>{question.options[token]}</button>) : <span className="text-sm text-[#76627F] p-2">Your sentence will appear here…</span>}</div><div className="flex flex-wrap gap-2">{question.options.map((option, optionIndex) => <button type="button" key={optionIndex} disabled={tokens.includes(optionIndex)} onClick={() => { const updated = [...tokens, optionIndex]; setTokens(updated); setDraft(updated.map(i => question.options[i]).join(' ')); }} className="min-h-11 rounded-xl border border-purple-200 bg-white px-3 py-2 text-left disabled:opacity-30">{option}</button>)}</div><button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm text-[#76627F]" disabled={!tokens.length} onClick={() => { setTokens([]); setDraft(''); }}><RotateCcw className="h-4 w-4" /> Start sentence again</button></div>
            : <div><label htmlFor="daily-short-answer" className="block font-medium mb-2">Your answer</label><input id="daily-short-answer" value={draft} onChange={event => setDraft(event.target.value)} autoComplete="off" spellCheck={false} className="lw-input w-full rounded-xl border border-purple-200 p-3" placeholder="Type the missing form" lang="de" /><p className="mt-2 text-sm text-[#76627F]">A little less help, now that this topic is becoming familiar.</p></div>}
        <button type="submit" className={primary} disabled={!draft.trim()}><Check className="h-4 w-4" />{result ? 'Check my correction' : 'Check answer'}</button>
      </form>}
      {result && <div ref={feedbackContainer} tabIndex={-1} aria-labelledby="daily-answer-feedback-title" aria-live="polite" className={`scroll-mt-4 rounded-2xl p-5 space-y-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#76627F] ${result.correct || result.retryCorrect ? 'bg-[#DDF1E7]/70 border border-emerald-100' : 'bg-[#FCE5D8]/60 border border-orange-100'}`}>
        <p id="daily-answer-feedback-title" className="font-semibold flex items-center gap-2">{result.correct || result.retryCorrect ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <RefreshCw className="h-5 w-5 shrink-0" />}{result.correct ? 'That’s right. Nicely done!' : result.retryCorrect ? 'You corrected it — well done!' : result.revealed ? 'Here’s how to get it right next time.' : 'Not quite. Give it another try.'}</p>
        {!result.correct && <p className="text-sm"><span className="font-semibold">Your first answer:</span> {result.answer}</p>}
        {!result.correct && !result.revealed && !result.retry && <><p className="text-sm leading-6">{question.hint || 'Read the complete sentence again. Check how the words fit together before trying a different answer.'}</p><button className={secondary} onClick={revealSolution}>Show answer & explanation</button></>}
        {(result.correct || result.revealed || !!result.retry) && <><p className="text-sm"><span className="font-semibold">Correct answer:</span> <span lang="de">{question.answer}</span></p><p className="text-sm leading-7">{question.explanation}</p><div className="rounded-xl bg-white/80 p-3 text-sm"><span className="block text-xs font-bold uppercase tracking-wider text-[#76627F] mb-1">In context</span><span lang="de">{question.example}</span></div>{!result.correct && <p className="text-xs leading-5 text-[#76627F]">Your first attempt counts for the score. Practising your correction helps you learn without changing the original result.</p>}</>}
      </div>}
    </div>;
  }

  function renderVocabulary() {
    if (!session || !card) return <div className="lw-empty text-center py-10"><Flower2 className="h-9 w-9 mx-auto text-[#76627F]" /><h3 className="mt-3 text-xl font-semibold">Your words can rest today</h3><p className="mt-2 text-sm leading-6 text-[#76627F]">No vocabulary is due for review. Add words in Vocabulary, or continue to the next section.</p></div>;
    const reverse = index % 2 === 1;
    const recorded = typeof session.vocab[card.id] === 'boolean';
    return <div className="space-y-5">
      <p className="text-sm text-[#76627F]">Card {index + 1} of {session.cards.length} · {reverse ? 'English → German' : 'German → English'}</p>
      <button type="button" onClick={() => setFlipped(!flipped)} aria-label={flipped ? 'Show the front of this flashcard' : 'Flip flashcard to reveal the answer'} aria-pressed={flipped} className="w-full min-h-60 rounded-3xl border border-purple-100 bg-gradient-to-br from-[#E9DDF8]/60 to-[#F8DDE8]/50 p-6 text-center shadow-sm transition-transform active:scale-[.99]">
        <span className="block text-xs uppercase tracking-widest text-[#76627F]">{flipped ? 'The answer' : 'Recall first, then tap to flip'}</span>
        <span className="block mt-5 text-3xl font-semibold break-words" lang={!reverse !== flipped ? 'de' : 'en'}>{flipped ? (reverse ? germanWord(card) : card.english) : (reverse ? card.english : germanWord(card))}</span>
        {flipped && <span className="block text-sm mt-4 leading-7">{card.plural && <span className="block">Plural: <span lang="de">{card.plural}</span></span>}{card.usageNote && <span className="block">{card.usageNote}</span>}{card.verbAttributes?.length ? <span className="block">{card.verbAttributes}</span> : null}</span>}
        <span className="block mt-5 text-sm text-[#76627F]">{flipped ? 'Tap to turn back' : '↻ Tap to reveal'}</span>
      </button>
      {flipped && <div className="rounded-2xl bg-purple-50/60 p-4"><p lang="de" className="leading-7">{card.exampleSentence}</p>{card.exampleSentenceEnglish && <p className="mt-1 text-sm text-[#76627F]">{card.exampleSentenceEnglish}</p>}</div>}
      {!recorded && flipped && <div className="grid grid-cols-2 gap-3"><button className={secondary} onClick={() => reviewCard(false)}><RefreshCw className="h-4 w-4" /> Practise again</button><button className={primary} onClick={() => reviewCard(true)}><Check className="h-4 w-4" /> I knew it</button></div>}
      {recorded && <p role="status" className={`rounded-xl p-3 text-sm ${session.vocab[card.id] ? 'bg-[#DDF1E7]' : 'bg-[#FCE5D8]'}`}>{session.vocab[card.id] ? 'Remembered. This word will return when its next review is due.' : 'Saved for another review. You’ll meet this word again soon.'}</p>}
    </div>;
  }

  function renderWriting() {
    if (!session) return null;
    return <div className="space-y-5">
      <div className="rounded-2xl border border-rose-100 bg-[#FFF9F5] p-5"><p className="lw-eyebrow text-xs uppercase tracking-widest text-[#76627F]">Goethe-style practice · {session.writing.words}</p><h3 ref={questionHeading} tabIndex={-1} className="mt-2 text-2xl font-semibold focus:outline-none">{session.writing.title}</h3><p className="mt-3 text-sm leading-7">{session.writing.instructions}</p><ul className="mt-4 space-y-2">{session.writing.points.map((point, pointIndex) => <li key={pointIndex} className="flex gap-2 text-sm leading-6"><span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F8DDE8] text-xs font-bold">{pointIndex + 1}</span><span>{point}</span></li>)}</ul><p className="mt-3 text-xs text-[#76627F]">The suggested length is a practice target.</p></div>
      <div><div className="flex justify-between gap-3 mb-2"><label htmlFor="daily-writing" className="font-semibold">Your response</label><span className="text-sm text-[#76627F]">{wordCount} words</span></div><textarea id="daily-writing" lang="de" spellCheck maxLength={12000} rows={10} value={session.text} readOnly={!!session.assessment} disabled={busy === 'writing'} onChange={event => save({ ...session, text: event.target.value, writingSkipped: false })} placeholder="Liebe Frau …" className="lw-input w-full min-h-64 resize-y rounded-2xl border border-purple-200 p-4 leading-8 bg-[repeating-linear-gradient(transparent,transparent_31px,#ede5ef_31px,#ede5ef_32px)]" /><p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#76627F]"><Save className="h-3.5 w-3.5" />{saveError ? 'Saving needs attention' : 'Draft saved on this device'}</p></div>
      {session.assessment ? <WritingFeedback session={session} /> : <><div className="flex flex-wrap gap-3"><button className={primary} disabled={busy === 'writing' || !session.text.trim()} onClick={assessWriting}>{busy === 'writing' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{busy === 'writing' ? 'Reading your response…' : 'Get writing feedback'}</button><button className={secondary} disabled={busy === 'writing'} onClick={() => { save({ ...session, writingSkipped: true }); setMessage('Your writing is saved for later. It will not receive a score until it has been evaluated.'); }}>Save writing for later</button></div><p className="text-xs leading-6 text-[#76627F]">Feedback considers grammar, vocabulary, sentence structure, task completion, and spelling. Unassessed writing is never included as a zero.</p>{session.writingSkipped && <p role="status" className="rounded-xl bg-[#DCEBFA]/60 p-3 text-sm">Writing saved · feedback pending. You can finish the other sections.</p>}{session.writingSkipped && session.writing.model && <details className="rounded-xl border border-purple-100 p-4"><summary className="min-h-7 cursor-pointer text-sm font-semibold">Compare with a sample answer</summary><p className="mt-3 text-xs text-[#76627F]">This authored example is for study. It is not an evaluation of your response.</p><p lang="de" className="mt-3 whitespace-pre-wrap leading-8">{session.writing.model}</p></details>}</>}
    </div>;
  }

  function renderResults() {
    if (!session || !summary) return null;
    const topicResults = [...new Set(session.questions.filter(question => question.section === 'grammar').map(question => question.topic))].map(topic => {
      const attempts = session.questions.map((question, questionIndex) => ({ question, answer: session.answers[questionIndex] })).filter(entry => entry.question.topic === topic && entry.question.section === 'grammar');
      return { topic, correct: attempts.filter(entry => entry.answer?.correct).length, total: attempts.length };
    }).sort((a, b) => b.correct / b.total - a.correct / a.total);
    const mistakes = session.questions.map((question, questionIndex) => ({ question, answer: session.answers[questionIndex] })).filter(entry => entry.answer && !entry.answer.correct);
    const missedCards = session.cards.filter(entry => session.vocab[entry.id] === false);
    const newCards = session.cards.filter(entry => entry.timesReviewed === 0 && typeof session.vocab[entry.id] === 'boolean');
    const parts = [{ key: 'grammar', label: 'Grammar', score: summary.grammar }, { key: 'vocabulary', label: 'Vocabulary', score: summary.vocabulary }, { key: 'translation', label: 'Translation', score: summary.translation }, { key: 'writing', label: 'Writing', score: summary.writing }, { key: 'revision', label: 'Mistake revision', score: summary.revision }].filter(part => !session.extra || part.key === 'grammar');
    return <div className="space-y-5">
      <div className={`${panel} text-center relative overflow-hidden bg-gradient-to-br from-[#F8DDE8]/50 to-[#E9DDF8]/70`}><Sparkles aria-hidden="true" className="mx-auto h-9 w-9 text-[#76627F] lw-celebrate" /><p className="mt-4 text-sm text-[#76627F]">Session {sessionNumber} complete</p><h2 className="mt-2 text-3xl font-semibold">One little step closer to fluency.</h2><p className="mt-4 text-5xl font-bold">{formatScore(summary.overall)}</p><p className="mt-2 text-sm text-[#76627F]">Average of assessed sections · first attempts</p>{summary.pendingWriting && <p className="mt-3 mx-auto max-w-lg text-sm leading-6">Writing feedback is pending and is not included in this score. Your draft is saved.</p>}<div className="mt-6 flex flex-wrap justify-center gap-3"><button className={primary} onClick={() => { setSession(undefined); setReviewResults(false); }}>Back to practice</button><button className={secondary} onClick={() => { setReviewResults(true); navigateSection(summary.pendingWriting ? 'writing' : 'grammar'); }}>{summary.pendingWriting ? 'Return to writing' : 'Review my answers'}</button></div></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{parts.map(part => <div key={part.key} className="rounded-2xl border border-purple-100 bg-white p-4"><p className="text-sm text-[#76627F]">{part.label}</p><p className="mt-1 text-2xl font-semibold">{part.key === 'writing' && summary.writingOutOf10 !== null ? `${summary.writingOutOf10}/10` : formatScore(part.score)}</p>{part.score !== null && <div className="h-1.5 mt-3 rounded-full bg-purple-50"><div className="h-full rounded-full bg-[#76627F]" style={{ width: `${part.score}%` }} /></div>}</div>)}</div>
      <div className="grid gap-5 md:grid-cols-2"><div className={panel}><h3 className="font-semibold flex items-center gap-2"><Trophy className="h-5 w-5 text-[#76627F]" /> Strongest areas</h3><ul className="mt-4 space-y-2">{topicResults.filter(topic => topic.correct / topic.total >= .8).slice(0, 3).map(topic => <li key={topic.topic} className="flex justify-between gap-3 text-sm"><span>{topic.topic}</span><span className="font-semibold">{topic.correct}/{topic.total}</span></li>)}</ul>{!topicResults.some(topic => topic.correct / topic.total >= .8) && <p className="mt-3 text-sm leading-6 text-[#76627F]">You’re building a foundation. Your next session will give these topics more practice.</p>}</div><div className={panel}><h3 className="font-semibold flex items-center gap-2"><Target className="h-5 w-5 text-[#76627F]" /> Next time, focus on</h3><p className="mt-4 text-sm leading-7">{topicResults.filter(topic => topic.correct / topic.total < .8).map(topic => topic.topic).join(', ') || 'Keep practising these topics. Consistent results over several sessions unlock more independent exercises.'}</p>{missedCards.length > 0 && <p className="mt-3 text-sm text-[#76627F]">{missedCards.length} vocabulary {missedCards.length === 1 ? 'word is' : 'words are'} scheduled for review.</p>}</div></div>
      {!!newCards.length && <div className={panel}><h3 className="font-semibold">Words you met today</h3><p className="mt-2 text-sm text-[#76627F]">One good recall is a start. More spaced reviews build a lasting memory.</p><div className="mt-4 flex flex-wrap gap-2">{newCards.map(entry => <span key={entry.id} lang="de" className="rounded-full bg-[#E9DDF8]/70 px-3 py-2 text-sm">{germanWord(entry)}</span>)}</div></div>}
      {!!mistakes.length && <details className={panel}><summary className="cursor-pointer font-semibold min-h-7">Review {mistakes.length} {mistakes.length === 1 ? 'mistake' : 'mistakes'} and explanations</summary><div className="mt-5 divide-y divide-purple-100">{mistakes.map(({ question, answer }, mistakeIndex) => <article key={mistakeIndex} className="py-4 first:pt-0 space-y-2"><p className="font-medium">{question.prompt}</p><p className="text-sm text-[#76627F]">Your answer: {answer.answer}</p><p className="text-sm"><strong>Correct answer:</strong> <span lang="de">{question.answer}</span></p><p className="text-sm leading-7">{question.explanation}</p></article>)}</div></details>}
    </div>;
  }

  return <section aria-labelledby="daily-title" className="w-full max-w-5xl mx-auto px-4 py-6 sm:px-6 sm:py-8 space-y-6 text-[#45414A]">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><p className="lw-eyebrow text-xs uppercase font-semibold tracking-widest text-[#76627F]">Your daily learning ritual</p><h1 id="daily-title" className="mt-2 text-3xl sm:text-4xl font-semibold">Daily Adaptive Practice</h1><p className="mt-2 max-w-xl text-sm sm:text-base leading-7 text-[#76627F]">A little grammar, a few words, and a fresh opportunity to grow. Your practice follows your progress.</p></div><span className="lw-chip rounded-full bg-[#E9DDF8] px-4 py-2 text-sm font-semibold">{level === 'B1' ? 'B1 Practice Tests' : `${level} practice`}</span></header>
    {(error || saveError) && <div role="alert" className="lw-alert rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm leading-7">{saveError || error}</div>}
    {!session ? <>
      {unfinished && <div className={`${panel} flex flex-wrap items-center justify-between gap-4 bg-[#DCEBFA]/40`}><div><p className="font-semibold">Your unfinished practice is waiting</p><p className="text-sm mt-1 text-[#76627F]">{formatDate(unfinished.date)} · {getDailySummary(unfinished).answered} of {getDailySummary(unfinished).total} activities saved</p></div><button className={primary} onClick={() => openSession(unfinished)}>Continue practice <ArrowRight className="h-4 w-4" /></button></div>}
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className={panel}><div className="flex items-center gap-3"><span className="rounded-2xl bg-[#F8DDE8] p-3"><Flower2 className="h-6 w-6 text-[#76627F]" /></span><div><h2 className="text-2xl font-semibold">Make time for your German.</h2><p className="text-sm text-[#76627F] mt-1">{formatDate(localDate())} · {difficultyLabel}</p></div></div><p className="mt-5 text-sm leading-7 text-[#76627F]">Start with the suggested topics, or choose your own. Most questions only need a tap. Writing is the one place to put your thoughts into words.</p><dl className="grid grid-cols-2 gap-3 mt-5">{[[`${count}`, 'grammar questions'], [`${dueCount}`, 'words due for review'], ['5', 'translations'], ['1', 'writing prompt']].map(([value, label]) => <div key={label} className="rounded-2xl bg-purple-50/60 p-4"><dt className="text-xs text-[#76627F]">{label}</dt><dd className="mt-1 text-xl font-semibold">{value}</dd></div>)}</dl><div className="mt-6 flex flex-col sm:flex-row gap-3"><button className={`${primary} flex-1`} disabled={!selected.length || !!busy} onClick={() => generate(false)}>{busy === 'generate' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{busy === 'generate' ? 'Preparing your practice…' : 'Start daily practice'}</button></div><p className="mt-3 text-xs text-[#76627F] flex items-center gap-1.5"><Save className="h-3.5 w-3.5" />Progress saves on this device. Pause whenever you need.</p></div>
        <div className={panel}><p className="lw-eyebrow text-xs uppercase tracking-widest text-[#76627F]">Make it yours</p><h2 className="mt-2 text-xl font-semibold">Your grammar topics</h2><p className="mt-2 text-sm leading-6 text-[#76627F]">{selected.length} selected · at least two questions for every topic.</p><details className="mt-4 group"><summary className="cursor-pointer min-h-11 flex items-center justify-between gap-2 font-semibold text-sm rounded-xl bg-[#E9DDF8]/50 px-4 py-3">Choose topics <ChevronDown className="h-4 w-4 group-open:rotate-180 transition-transform" /></summary><div className="flex gap-4 py-3 text-sm"><button className="min-h-11 underline underline-offset-4" onClick={() => setSelected(DAILY_TOPICS[level])}>Select all</button><button className="min-h-11 underline underline-offset-4" onClick={() => setSelected([])}>Clear</button></div><div className="grid gap-2">{DAILY_TOPICS[level].map(topic => <label key={topic} className="flex min-h-12 items-center gap-3 rounded-xl border border-purple-100 p-3 text-sm cursor-pointer"><input type="checkbox" className="h-4 w-4 accent-[#76627F]" checked={selected.includes(topic)} onChange={() => setSelected(values => values.includes(topic) ? values.filter(value => value !== topic) : [...values, topic])} /><span className="min-w-0 break-words">{topic}</span>{weak.includes(topic) && <span className="ml-auto shrink-0 text-[10px] bg-[#FCE5D8] rounded-full px-2 py-1">Review</span>}</label>)}</div></details><div className="mt-4 flex flex-wrap gap-1.5">{selected.slice(0, 5).map(topic => <span key={topic} className="rounded-full bg-purple-50 px-2.5 py-1.5 text-xs">{topic}</span>)}{selected.length > 5 && <span className="rounded-full bg-purple-50 px-2.5 py-1.5 text-xs">+{selected.length - 5} more</span>}</div>{!selected.length && <p className="mt-3 text-sm text-rose-700" role="status">Choose at least one topic to start.</p>}<div className="mt-5 pt-5 border-t border-purple-100"><p className="text-sm font-semibold">Have a few minutes?</p><p className="mt-1 text-sm leading-6 text-[#76627F]">Practise just your selected grammar topics.</p><button className={`${secondary} mt-3 w-full`} disabled={!selected.length || !!busy} onClick={() => generate(true)}><Target className="h-4 w-4" /> Start a focused practice</button></div></div>
      </div>
      <details className="rounded-2xl border border-purple-100 bg-white/70 p-4"><summary className="cursor-pointer min-h-7 text-sm font-semibold">How does the practice adapt?</summary><p className="mt-3 text-sm leading-7 text-[#76627F]">Each grammar topic grows separately. Three consistently strong sessions unlock less assistance; further consistency brings harder challenges. Weak topics get extra questions without lowering everything else. Missed vocabulary returns through spaced review. Writing is scored only after it receives feedback.</p></details>
    </> : isResults ? renderResults() : <>
      <div className="flex flex-wrap justify-between gap-3 items-center"><div><p className="text-sm font-semibold">{session.extra ? 'Focused practice' : `Session ${sessionNumber}`} · {formatDate(session.date)}</p><p className="mt-1 text-xs text-[#76627F]">{difficultyLabel} · {saveError ? 'Saving needs attention' : 'Progress saved on this device'}</p></div><button className={secondary} disabled={!!busy} onClick={() => { setSession(undefined); setReviewResults(false); }}>Save & leave <Save className="h-4 w-4" /></button></div>
      <div><div className="flex justify-between text-xs text-[#76627F] mb-2"><span>Your session progress</span><span>{summary?.answered}/{summary?.total}</span></div><progress aria-label="Session progress" className="w-full h-2 rounded-full overflow-hidden accent-[#76627F]" max={summary?.total || 1} value={summary?.answered || 0} /></div>
      {session.source === 'practice-bank' && <p className="text-xs leading-6 text-[#76627F] rounded-xl bg-[#DCEBFA]/40 px-4 py-2">Built-in practice collection · Your answers and reviews count towards your progress. Personalized writing feedback may be temporarily unavailable.</p>}
      <div className="grid gap-5 lg:grid-cols-[200px_minmax(0,1fr)]">
        <nav aria-label="Practice sections" className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex lg:flex-col lg:self-start">{sections.map((part, partIndex) => { const Icon = sectionInfo[part].icon; const progress = sectionCounts(session, part); const finished = progress.done === progress.total; return <button key={part} disabled={!!busy} onClick={() => navigateSection(part)} aria-current={section === part ? 'step' : undefined} className={`min-h-16 flex items-center gap-3 p-3 text-left rounded-2xl border ${section === part ? 'border-[#76627F] bg-[#E9DDF8]/70' : 'border-purple-100 bg-white hover:bg-purple-50'}`}><span className={`rounded-xl p-2 shrink-0 ${section === part ? 'bg-white/70' : 'bg-purple-50'}`}>{finished ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}</span><span className="min-w-0"><span className="block text-sm font-semibold">{partIndex + 1}. {sectionInfo[part].title}</span><span className="block mt-0.5 text-xs text-[#76627F]">{progress.total ? `${progress.done}/${progress.total} complete` : 'Nothing due'}</span></span></button>; })}</nav>
        <div className={`${panel} min-w-0`}><div className="border-b border-purple-100 pb-5 mb-6"><p className="lw-eyebrow text-xs tracking-widest uppercase text-[#76627F]">{sectionInfo[section].german}</p><h2 className="mt-1 text-2xl font-semibold">{sectionInfo[section].title}</h2><p className="text-sm leading-7 text-[#76627F] mt-2">{sectionInfo[section].intro}</p></div>
          {section === 'writing' ? renderWriting() : section === 'vocabulary' ? renderVocabulary() : item ? renderQuestion(item.question) : <div className="lw-empty py-8 text-center"><CheckCircle2 className="h-9 w-9 mx-auto text-[#76627F]" /><h3 className="mt-3 text-xl font-semibold">A fresh start</h3><p className="mt-2 text-sm leading-6 text-[#76627F]">There are no extra revision questions in this session. Future sessions can add fresh exercises for the topics you find difficult.</p></div>}
          {section !== 'writing' && totalItems > 0 && <div className="mt-6 space-y-4"><div className="flex items-center justify-between gap-3"><button className={secondary} disabled={index === 0} onClick={() => navigateSection(section, index - 1)} aria-label="Previous question"><ArrowLeft className="h-4 w-4" /><span className="hidden sm:inline">Previous</span></button><span className="text-sm text-[#76627F]">{index + 1} / {totalItems}</span><button className={secondary} disabled={index + 1 >= totalItems} onClick={() => navigateSection(section, index + 1)}><span>Next</span><ArrowRight className="h-4 w-4" /></button></div><details><summary className="min-h-11 cursor-pointer text-sm font-semibold py-3">Jump to a {section === 'vocabulary' ? 'card' : 'question'}</summary><div className="mt-2 grid grid-cols-5 sm:grid-cols-8 gap-2">{Array.from({ length: totalItems }, (_, questionIndex) => { const answered = section === 'vocabulary' ? typeof session.vocab[session.cards[questionIndex].id] === 'boolean' : !!session.answers[questions[questionIndex].originalIndex]; return <button key={questionIndex} aria-label={`${section === 'vocabulary' ? 'Card' : 'Question'} ${questionIndex + 1}${answered ? ', answered' : ', unanswered'}`} aria-current={index === questionIndex ? 'true' : undefined} className={`min-h-11 rounded-xl text-sm border ${index === questionIndex ? 'border-[#76627F] ring-1 ring-[#76627F]' : 'border-purple-100'} ${answered ? 'bg-[#DDF1E7]' : 'bg-white'}`} onClick={() => navigateSection(section, questionIndex)}>{questionIndex + 1}</button>; })}</div></details></div>}
          <div className="mt-6 border-t border-purple-100 pt-5"><div className="flex flex-wrap gap-3"><button className={currentCounts.done === currentCounts.total ? primary : secondary} onClick={submitSection} disabled={busy === 'writing'}><CheckCircle2 className="h-4 w-4" /> Submit section</button>{sections.indexOf(section) < sections.length - 1 && <button className={secondary} onClick={nextSection} disabled={busy === 'writing'}>Next section <ChevronRight className="h-4 w-4" /></button>}</div>{message && <p role="status" className="text-sm mt-3 leading-6 text-[#76627F]">{message}</p>}</div>
        </div>
      </div>
      <div className={`${panel} flex flex-wrap items-center justify-between gap-4`}><div><h2 className="font-semibold">{session.finished ? 'Your results are saved' : 'Ready to see your results?'}</h2><p className="text-sm mt-1 leading-6 text-[#76627F]">{summary && summary.answered === summary.total ? 'You’ve completed the available activities. Take a moment to see what you’ve learned.' : 'Complete the questions and cards. Writing can be saved for feedback later.'}</p></div><button className={primary} disabled={!summary || summary.answered < summary.total || !!busy} onClick={() => { save({ ...session, finished: true, finishedAt: session.finishedAt || new Date().toISOString() }); setReviewResults(false); }}><Trophy className="h-4 w-4" />{session.finished ? 'View results' : 'Finish & see results'}</button></div>
    </>}
    {(!session || isResults) && <section className={panel} aria-labelledby="practice-history"><div className="flex items-center gap-2"><History className="h-5 w-5 text-[#76627F]" /><h2 id="practice-history" className="text-xl font-semibold">Your practice journal</h2></div><p className="mt-2 text-sm text-[#76627F]">Saved {level} sessions, ready to revisit.</p>{history.filter(entry => !entry.finished).length > 1 && <details className="mt-4 rounded-xl border border-purple-100 p-3"><summary className="cursor-pointer min-h-8 text-sm font-semibold">Earlier saved drafts</summary><div className="mt-2 space-y-2">{history.filter(entry => !entry.finished && entry.id !== unfinished?.id).map(entry => <button key={entry.id} className="w-full min-h-12 flex items-center justify-between gap-3 rounded-xl bg-purple-50 p-3 text-left text-sm" onClick={() => openSession(entry)}><span>{formatDate(entry.date)} · {getDailySummary(entry).answered}/{getDailySummary(entry).total} saved</span><span className="font-semibold">Resume</span></button>)}</div></details>}{completed.length ? <><div className="grid grid-cols-3 gap-2 mt-4">{[1, 7, 30].map(days => { const now = new Date(); const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1).getTime(); const recent = completed.filter(entry => { const time = new Date(`${entry.date}T12:00:00`).getTime(); return time >= start && time <= now.getTime() + 86_400_000; }); const scores = recent.map(entry => getDailySummary(entry).overall).filter((score): score is number => score !== null); return <div key={days} className="rounded-2xl bg-purple-50/60 p-3"><p className="text-xs text-[#76627F]">{days === 1 ? 'Today' : `${days} days`}</p><p className="mt-1 font-semibold">{recent.length} {recent.length === 1 ? 'session' : 'sessions'}</p><p className="mt-1 text-xs text-[#76627F]">{scores.length ? `${Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)}% average` : 'No score yet'}</p></div>; })}</div><details className="mt-4" open={completed.length <= 3}><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">View {completed.length} completed {completed.length === 1 ? 'session' : 'sessions'}</summary><div className="divide-y divide-purple-100">{completed.map(entry => <button key={entry.id} className="w-full flex items-center justify-between gap-4 text-left py-4 min-h-16" onClick={() => openSession(entry)}><span><span className="block font-medium text-sm">{formatDate(entry.date)}{entry.extra ? ' · Focused practice' : ''}</span><span className="block mt-1 text-xs text-[#76627F]">{getDailySummary(entry).pendingWriting ? 'Writing feedback pending' : 'View scores and feedback'}</span></span><span className="flex items-center gap-2 shrink-0 font-semibold text-sm">{formatScore(getDailySummary(entry).overall)}<ChevronRight className="h-4 w-4" /></span></button>)}</div></details></> : <div className="mt-4 rounded-2xl bg-[#F8DDE8]/30 p-5 flex gap-3 items-start"><Sparkles className="h-5 w-5 text-[#76627F] shrink-0" /><p className="text-sm leading-7 text-[#76627F]">Your first session starts your story. Results, corrections and progress will appear here after you practise.</p></div>}</section>}
  </section>;
}
