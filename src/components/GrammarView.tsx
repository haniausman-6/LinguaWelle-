import { buildDailyPractice } from '../data/dailyPracticeBank.ts';
import { getGrammarLessons, resolveGrammarTopicId, GRAMMAR_PRACTICE_TOPICS } from '../data/grammarLessons.ts';
import { fetchLearning } from '../services/moduleRequest.ts';
import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  CheckCircle2,
  XCircle,
  Volume2,
  Zap,
  AlertCircle,
  ArrowRight,
  Sparkles,
  Loader2,
  Check,
  TrendingUp,
} from 'lucide-react';
import { CEFRLevel, GrammarTopic } from '../types.ts';
import { LEVEL_GRAMMAR } from '../data/levelCurriculum.ts';
import { CEFR_LEVELS } from '../data/levels.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';
import { exerciseProgressStorage } from '../services/exerciseProgressStorage.ts';

interface GrammarViewProps {
  currentLevel: CEFRLevel;
  initialTopicId?: string;
  onNavigateActivity?: (activity: any) => void;
}

interface GrammarChallenge {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficultySublevel?: number;
}

export const GrammarView: React.FC<GrammarViewProps> = ({ currentLevel, initialTopicId, onNavigateActivity }) => {
  const topics = getGrammarLessons(currentLevel);
  const levelInfo = CEFR_LEVELS[currentLevel];

  const [selectedTopicId, setSelectedTopicId] = useState<string>(resolveGrammarTopicId(initialTopicId) || topics[0]?.id || '');
  const [testedAnswers, setTestedAnswers] = useState<Record<string, { selected: number; isCorrect: boolean }>>({});
  const [dynamicChallenges, setDynamicChallenges] = useState<Record<string, GrammarChallenge>>({});
  const [isGeneratingChallenge, setIsGeneratingChallenge] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [, setProgressTick] = useState(0);

  // Subscribe to mastery progress updates
  useEffect(() => {
    const unsub = exerciseProgressStorage.subscribe(() => {
      setProgressTick((prev) => prev + 1);
    });
    return unsub;
  }, []);

  // Sync selected topic when level changes
  useEffect(() => {
    if (topics.length > 0) {
      const requested = resolveGrammarTopicId(initialTopicId);
      setSelectedTopicId(topics.some(topic => topic.id === requested) ? requested! : topics[0].id);
    }
  }, [currentLevel, initialTopicId]);

  const activeTopic = topics.find((t: GrammarTopic) => t.id === selectedTopicId) || topics[0];

  const handleSpeak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'de-DE';
      utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  };

  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);

  // Base challenges per topic
  const getTopicBaseChallenge = (topicId: string): GrammarChallenge => {
    if (topicId === 'a1-word-order') {
      return {
        question: 'Welcher Satz ist grammatisch korrekt (Verb an Position 2)?',
        options: [
          'Ich trinke heute gerne Kaffee.',
          'Heute ich trinke gerne Kaffee.',
          'Ich heute trinke gerne Kaffee.',
        ],
        correctIndex: 0,
        explanation:
          'In German main clauses, the conjugated verb MUST occupy position 2. If "Heute" is first, "trinke" comes immediately second ("Heute trinke ich...").',
        difficultySublevel: 1,
      };
    }
    if (topicId === 'a1-accusative') {
      return {
        question: 'Welcher Artikel steht im Akkusativ Maskulin ("der Tisch")?',
        options: ['den', 'dem', 'des', 'die'],
        correctIndex: 0,
        explanation:
          'In the accusative case (direct object), masculine "der" changes to "den" (e.g., "Ich sehe den Tisch").',
        difficultySublevel: 1,
      };
    }
    if (topicId === 'a2-subordinate-weil') {
      return {
        question: 'Wo steht das konjugierte Verb im Nebensatz mit "weil"?',
        options: [
          'Ganz am Ende des Nebensatzes',
          'Direkt nach der Konjunktion (Position 2)',
          'Am Satzanfang',
        ],
        correctIndex: 0,
        explanation:
          'Subordinating conjunctions like "weil" or "dass" send the conjugated verb to the very end of the clause.',
        difficultySublevel: 1,
      };
    }
    if (topicId === 'b1-konjunktiv-ii') {
      return {
        question: 'Welche Form drückt einen höflichen Wunsch aus?',
        options: [
          'Ich hätte gerne ein Glas Wasser.',
          'Ich habe gerne ein Glas Wasser.',
          'Ich hatte gerne ein Glas Wasser.',
        ],
        correctIndex: 0,
        explanation:
          '"Ich hätte gerne..." (Konjunktiv II of haben) expresses a polite subjunctive request ("I would like to have...").',
        difficultySublevel: 1,
      };
    }
    const remaining: Record<string, GrammarChallenge> = {
      'a1-gram-1': { question: 'Du ___ jeden Tag Deutsch.', options: ['lerne', 'lernst', 'lernen'], correctIndex: 1, explanation: 'A regular present-tense verb takes -st with du: lernen → du lernst.' },
      'a1-gram-3': { question: 'Which yes/no question has the correct word order?', options: ['Du kommst heute?', 'Heute du kommst?', 'Kommst du heute?'], correctIndex: 2, explanation: 'A neutral yes/no question starts with the conjugated verb: Kommst du heute? The subject du follows the verb.' },
      'a1-gram-5': { question: 'Ich habe heute ___ Zeit.', options: ['keine', 'nicht', 'keinen'], correctIndex: 0, explanation: 'Zeit is a feminine noun without an article here. Use keine to negate it: Ich habe keine Zeit.' },
      'a2-gram-3': { question: 'Jeden Morgen ___ ich um sieben Uhr ___.', options: ['aufstehe / –', 'stehe / auf', 'stehe auf / –'], correctIndex: 1, explanation: 'Aufstehen is separable. In a main clause the conjugated verb stehe is in position two, and auf goes at the end.' },
      'a2-gram-4': { question: 'Das Buch liegt auf ___ Tisch.', options: ['den', 'der', 'dem'], correctIndex: 2, explanation: 'Liegt describes where the book is. A location uses the dative with auf, so masculine der Tisch becomes dem Tisch.' },
      'b1-gram-3': { question: 'Es regnet. Trotzdem ___ wir spazieren.', options: ['gehen', 'wir gehen', 'zu gehen'], correctIndex: 0, explanation: 'Trotzdem connects a new main clause and occupies its first position. The conjugated verb gehen must follow in position two.' },
      'b1-gram-4': { question: 'Die E-Mail ___ gestern verschickt.', options: ['wird', 'wurde', 'werden'], correctIndex: 1, explanation: 'The past process passive uses wurde/wurden plus the past participle. Singular die E-Mail takes wurde: Die E-Mail wurde verschickt.' },
      'b2-gram-3': { question: 'Das Problem lässt sich leicht ___.', options: ['gelöst', 'zu lösen', 'lösen'], correctIndex: 2, explanation: 'Sich lassen plus an infinitive expresses possibility. It takes the infinitive without zu: Das Problem lässt sich lösen.' },
      'a2-perfekt': { question: 'Gestern ___ ich nach Berlin gefahren.', options: ['habe', 'bin', 'ist'], correctIndex: 1, explanation: 'Fahren uses sein here because the subject travels from one place to another: Ich bin nach Berlin gefahren.' },
      'b1-relativsaetze': { question: 'Das ist die Kollegin, mit ___ ich gesprochen habe.', options: ['die', 'den', 'der'], correctIndex: 2, explanation: 'Mit takes the dative. The relative pronoun refers to die Kollegin, a feminine noun, so its dative form is der. The conjugated verb habe goes at the end.' },
      'b2-connectors': { question: 'Je mehr wir üben, ___ sprechen wir.', options: ['desto flüssiger', 'als auch flüssiger', 'weder flüssiger'], correctIndex: 0, explanation: 'Je … desto connects two changes: the more we practise, the more fluently we speak. Each half uses a comparative.' },
      'b2-nomen-verb': { question: 'Wir müssen heute eine Entscheidung ___.', options: ['machen', 'treffen', 'geben'], correctIndex: 1, explanation: 'Eine Entscheidung treffen is the fixed noun–verb expression for making a decision. After müssen, the infinitive treffen goes at the end.' },
    };
    if (remaining[topicId]) return remaining[topicId];
    return {
      question: `Wende die Regel an: "${activeTopic?.keyRule || 'Hauptsatz'}"`,
      options: [
        activeTopic?.examples[0]?.german || 'Ich lerne jeden Tag.',
        'Jeden Tag ich lerne Deutsch.',
        'Lerne ich jeden Tag Deutsch gerne.',
      ],
      correctIndex: 0,
      explanation: activeTopic?.explanationEnglish || 'Follow standard German syntax and conjugation rules.',
      difficultySublevel: 1,
    };
  };

  const challenge = activeTopic
    ? dynamicChallenges[activeTopic.id] || getTopicBaseChallenge(activeTopic.id)
    : null;
  const currentAnswer = activeTopic ? testedAnswers[activeTopic.id] : null;
  const topicMasteryStatus = activeTopic ? exerciseProgressStorage.getStatus(`grammar-${activeTopic.id}`) : 'new';
  const topicSublevel = activeTopic
    ? exerciseProgressStorage.getDifficultySublevel(`grammar-${activeTopic.id}`, currentLevel)
    : 1;

  const handleSelectChallenge = (optionIdx: number) => {
    if (!activeTopic || !challenge || currentAnswer) return;
    const isCorrect = optionIdx === challenge.correctIndex;
    setTestedAnswers((prev) => ({
      ...prev,
      [activeTopic.id]: { selected: optionIdx, isCorrect },
    }));

    // Record progress in exerciseProgressStorage
    exerciseProgressStorage.recordAttempt({
      id: `grammar-${activeTopic.id}`,
      activityType: 'grammatik',
      level: currentLevel,
      skillOrConcept: `${activeTopic.title} (${activeTopic.germanTitle})`,
      questionSnippet: challenge.question,
      isCorrect,
    });

    if (!isCorrect) {
      mistakeStorage.recordMistake({
        activityType: 'grammatik',
        category: 'grammar',
        concept: `${activeTopic.title} (${activeTopic.germanTitle})`,
        userMistake: challenge.options[optionIdx],
        correction: challenge.options[challenge.correctIndex],
        explanationEnglish: challenge.explanation,
        level: currentLevel,
        sourceContext: challenge.question,
      });
    }
  };

  // Generate a BRAND NEW challenge testing the same grammar rule
  const handleGenerateFreshGrammarDrill = async () => {
    if (!activeTopic || !challenge) return;
    setIsGeneratingChallenge(true);
    setFeedbackMessage(null);

    try {
      const res = await fetchLearning('/api/adaptive/generate-grammar-challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: currentLevel,
          topicId: activeTopic.id,
          topicTitle: activeTopic.title,
          keyRule: activeTopic.keyRule,
          excludeQuestions: [challenge.question],
          difficultySublevel: topicSublevel,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to generate fresh grammar challenge');
      }

      const newChallenge: GrammarChallenge = await res.json();
      if (!newChallenge?.question || !Array.isArray(newChallenge.options) || newChallenge.options.length < 2 || !Number.isInteger(newChallenge.correctIndex) || !newChallenge.options[newChallenge.correctIndex] || !newChallenge.explanation) throw new Error('That question was incomplete. Please try again.');
      setDynamicChallenges((prev) => ({
        ...prev,
        [activeTopic.id]: newChallenge,
      }));

      // Clear tested answer so the user can immediately answer the new exercise
      setTestedAnswers((prev) => {
        const next = { ...prev };
        delete next[activeTopic.id];
        return next;
      });

      setFeedbackMessage('Your next question is ready.');
    } catch (e) {
      console.error('Error generating grammar challenge:', e);
      const bankTopic = GRAMMAR_PRACTICE_TOPICS[activeTopic.id];
      const bankQuestion = bankTopic ? buildDailyPractice({ level: currentLevel, topics: [bankTopic], count: 6, extra: true, seed: `${activeTopic.id}-${Date.now()}`, previous: [challenge.question] }).questions.find(question => question.format === 'choice' && question.options.includes(question.answer)) : undefined;
      if (bankQuestion) {
        setDynamicChallenges(previous => ({ ...previous, [activeTopic.id]: { question: bankQuestion.prompt, options: bankQuestion.options, correctIndex: bankQuestion.options.indexOf(bankQuestion.answer), explanation: bankQuestion.explanation } }));
        setTestedAnswers(previous => { const next = { ...previous }; delete next[activeTopic.id]; return next; });
        setFeedbackMessage('The AI tutor is unavailable, so here is a question from the built-in practice bank for this topic.');
      } else setFeedbackMessage(e instanceof Error ? e.message : 'New questions are unavailable. You can keep using this lesson.');
    } finally {
      setIsGeneratingChallenge(false);
      setTimeout(() => setFeedbackMessage(null), 4000);
    }
  };

  return (
    <div id="grammar-view" className="min-w-0 min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 max-w-5xl mx-auto w-full space-y-6">
      {/* Header Banner */}
      <div className="lw-module-intro bg-white dark:bg-stone-900 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
              Grammar
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300">
              {currentLevel}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-1">
            Choose a topic, read the rule and examples, then try the quick check. Explanations are in English, so every answer helps you learn.
          </p>
        </div>
      </div>

      {feedbackMessage && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2 shadow-2xs animate-in fade-in">
          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackMessage}</span>
        </div>
      )}

      {/* Main Grid: Topic Nav + Topic Details */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left: Topic Selector List */}
        <div className="md:col-span-4 min-w-0 space-y-2">
          <label className="md:hidden block text-sm font-semibold">Choose a grammar topic
            <select aria-label="Grammar topic" className="lw-input w-full mt-2" value={activeTopic?.id || ''} onChange={event => setSelectedTopicId(event.target.value)}>{topics.map(topic => <option key={topic.id} value={topic.id}>{topic.title}</option>)}</select>
          </label>
          <div className="hidden md:block space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-400 block px-1">
            Grammar Topics
          </span>
          {topics.map((topic: GrammarTopic) => {
            const isSelected = topic.id === activeTopic?.id;
            const status = exerciseProgressStorage.getStatus(`grammar-${topic.id}`);

            return (
              <button
                key={topic.id}
                onClick={() => setSelectedTopicId(topic.id)}
                aria-pressed={isSelected}
                className={`w-full text-left p-3.5 rounded-xl border transition-all flex flex-col gap-1 active:scale-98 ${
                  isSelected
                    ? 'bg-amber-50/90 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 shadow-xs'
                    : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 hover:border-amber-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-900 dark:text-stone-100">
                    {topic.title}
                  </span>
                  <div className="flex items-center gap-1">
                    {status === 'mastered' && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center gap-0.5">
                        <Check className="w-2.5 h-2.5" /> Done
                      </span>
                    )}
                    {status === 'needs_review' && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                        Review
                      </span>
                    )}
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
                      {topic.level}
                    </span>
                  </div>
                </div>
                <span className="text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                  {topic.germanTitle}
                </span>
              </button>
            );
          })}
          </div>
        </div>

        {/* Right: Active Topic Content */}
        {activeTopic && (
          <div className="md:col-span-8 min-w-0 bg-white dark:bg-stone-900 p-5 sm:p-6 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                  {activeTopic.germanTitle}
                </span>
                <div className="flex items-center gap-2">
                  {topicMasteryStatus === 'mastered' && (
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300/40 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Mastered
                    </span>
                  )}
                  <span className="text-xs px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 font-bold text-stone-700 dark:text-stone-300">
                    CEFR {activeTopic.level}
                  </span>
                </div>
              </div>
              <h3 className="text-xl font-bold text-stone-900 dark:text-stone-100 mt-1">
                {activeTopic.title}
              </h3>
            </div>

            {activeTopic.learningGoals && <div className="text-sm text-stone-600"><h4 className="font-semibold text-stone-800 mb-2">In this lesson</h4><ul className="list-disc pl-5 space-y-1">{activeTopic.learningGoals.map(goal => <li key={goal}>{goal}</li>)}</ul></div>}
            {/* Explanation in English */}
            <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 space-y-2">
              <span className="text-xs font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-amber-700" />
                How it works
              </span>
              <p className="text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                {activeTopic.explanationEnglish}
              </p>
            </div>

            {/* Golden Rule Box */}
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 space-y-1">
              <span className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                The rule to remember
              </span>
              <p className="text-xs sm:text-sm font-mono text-amber-950 dark:text-amber-100 font-semibold mt-1">
                {activeTopic.keyRule}
              </p>
            </div>

            {activeTopic.note && <aside className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900"><h4 className="font-semibold mb-1">A useful detail</h4><p>{activeTopic.note}</p></aside>}
            {/* Practical Examples */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                See it in a sentence
              </h4>
              <div className="space-y-2">
                {activeTopic.examples.map((ex: { german: string; english: string }, idx: number) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40 flex items-start justify-between gap-3 hover:border-amber-300 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                        {ex.german}
                      </p>
                      <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                        {ex.english}
                      </p>
                    </div>
                    <button
                      onClick={() => handleSpeak(ex.german)}
                      className="p-2 rounded-lg bg-white dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-amber-950/80 text-stone-500 hover:text-amber-900 transition-colors shrink-0 shadow-2xs"
                      title="Pronounce this example"
                      aria-label="Speak example"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Rule Knowledge Check */}
            {challenge && (
              <div className="p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-200">
                      Try it yourself
                    </span>
                    {challenge.difficultySublevel && challenge.difficultySublevel > 1 && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-900 text-amber-800 dark:text-amber-200 flex items-center gap-0.5">
                        <TrendingUp className="w-3 h-3" /> Sub-level {challenge.difficultySublevel}
                      </span>
                    )}
                  </div>

                  {/* Generate Fresh Challenge Action */}
                  <button
                    id="generate-fresh-grammar-btn"
                    disabled={isGeneratingChallenge}
                    onClick={handleGenerateFreshGrammarDrill}
                    className="min-h-[30px] px-2.5 py-1 rounded-lg bg-white dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-stone-750 text-amber-900 dark:text-amber-300 border border-amber-300/60 dark:border-amber-700/60 text-[11px] font-semibold flex items-center gap-1 shadow-2xs transition-all active:scale-95 disabled:opacity-50"
                  >
                    {isGeneratingChallenge ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Generating Drill...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3 text-amber-600" />
                        <span>New question</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100">
                  {challenge.question}
                </p>

                <div className="space-y-2">
                  {challenge.options.map((opt, optIdx) => {
                    const isSelected = currentAnswer?.selected === optIdx;
                    const isCorrect = optIdx === challenge.correctIndex;
                    let style = 'bg-white dark:bg-stone-850 hover:bg-stone-50 border-stone-200 dark:border-stone-700';

                    if (currentAnswer) {
                      if (isCorrect) {
                        style = 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold';
                      } else if (isSelected) {
                        style = 'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-200';
                      }
                    }

                    return (
                      <button
                        key={optIdx}
                        disabled={!!currentAnswer}
                        onClick={() => handleSelectChallenge(optIdx)}
                        className={`w-full p-2.5 rounded-lg border text-left text-xs font-medium flex items-center justify-between transition-colors ${style}`}
                      >
                        <span>{opt}</span>
                        {currentAnswer && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                        {currentAnswer && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {currentAnswer && (
                  <div
                    className={`p-3 rounded-lg text-xs space-y-2 ${
                      currentAnswer.isCorrect
                        ? 'bg-emerald-100/60 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                        : 'bg-rose-100/60 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold block">
                        {currentAnswer.isCorrect
                          ? 'Correct — nicely done.'
                          : 'Not quite — let’s understand the rule.'}
                      </span>
                      {currentAnswer.isCorrect && (
                        <button
                          onClick={handleGenerateFreshGrammarDrill}
                          className="px-2.5 py-1 rounded bg-emerald-800 hover:bg-emerald-900 text-white font-semibold text-[11px] flex items-center gap-1 shadow-2xs"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Next Challenge</span>
                        </button>
                      )}
                    </div>
                    <p>{challenge.explanation}</p>
                    {!currentAnswer.isCorrect && <button className="lw-button-secondary mt-2" onClick={() => setTestedAnswers(previous => { const next = { ...previous }; delete next[activeTopic.id]; return next; })}>Try this question again</button>}
                  </div>
                )}
              </div>
            )}

            {/* Quick Grammar Tip in English */}
            <div className="p-3 rounded-xl bg-stone-100 dark:bg-stone-800 text-xs text-stone-600 dark:text-stone-400 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                Tip: When practicing in the Speaking Partner mode, Lukas will actively listen for this {activeTopic.level} grammar structure and offer real-time corrections with English explanations!
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
