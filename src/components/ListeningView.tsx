import { fetchLearning } from '../services/moduleRequest.ts';
import React, { useState, useEffect, useRef } from 'react';
import {
  Headphones,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Sparkles,
  HelpCircle,
  Gauge,
  SkipBack,
  SkipForward,
  ListFilter,
  Radio,
  FileText,
  Check,
  Loader2,
  Trash2,
  Award,
  ArrowRight,
  Info,
  Calendar,
  Clock,
  Sliders,
} from 'lucide-react';
import {
  CEFRLevel,
  ListeningItem,
  ListeningQuestion,
  ListeningActivityCategory,
  ListeningQuestionType,
} from '../types.ts';
import { CEFR_LEVELS } from '../data/levels.ts';
import { listeningStorage } from '../services/listeningStorage.ts';
import { exerciseProgressStorage } from '../services/exerciseProgressStorage.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';
import { achievementService } from '../services/achievementService.ts';
import { speechService } from '../services/speechService.ts';

interface ListeningViewProps {
  currentLevel: CEFRLevel;
  onNavigateActivity?: (activity: any) => void;
  selectedTopicId?: string;
}

const CATEGORY_CONFIG: Record<
  ListeningActivityCategory | 'all',
  { label: string; deLabel: string; description: string; icon: string }
> = {
  all: {
    label: 'All Formats',
    deLabel: 'Alle Formate',
    description: 'Explore all types of German listening materials',
    icon: '🎧',
  },
  everyday_conversation: {
    label: 'Everyday Conversations',
    deLabel: 'Alltagsgespräche',
    description: 'Casual exchanges, bakery visits, meeting friends',
    icon: '☕',
  },
  announcement: {
    label: 'Announcements',
    deLabel: 'Durchsagen',
    description: 'Train stations, airports, transit, and public stores',
    icon: '📢',
  },
  dialogue: {
    label: 'Dialogues & Services',
    deLabel: 'Dialoge & Termine',
    description: 'Doctor appointments, customer care, flat viewing',
    icon: '💬',
  },
  informational: {
    label: 'Informational & News',
    deLabel: 'Kurzberichte & Radio',
    description: 'Radio news excerpts, weather forecasts, podcasts',
    icon: '📻',
  },
  goethe_style: {
    label: 'Goethe Exam Style',
    deLabel: 'Prüfungsformat (Goethe)',
    description: 'Standardized exam-style tasks with subtle distractors',
    icon: '🎯',
  },
  real_life: {
    label: 'Real-Life Scenarios',
    deLabel: 'Praxissituationen',
    description: 'Directions on the street, phone inquiries, ordering',
    icon: '🏙️',
  },
};

const SPEED_OPTIONS = [
  { rate: 0.75, label: '0.75x', desc: 'Slow (Langsam)' },
  { rate: 0.85, label: '0.85x', desc: 'Moderate (Gemächlich)' },
  { rate: 1.0, label: '1.0x', desc: 'Normal (Authentic)' },
  { rate: 1.15, label: '1.15x', desc: 'Fast (Fließend)' },
];

export const ListeningView: React.FC<ListeningViewProps> = ({
  currentLevel,
  selectedTopicId,
}) => {
  const levelInfo = CEFR_LEVELS[currentLevel];

  // Exercises from storage (built-in + generated)
  const [items, setItems] = useState<ListeningItem[]>(() =>
    listeningStorage.getItemsForLevel(currentLevel)
  );

  // Active category filter
  const [selectedCategory, setSelectedCategory] = useState<ListeningActivityCategory | 'all'>('all');

  // Active exercise selection
  const [activeItemId, setActiveItemId] = useState<string>(() => {
    const list = listeningStorage.getItemsForLevel(currentLevel);
    if (selectedTopicId) {
      const match = list.find((it) => it.topicId === selectedTopicId || it.id === selectedTopicId);
      if (match) return match.id;
    }
    return list[0]?.id || '';
  });

  // Audio Player State
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [selectedSpeed, setSelectedSpeed] = useState<number>(() => {
    // Calibrated baseline per level
    if (currentLevel === 'A1') return 0.85;
    if (currentLevel === 'A2') return 0.85;
    if (currentLevel === 'B1') return 1.0;
    return 1.0;
  });
  const [showTranscript, setShowTranscript] = useState(false);
  const [audioProgressPercent, setAudioProgressPercent] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const audioIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Voice choices
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceName, setSelectedVoiceName] = useState<string>('');

  // Questions State
  const [answers, setAnswers] = useState<Record<string, { selectedOption?: number; textAnswer?: string }>>({});
  const [submittedQuestions, setSubmittedQuestions] = useState<Record<string, boolean>>({});
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  // AI Generation State
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationCategory, setGenerationCategory] = useState<ListeningActivityCategory>('everyday_conversation');
  const [generationSublevel, setGenerationSublevel] = useState<number>(2);

  // Reload items when level changes or storage updates
  useEffect(() => {
    const updateList = () => {
      const currentList = listeningStorage.getItemsForLevel(currentLevel);
      setItems(currentList);
      setActiveItemId(previous => currentList.some(item => item.id === previous) ? previous : currentList[0]?.id || '');
    };

    updateList();
    const unsub = listeningStorage.subscribe(updateList);
    return () => unsub();
  }, [currentLevel]);

  // Handle level change resets
  useEffect(() => {
    handleStopAudio();
    setAnswers({});
    setSubmittedQuestions({});
    setShowTranscript(false);
    setAudioProgressPercent(0);
    setElapsedSeconds(0);
  }, [currentLevel, activeItemId]);

  // Load German voices
  useEffect(() => {
    const loadVoices = () => {
      const germanVoices = speechService.getGermanVoices();
      setAvailableVoices(germanVoices);
      if (germanVoices.length > 0 && !selectedVoiceName) {
        setSelectedVoiceName(germanVoices[0].name);
      }
    };

    loadVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      handleStopAudio();
      if (audioIntervalRef.current) clearInterval(audioIntervalRef.current);
    };
  }, []);

  // Filtered items based on active category
  const filteredItems = selectedCategory === 'all'
    ? items
    : items.filter((it) => it.category === selectedCategory);

  const activeItem = items.find((it) => it.id === activeItemId) || filteredItems[0] || items[0];

  // Estimated duration in seconds based on word count & speed
  const wordCount = activeItem ? activeItem.audioText.split(/\s+/).length : 60;
  // Average speaking rate: ~130 words per minute at 1.0x
  const estimatedDurationSeconds = Math.max(10, Math.round((wordCount / (130 * selectedSpeed)) * 60));

  // Audio Playback Controls
  const handlePlayAudio = () => {
    if (!activeItem) return;

    if (isPlaying && !isPaused) {
      // Pause
      speechService.pauseSpeech();
      setIsPaused(true);
      if (audioIntervalRef.current) clearInterval(audioIntervalRef.current);
      return;
    }

    if (isPaused) {
      // Resume
      speechService.resumeSpeech();
      setIsPaused(false);
      startProgressTimer();
      return;
    }

    // Start fresh
    speechService.cancelSpeech();
    setIsPlaying(true);
    setIsPaused(false);
    setElapsedSeconds(0);
    setAudioProgressPercent(0);

    // Apply voice if selected
    if (selectedVoiceName) {
      const v = availableVoices.find((voice) => voice.name === selectedVoiceName);
      if (v) speechService.setVoice(v);
    }

    startProgressTimer();

    // Actual rate combines calibrated speed & user override
    const effectiveRate = Math.max(0.65, Math.min(1.25, activeItem.audioSpeed * (selectedSpeed / 0.85)));

    speechService.speak(activeItem.audioText, {
      rate: effectiveRate,
      onEnd: () => {
        setIsPlaying(false);
        setIsPaused(false);
        setAudioProgressPercent(100);
        setElapsedSeconds(estimatedDurationSeconds);
        if (audioIntervalRef.current) clearInterval(audioIntervalRef.current);
      },
      onError: () => {
        setIsPlaying(false);
        setIsPaused(false);
        if (audioIntervalRef.current) clearInterval(audioIntervalRef.current);
      },
    });
  };

  const startProgressTimer = () => {
    if (audioIntervalRef.current) clearInterval(audioIntervalRef.current);
    const intervalMs = 250;
    audioIntervalRef.current = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + intervalMs / 1000;
        const pct = Math.min(98, Math.round((next / estimatedDurationSeconds) * 100));
        setAudioProgressPercent(pct);
        return next;
      });
    }, intervalMs);
  };

  const handleStopAudio = () => {
    speechService.cancelSpeech();
    setIsPlaying(false);
    setIsPaused(false);
    setAudioProgressPercent(0);
    setElapsedSeconds(0);
    if (audioIntervalRef.current) clearInterval(audioIntervalRef.current);
  };

  const handleReplay = () => {
    handleStopAudio();
    setTimeout(() => {
      handlePlayAudio();
    }, 150);
  };

  // Question Submission Logic
  const handleSelectOption = (questionId: string, optionIndex: number) => {
    if (submittedQuestions[questionId]) return;
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { ...prev[questionId], selectedOption: optionIndex },
    }));
  };

  const handleTextChange = (questionId: string, text: string) => {
    if (submittedQuestions[questionId]) return;
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { ...prev[questionId], textAnswer: text },
    }));
  };

  const handleSubmitQuestion = (q: ListeningQuestion) => {
    const userAns = answers[q.id];
    if (!userAns) return;

    let isCorrect = false;
    let userGivenText = '';
    let correctAnswerDisplay = '';

    if (q.type === 'fill_missing' || q.type === 'short_answer') {
      const typed = (userAns.textAnswer || '').trim().toLowerCase();
      userGivenText = userAns.textAnswer || '';
      const correctExpected = (q.correctAnswerText || '').trim().toLowerCase();
      correctAnswerDisplay = q.correctAnswerText || '';

      const acceptable = (q.acceptableAnswers || []).map((a) => a.trim().toLowerCase());
      if (acceptable.length > 0) {
        isCorrect = acceptable.some((ans) => typed === ans || typed.includes(ans) || ans.includes(typed));
      } else {
        isCorrect = typed === correctExpected || typed.includes(correctExpected);
      }
    } else {
      // Multiple choice or true/false
      const chosenIdx = userAns.selectedOption;
      if (chosenIdx === undefined) return;
      isCorrect = chosenIdx === q.correctIndex;
      userGivenText = q.options ? q.options[chosenIdx] : String(chosenIdx);
      correctAnswerDisplay = q.options && typeof q.correctIndex === 'number' ? q.options[q.correctIndex] : '';
    }

    setSubmittedQuestions((prev) => ({ ...prev, [q.id]: true }));

    // Record into persistent exercise storage
    exerciseProgressStorage.recordAttempt({
      id: `${activeItem.id}-${q.id}`,
      activityType: 'hoeren',
      level: currentLevel,
      skillOrConcept: `Hörverstehen: ${activeItem.germanTitle}`,
      questionSnippet: q.question,
      isCorrect,
    });

    // Record achievement activity
    achievementService.recordActivity('hoeren');

    // On mistake: feed into mistake storage & weakness diagnostic engine
    if (!isCorrect) {
      const problemCategory =
        q.focus === 'numbers_time' ? 'vocabulary' : 'comprehension';

      mistakeStorage.recordMistake({
        activityType: 'hoeren',
        category: problemCategory,
        concept: `Hörverstehen: ${q.focus || 'Detailverstehen'}`,
        userMistake: userGivenText || 'Incorrect comprehension response',
        correction: correctAnswerDisplay || 'Refer to explanation',
        explanationEnglish: q.explanationEnglish,
        level: currentLevel,
        sourceContext: `Audio: "${activeItem.germanTitle}"`,
      });
    }

    // Check if entire exercise is completed
    const allAnswered = activeItem.questions.every(
      (question) => question.id === q.id || submittedQuestions[question.id]
    );

    if (allAnswered) {
      listeningStorage.markItemCompleted(activeItem.id);
      setFeedbackNotice('All questions completed for this audio! You can generate a fresh exercise anytime.');
    }
  };

  // Generate Fresh Listening Exercise via Server API
  const handleGenerateFreshExercise = async () => {
    setIsGenerating(true);
    setFeedbackNotice(null);
    try {
      const excludeTitles = items.map((i) => i.title);
      const res = await fetchLearning('/api/adaptive/generate-listening', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          level: currentLevel,
          category: generationCategory !== ('all' as any) ? generationCategory : 'everyday_conversation',
          difficultySublevel: generationSublevel,
          excludeTitles,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to generate listening exercise');
      }

      const newExercise: ListeningItem = await res.json();
      if (!newExercise?.id || !newExercise.germanTitle || typeof newExercise.audioText !== 'string' || !Array.isArray(newExercise.questions) || !newExercise.questions.length) throw new Error('The new listening exercise was incomplete. Please use one of your existing exercises.');
      listeningStorage.addGeneratedItem(newExercise);
      setActiveItemId(newExercise.id);
      setFeedbackNotice(`Fresh exercise generated: "${newExercise.germanTitle}"`);
    } catch (err) {
      console.error('Error generating listening exercise:', err);
      setFeedbackNotice(err instanceof Error ? err.message : 'New audio exercises are unavailable. Your existing listening practice is ready to use.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeleteGenerated = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    listeningStorage.removeGeneratedItem(id);
    const remaining = items.filter((i) => i.id !== id);
    if (activeItemId === id && remaining.length > 0) {
      setActiveItemId(remaining[0].id);
    }
  };

  const isCompleted = activeItem ? listeningStorage.isItemCompleted(activeItem.id) : false;
  const answeredCount = activeItem
    ? activeItem.questions.filter((q) => submittedQuestions[q.id]).length
    : 0;

  return (
    <div id="listening-view" className="min-w-0 space-y-6 max-w-5xl mx-auto pb-12">
      {/* 1. Header & Level Badge */}
      <div
        id="listening-header-card"
        className="lw-module-intro bg-white dark:bg-stone-850 border border-stone-200 dark:border-stone-750 rounded-2xl p-5 sm:p-6 shadow-xs transition-colors"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 flex items-center justify-center font-bold shrink-0">
              <Headphones className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                  Listening
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 border border-amber-300/40">
                  {currentLevel} • {levelInfo.name}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-350 mt-0.5">
                Choose an everyday situation, listen at your own pace, then answer the questions. Open the transcript whenever you need extra help.
              </p>
            </div>
          </div>

          {/* Quick Level Stats & Generate Button */}
          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
            <button
              id="generate-fresh-listening-btn"
              onClick={handleGenerateFreshExercise}
              disabled={isGenerating}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-700 hover:bg-amber-800 text-white flex items-center gap-1.5 transition-all shadow-xs active:scale-95 disabled:opacity-50"
              title="Generate a brand new listening task using AI"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Audio...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate New Exercise</span>
                </>
              )}
            </button>
          </div>
        </div>

        {feedbackNotice && (
          <div className="mt-4 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>{feedbackNotice}</span>
          </div>
        )}
      </div>

      {/* 2. Format / Category Filter Tabs */}
      <div id="listening-category-tabs" className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider flex items-center gap-1.5">
            <ListFilter className="w-3.5 h-3.5" />
            Listening Activity Formats
          </span>
          <span className="text-xs text-stone-500 dark:text-stone-400">
            {filteredItems.length} exercises available
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 pb-1">
          {(Object.keys(CATEGORY_CONFIG) as Array<ListeningActivityCategory | 'all'>).map((catKey) => {
            const cfg = CATEGORY_CONFIG[catKey];
            const isSelected = selectedCategory === catKey;
            const count = catKey === 'all'
              ? items.length
              : items.filter((i) => i.category === catKey).length;

            return (
              <button
                key={catKey}
                id={`cat-filter-${catKey}`}
                onClick={() => { setSelectedCategory(catKey); const first = items.find(item => catKey === 'all' || item.category === catKey); if (first) setActiveItemId(first.id); }}
                aria-pressed={isSelected}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition-all shrink-0 border active:scale-95 ${
                  isSelected
                    ? 'bg-amber-700 text-white border-amber-700 shadow-xs'
                    : 'bg-white dark:bg-stone-850 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-750 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                <span>{cfg.icon}</span>
                <span className="font-semibold">{cfg.deLabel}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : 'bg-stone-100 dark:bg-stone-800 text-stone-500 dark:text-stone-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Exercise Selector Carousel */}
      <div id="listening-items-grid" className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {filteredItems.map((item) => {
          const isActive = item.id === activeItemId;
          const completed = listeningStorage.isItemCompleted(item.id);
          const catInfo = CATEGORY_CONFIG[item.category || 'everyday_conversation'];

          return (
            <div
              key={item.id}
              id={`listening-item-${item.id}`}
              tabIndex={0}
              aria-label={`${item.germanTitle}${isActive ? ', selected' : ''}`}
              onKeyDown={event => { if (event.target === event.currentTarget && ['Enter', ' '].includes(event.key)) { event.preventDefault(); handleStopAudio(); setActiveItemId(item.id); } }}
              onClick={() => {
                handleStopAudio();
                setActiveItemId(item.id);
              }}
              className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all relative flex flex-col justify-between min-h-[96px] active:scale-[0.98] ${
                isActive
                  ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-500 ring-2 ring-amber-500/20 shadow-xs'
                  : 'bg-white dark:bg-stone-850 border-stone-200 dark:border-stone-750 hover:border-amber-300 dark:hover:border-amber-700/60'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-400 flex items-center gap-1">
                    <span>{catInfo?.icon || '🎧'}</span>
                    <span>{catInfo?.deLabel || 'Audio'}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {item.isGenerated && (
                      <span className="text-[10px] px-1.5 py-0.2 bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 rounded font-semibold">
                        AI
                      </span>
                    )}
                    {completed && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    {item.isGenerated && (
                      <button
                        onClick={(e) => handleDeleteGenerated(item.id, e)}
                        className="text-stone-400 hover:text-rose-600 p-0.5 rounded transition-colors"
                        title="Remove generated exercise"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 line-clamp-1">
                  {item.germanTitle}
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-1">
                  {item.title}
                </p>
              </div>

              <div className="flex items-center justify-between mt-2 pt-2 border-t border-stone-100 dark:border-stone-800 text-[11px] text-stone-500 dark:text-stone-400">
                <span className="truncate max-w-[120px]">{item.speakerName}</span>
                <span>{item.questions.length} Questions</span>
              </div>
            </div>
          );
        })}
      </div>

      {activeItem && (
        <div id="active-listening-workspace" className="space-y-6">
          {/* 4. Active Audio Player Card */}
          <div
            id="audio-player-card"
            className="bg-white dark:bg-stone-850 border border-stone-200 dark:border-stone-750 rounded-2xl p-5 sm:p-7 shadow-sm space-y-6 transition-colors"
          >
            {/* Title & Context Situation */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    {CATEGORY_CONFIG[activeItem.category || 'everyday_conversation']?.deLabel || 'Hörbeispiel'}
                  </span>
                  <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100">
                    {activeItem.germanTitle}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {activeItem.title} • Speaker: {activeItem.speakerName}
                  </p>
                </div>

                {isCompleted && (
                  <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300/40 flex items-center gap-1.5 shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Exercise complete
                  </span>
                )}
              </div>

              {/* Context Situation Banner */}
              <div className="bg-stone-50 dark:bg-stone-900/60 border border-stone-200/70 dark:border-stone-800 p-3 rounded-xl text-xs text-stone-700 dark:text-stone-300 flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-stone-900 dark:text-stone-100">Context: </span>
                  <span>{activeItem.contextSituation}</span>
                </div>
              </div>
            </div>

            {/* Audio Wave / Progress Bar */}
            <div className="space-y-1.5">
              <div className="h-2 w-full bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden relative">
                <div
                  className="h-full bg-amber-600 transition-all duration-300 rounded-full"
                  style={{ width: `${audioProgressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono text-stone-500 dark:text-stone-400 px-0.5">
                <span>
                  {Math.floor(elapsedSeconds / 60)}:{String(Math.floor(elapsedSeconds % 60)).padStart(2, '0')}
                </span>
                <span>
                  Estimated duration: ~{Math.floor(estimatedDurationSeconds / 60)}:
                  {String(estimatedDurationSeconds % 60).padStart(2, '0')}
                </span>
              </div>
            </div>

            {/* Primary Audio Player Controls (Touch-Friendly) */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-stone-100 dark:border-stone-800">
              {/* Main Playback Buttons */}
              <div className="flex items-center gap-2">
                <button
                  id="audio-play-pause-btn"
                  onClick={handlePlayAudio}
                  className="min-h-[48px] px-5 rounded-xl font-bold text-sm bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-stone-200 transition-all flex items-center gap-2 shadow-xs active:scale-95"
                  aria-label={isPlaying && !isPaused ? 'Pause German Audio' : 'Play German Audio'}
                >
                  {isPlaying && !isPaused ? (
                    <>
                      <Pause className="w-4 h-4" />
                      <span>Pause Audio</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>{isPaused ? 'Resume' : 'Play Audio'}</span>
                    </>
                  )}
                </button>

                <button
                  id="audio-replay-btn"
                  onClick={handleReplay}
                  className="min-h-[48px] px-3.5 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-750 transition-colors flex items-center gap-1.5 active:scale-95"
                  title="Replay from start"
                  aria-label="Replay Audio"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span className="hidden sm:inline">Replay</span>
                </button>
              </div>

              {/* Speed Controller Chips */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-semibold text-stone-600 dark:text-stone-400 mr-1 flex items-center gap-1">
                  <Gauge className="w-3.5 h-3.5" />
                  Speed:
                </span>
                {SPEED_OPTIONS.map((opt) => {
                  const isCur = Math.abs(selectedSpeed - opt.rate) < 0.05;
                  return (
                    <button
                      key={opt.rate}
                      id={`audio-speed-btn-${opt.rate}`}
                      onClick={() => {
                        setSelectedSpeed(opt.rate);
                        if (isPlaying) {
                          handleStopAudio();
                          setTimeout(() => handlePlayAudio(), 100);
                        }
                      }}
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-semibold transition-all active:scale-95 ${
                        isCur
                          ? 'bg-amber-700 text-white shadow-2xs'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
                      }`}
                      title={opt.desc}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Voice Selection & Transcript Toggle Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100 dark:border-stone-800 text-xs">
              {availableVoices.length > 1 && (
                <div className="flex items-center gap-2 text-stone-600 dark:text-stone-400">
                  <Volume2 className="w-3.5 h-3.5 shrink-0" />
                  <span>German Voice:</span>
                  <select
                    id="german-voice-selector"
                    value={selectedVoiceName}
                    onChange={(e) => setSelectedVoiceName(e.target.value)}
                    className="bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg px-2 py-1 text-xs text-stone-900 dark:text-stone-100 focus:outline-none"
                  >
                    {availableVoices.map((voice) => (
                      <option key={voice.name} value={voice.name}>
                        {voice.name.replace('Google', '').replace('Microsoft', '').trim()} ({voice.lang})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                id="toggle-transcript-btn"
                onClick={() => setShowTranscript(!showTranscript)}
                className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-750 transition-colors flex items-center gap-1.5 ml-auto"
                aria-label={showTranscript ? 'Hide transcript' : 'Peek transcript'}
              >
                {showTranscript ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Hide Transcript (Ear-Training Mode)</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                    <span>Peek German Transcript</span>
                  </>
                )}
              </button>
            </div>

            {/* Collapsible German Transcript & Glossary */}
            {showTranscript && (
              <div
                id="listening-transcript-panel"
                className="p-4 bg-stone-50 dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 space-y-4 animate-in fade-in duration-200"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5" />
                      Deutsches Transkript (Spoken Audio Text)
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">
                      {wordCount} words
                    </span>
                  </div>
                  <p className="text-sm sm:text-base leading-relaxed text-stone-800 dark:text-stone-200 font-serif">
                    {activeItem.audioText}
                  </p>
                </div>

                {/* Key Vocabulary Glossary */}
                {Object.keys(activeItem.englishGlossary || {}).length > 0 && (
                  <div className="pt-3 border-t border-stone-200/80 dark:border-stone-800">
                    <span className="text-xs font-bold text-stone-600 dark:text-stone-400 uppercase tracking-wider block mb-2">
                      Key Vocabulary (Wortschatz)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(activeItem.englishGlossary).map(([de, en]) => (
                        <div
                          key={de}
                          className="px-2.5 py-1 rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-xs flex items-center gap-1.5"
                        >
                          <span className="font-semibold text-stone-900 dark:text-stone-100">{de}:</span>
                          <span className="text-stone-600 dark:text-stone-400">{en}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 5. Comprehension Questions Section */}
          <div id="listening-questions-section" className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                  Verständnisfragen (Comprehension Questions)
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Answer the following questions based solely on what you heard in the recording
                </p>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                {answeredCount} / {activeItem.questions.length} answered
              </span>
            </div>

            {/* Questions List */}
            <div className="space-y-4">
              {activeItem.questions.map((q, qIndex) => {
                const isSubmitted = submittedQuestions[q.id];
                const userAns = answers[q.id];

                // Calculate correctness if submitted
                let isCorrect = false;
                if (isSubmitted) {
                  if (q.type === 'fill_missing' || q.type === 'short_answer') {
                    const typed = (userAns?.textAnswer || '').trim().toLowerCase();
                    const correctExpected = (q.correctAnswerText || '').trim().toLowerCase();
                    const acceptable = (q.acceptableAnswers || []).map((a) => a.trim().toLowerCase());
                    isCorrect =
                      acceptable.length > 0
                        ? acceptable.some((ans) => typed === ans || typed.includes(ans) || ans.includes(typed))
                        : typed === correctExpected || typed.includes(correctExpected);
                  } else {
                    isCorrect = userAns?.selectedOption === q.correctIndex;
                  }
                }

                // Focus area label
                const focusLabels: Record<string, string> = {
                  main_idea: 'Main Idea (Globalverstehen)',
                  specific_details: 'Specific Detail (Detailverstehen)',
                  numbers_time: 'Numbers & Time',
                  speaker_intent: 'Speaker Intent / Purpose',
                  vocabulary_context: 'Vocabulary in Context',
                };

                return (
                  <div
                    key={q.id}
                    id={`question-card-${q.id}`}
                    className={`bg-white dark:bg-stone-850 border rounded-2xl p-5 shadow-xs space-y-4 transition-all ${
                      isSubmitted
                        ? isCorrect
                          ? 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/20 dark:bg-emerald-950/10'
                          : 'border-amber-300 dark:border-amber-800/80 bg-amber-50/20 dark:bg-amber-950/10'
                        : 'border-stone-200 dark:border-stone-750'
                    }`}
                  >
                    {/* Question Header & Badge */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-bold flex items-center justify-center shrink-0">
                          {qIndex + 1}
                        </span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400">
                          {focusLabels[q.focus || 'specific_details'] || 'Comprehension'}
                        </span>
                        {q.type === 'fill_missing' && (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300 font-medium">
                            Fill in the missing info
                          </span>
                        )}
                        {q.type === 'true_false' && (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-300 font-medium">
                            Richtig / Falsch
                          </span>
                        )}
                        {q.type === 'short_answer' && (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-teal-100 dark:bg-teal-900/40 text-teal-800 dark:text-teal-300 font-medium">
                            Short answer
                          </span>
                        )}
                      </div>

                      {isSubmitted && (
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          {isCorrect ? (
                            <span className="text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" /> Correct (Richtig)
                            </span>
                          ) : (
                            <span className="text-amber-700 dark:text-amber-400 flex items-center gap-1">
                              <XCircle className="w-4 h-4" /> Incorrect (Falsch)
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Question Text */}
                    <h4 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                      {q.question}
                    </h4>

                    {/* Question Answer Inputs by Type */}
                    {/* A. True / False Format */}
                    {q.type === 'true_false' && (
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        {['Richtig (True)', 'Falsch (False)'].map((label, optIdx) => {
                          const isSelected = userAns?.selectedOption === optIdx;
                          const isTheCorrectOption = q.correctIndex === optIdx;

                          let buttonStyle = 'bg-stone-50 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-750';
                          if (isSelected && !isSubmitted) {
                            buttonStyle = 'bg-amber-100 dark:bg-amber-950/60 border-amber-600 text-amber-950 dark:text-amber-100 ring-2 ring-amber-500/20';
                          } else if (isSubmitted) {
                            if (isTheCorrectOption) {
                              buttonStyle = 'bg-emerald-100 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-bold';
                            } else if (isSelected && !isCorrect) {
                              buttonStyle = 'bg-rose-100 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-200';
                            }
                          }

                          return (
                            <button
                              key={label}
                              id={`q-${q.id}-tf-${optIdx}`}
                              onClick={() => handleSelectOption(q.id, optIdx)}
                              disabled={isSubmitted}
                              className={`min-h-[48px] p-3 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-all active:scale-95 disabled:cursor-default ${buttonStyle}`}
                            >
                              <span>{label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* B. Fill in the Missing Information Format */}
                    {q.type === 'fill_missing' && (
                      <div className="space-y-2 pt-1">
                        {q.fillSnippet && (
                          <p className="text-xs sm:text-sm font-medium text-stone-700 dark:text-stone-300 italic bg-stone-50 dark:bg-stone-900/60 p-3 rounded-xl border border-stone-200/80 dark:border-stone-800">
                            {q.fillSnippet}
                          </p>
                        )}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            id={`q-${q.id}-input`}
                            aria-label={`Missing information: ${q.question}`}
                            placeholder="Type the missing word, number, or detail..."
                            value={userAns?.textAnswer || ''}
                            onChange={(e) => handleTextChange(q.id, e.target.value)}
                            disabled={isSubmitted}
                            className="min-h-[44px] flex-1 px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600 disabled:opacity-80"
                          />
                        </div>
                      </div>
                    )}

                    {/* C. Short Answer Format */}
                    {q.type === 'short_answer' && (
                      <div className="space-y-2 pt-1">
                        <textarea
                          id={`q-${q.id}-textarea`}
                          rows={2}
                          placeholder="Type your brief answer based on what you heard..."
                          value={userAns?.textAnswer || ''}
                          onChange={(e) => handleTextChange(q.id, e.target.value)}
                          disabled={isSubmitted}
                          className="w-full px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600 disabled:opacity-80"
                        />
                      </div>
                    )}

                    {/* D. Multiple Choice Format (Default) */}
                    {(!q.type || q.type === 'multiple_choice') && q.options && (
                      <div className="space-y-2 pt-1">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = userAns?.selectedOption === optIdx;
                          const isTheCorrectOption = q.correctIndex === optIdx;

                          let itemStyle = 'bg-stone-50 dark:bg-stone-800/80 border-stone-200 dark:border-stone-750 text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-750';
                          if (isSelected && !isSubmitted) {
                            itemStyle = 'bg-amber-100/70 dark:bg-amber-950/50 border-amber-600 text-amber-950 dark:text-amber-100 ring-2 ring-amber-500/20';
                          } else if (isSubmitted) {
                            if (isTheCorrectOption) {
                              itemStyle = 'bg-emerald-100 dark:bg-emerald-950/60 border-emerald-500 text-emerald-900 dark:text-emerald-200 font-semibold';
                            } else if (isSelected && !isCorrect) {
                              itemStyle = 'bg-rose-100 dark:bg-rose-950/60 border-rose-500 text-rose-900 dark:text-rose-200';
                            }
                          }

                          return (
                            <button
                              key={opt}
                              id={`q-${q.id}-opt-${optIdx}`}
                              onClick={() => handleSelectOption(q.id, optIdx)}
                              disabled={isSubmitted}
                              className={`w-full min-h-[44px] p-3 rounded-xl border text-left text-xs sm:text-sm font-medium flex items-center justify-between gap-3 transition-all active:scale-[0.99] disabled:cursor-default ${itemStyle}`}
                            >
                              <span>{opt}</span>
                              {isSubmitted && isTheCorrectOption && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              )}
                              {isSubmitted && isSelected && !isCorrect && (
                                <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Submit / Check Answer Button */}
                    {!isSubmitted && (
                      <div className="pt-2">
                        <button
                          id={`check-answer-btn-${q.id}`}
                          onClick={() => handleSubmitQuestion(q)}
                          disabled={
                            (q.type === 'fill_missing' || q.type === 'short_answer')
                              ? !userAns?.textAnswer?.trim()
                              : userAns?.selectedOption === undefined
                          }
                          className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold bg-amber-700 hover:bg-amber-800 text-white transition-all shadow-xs active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Antwort überprüfen (Check Answer)
                        </button>
                      </div>
                    )}

                    {/* Pedagogical Explanation Card */}
                    {isSubmitted && (
                      <div
                        id={`explanation-box-${q.id}`}
                        className={`p-3.5 rounded-xl border text-xs sm:text-sm space-y-1.5 animate-in fade-in duration-200 ${
                          isCorrect
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                            : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-950 dark:text-amber-200'
                        }`}
                      >
                        <div className="font-bold flex items-center gap-1.5">
                          <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>Pedagogical Feedback (Why this answer is right):</span>
                        </div>
                        <p className="leading-relaxed">{q.explanationEnglish}</p>
                        {q.correctAnswerText && !isCorrect && (
                          <p className="text-xs font-semibold pt-1 border-t border-amber-200/60 dark:border-amber-800/60">
                            Expected answer: <span className="underline">{q.correctAnswerText}</span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 6. Completion & Adaptive Next Steps Banner */}
          {answeredCount === activeItem.questions.length && activeItem.questions.length > 0 && (
            <div
              id="exercise-mastered-card"
              className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 rounded-2xl p-6 text-center space-y-3 shadow-xs animate-in zoom-in-95 duration-200"
            >
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
                <Award className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-base sm:text-lg font-bold text-emerald-950 dark:text-emerald-100">
                  Hörverstehen abgeschlossen! (Listening Task Completed)
                </h4>
                <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 max-w-md mx-auto">
                  You answered all questions for this recording. Your performance has been logged into your
                  learning progress and mistake diagnostic records.
                </p>
              </div>

              <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
                <button
                  id="generate-next-adaptive-listening-btn"
                  onClick={handleGenerateFreshExercise}
                  disabled={isGenerating}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white flex items-center gap-1.5 transition-all shadow-xs active:scale-95 disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Next Adaptive Task (AI)</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
