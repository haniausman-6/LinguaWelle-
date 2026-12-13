import { AppShell } from './components/AppShell.tsx';
import { LearningErrorBoundary } from './components/LearningErrorBoundary.tsx';
import { ACTIVITY_LABELS, activityFromHash, activityHash, topicFromHash, isActivity, readPreferences, savePreferences, type ActivityType, type LastActivity } from './services/navigation.ts';
import { fetchLearning } from './services/moduleRequest.ts';
import React, { lazy, Suspense, useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Volume2,
  RotateCcw,
  Sparkles,
  HelpCircle,
  Award,
  Send,
  Sliders,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  VolumeX,
  Languages,
  Radio,
  ArrowRight,
  MessageSquare,
  FileText,
  PenTool,
  Home,
  Compass,
  Headphones,
  Flame,
  Search,
  Menu,
  X,
} from 'lucide-react';
import {
  Message,
  CEFRLevel,
  Scenario,
  SessionSummaryData,
  CustomTopicOpening,
} from './types.ts';
import { speechService } from './services/speechService.ts';
import { AudioVisualizer } from './components/AudioVisualizer.tsx';
import { PronunciationGuideModal } from './components/PronunciationGuideModal.tsx';
import { StuckHelperModal } from './components/StuckHelperModal.tsx';
import { SessionRecapModal } from './components/SessionRecapModal.tsx';
import { SCENARIOS, ScenarioSelector, getScenarioForCurriculumTopic } from './components/ScenarioSelector.tsx';
import { LevelSelector } from './components/LevelSelector.tsx';
import { CustomTopicModal } from './components/CustomTopicModal.tsx';
import { HomeDashboardView } from './components/HomeDashboardView.tsx';
import { DailyPracticeModal } from './components/DailyPracticeModal.tsx';
import { GlobalSearchModal } from './components/GlobalSearchModal.tsx';
import { mistakeStorage } from './services/mistakeStorage.ts';
import { exerciseProgressStorage } from './services/exerciseProgressStorage.ts';
import { achievementService } from './services/achievementService.ts';

const DailyAdaptiveView = lazy(() => import('./components/DailyAdaptiveView.tsx').then(module => ({ default: module.DailyAdaptiveView })));
const ProgressView = lazy(() => import('./components/ProgressView.tsx').then(module => ({ default: module.ProgressView })));
const VocabularyView = lazy(() => import('./components/VocabularyView.tsx').then(module => ({ default: module.VocabularyView })));
const GrammarView = lazy(() => import('./components/GrammarView.tsx').then(module => ({ default: module.GrammarView })));
const ReadingView = lazy(() => import('./components/ReadingView.tsx').then(module => ({ default: module.ReadingView })));
const WritingView = lazy(() => import('./components/WritingView.tsx').then(module => ({ default: module.WritingView })));
const ExercisesView = lazy(() => import('./components/ExercisesView.tsx').then(module => ({ default: module.ExercisesView })));
const LevelTestView = lazy(() => import('./components/LevelTestView.tsx').then(module => ({ default: module.LevelTestView })));
const TargetedRevisionView = lazy(() => import('./components/TargetedRevisionView.tsx').then(module => ({ default: module.TargetedRevisionView })));
const CurriculumView = lazy(() => import('./components/CurriculumView.tsx').then(module => ({ default: module.CurriculumView })));
const ListeningView = lazy(() => import('./components/ListeningView.tsx').then(module => ({ default: module.ListeningView })));

export default function App() {
  // Scenario & Level states
  const [currentScenario, setCurrentScenario] = useState<Scenario>(SCENARIOS[0]);
  const [currentLevel, setCurrentLevel] = useState<CEFRLevel>(() => readPreferences().level);
  const [currentAssessedLevel, setCurrentAssessedLevel] = useState<CEFRLevel>(() => readPreferences().level);
  const [activeActivity, setActiveActivity] = useState<ActivityType>(activityFromHash);
  const [lastActivity, setLastActivity] = useState<LastActivity | undefined>(() => readPreferences().lastActivity);
  const activeActivityRef = useRef(activeActivity);
  const conversationEpoch = useRef(0);
  const reviewedEpoch = useRef<number | null>(null);
  const navigate = (activity: ActivityType, topicId?: string) => {
    setCurriculumTopicId(topicId);
    activeActivityRef.current = activity;
    speechService.cancelSpeech();
    speechService.stopListening();
    setIsListening(false);
    setIsSpeaking(false);
    setPlayingMessageId(null);
    setInterimTranscript('');
    setActiveActivity(activity);
    const nextHash = activityHash(activity, topicId);
    if (window.location.hash !== nextHash) window.location.hash = nextHash;
  };
  const [showDailyPracticeModal, setShowDailyPracticeModal] = useState<boolean>(false);
  const [curriculumTopicId, setCurriculumTopicId] = useState<string | undefined>(topicFromHash);
  const openedSpeakingTopic = useRef<string | null>(null);

  // Messages & Conversation state
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Audio / Speech Recognition states
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const [speechSpeed, setSpeechSpeed] = useState<number>(0.92); // 0.8x for slow, 0.95 for normal
  const [handsFreeMode, setHandsFreeMode] = useState<boolean>(false); // Auto-mic after tutor finishes
  const [autoSpeakTutor, setAutoSpeakTutor] = useState<boolean>(true); // Speak replies out loud
  const [tutorErrorMessage, setTutorErrorMessage] = useState<string | null>(null);
  const [micErrorMessage, setMicErrorMessage] = useState<string | null>(null);

  // Modals
  const [showGlobalSearchModal, setShowGlobalSearchModal] = useState(false);
  const [showPronunciationModal, setShowPronunciationModal] = useState(false);
  const [showStuckModal, setShowStuckModal] = useState(false);
  const [showRecapModal, setShowRecapModal] = useState(false);
  const [showCustomTopicModal, setShowCustomTopicModal] = useState(false);
  const [isCreatingCustomTopic, setIsCreatingCustomTopic] = useState(false);
  const [sessionSummary, setSessionSummary] = useState<SessionSummaryData | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);

  // Stats
  const [sessionStartTime] = useState<Date>(new Date());
  const [totalCorrectionsCount, setTotalCorrectionsCount] = useState<number>(0);
  const [unmasteredMistakesCount, setUnmasteredMistakesCount] = useState<number>(0);
  const [milestoneStats, setMilestoneStats] = useState(() => achievementService.getUserStats());

  // Additive preferences preserve every existing learning-data key.
  useEffect(() => {
    if (activeActivity === 'dashboard' || activeActivity === 'progress') {
      savePreferences({ level: currentLevel, lastActivity });
      return;
    }
    const next = { activity: activeActivity, level: currentLevel, topicId: curriculumTopicId, title: ACTIVITY_LABELS[activeActivity] };
    setLastActivity(next);
    savePreferences({ level: currentLevel, lastActivity: next });
  }, [activeActivity, currentLevel, curriculumTopicId]);

  useEffect(() => {
    const syncRoute = () => {
      const activity = activityFromHash();
      activeActivityRef.current = activity;
      speechService.cancelSpeech();
      speechService.stopListening();
      setIsListening(false);
      setIsSpeaking(false);
      setPlayingMessageId(null);
      setCurriculumTopicId(topicFromHash());
      setActiveActivity(activity);
    };
    window.addEventListener('hashchange', syncRoute);
    return () => window.removeEventListener('hashchange', syncRoute);
  }, []);

  // Subscribe to tracked mistakes and milestones for dynamic badges
  useEffect(() => {
    const updateStats = () => {
      const stats = mistakeStorage.getStats();
      setUnmasteredMistakesCount(stats.unmastered);
      setMilestoneStats(achievementService.getUserStats());
    };
    updateStats();
    const unsubMistakes = mistakeStorage.subscribe(updateStats);
    const unsubMilestones = achievementService.subscribe(updateStats);
    return () => {
      unsubMistakes();
      unsubMilestones();
    };
  }, []);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const isComponentMounted = useRef(true);

  // Scroll to bottom when messages update
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, interimTranscript]);

  // Global keyboard shortcut for search (Cmd+K / Ctrl+K / slash "/")
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isEditing =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setShowGlobalSearchModal((prev) => !prev);
      } else if (e.key === '/' && !isEditing) {
        e.preventDefault();
        setShowGlobalSearchModal(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Initialize conversation with the chosen scenario's greeting
  useEffect(() => {
    isComponentMounted.current = true;
    startScenario(currentScenario, currentLevel);
    return () => {
      isComponentMounted.current = false;
      speechService.cancelSpeech();
      speechService.stopListening();
    };
  }, []);

  useEffect(() => {
    if (activeActivity !== 'dialogue' || !curriculumTopicId) {
      openedSpeakingTopic.current = null;
      return;
    }
    const routeKey = `${currentLevel}:${curriculumTopicId}`;
    if (openedSpeakingTopic.current === routeKey) return;
    const scenario = getScenarioForCurriculumTopic(curriculumTopicId);
    if (scenario) {
      openedSpeakingTopic.current = routeKey;
      setCurrentScenario(scenario);
      startScenario(scenario, currentLevel);
    }
  }, [activeActivity, currentLevel, curriculumTopicId]);

  const startScenario = (scenario: Scenario, level: CEFRLevel = currentLevel) => {
    conversationEpoch.current += 1;
    reviewedEpoch.current = null;
    setIsProcessing(false);
    setIsCreatingCustomTopic(false);
    setSummaryLoading(false);
    setShowRecapModal(false);
    setTutorErrorMessage(null);
    speechService.cancelSpeech();
    speechService.stopListening();
    setIsListening(false);
    setIsSpeaking(false);

    const levelData = scenario.levelContent?.[level];
    const initialText = levelData?.initialPrompt || scenario.initialPrompt;
    const initialReplies = levelData?.starterUserPhrases || scenario.starterUserPhrases;

    const initialMessage: Message = {
      id: `tutor-initial-${Date.now()}`,
      role: 'model',
      text: initialText,
      spokenText: initialText,
      timestamp: new Date(),
      level: level,
      quickReplies: initialReplies,
    };

    setMessages([initialMessage]);

    // Automatically speak the tutor greeting if enabled and currently in dialogue
    if (autoSpeakTutor && activeActivityRef.current === 'dialogue') {
      playAudioForMessage(initialMessage);
    }
  };

  const handleScenarioChange = (scenario: Scenario) => {
    if (scenario.id === currentScenario.id) return;
    setCurriculumTopicId(undefined);
    window.history.replaceState(null, '', activityHash('dialogue'));
    setCurrentScenario(scenario);
    startScenario(scenario, currentLevel);
  };

  const handleChooseCustomTopic = async (topicString: string, practiceLevel: CEFRLevel = currentLevel) => {
    setCurriculumTopicId(undefined);
    if (activeActivityRef.current === 'dialogue') window.history.replaceState(null, '', activityHash('dialogue'));
    const requestEpoch = ++conversationEpoch.current;
    reviewedEpoch.current = null;
    setIsCreatingCustomTopic(true);
    speechService.cancelSpeech();
    speechService.stopListening();
    setIsListening(false);
    setIsSpeaking(false);

    try {
      const res = await fetchLearning('/api/custom-topic-start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topicString,
          userLevelPreference: practiceLevel,
        }),
      });

      if (!res.ok) {
        throw new Error(`Failed to initialize topic conversation (Status ${res.status})`);
      }

      const openingData: CustomTopicOpening = await res.json();
      if (requestEpoch !== conversationEpoch.current) return;

      const newCustomScenario: Scenario = {
        id: `custom-${Date.now()}`,
        title: topicString,
        germanTitle: openingData.germanTitle || `Thema: ${topicString}`,
        description: openingData.description || `Custom conversation topic: ${topicString}`,
        initialPrompt: openingData.initialPrompt,
        starterUserPhrases: openingData.starterUserPhrases || [],
        iconName: 'Sparkles',
        isCustom: true,
        customTopic: topicString,
        levelContent: {
          [practiceLevel]: {
            initialPrompt: openingData.initialPrompt,
            starterUserPhrases: openingData.starterUserPhrases || [],
          },
        },
      };

      setCurrentScenario(newCustomScenario);
      setShowCustomTopicModal(false);

      const initialMessage: Message = {
        id: `tutor-initial-${Date.now()}`,
        role: 'model',
        text: openingData.initialPrompt,
        spokenText: openingData.initialPrompt,
        timestamp: new Date(),
        level: practiceLevel,
        quickReplies: openingData.starterUserPhrases || [],
      };

      setMessages([initialMessage]);

      if (autoSpeakTutor && activeActivityRef.current === 'dialogue') {
        playAudioForMessage(initialMessage);
      }
    } catch (err: unknown) {
      if (requestEpoch !== conversationEpoch.current) return;
      console.error('Custom topic start error:', err);
      // Resilient fallback so learner is never stuck
      const fallbackPrompt =
        practiceLevel === 'A1'
          ? `Hallo! Unser heutiges Thema ist "${topicString}". Was möchtest du dazu sagen?`
          : practiceLevel === 'B1'
          ? `Hallo! Ein spannendes Thema: "${topicString}". Welche Erfahrungen hast du bisher damit gemacht?`
          : practiceLevel === 'B2'
          ? `Guten Tag! Ein anspruchsvolles Thema: "${topicString}". Aus welcher Perspektive möchtest du dieses Thema heute analysieren?`
          : `Hallo! Schön, dass wir heute über "${topicString}" sprechen. Was machst du am liebsten in diesem Zusammenhang?`;

      const fallbackReplies = [
        `Ich finde das Thema "${topicString}" sehr interessant.`,
        `Ich möchte heute gerne über "${topicString}" sprechen.`,
        `Was ist deine Meinung dazu?`,
      ];

      const newCustomScenario: Scenario = {
        id: `custom-${Date.now()}`,
        title: topicString,
        germanTitle: `Thema: ${topicString}`,
        description: `Custom conversation: ${topicString}`,
        initialPrompt: fallbackPrompt,
        starterUserPhrases: fallbackReplies,
        iconName: 'Sparkles',
        isCustom: true,
        customTopic: topicString,
      };

      setCurrentScenario(newCustomScenario);
      setShowCustomTopicModal(false);

      const initialMessage: Message = {
        id: `tutor-initial-${Date.now()}`,
        role: 'model',
        text: fallbackPrompt,
        spokenText: fallbackPrompt,
        timestamp: new Date(),
        level: practiceLevel,
        quickReplies: fallbackReplies,
      };

      setMessages([initialMessage]);
      if (autoSpeakTutor && activeActivityRef.current === 'dialogue') {
        playAudioForMessage(initialMessage);
      }
    } finally {
      if (requestEpoch === conversationEpoch.current) setIsCreatingCustomTopic(false);
    }
  };

  const handleLevelChange = (newLevel: CEFRLevel) => {
    setCurrentLevel(newLevel);
    setCurrentAssessedLevel(newLevel);
    setCurriculumTopicId(undefined);
    window.history.replaceState(null, '', activityHash(activeActivity));
    setTutorErrorMessage(null);
    if (currentScenario.isCustom && currentScenario.customTopic) {
      handleChooseCustomTopic(currentScenario.customTopic, newLevel);
    } else {
      startScenario(currentScenario, newLevel);
    }
  };

  const handleNavigateActivity = (activity: string, params?: { topicId?: string; level?: CEFRLevel }) => {
    if (!isActivity(activity)) return;
    if (params?.level) handleLevelChange(params.level);
    if (params?.topicId) setCurriculumTopicId(params.topicId);
    navigate(activity, params?.topicId);
  };

  // Play audio for a specific message
  const playAudioForMessage = (message: Message) => {
    const textToSpeak = message.spokenText || message.text;
    if (!textToSpeak) return;

    speechService.cancelSpeech();
    setIsSpeaking(true);
    setPlayingMessageId(message.id);

    speechService.speak(textToSpeak, {
      rate: speechSpeed,
      onEnd: () => {
        setIsSpeaking(false);
        setPlayingMessageId(null);
        // If hands-free mode is on and not currently waiting on a request, start listening!
        if (handsFreeMode && !isProcessing && isComponentMounted.current && activeActivityRef.current === 'dialogue') {
          startVoiceRecognition();
        }
      },
      onError: (err) => {
        console.warn('Speech error:', err);
        setIsSpeaking(false);
        setPlayingMessageId(null);
      },
    });
  };

  // Toggle play/pause for a message
  const togglePlayMessage = (message: Message) => {
    if (playingMessageId === message.id && isSpeaking) {
      speechService.cancelSpeech();
      setIsSpeaking(false);
      setPlayingMessageId(null);
    } else {
      playAudioForMessage(message);
    }
  };

  // Start Speech Recognition
  const startVoiceRecognition = () => {
    if (isListening || isProcessing || activeActivityRef.current !== 'dialogue') return;
    setMicErrorMessage(null);
    speechService.cancelSpeech();
    setIsSpeaking(false);
    setPlayingMessageId(null);

    const started = speechService.startListening(
      (transcript, isFinal) => {
        setInterimTranscript(transcript);
        if (isFinal && transcript.trim()) {
          setIsListening(false);
          setInterimTranscript('');
          handleSendMessage(transcript.trim());
        }
      },
      (error) => {
        setMicErrorMessage(error);
        setIsListening(false);
        setInterimTranscript('');
      },
      () => {
        setIsListening(false);
      },
      'de-DE'
    );

    if (started) {
      setIsListening(true);
    }
  };

  const stopVoiceRecognition = () => {
    speechService.stopListening();
    setIsListening(false);
    if (interimTranscript.trim()) {
      handleSendMessage(interimTranscript.trim());
      setInterimTranscript('');
    }
  };

  const toggleVoiceRecognition = () => {
    if (isListening) {
      stopVoiceRecognition();
    } else {
      startVoiceRecognition();
    }
  };

  // Send message to German tutor API
  const handleSendMessage = async (text: string) => {
    if (!text.trim() || isProcessing) return;
    const requestEpoch = conversationEpoch.current;

    // Check if user is saying they want to finish the session
    const lowerText = text.toLowerCase();
    const isEndingIntent =
      lowerText.includes('fertig') ||
      lowerText.includes('session beenden') ||
      lowerText.includes('tschüss') ||
      lowerText.includes('auf wiedersehen') ||
      lowerText.includes('end session') ||
      lowerText.includes('das reicht für heute');

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: text.trim(),
      timestamp: new Date(),
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setInputText('');
    setInterimTranscript('');
    setIsProcessing(true);
    setMicErrorMessage(null);
    setTutorErrorMessage(null);

    try {
      // Map messages for Gemini API
      const formattedHistory = updatedMessages.map((m) => ({
        role: m.role,
        content: m.text,
      }));

      const scenarioPromptContext = currentScenario.isCustom
        ? `User's Custom Topic: "${currentScenario.customTopic || currentScenario.title}". Lukas must stay strictly relevant to this chosen topic throughout the entire conversation, ask natural follow-up questions about it, respond authentically, and encourage the learner to produce German at their selected level (${currentLevel}).`
        : `${currentScenario.germanTitle}: ${currentScenario.description}`;

      const res = await fetchLearning('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: formattedHistory,
          userLevelPreference: currentLevel,
          scenarioContext: scenarioPromptContext,
        }),
      });

      if (!res.ok) {
        throw new Error(`Server returned status ${res.status}`);
      }

      const tutorData = await res.json();
      if (requestEpoch !== conversationEpoch.current) return;
      if (typeof tutorData.tutorResponseGerman !== 'string' || !tutorData.tutorResponseGerman.trim() || !tutorData.correction || typeof tutorData.correction.hasCorrection !== 'boolean') throw new Error('Incomplete tutor response');

      const tutorMessage: Message = {
        id: `tutor-${Date.now()}`,
        role: 'model',
        text: tutorData.tutorResponseGerman,
        spokenText: tutorData.spokenText,
        timestamp: new Date(),
        correction: tutorData.correction,
        pronunciationTip: tutorData.pronunciationTip,
        level: tutorData.currentLevel as CEFRLevel,
        quickReplies: tutorData.quickReplies || [],
      };

      const hasSpokenCorrection = !!tutorData.correction?.hasCorrection;

      // Record speech attempt into exercise progress storage
      exerciseProgressStorage.recordAttempt({
        id: `speaking-${currentScenario.id}`,
        activityType: 'sprechen',
        level: currentLevel,
        skillOrConcept: `Sprechen: ${currentScenario.title}`,
        questionSnippet: text.trim().slice(0, 80),
        isCorrect: !hasSpokenCorrection,
      });

      if (hasSpokenCorrection && tutorData.correction) {
        setTotalCorrectionsCount((prev) => prev + 1);

        // Record spoken mistake into global tracker for targeted revision
        mistakeStorage.recordMistake({
          activityType: 'sprechen',
          category: 'grammar',
          concept: `Sprechen: ${tutorData.correction.explanation.slice(0, 48)}...`,
          userMistake: tutorData.correction.userOriginal || text.trim(),
          correction: tutorData.correction.corrected || '',
          explanationEnglish: tutorData.correction.explanation,
          level: currentLevel,
          sourceContext: currentScenario.title,
        });
      }

      if (tutorData.currentLevel) {
        setCurrentAssessedLevel(tutorData.currentLevel);
      }

      setMessages((prev) => [...prev, tutorMessage]);
      setIsProcessing(false);

      // Auto-speak tutor response
      if (autoSpeakTutor && activeActivityRef.current === 'dialogue') {
        playAudioForMessage(tutorMessage);
      }

      // If user indicated session end or API marked session ended, trigger recap modal
      if (isEndingIntent || tutorData.isSessionEnded) {
        fetchSessionSummary([...updatedMessages, tutorMessage]);
      }
    } catch (err: unknown) {
      if (requestEpoch !== conversationEpoch.current) return;
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('Chat error:', errorMsg);
      setIsProcessing(false);

      setTutorErrorMessage('The conversation tutor is unavailable right now. Your message is still here. You can practise with the prompts, listen to existing examples, or try sending a message again.');
    }
  };

  // Generate End of Session Summary
  const fetchSessionSummary = async (conversationMessages?: Message[]) => {
    if (summaryLoading) return;
    const requestEpoch = conversationEpoch.current;
    const listToSummarize = conversationMessages || messages;
    if (listToSummarize.length <= 1) {
      setTutorErrorMessage('Send a German sentence to begin. Your session review will be available after you have practised.');
      return;
    }

    setShowRecapModal(true);
    setSessionSummary(null);
    setSummaryLoading(true);

    try {
      const formattedHistory = listToSummarize.map((m) => ({
        role: m.role,
        content: m.text,
      }));

      const res = await fetchLearning('/api/session-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: formattedHistory,
          userLevelPreference: currentLevel,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to generate summary');
      }

      const summaryData = await res.json();
      if (requestEpoch !== conversationEpoch.current) return;
      setSessionSummary(summaryData);
      if (reviewedEpoch.current !== requestEpoch) {
        achievementService.recordSpeakingSession();
        reviewedEpoch.current = requestEpoch;
      }
    } catch (err) {
      if (requestEpoch !== conversationEpoch.current) return;
      console.error('Failed to get session recap:', err);
      setShowRecapModal(false);
      setTutorErrorMessage('Your conversation is still here, but the review could not be generated. Please try again later.');
    } finally {
      if (requestEpoch === conversationEpoch.current) setSummaryLoading(false);
    }
  };

  const handleRestartSession = () => {
    setMessages([]);
    setTotalCorrectionsCount(0);
    setTutorErrorMessage(null);
    startScenario(currentScenario);
  };

  // Determine current visualizer state
  const visualizerState: 'idle' | 'listening' | 'speaking' | 'processing' =
    isListening
      ? 'listening'
      : isSpeaking
      ? 'speaking'
      : isProcessing
      ? 'processing'
      : 'idle';

  return (
    <AppShell activity={activeActivity} level={currentLevel} onNavigate={navigate} onLevelChange={handleLevelChange} onSearch={() => setShowGlobalSearchModal(true)}>
      <LearningErrorBoundary key={activeActivity} onHome={() => navigate('dashboard')}>
      <Suspense fallback={<div className="flex-1 grid place-items-center p-8 text-sm text-stone-600" role="status">Opening your study space…</div>}>
      {/* Main Content Area based on Active Activity */}
      {activeActivity === 'daily-adaptive' && <div className="min-h-0 min-w-0 flex-1 overflow-y-auto"><DailyAdaptiveView key={currentLevel} level={currentLevel}/></div>}
      {activeActivity === 'dashboard' && (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <HomeDashboardView
            currentLevel={currentLevel}
            lastActivity={lastActivity}
            onSelectLevel={handleLevelChange}
            onOpenSearch={() => setShowGlobalSearchModal(true)}
            onNavigateActivity={handleNavigateActivity}
            onStartTodayPractice={() => setShowDailyPracticeModal(true)}
            onStartSpecificPracticeItem={(item) => {
              handleNavigateActivity(item.targetModule);
            }}
          />
        </div>
      )}

      {activeActivity === 'dialogue' && (
        <>
          <section className="lw-speaking-intro">
            <div><p className="lw-eyebrow">A little conversation goes a long way</p><h1 className="lw-section-title">Let’s speak German.</h1><p>Choose a situation, then tap a reply, type, or use your microphone.</p></div>
            <details className="lw-speaking-settings"><summary>Voice &amp; study tools</summary><div className="lw-speaking-options">
              <label>Speaking speed<select className="lw-input" value={speechSpeed} onChange={event => setSpeechSpeed(Number(event.target.value))}><option value={0.7}>Slow</option><option value={0.92}>Natural</option><option value={1.1}>Brisk</option></select></label>
              <label className="lw-check-label"><input type="checkbox" checked={handsFreeMode} onChange={event => setHandsFreeMode(event.target.checked)}/>Start microphone after tutor replies</label>
              <label className="lw-check-label"><input type="checkbox" checked={autoSpeakTutor} onChange={event => setAutoSpeakTutor(event.target.checked)}/>Read tutor replies aloud</label>
              <button className="lw-button-secondary" onClick={() => setShowPronunciationModal(true)}>Pronunciation guide</button>
              <button className="lw-button-secondary" onClick={() => fetchSessionSummary()}>Session review</button>
              <button className="lw-button-secondary" disabled={isProcessing} onClick={handleRestartSession}>Start a new conversation</button>
            </div></details>
          </section>
          {tutorErrorMessage && <div role="status" className="lw-alert mx-4 my-2 flex items-start gap-3"><AlertCircle className="shrink-0" size={18}/><p className="flex-1">{tutorErrorMessage}</p><button className="lw-icon-button" aria-label="Dismiss conversation notice" onClick={() => setTutorErrorMessage(null)}><X size={16}/></button></div>}
          {/* Subheader: Scenarios & Mode Bar */}
          <div
            id="scenario-bar-container"
            className="shrink-0 bg-white/80 dark:bg-stone-900/70 border-b border-stone-200/60 dark:border-stone-800/80 px-3 sm:px-6 py-1.5 sm:py-2 flex items-start justify-between gap-2 sm:max-h-36 sm:overflow-y-auto"
          >
            <div className="flex items-start gap-1.5 min-w-0 flex-1">
              <span className="text-stone-400 dark:text-stone-500 font-bold uppercase tracking-wider text-[10px] hidden xs:inline shrink-0">
                Situation:
              </span>
              <ScenarioSelector
                currentScenario={currentScenario}
                onSelectScenario={handleScenarioChange}
                onOpenCustomTopicModal={() => setShowCustomTopicModal(true)}
                disabled={isProcessing}
              />
            </div>

            <div className={`items-center gap-1.5 shrink-0 pl-1 ${visualizerState === 'idle' ? 'hidden sm:flex' : 'flex'}`}>
              <AudioVisualizer state={visualizerState} />
            </div>
          </div>

      {/* Microphone Error Notice if permission denied */}
      {micErrorMessage && (
        <div
          id="mic-error-banner"
          className="shrink-0 mx-4 sm:mx-6 mt-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3 shadow-xs"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>{micErrorMessage} (You can also type your German sentences below)</span>
          </div>
          <button
            onClick={() => setMicErrorMessage(null)}
            className="text-amber-900 dark:text-amber-200 font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Conversation Message Feed */}
      <section
        aria-label="Conversation messages"
        id="conversation-feed"
        className="min-h-0 min-w-0 flex-1 overflow-y-auto p-3 sm:p-6 space-y-3 sm:space-y-4 max-w-4xl w-full mx-auto overscroll-contain"
      >
        {messages.map((message) => {
          const isTutor = message.role === 'model';
          const isAudioPlaying = playingMessageId === message.id && isSpeaking;

          return (
            <div
              key={message.id}
              id={`chat-message-${message.id}`}
              className={`flex flex-col ${isTutor ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`max-w-[92%] sm:max-w-[80%] rounded-2xl p-3 sm:p-4 shadow-2xs border transition-all ${
                  isTutor
                    ? 'bg-white dark:bg-stone-900 border-stone-200/90 dark:border-stone-800 text-stone-900 dark:text-stone-100'
                    : 'bg-amber-750 dark:bg-amber-800 border-amber-800 text-white'
                }`}
                style={
                  !isTutor
                    ? { backgroundColor: '#78618a' }
                    : undefined
                }
              >
                {/* Message Header */}
                <div className="flex items-center justify-between gap-3 mb-1.5">
                  <span
                    className={`text-xs font-bold tracking-tight ${
                      isTutor
                        ? 'text-amber-800 dark:text-amber-400'
                        : 'text-amber-100'
                    }`}
                  >
                    {isTutor ? 'Lukas (German Partner)' : 'You (Du)'}
                  </span>

                  <div className="flex items-center gap-1">
                    {/* Timestamp */}
                    <span
                      className={`text-[10px] ${
                        isTutor
                          ? 'text-stone-400 dark:text-stone-500'
                          : 'text-amber-200/80'
                      }`}
                    >
                      {message.timestamp.toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>

                    {/* Audio play/pause button for Tutor messages */}
                    {isTutor && (
                      <button
                        id={`audio-toggle-btn-${message.id}`}
                        onClick={() => togglePlayMessage(message)}
                        className={`min-w-[32px] min-h-[32px] p-1.5 rounded-lg transition-colors flex items-center justify-center active:scale-95 ${
                          isAudioPlaying
                            ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                            : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800'
                        }`}
                        title={isAudioPlaying ? 'Stop audio' : 'Listen in German'}
                        aria-label="Listen to message"
                      >
                        <Volume2
                          className={`w-3.5 h-3.5 ${
                            isAudioPlaying ? 'animate-pulse text-amber-600' : ''
                          }`}
                        />
                      </button>
                    )}
                  </div>
                </div>

                {/* Primary Message Content */}
                <p className="text-sm sm:text-base leading-relaxed whitespace-pre-wrap select-text">
                  {message.text}
                </p>

                {/* Tutor's Gentle Correction Box (if any) */}
                {isTutor && message.correction?.hasCorrection && (
                  <div
                    id={`correction-box-${message.id}`}
                    className="mt-2.5 sm:mt-3 p-3 rounded-xl bg-amber-50/95 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-900/60 text-xs space-y-2"
                  >
                    {message.correction.userOriginal && (
                      <div className="flex items-start gap-1.5">
                        <span className="font-semibold text-stone-500 dark:text-stone-400 shrink-0">
                          Learner:
                        </span>
                        <span className="text-rose-700 dark:text-rose-400 font-medium line-through">
                          "{message.correction.userOriginal}"
                        </span>
                      </div>
                    )}
                    {message.correction.corrected && (
                      <div className="flex items-start gap-1.5">
                        <span className="font-semibold text-emerald-800 dark:text-emerald-400 shrink-0">
                          Correction:
                        </span>
                        <span className="font-bold text-emerald-800 dark:text-emerald-300">
                          "{message.correction.corrected}"
                        </span>
                      </div>
                    )}
                    {message.correction.explanation && (
                      <div className="flex items-start gap-1.5 pt-1 border-t border-amber-200/70 dark:border-amber-900/50">
                        <span className="font-semibold text-amber-900 dark:text-amber-200 shrink-0">
                          Explanation:
                        </span>
                        <p className="text-stone-700 dark:text-stone-200 leading-relaxed">
                          {message.correction.explanation}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Tutor's Pronunciation Tip (if any) */}
                {isTutor && message.pronunciationTip?.hasTip && (
                  <div
                    id={`pronunciation-tip-${message.id}`}
                    className="mt-2 sm:mt-2.5 p-2.5 rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-900/50 text-xs flex items-start gap-2 text-sky-950 dark:text-sky-200"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold mr-1">
                        Pronunciation ({message.pronunciationTip.word}):
                      </span>
                      <span>{message.pronunciationTip.englishGuide}</span>
                      {message.pronunciationTip.practiceTip && (
                        <span className="block text-sky-800 dark:text-sky-300 mt-0.5 italic">
                          {message.pronunciationTip.practiceTip}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Suggested Follow-up Replies */}
              {isTutor && message.quickReplies && message.quickReplies.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 max-w-[92%] sm:max-w-[85%]">
                  {message.quickReplies.map((reply, rIdx) => (
                    <button
                      key={rIdx}
                      id={`quick-reply-btn-${message.id}-${rIdx}`}
                      disabled={isProcessing}
                      onClick={() => handleSendMessage(reply)}
                      className="min-h-[36px] px-3 py-1.5 text-xs rounded-xl bg-white/90 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-amber-950/50 hover:text-amber-900 dark:hover:text-amber-200 text-stone-700 dark:text-stone-300 border border-stone-200/80 dark:border-stone-700 shadow-2xs transition-all active:scale-95 text-left"
                      title="Tap to reply with this phrase"
                    >
                      💬 "{reply}"
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* Interim Live Speech Transcript */}
        {interimTranscript && (
          <div
            id="live-interim-transcript-box"
            className="flex flex-col items-end"
          >
            <div className="max-w-[88%] sm:max-w-[80%] rounded-2xl p-3 bg-amber-100/80 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 text-amber-950 dark:text-amber-100 animate-pulse text-xs sm:text-sm">
              <span className="text-[10px] font-bold uppercase tracking-wider block text-amber-800 dark:text-amber-400 mb-0.5">
                Hearing German:
              </span>
              "{interimTranscript}..."
            </div>
          </div>
        )}

        {/* Processing Indicator */}
        {isProcessing && (
          <div id="processing-indicator" className="flex items-center gap-2 text-stone-500 dark:text-stone-400 text-xs pl-2 py-1">
            <div className="w-2 h-2 rounded-full bg-amber-600 animate-ping" />
            <span>Lukas is formulating a response...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </section>

      {/* Bottom Voice & Text Dock */}
      <footer
        id="app-footer-dock"
        className="shrink-0 bg-white/95 dark:bg-stone-900/95 border-t border-stone-200 dark:border-stone-800 px-3 sm:px-6 py-2 sm:py-3 z-20 pb-safe"
      >
        <div className="max-w-4xl mx-auto space-y-2 sm:space-y-3">
          {/* Main Controls Row: Mic + Stuck Helper + Input Form */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Primary Voice Microphone Button */}
            <div className="relative shrink-0">
              <button
                id="voice-mic-main-btn"
                type="button"
                onClick={toggleVoiceRecognition}
                disabled={isProcessing}
                className={`w-12 h-12 sm:w-13 sm:h-13 min-w-[48px] min-h-[48px] rounded-2xl flex items-center justify-center transition-all shadow-md focus:outline-hidden active:scale-95 ${
                  isListening
                    ? 'bg-rose-600 hover:bg-rose-700 text-white ring-4 ring-rose-300 dark:ring-rose-900/60 scale-105 animate-pulse'
                    : isSpeaking
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-amber-700 hover:bg-amber-800 text-white'
                }`}
                title={
                  isListening
                    ? 'Tap to stop listening'
                    : 'Tap to speak in German'
                }
                aria-label="Voice conversation microphone"
              >
                {isListening ? (
                  <MicOff className="w-6 h-6" />
                ) : (
                  <Mic className="w-6 h-6" />
                )}
              </button>

              {/* Status pulse dot */}
              {isListening && (
                <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-rose-500" />
                </span>
              )}
            </div>

            {/* "Stuck? Ask for a phrase" Button */}
            <button
              id="stuck-help-btn"
              type="button"
              onClick={() => setShowStuckModal(true)}
              className="min-h-[46px] px-2.5 sm:px-3 py-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-750 text-stone-700 dark:text-stone-300 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 active:scale-95"
              title="Ask how to say something in German without breaking the conversation"
            >
              <HelpCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">Wie sagt man...?</span>
              <span className="sm:hidden text-xs">Help</span>
            </button>

            {/* Text input form fallback */}
            <form
              id="message-input-form"
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage(inputText);
              }}
              className="flex-1 flex items-center gap-1.5 sm:gap-2 relative min-w-0"
            >
              <input
                id="message-input-field"
                aria-label="Your message in German"
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  isListening
                    ? 'Listening…'
                    : 'Type German…'
                }
                disabled={isProcessing}
                className="w-full min-h-[46px] px-3 sm:px-4 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-base sm:text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 focus:outline-hidden focus:ring-2 focus:ring-amber-500 transition-all min-w-0"
              />
              <button
                id="send-message-btn"
                type="submit"
                disabled={!inputText.trim() || isProcessing}
                className="min-w-[44px] min-h-[46px] p-2.5 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 hover:bg-stone-800 dark:hover:bg-stone-200 transition-colors disabled:opacity-30 shrink-0 flex items-center justify-center active:scale-95"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Quick Helper Links / Micro-Guides */}
          <div className="hidden sm:flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400 px-0.5 gap-2">
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              {isListening ? (
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold truncate">
                  ● Listening to your German speech...
                </span>
              ) : (
                <span className="truncate">
                  💡 Speak freely in German! Minor slips ignored; key grammar gently corrected.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              <button
                onClick={() => setAutoSpeakTutor((prev) => !prev)}
                className="hover:underline flex items-center gap-1 text-[11px] active:scale-95"
                title="Toggle AI voice readout"
              >
                {autoSpeakTutor ? (
                  <Volume2 className="w-3.5 h-3.5 text-stone-600 dark:text-stone-300" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-stone-400" />
                )}
                <span>Voice {autoSpeakTutor ? 'ON' : 'OFF'}</span>
              </button>

              <button
                onClick={() => fetchSessionSummary()}
                className="text-amber-800 dark:text-amber-400 font-semibold hover:underline active:scale-95 text-[11px]"
              >
                Review
              </button>
            </div>
          </div>
        </div>
      </footer>
      </>
      )}

      {/* Level-Specific Learning Modules */}
      {activeActivity === 'curriculum' && (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <CurriculumView
            currentLevel={currentLevel}
            onSelectLevel={handleLevelChange}
            onNavigateActivity={handleNavigateActivity}
          />
        </div>
      )}
      {activeActivity === 'vocabulary' && (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <VocabularyView key={currentLevel} currentLevel={currentLevel} />
        </div>
      )}
      {activeActivity === 'grammar' && (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <GrammarView
            key={currentLevel}
            currentLevel={currentLevel}
            initialTopicId={curriculumTopicId}
            onNavigateActivity={handleNavigateActivity}
          />
        </div>
      )}
      {activeActivity === 'reading' && (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <ReadingView key={currentLevel} currentLevel={currentLevel} />
        </div>
      )}
      {activeActivity === 'writing' && (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <WritingView key={currentLevel} currentLevel={currentLevel} initialTopicId={curriculumTopicId} />
        </div>
      )}
      {activeActivity === 'listening' && (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <ListeningView
            key={currentLevel}
            currentLevel={currentLevel}
            selectedTopicId={curriculumTopicId}
            onNavigateActivity={handleNavigateActivity}
          />
        </div>
      )}
      {activeActivity === 'exercises' && (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <ExercisesView key={currentLevel} currentLevel={currentLevel} />
        </div>
      )}
      {activeActivity === 'revision' && (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <TargetedRevisionView
            key={currentLevel}
            currentLevel={currentLevel}
            onNavigateActivity={handleNavigateActivity}
          />
        </div>
      )}
      {activeActivity === 'test' && (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
          <LevelTestView
            key={currentLevel}
            currentLevel={currentLevel}
            onAdvanceLevel={handleLevelChange}
            onNavigateActivity={handleNavigateActivity}
          />
        </div>
      )}

      {activeActivity === 'progress' && <div className="min-h-0 min-w-0 flex-1 overflow-y-auto"><ProgressView currentLevel={currentLevel} onNavigateActivity={handleNavigateActivity}/></div>}

      </Suspense>
      </LearningErrorBoundary>
      {/* Modals */}
      <PronunciationGuideModal
        isOpen={showPronunciationModal}
        onClose={() => setShowPronunciationModal(false)}
      />

      <StuckHelperModal
        isOpen={showStuckModal}
        onClose={() => setShowStuckModal(false)}
        onSelectPhrase={(phrase) => {
          setInputText(phrase);
        }}
        currentScenarioContext={currentScenario.description}
        userLevel={currentLevel}
      />

      <SessionRecapModal
        isOpen={showRecapModal}
        onClose={() => setShowRecapModal(false)}
        onRestartSession={handleRestartSession}
        summary={sessionSummary}
        loading={summaryLoading}
      />

      <CustomTopicModal
        isOpen={showCustomTopicModal}
        onClose={() => setShowCustomTopicModal(false)}
        currentLevel={currentLevel}
        onSubmitTopic={handleChooseCustomTopic}
        isLoading={isCreatingCustomTopic}
        initialTopic={currentScenario.isCustom ? currentScenario.customTopic : ''}
      />

      <DailyPracticeModal
        isOpen={showDailyPracticeModal}
        currentLevel={currentLevel}
        onClose={() => setShowDailyPracticeModal(false)}
        onLaunchActivity={handleNavigateActivity}
      />

      {/* Global Search Modal */}
      <GlobalSearchModal
        isOpen={showGlobalSearchModal}
        onClose={() => setShowGlobalSearchModal(false)}
        currentLevel={currentLevel}
        onNavigateActivity={handleNavigateActivity}
      />
    </AppShell>
  );
}
