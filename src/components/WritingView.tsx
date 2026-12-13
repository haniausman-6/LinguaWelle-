import { fetchLearning } from '../services/moduleRequest.ts';
import React, { useState, useEffect, useRef } from 'react';
import {
  PenTool,
  Send,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Mail,
  MessageSquare,
  Presentation,
  BookOpen,
  Copy,
  Check,
  Loader2,
  Award,
  TrendingUp,
  Volume2,
  RotateCcw,
  ArrowRight,
  Target,
  FileText,
  Calendar,
  MessageCircle,
  Clock,
  CheckCheck,
} from 'lucide-react';
import {
  CEFRLevel,
  WritingPrompt,
  WritingTaskCategory,
  WritingEvaluationFeedback,
  WritingFollowUpExercise,
} from '../types.ts';
import { COMPREHENSIVE_WRITING_PROMPTS, WRITING_CATEGORIES } from '../data/writingData.ts';
import { LEVEL_WRITING_PROMPTS } from '../data/levelCurriculum.ts';
import { selectWritingPromptId } from '../data/writingTopics.ts';
import { CEFR_LEVELS } from '../data/levels.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';
import { exerciseProgressStorage } from '../services/exerciseProgressStorage.ts';
import { achievementService } from '../services/achievementService.ts';

interface WritingViewProps {
  currentLevel: CEFRLevel;
  initialTopicId?: string;
}

type SavedWritingFeedback = { feedback: WritingEvaluationFeedback; submittedText: string; completedAt: string };
type WritingNotebook = { selectedPromptId?: string; drafts: Record<string, string>; prompts: WritingPrompt[]; assessments: Record<string, SavedWritingFeedback> };
const notebookKey = (level: CEFRLevel) => `linguawelle_writing_notebook_v1_${level}`;
function readNotebook(level: CEFRLevel): WritingNotebook {
  try {
    const value = JSON.parse(localStorage.getItem(notebookKey(level)) || '{}');
    return {
      selectedPromptId: typeof value.selectedPromptId === 'string' ? value.selectedPromptId : undefined,
      drafts: value.drafts && typeof value.drafts === 'object' && !Array.isArray(value.drafts)
        ? Object.fromEntries(Object.entries(value.drafts).filter(([, text]) => typeof text === 'string')) as Record<string, string> : {},
      assessments: value.assessments && typeof value.assessments === 'object' && !Array.isArray(value.assessments) ? value.assessments : {},
      prompts: Array.isArray(value.prompts) ? value.prompts.filter((p: WritingPrompt) => p && typeof p.id === 'string' && p.level === level && typeof p.title === 'string' && typeof p.situationGerman === 'string').slice(0, 30) : [],
    };
  } catch { return { drafts: {}, prompts: [], assessments: {} }; }
}

export const WritingView: React.FC<WritingViewProps> = ({ currentLevel, initialTopicId }) => {
  // Combine comprehensive prompts with any curriculum prompts
  const getInitialPrompts = (level: CEFRLevel): WritingPrompt[] => {
    const comprehensive = COMPREHENSIVE_WRITING_PROMPTS[level] || [];
    const curriculum = LEVEL_WRITING_PROMPTS[level] || [];
    // Deduplicate by ID
    const map = new Map<string, WritingPrompt>();
    comprehensive.forEach((p) => map.set(p.id, p));
    curriculum.forEach((p) => {
      if (!map.has(p.id)) {
        map.set(p.id, {
          ...p,
          category: (p.type === 'message' ? 'informal_message' : 'formal_email') as WritingTaskCategory,
          hasScoringSystem: true,
        });
      }
    });
    readNotebook(level).prompts.forEach(p => { if (!map.has(p.id)) map.set(p.id, p); });
    return Array.from(map.values());
  };

  const [prompts, setPrompts] = useState<WritingPrompt[]>(() => getInitialPrompts(currentLevel));
  const [selectedCategory, setSelectedCategory] = useState<WritingTaskCategory | 'all'>('all');
  const [selectedPromptId, setSelectedPromptId] = useState<string>(() => selectWritingPromptId(prompts, initialTopicId, readNotebook(currentLevel).selectedPromptId));
  const [userText, setUserText] = useState<string>(() => readNotebook(currentLevel).drafts[selectedPromptId] || '');
  const [notebookLevel, setNotebookLevel] = useState(currentLevel);
  const [draftSaved, setDraftSaved] = useState(true);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isGeneratingPrompt, setIsGeneratingPrompt] = useState(false);
  const [evaluation, setEvaluation] = useState<WritingEvaluationFeedback | null>(() => { const saved = readNotebook(currentLevel); const entry = saved.assessments[selectedPromptId]; return entry && entry.submittedText === userText ? entry.feedback : null; });
  const [copiedImproved, setCopiedImproved] = useState(false);
  const [copiedPhraseIndex, setCopiedPhraseIndex] = useState<number | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [generationNotice, setGenerationNotice] = useState<string | null>(null);
  const [, setProgressTick] = useState(0);

  // Subscribe to progress storage changes
  useEffect(() => {
    const unsub = exerciseProgressStorage.subscribe(() => {
      setProgressTick((prev) => prev + 1);
    });
    return unsub;
  }, []);

  // A curriculum link opens its own task and restores that task's saved draft.
  useEffect(() => {
    const levelPrompts = getInitialPrompts(currentLevel);
    setPrompts(levelPrompts);
    setSelectedCategory('all');
    const saved = readNotebook(currentLevel);
    const promptId = selectWritingPromptId(levelPrompts, initialTopicId, saved.selectedPromptId);
    setSelectedPromptId(promptId);
    setUserText(saved.drafts[promptId] || '');
    setNotebookLevel(currentLevel);
    setEvaluationError(null);
    const assessment = saved.assessments[promptId];
    setEvaluation(assessment && assessment.submittedText === saved.drafts[promptId] ? assessment.feedback : null);
    setGenerationNotice(null);
  }, [currentLevel, initialTopicId]);

  useEffect(() => {
    if (notebookLevel !== currentLevel || !selectedPromptId) return;
    try {
      const saved = readNotebook(currentLevel);
      localStorage.setItem(notebookKey(currentLevel), JSON.stringify({
        selectedPromptId, drafts: { ...saved.drafts, [selectedPromptId]: userText },
        prompts: prompts.filter(prompt => !COMPREHENSIVE_WRITING_PROMPTS[currentLevel].some(existing => existing.id === prompt.id) && !LEVEL_WRITING_PROMPTS[currentLevel].some(existing => existing.id === prompt.id)).slice(0, 30),
        assessments: saved.assessments,
      }));
      setDraftSaved(true);
    } catch { setDraftSaved(false); }
  }, [userText, selectedPromptId, currentLevel, notebookLevel, prompts]);

  useEffect(() => () => { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);

  // Filter prompts by selected category
  const filteredPrompts = selectedCategory === 'all'
    ? prompts
    : prompts.filter((p) => p.category === selectedCategory);

  const activePrompt = prompts.find((p) => p.id === selectedPromptId) || filteredPrompts[0] || prompts[0];
  const levelInfo = CEFR_LEVELS[currentLevel];
  const currentSublevel = exerciseProgressStorage.getDifficultySublevel(`writing-${currentLevel}`, currentLevel);
  const visibleDraftRef = useRef({ level: currentLevel, promptId: activePrompt?.id, text: userText });
  visibleDraftRef.current = { level: currentLevel, promptId: activePrompt?.id, text: userText };
  const mountedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // Auto-populate starter when prompt changes if empty or minimal
  const handleSelectPrompt = (prompt: WritingPrompt) => {
    setSelectedPromptId(prompt.id);
    const saved = readNotebook(currentLevel);
    const draft = saved.drafts[prompt.id] || '';
    const assessment = saved.assessments[prompt.id];
    setEvaluation(assessment && assessment.submittedText === draft ? assessment.feedback : null);
    setEvaluationError(null);
    setUserText(draft);
  };

  const handleSelectCategory = (category: WritingTaskCategory | 'all') => {
    setSelectedCategory(category);
    if (category !== 'all' && activePrompt?.category !== category) {
      const next = prompts.find(prompt => prompt.category === category);
      if (next) handleSelectPrompt(next);
    }
  };

  // Get category icon
  const getCategoryIcon = (catId?: string, className = 'w-4 h-4') => {
    switch (catId) {
      case 'formal_email':
        return <Mail className={className} />;
      case 'informal_message':
        return <MessageSquare className={className} />;
      case 'invitation':
        return <Sparkles className={className} />;
      case 'request':
        return <HelpCircle className={className} />;
      case 'complaint':
        return <AlertCircle className={className} />;
      case 'appointment':
        return <Calendar className={className} />;
      case 'description':
        return <FileText className={className} />;
      case 'opinion':
        return <MessageCircle className={className} />;
      case 'goethe_exam':
        return <Award className={className} />;
      case 'everyday_writing':
        return <PenTool className={className} />;
      default:
        return <PenTool className={className} />;
    }
  };

  // Speak German text aloud
  const handleSpeakText = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    setIsPlayingAudio(true);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'de-DE';
    utterance.rate = 0.88;
    utterance.onend = () => setIsPlayingAudio(false);
    utterance.onerror = () => setIsPlayingAudio(false);
    window.speechSynthesis.speak(utterance);
  };

  // Handle evaluation submission
  const handleEvaluate = async () => {
    if (!userText.trim() || isEvaluating || !activePrompt) return;
    const submitted = { level: currentLevel, prompt: activePrompt, text: userText };
    const isSubmittedDraftVisible = () => {
      const visible = visibleDraftRef.current;
      return mountedRef.current && visible.level === submitted.level
        && visible.promptId === submitted.prompt.id && visible.text === submitted.text;
    };
    setIsEvaluating(true);
    setEvaluationError(null);
    setEvaluation(null);

    try {
      const res = await fetchLearning('/api/evaluate-writing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: submitted.text,
          taskTitle: submitted.prompt.title,
          taskType: submitted.prompt.type,
          targetLevel: submitted.level,
          taskCategory: submitted.prompt.category,
          bulletPoints: submitted.prompt.bulletPointsGerman,
          hasScoringSystem: submitted.prompt.hasScoringSystem !== false,
        }),
      });

      if (!res.ok) {
        throw new Error('Evaluation request failed');
      }

      const data: WritingEvaluationFeedback = await res.json();
      if (!data || typeof data.feedbackEnglish !== 'string' || typeof data.correctedVersion !== 'string' || !Array.isArray(data.importantMistakes)) {
        throw new Error('The tutor could not return complete feedback. Your draft is safe; please try again.');
      }
      // The learner may edit or change tasks while feedback is being prepared.
      // Keep the submitted assessment, but only show it beside its exact draft.
      if (isSubmittedDraftVisible()) setEvaluation(data);
      const completedAt = new Date().toISOString();
      try {
        const saved = readNotebook(submitted.level);
        localStorage.setItem(notebookKey(submitted.level), JSON.stringify({ ...saved, assessments: { ...saved.assessments, [submitted.prompt.id]: { feedback: data, submittedText: submitted.text, completedAt } } }));
        let reviews: unknown[] = [];
        try { const stored = JSON.parse(localStorage.getItem('linguawelle_writing_reviews_v1') || '[]'); if (Array.isArray(stored)) reviews = stored; } catch { /* Preserve current review even if older history cannot be read. */ }
        localStorage.setItem('linguawelle_writing_reviews_v1', JSON.stringify([{ id: `writing-${Date.now()}`, level: submitted.level, promptId: submitted.prompt.id, title: submitted.prompt.title, completedAt, wordCount: submitted.text.trim().split(/\s+/).length, score: data.score || null }, ...reviews].slice(0, 200)));
        window.dispatchEvent(new Event('linguawelle-progress'));
      } catch { if (isSubmittedDraftVisible()) setDraftSaved(false); }

      const mistakeCount = data.importantMistakes?.length || 0;
      const isSuccessful = mistakeCount <= 2;

      // Track progress
      exerciseProgressStorage.recordAttempt({
        id: `writing-${submitted.prompt.id}`,
        activityType: 'schreiben',
        level: submitted.level,
        skillOrConcept: `Schreiben: ${submitted.prompt.title}`,
        questionSnippet: submitted.prompt.situationGerman,
        isCorrect: isSuccessful,
      });

      achievementService.recordActivity('schreiben');

      // Seamlessly integrate writing mistakes into the existing global mistake-tracking system
      if (data.importantMistakes && Array.isArray(data.importantMistakes)) {
        data.importantMistakes.forEach((mistake) => {
          if (mistake.original && mistake.corrected) {
            mistakeStorage.recordMistake({
              activityType: 'schreiben',
              category: (mistake.category as any) || 'grammar',
              concept: mistake.weaknessConcept || `Schreiben: ${mistake.explanationEnglish.slice(0, 50)}`,
              userMistake: mistake.original,
              correction: mistake.corrected,
              explanationEnglish: mistake.explanationEnglish,
              level: submitted.level,
              sourceContext: `${submitted.prompt.title} (${submitted.prompt.category || submitted.prompt.type})`,
            });
          }
        });
      }
    } catch (err) {
      console.error('Failed to evaluate text:', err);
      if (isSubmittedDraftVisible()) {
        setEvaluation(null);
        setEvaluationError(err instanceof Error ? err.message : 'Feedback is unavailable right now. Your draft has been kept. Please try again later.');
      }
    } finally {
      if (mountedRef.current) setIsEvaluating(false);
    }
  };

  // Generate a brand new writing prompt
  const handleGenerateFreshWritingPrompt = async (targetCategory?: WritingTaskCategory) => {
    setIsGeneratingPrompt(true);
    setGenerationNotice(null);

    const categoryToGenerate = targetCategory || (selectedCategory !== 'all' ? selectedCategory : undefined);

    try {
      const existingTitles = prompts.map((p) => p.title);
      const res = await fetchLearning('/api/adaptive/generate-writing-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: currentLevel,
          category: categoryToGenerate,
          excludeTitles: existingTitles,
          difficultySublevel: currentSublevel,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to generate writing prompt');
      }

      const newPrompt: WritingPrompt = await res.json();
      if (!newPrompt?.id || !newPrompt.title || !newPrompt.situationGerman || typeof newPrompt.starterGerman !== 'string') throw new Error('That task was incomplete. Please choose one of the existing tasks or try again.');
      setPrompts((prev) => [newPrompt, ...prev]);
      setSelectedPromptId(newPrompt.id);
      setUserText(newPrompt.starterGerman);
      setEvaluation(null);
      setGenerationNotice(`✨ Brand new writing task generated: "${newPrompt.title}"!`);
    } catch (e) {
      console.error('Error generating writing prompt:', e);
      setGenerationNotice(e instanceof Error ? e.message : 'Could not create a new task. Your existing tasks are still available.');
    } finally {
      setIsGeneratingPrompt(false);
      setTimeout(() => setGenerationNotice(null), 5000);
    }
  };

  // Launch targeted follow-up exercise
  const handleStartFollowUpExercise = (followUp: WritingFollowUpExercise) => {
    const newPrompt: WritingPrompt = {
      id: followUp.id,
      level: followUp.level,
      title: followUp.title,
      category: followUp.category,
      type: followUp.category === 'informal_message' ? 'message' : 'email',
      situationGerman: followUp.situationGerman,
      instructionsEnglish: followUp.instructionsEnglish,
      starterGerman: followUp.starterGerman,
      sampleHighQualityAnswer: followUp.sampleHighQualityAnswer || '',
      targetWordCount: followUp.targetWordCount,
      bulletPointsGerman: followUp.bulletPointsGerman,
      hasScoringSystem: true,
      keyPhrases: followUp.recommendedKeyPhrases,
    };

    setPrompts((prev) => [newPrompt, ...prev]);
    setSelectedPromptId(newPrompt.id);
    setUserText(newPrompt.starterGerman);
    setEvaluation(null);
    setGenerationNotice(`🎯 Targeted practice task loaded: "${followUp.title}"!`);

    // Smooth scroll to top of editor
    const editorElement = document.getElementById('writing-editor-panel');
    if (editorElement) {
      editorElement.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedImproved(true);
      setTimeout(() => setCopiedImproved(false), 2000);
    } catch { setGenerationNotice('Copy is unavailable in this browser. Select the text to copy it manually.'); }
  };

  const insertPhraseIntoDraft = (germanText: string, index: number) => {
    setUserText((prev) => (prev ? `${prev.trim()}\n${germanText}` : germanText));
    setEvaluation(null);
    setEvaluationError(null);
    setCopiedPhraseIndex(index);
    setTimeout(() => setCopiedPhraseIndex(null), 1500);
  };

  const wordCount = userText.trim() ? userText.trim().split(/\s+/).length : 0;
  const isMastered = exerciseProgressStorage.getStatus(`writing-${activePrompt?.id}`) === 'mastered';

  return (
    <div id="writing-tutor-view" className="min-w-0 min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 max-w-5xl mx-auto w-full space-y-6">
      {/* Header Banner */}
      <div className="lw-module-intro bg-white dark:bg-stone-900 p-4 sm:p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
              <PenTool className="w-5 h-5 text-amber-700 dark:text-amber-400" />
              <span>Your writing notebook</span>
            </h2>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
              {currentLevel}
            </span>
            <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-300 dark:border-stone-700 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-amber-700 dark:text-amber-400" />
              <span>Practice difficulty {currentSublevel}/5</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-1 max-w-2xl">
            Choose a task, write your response in German, then ask for feedback. Practise everyday messages, emails and exam-style writing, with explanations in English.
          </p>
        </div>

        <button
          id="generate-fresh-writing-btn"
          disabled={isGeneratingPrompt}
          onClick={() => handleGenerateFreshWritingPrompt()}
          className="px-3.5 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all active:scale-95 disabled:opacity-50 self-start sm:self-auto shrink-0"
        >
          {isGeneratingPrompt ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Crafting Scenario...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate Fresh Task</span>
            </>
          )}
        </button>
      </div>

      {generationNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 flex items-center gap-2 shadow-2xs animate-in fade-in">
          <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{generationNotice}</span>
        </div>
      )}

      {/* Writing Categories Bar (10 requested categories) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            1. Choose a writing category
          </span>
          <span className="text-[11px] text-stone-400">
            Tasks for {currentLevel}
          </span>
        </div>

        <label className="sm:hidden block text-sm font-semibold">
          <span className="sr-only">Writing category</span>
          <select aria-label="Writing category" value={selectedCategory} onChange={event => handleSelectCategory(event.target.value as WritingTaskCategory | 'all')} className="lw-input w-full mt-2">
            <option value="all">All writing categories</option>
            {WRITING_CATEGORIES.map(category => <option key={category.id} value={category.id}>{category.nameEnglish}</option>)}
          </select>
        </label>
        <div className="hidden sm:flex flex-wrap items-center gap-2 pb-1">
          <button
            onClick={() => handleSelectCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 border shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 border-stone-900 dark:border-stone-100 shadow-2xs'
                : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-300 hover:border-amber-300'
            }`}
          >
            <span>All Tasks</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-stone-200 dark:bg-stone-800 font-mono">
              {prompts.length}
            </span>
          </button>

          {WRITING_CATEGORIES.map((cat) => {
            const count = prompts.filter((p) => p.category === cat.id).length;
            const isSelected = selectedCategory === cat.id;

            return (
              <button
                key={cat.id}
                onClick={() => handleSelectCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-1.5 border shrink-0 ${
                  isSelected
                    ? 'bg-amber-700 text-white border-amber-700 shadow-2xs'
                    : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:border-amber-300'
                }`}
                title={cat.descriptionEnglish}
              >
                {getCategoryIcon(cat.id, 'w-3.5 h-3.5')}
                <span>{cat.nameEnglish}</span>
                {count > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    isSelected ? 'bg-amber-800 text-amber-100' : 'bg-stone-100 dark:bg-stone-800 text-stone-500'
                  }`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Task Selector Cards / Carousel */}
      <label className="sm:hidden block text-sm font-semibold">2. Choose your task
        <select aria-label="Writing task" value={activePrompt?.id || ''} onChange={event => { const prompt = prompts.find(p => p.id === event.target.value); if (prompt) handleSelectPrompt(prompt); }} className="lw-input w-full mt-2">
          {filteredPrompts.map(prompt => <option key={prompt.id} value={prompt.id}>{prompt.title}</option>)}
        </select>
      </label>
      <div className="hidden sm:grid grid-cols-2 gap-2 pb-1">
        {filteredPrompts.map((prompt) => {
          const isSelected = prompt.id === activePrompt?.id;
          const status = exerciseProgressStorage.getStatus(`writing-${prompt.id}`);

          return (
            <button
              key={prompt.id}
              onClick={() => handleSelectPrompt(prompt)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-all shrink-0 active:scale-95 text-left ${
                isSelected
                  ? 'bg-amber-700 text-white border-amber-700 shadow-xs'
                  : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300 hover:border-amber-300'
              }`}
            >
              {getCategoryIcon(prompt.category, 'w-3.5 h-3.5 shrink-0')}
              <span className="min-w-0 flex-1 break-words">{prompt.title}</span>
              {prompt.hasScoringSystem && (
                <span className={`text-[9px] px-1 py-0.2 rounded font-bold uppercase ${
                  isSelected ? 'bg-amber-800 text-amber-100' : 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                }`}>
                  Rubric
                </span>
              )}
              {status === 'mastered' && <Check className="w-3 h-3 text-emerald-300 ml-1 shrink-0" />}
            </button>
          );
        })}
      </div>

      {/* Main Workspace Layout */}
      {activePrompt && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Task Prompt, Writing Editor & Results */}
          <div className="lg:col-span-7 min-w-0 space-y-5">
            {/* Task Prompt Specification Card */}
            <div id="writing-editor-panel" className="lw-notebook bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-4">
              <div className="border-b border-stone-100 dark:border-stone-800 pb-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400 flex items-center gap-1">
                      {getCategoryIcon(activePrompt.category, 'w-3.5 h-3.5')}
                      <span>{activePrompt.category ? activePrompt.category.replace('_', ' ').toUpperCase() : activePrompt.type.toUpperCase()}</span>
                    </span>
                    {activePrompt.targetWordCount && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 flex items-center gap-1 border border-stone-200 dark:border-stone-700">
                        <Clock className="w-3 h-3 text-stone-400" />
                        <span>Ziel: {activePrompt.targetWordCount}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {isMastered && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 flex items-center gap-1">
                        <Check className="w-2.5 h-2.5" /> Mastered
                      </span>
                    )}
                    <span className={`text-xs font-mono px-2 py-0.5 rounded ${
                      wordCount >= 20 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-bold' : 'text-stone-400'
                    }`}>
                      {wordCount} {wordCount === 1 ? 'word' : 'words'}
                    </span>
                  </div>
                </div>

                <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 mt-2">
                  {activePrompt.title}
                </h3>
              </div>

              {/* German Communicative Situation */}
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">
                  Your situation
                </span>
                <p className="text-xs sm:text-sm text-stone-700 dark:text-stone-200 p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-100 dark:border-stone-800 leading-relaxed font-sans">
                  {activePrompt.situationGerman}
                </p>
              </div>

              {/* Leitpunkte (Bullet Points to address) */}
              {activePrompt.bulletPointsGerman && activePrompt.bulletPointsGerman.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 space-y-2">
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                    <CheckCheck className="w-3.5 h-3.5 text-amber-700" />
                    <span>Leitpunkte — Behandeln Sie folgende Punkte:</span>
                  </span>
                  <ul className="space-y-1 text-xs text-amber-950 dark:text-amber-200">
                    {activePrompt.bulletPointsGerman.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 font-bold flex items-center justify-center text-[10px] shrink-0 mt-0.5">
                          {i + 1}
                        </span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* English Instructions */}
              <div className="text-xs text-stone-600 dark:text-stone-300 bg-stone-50/80 dark:bg-stone-800/40 p-3 rounded-xl border border-stone-200/70 dark:border-stone-700/60">
                <span className="font-bold text-stone-700 dark:text-stone-200">Instructions (English): </span>
                {activePrompt.instructionsEnglish}
              </div>

              {/* Writing Textarea */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-500 block">
                    Your German Draft:
                  </label>
                  <button
                    onClick={() => setUserText(prev => prev.trim() ? `${activePrompt.starterGerman}\n${prev}` : activePrompt.starterGerman)}
                    className="text-xs text-amber-700 dark:text-amber-400 hover:underline font-semibold"
                  >
                    Insert Starter Template
                  </button>
                </div>
                <textarea
                  aria-label="Your German writing response"
                  lang="de"
                  value={userText}
                  onChange={(e) => { setUserText(e.target.value); setEvaluation(null); setEvaluationError(null); }}
                  placeholder={activePrompt.starterGerman}
                  rows={9}
                  className="w-full p-3.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-600 resize-y font-sans leading-relaxed"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  onClick={() => { if (!userText || window.confirm('Clear this draft? Your other writing drafts will stay saved.')) { setUserText(''); setEvaluation(null); } }}
                  disabled={!userText}
                  className="text-xs text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 flex items-center gap-1 disabled:opacity-30"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear Draft</span>
                </button>

                <button
                  onClick={handleEvaluate}
                  disabled={isEvaluating || !userText.trim()}
                  className="px-4 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
                >
                  {isEvaluating ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Reading your draft…</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Check my writing</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <p className={`text-xs ${draftSaved ? 'text-stone-500' : 'text-rose-700'}`} role="status">
              {draftSaved ? 'Your draft is saved on this device as you write.' : 'This browser could not save your draft. Copy your text before leaving this page.'}
            </p>
            {evaluationError && <div className="lw-alert" role="alert"><strong>Feedback isn’t ready yet.</strong><p>{evaluationError}</p></div>}
            {/* AI Writing Evaluation Results */}
            {evaluation && (
              <div className="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-amber-300 dark:border-amber-800 shadow-xs space-y-6 animate-in fade-in duration-200">
                {/* Header with Score & CEFR Level */}
                <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                    <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      Tutor Evaluation &amp; Pedagogical Feedback
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {evaluation.score && (
                      <span className="text-xs px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950 font-bold text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800">
                        {evaluation.score.scoreDisplay || `${evaluation.score.totalScore}/${evaluation.score.maxScore}`}
                      </span>
                    )}
                    <span className="text-xs px-2 py-1 rounded-full bg-stone-100 dark:bg-stone-800 font-bold text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                      CEFR: {evaluation.levelAssessed}
                    </span>
                  </div>
                </div>

                {/* English General Pedagogical Feedback */}
                <div className="space-y-1.5 p-3.5 rounded-xl bg-amber-50/40 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40">
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-300 uppercase tracking-wider block">
                    Tutor Feedback (English):
                  </span>
                  <p className="text-xs sm:text-sm text-stone-700 dark:text-stone-300 leading-relaxed">
                    {evaluation.feedbackEnglish}
                  </p>
                </div>

                {/* Defined Rubric Breakdown (when scoring enabled) */}
                {evaluation.score?.rubricBreakdown && evaluation.score.rubricBreakdown.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-amber-700" />
                      <span>Exam Rubric Breakdown ({evaluation.score.gradeLabel}):</span>
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {evaluation.score.rubricBreakdown.map((r, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/60 dark:bg-stone-800/40 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between font-bold text-stone-900 dark:text-stone-100">
                            <span className="truncate pr-1">{r.criterion}</span>
                            <span className="text-amber-800 dark:text-amber-300 shrink-0 font-mono">
                              {r.score}/{r.maxScore}
                            </span>
                          </div>
                          <p className="text-stone-600 dark:text-stone-400 text-[11px] leading-normal">
                            {r.feedbackEnglish}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 1. User's Original Text */}
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">
                    1. Your Original Submission ({evaluation.originalText?.split(/\s+/).filter(Boolean).length || wordCount} words):
                  </span>
                  <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700 text-xs sm:text-sm text-stone-700 dark:text-stone-300 whitespace-pre-line font-sans leading-relaxed">
                    {evaluation.originalText || userText}
                  </div>
                </div>

                {/* 2. Corrected German Version */}
                <div className="space-y-2 p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>2. Corrected German Version ({currentLevel}):</span>
                    </span>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleSpeakText(evaluation.correctedVersion)}
                        disabled={isPlayingAudio}
                        className="text-xs px-2 py-1 rounded bg-white dark:bg-stone-800 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 flex items-center gap-1 font-semibold"
                        title="Listen to native pronunciation"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{isPlayingAudio ? 'Playing...' : 'Listen'}</span>
                      </button>

                      <button
                        onClick={() => copyToClipboard(evaluation.correctedVersion)}
                        className="text-xs px-2 py-1 rounded bg-white dark:bg-stone-800 border border-emerald-300 dark:border-emerald-700 text-stone-600 dark:text-stone-300 hover:text-stone-900 flex items-center gap-1 font-semibold"
                      >
                        {copiedImproved ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedImproved ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm font-serif italic text-stone-900 dark:text-stone-100 whitespace-pre-line leading-relaxed pt-1">
                    "{evaluation.correctedVersion}"
                  </p>
                </div>

                {/* 3. Important Mistakes Explained in English */}
                {evaluation.importantMistakes && evaluation.importantMistakes.length > 0 ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-amber-700" />
                        <span>3. Important Mistakes Explained in English ({evaluation.importantMistakes.length}):</span>
                      </span>
                      <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                        ✓ Connected to Mistake Tracker
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {evaluation.importantMistakes.map((mistake, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-xs space-y-2"
                        >
                          <div className="flex items-center justify-between flex-wrap gap-1">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                              {mistake.category || 'grammar'}
                            </span>
                            {mistake.weaknessConcept && (
                              <span className="text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                                Concept: {mistake.weaknessConcept}
                              </span>
                            )}
                          </div>

                          <div className="space-y-1">
                            <div className="text-rose-700 dark:text-rose-400 line-through">
                              {mistake.original}
                            </div>
                            <div className="text-emerald-800 dark:text-emerald-300 font-bold">
                              → {mistake.corrected}
                            </div>
                          </div>

                          <div className="pt-1 border-t border-amber-200/60 dark:border-amber-800/60 text-stone-800 dark:text-stone-200 leading-relaxed">
                            <span className="font-semibold text-amber-900 dark:text-amber-300">Why (English): </span>
                            {mistake.explanationEnglish}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Hervorragend! No major grammatical or structural mistakes detected in this draft.</span>
                  </div>
                )}

                {/* 4. Useful Vocabulary and Phrases */}
                {evaluation.usefulVocabularyAndPhrases && evaluation.usefulVocabularyAndPhrases.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-stone-500 uppercase tracking-wider flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                      <span>4. Useful Vocabulary &amp; Phrases for this Task:</span>
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {evaluation.usefulVocabularyAndPhrases.map((phrase, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-xs space-y-1"
                        >
                          <div className="font-bold text-stone-900 dark:text-stone-100 flex items-center justify-between">
                            <span>{phrase.german}</span>
                            <button
                              onClick={() => insertPhraseIntoDraft(phrase.german, idx)}
                              className="text-[10px] text-amber-700 dark:text-amber-400 hover:underline font-semibold"
                            >
                              {copiedPhraseIndex === idx ? 'Added ✓' : '+ Add to draft'}
                            </button>
                          </div>
                          <div className="text-stone-600 dark:text-stone-400">
                            = {phrase.english}
                          </div>
                          {phrase.contextOrTip && (
                            <div className="text-[11px] text-stone-500 dark:text-stone-400 italic pt-0.5">
                              Tip: {phrase.contextOrTip}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Clear Indication of Main Weaknesses */}
                {evaluation.mainWeaknesses && evaluation.mainWeaknesses.length > 0 && (
                  <div className="space-y-2.5 p-4 rounded-xl bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/60">
                    <span className="text-xs font-bold text-rose-900 dark:text-rose-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-rose-600" />
                      <span>5. Diagnosed Main Weaknesses:</span>
                    </span>

                    <div className="space-y-2">
                      {evaluation.mainWeaknesses.map((weakness, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-lg bg-white dark:bg-stone-900 border border-rose-200 dark:border-rose-800 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-stone-900 dark:text-stone-100">
                              {weakness.title}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              weakness.severity === 'critical'
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            }`}>
                              {weakness.severity} priority
                            </span>
                          </div>
                          <p className="text-stone-700 dark:text-stone-300 text-xs">
                            {weakness.descriptionEnglish}
                          </p>
                          <p className="text-emerald-800 dark:text-emerald-300 font-semibold text-[11px] pt-1">
                            Actionable Advice: {weakness.recommendationEnglish}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 7. New Writing Exercise Targeting Important Weaknesses */}
                {evaluation.followUpExercise && (
                  <div className="space-y-3 p-4 sm:p-5 rounded-2xl bg-linear-to-br from-amber-50 to-orange-50 dark:from-stone-800 dark:to-stone-900 border-2 border-amber-400 dark:border-amber-600 shadow-sm">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                        <span>7. Targeted Weakness Reinforcement Exercise:</span>
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-200 dark:bg-amber-900 text-amber-950 dark:text-amber-200">
                        {evaluation.followUpExercise.level} Follow-up
                      </span>
                    </div>

                    <div className="text-xs text-amber-950 dark:text-amber-200 bg-amber-100/60 dark:bg-amber-950/60 p-2.5 rounded-xl border border-amber-300/80 dark:border-amber-800">
                      <span className="font-bold">Pedagogical Design: </span>
                      {evaluation.followUpExercise.targetedWeaknessExplanation ||
                        'Do not worry about reproducing the exact corrected text. Instead, tackle this brand new communicative scenario designed to strengthen your diagnosed weak points!'}
                    </div>

                    <div className="space-y-1.5 bg-white dark:bg-stone-900 p-3.5 rounded-xl border border-stone-200 dark:border-stone-800">
                      <div className="font-bold text-sm text-stone-900 dark:text-stone-100">
                        {evaluation.followUpExercise.title}
                      </div>
                      <p className="text-xs text-stone-700 dark:text-stone-300 italic">
                        "{evaluation.followUpExercise.situationGerman}"
                      </p>
                      <p className="text-xs text-stone-600 dark:text-stone-400">
                        <span className="font-bold">Instructions: </span>
                        {evaluation.followUpExercise.instructionsEnglish}
                      </p>
                    </div>

                    <button
                      onClick={() => handleStartFollowUpExercise(evaluation.followUpExercise!)}
                      className="w-full py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition-all active:scale-98 cursor-pointer"
                    >
                      <span>Start This Targeted Follow-up Exercise</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Forward-looking Tips */}
                {evaluation.tipsEnglish && evaluation.tipsEnglish.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-stone-100 dark:border-stone-800">
                    <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">
                      Next-Level Writing Tips:
                    </span>
                    <ul className="space-y-1 text-xs text-stone-600 dark:text-stone-400 list-disc list-inside">
                      {evaluation.tipsEnglish.map((tip, idx) => (
                        <li key={idx}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Key Phrases & Model Benchmark Answer */}
          <div className="lg:col-span-5 min-w-0 space-y-4">
            {/* Key Phrases Cheat Sheet */}
            <div className="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-amber-700" />
                <span>Useful Key Phrases for this Task</span>
              </span>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Tap a phrase to add it to your writing draft:
              </p>
              <div className="space-y-2">
                {activePrompt.keyPhrases.map((phrase, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => insertPhraseIntoDraft(phrase.german, idx)}
                    aria-label={`Insert phrase into draft: ${phrase.german}`}
                    className="block w-full p-3 rounded-xl border border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800 hover:border-amber-300 dark:hover:border-amber-700 cursor-pointer transition-all text-xs text-left"
                  >
                    <span className="font-bold text-stone-900 dark:text-stone-100 flex items-center justify-between gap-2">
                      <span>{phrase.german}</span>
                      <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold shrink-0">
                        {copiedPhraseIndex === idx ? 'Inserted ✓' : '+ Insert'}
                      </span>
                    </span>
                    <span className="block text-stone-500 dark:text-stone-400 mt-0.5">
                      = {phrase.english}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Model Benchmark Answer */}
            <div className="bg-white dark:bg-stone-900 p-5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-2.5">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Benchmark Model Answer ({currentLevel})</span>
              </span>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                A native-level German model response calibrated to CEFR {currentLevel}:
              </p>
              <div className="p-3.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-xs text-stone-800 dark:text-stone-200 italic font-serif leading-relaxed whitespace-pre-line">
                "{activePrompt.sampleHighQualityAnswer}"
              </div>
            </div>

            {/* Writing Categories Quick Navigator */}
            <div className="bg-white dark:bg-stone-900 p-4 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-xs space-y-2 text-xs">
              <span className="font-bold text-stone-900 dark:text-stone-100 block">
                Practice Another Format:
              </span>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {WRITING_CATEGORIES.slice(0, 6).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => {
                      setSelectedCategory(c.id);
                      const matching = prompts.filter((p) => p.category === c.id);
                      if (matching.length > 0) {
                        handleSelectPrompt(matching[0]);
                      } else {
                        handleGenerateFreshWritingPrompt(c.id);
                      }
                    }}
                    className="p-2 rounded-lg border border-stone-100 dark:border-stone-800 bg-stone-50 dark:bg-stone-800 hover:border-amber-400 text-left truncate flex items-center gap-1.5"
                  >
                    {getCategoryIcon(c.id, 'w-3 h-3 text-amber-700 shrink-0')}
                    <span className="truncate">{c.nameEnglish}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
