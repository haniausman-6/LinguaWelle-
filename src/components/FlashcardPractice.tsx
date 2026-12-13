import { germanWordLabel, withoutArticle, stableOptions, vocabularySentenceParts } from '../services/vocabularyDisplay.ts';
import { fetchLearning } from '../services/moduleRequest.ts';
import React, { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  RotateCw,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Sparkles,
  ArrowRight,
  Mic,
  MicOff,
  Send,
  Loader2,
  AlertCircle,
  Shuffle,
  Layers,
} from 'lucide-react';
import {
  FlashcardItem,
  FlashcardPracticeType,
  CEFRLevel,
  VocabularySessionReview,
} from '../types.ts';
import { flashcardStorage } from '../services/flashcardStorage.ts';
import { mistakeStorage } from '../services/mistakeStorage.ts';

interface FlashcardPracticeProps {
  cards: FlashcardItem[];
  level: CEFRLevel;
  onFinish: (review: VocabularySessionReview) => void;
  onCancel: () => void;
}

const PRACTICE_MODE_LABELS: Record<FlashcardPracticeType, string> = {
  german_to_english: 'German → English',
  english_to_german: 'English → German',
  article_recall: 'Article Recall (der/die/das)',
  fill_in_blank: 'Fill in the Blank',
  sentence_completion: 'Sentence Completion',
  meaning_recognition: 'Meaning Recognition',
  produce_sentence: 'Produce Your Own Sentence',
};

export const FlashcardPractice: React.FC<FlashcardPracticeProps> = ({
  cards,
  level,
  onFinish,
  onCancel,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [selectedPracticeMode, setSelectedPracticeMode] = useState<
    FlashcardPracticeType | 'smart_mixed'
  >('smart_mixed');

  // Track results for the session
  const [sessionResults, setSessionResults] = useState<
    { card: FlashcardItem; isCorrect: boolean }[]
  >([]);

  // State for interactive modes:
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswerChecked, setIsAnswerChecked] = useState(false);
  const [isOptionCorrect, setIsOptionCorrect] = useState<boolean | null>(null);

  // State for "Produce Sentence" mode:
  const [userSentence, setUserSentence] = useState('');
  const [isEvaluatingSentence, setIsEvaluatingSentence] = useState(false);
  const [sentenceFeedback, setSentenceFeedback] = useState<{
    isCorrect: boolean;
    feedback: string;
    correctedSentence?: string;
  } | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [sentenceError, setSentenceError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => () => { recognitionRef.current?.abort(); window.speechSynthesis?.cancel(); }, []);

  const currentCard = cards[currentIndex];

  // Pick effective mode for the current card
  const getEffectiveMode = (card: FlashcardItem): FlashcardPracticeType => {
    if (selectedPracticeMode === 'fill_in_blank' && !vocabularySentenceParts(card.exampleSentence, card.german).some(part => part.blank)) return 'german_to_english';
    if (selectedPracticeMode !== 'smart_mixed') {
      // If user selected article_recall but word is not a noun, fallback to german_to_english
      if (selectedPracticeMode === 'article_recall' && (!card.article || card.wordType !== 'noun')) {
        return 'german_to_english';
      }
      return selectedPracticeMode;
    }

    // In smart_mixed mode, choose varied tests:
    const indexMod = currentIndex % 5;
    if (card.wordType === 'noun' && card.article && indexMod === 1) {
      return 'article_recall';
    }
    if (card.exampleSentence && vocabularySentenceParts(card.exampleSentence, card.german).some(part => part.blank) && indexMod === 2) {
      return 'fill_in_blank';
    }
    if (indexMod === 3) {
      return 'meaning_recognition';
    }
    if (indexMod === 4) {
      return 'english_to_german';
    }
    return 'german_to_english';
  };

  const effectiveMode = currentCard ? getEffectiveMode(currentCard) : 'german_to_english';

  // Audio helper
  const playAudio = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/_/g, '').trim();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'de-DE';
    utterance.rate = 0.88;
    window.speechSynthesis.speak(utterance);
  };

  // Reset interactive states on card index change
  useEffect(() => {
    setIsFlipped(false);
    setSelectedOption(null);
    setIsAnswerChecked(false);
    setIsOptionCorrect(null);
    setUserSentence('');
    setSentenceFeedback(null);
    setSentenceError(null);
    recognitionRef.current?.abort();
    setIsRecording(false);
  }, [currentIndex, selectedPracticeMode]);

  if (!currentCard || cards.length === 0) {
    return (
      <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
        <p className="text-stone-600 dark:text-stone-300 mb-4">
          No flashcards available for this session.
        </p>
        <button
          onClick={onCancel}
          className="px-4 py-2 rounded-xl bg-amber-700 text-white text-sm font-semibold"
        >
          Return to Deck
        </button>
      </div>
    );
  }

  const currentOptions = effectiveMode === 'article_recall' ? ['der', 'die', 'das']
    : effectiveMode === 'meaning_recognition'
      ? stableOptions(currentCard.english, cards.filter(c => c.id !== currentCard.id).map(c => c.english), currentCard.id + effectiveMode)
      : effectiveMode === 'fill_in_blank'
        ? stableOptions(withoutArticle(currentCard.german), cards.filter(c => c.id !== currentCard.id).map(c => withoutArticle(c.german)), currentCard.id + effectiveMode)
        : [];

  // Complete session & build written review
  const handleCompleteSession = (finalResults: { card: FlashcardItem; isCorrect: boolean }[]) => {
    const correctCount = finalResults.filter((r) => r.isCorrect).length;
    const wrongCount = finalResults.length - correctCount;

    const struggledCards = finalResults
      .filter((r) => !r.isCorrect)
      .map((r) => r.card);

    // Collect new cards and useful phrases
    const newCards = finalResults
      .filter((r) => r.card.timesReviewed <= 1)
      .map((r) => r.card);

    const usefulPhrases = finalResults.slice(0, 5).map((r) => ({
      german: r.card.exampleSentence,
      english: r.card.exampleSentenceEnglish || '',
      note: r.card.usageNote || `Practicing ${r.card.german}`,
    }));

    const usageNotes = Array.from(
      new Set(
        finalResults
          .map((r) => r.card.usageNote)
          .filter((note): note is string => Boolean(note && note.trim()))
      )
    ).slice(0, 6);

    const review: VocabularySessionReview = {
      completedAt: new Date().toISOString(),
      level,
      totalPracticed: finalResults.length,
      correctCount,
      wrongCount,
      newVocabulary: newCards,
      struggledWords: struggledCards,
      usefulPhrases,
      usageNotes,
    };

    flashcardStorage.saveSessionReview(review);
    onFinish(review);
  };

  // Record answer and move to next card or review
  const handleScoreCard = (isCorrect: boolean) => {
    // Record in storage for smart repetition tracking
    flashcardStorage.recordReviewResult(currentCard.id, isCorrect);

    if (!isCorrect && !['article_recall', 'meaning_recognition', 'fill_in_blank'].includes(effectiveMode)) {
      mistakeStorage.recordMistake({
        activityType: 'flashcards',
        category: currentCard.wordType === 'noun' && currentCard.article ? 'article' : 'vocabulary',
        concept: `Vocabulary: ${germanWordLabel(currentCard)}`,
        userMistake: `Missed recall of "${currentCard.german}"`,
        correction: `${germanWordLabel(currentCard)} = ${currentCard.english}`,
        explanationEnglish:
          currentCard.usageNote ||
          `The German word "${currentCard.german}" means "${currentCard.english}". Example: ${currentCard.exampleSentence}`,
        level: currentCard.level || level,
        sourceContext: currentCard.exampleSentence,
      });
    }

    const updatedResults = [...sessionResults, { card: currentCard, isCorrect }];
    setSessionResults(updatedResults);

    if (currentIndex + 1 < cards.length) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      handleCompleteSession(updatedResults);
    }
  };

  // Check multiple choice option
  const handleSelectOption = (option: string) => {
    if (isAnswerChecked) return;
    setSelectedOption(option);
    setIsAnswerChecked(true);

    let isCorrect = false;
    if (effectiveMode === 'article_recall') {
      isCorrect = option.toLowerCase() === (currentCard.article || '').toLowerCase();
    } else if (effectiveMode === 'meaning_recognition') {
      isCorrect = option === currentCard.english;
    } else if (effectiveMode === 'fill_in_blank') {
      const correctWord = withoutArticle(currentCard.german);
      isCorrect = option.toLowerCase() === correctWord.toLowerCase();
    }

    setIsOptionCorrect(isCorrect);
    if (isCorrect) {
      playAudio(currentCard.german);
    } else {
      mistakeStorage.recordMistake({
        activityType: 'flashcards',
        category: effectiveMode === 'article_recall' ? 'article' : 'vocabulary',
        concept:
          effectiveMode === 'article_recall'
            ? `Article recall: "${currentCard.german}"`
            : `Vocabulary: "${currentCard.german}"`,
        userMistake: option,
        correction:
          effectiveMode === 'article_recall'
            ? germanWordLabel(currentCard)
            : currentCard.english,
        explanationEnglish:
          currentCard.usageNote ||
          `In German, "${currentCard.german}" translates to "${currentCard.english}". ${
            currentCard.article ? `Its grammatical article is "${currentCard.article}".` : ''
          }`,
        level: currentCard.level || level,
        sourceContext: currentCard.exampleSentence,
      });
    }
  };

  // Evaluate user sentence with AI
  const handleEvaluateSentence = async () => {
    if (!userSentence.trim()) return;
    setIsEvaluatingSentence(true);
    setSentenceError(null);
    try {
      const res = await fetchLearning('/api/vocabulary/evaluate-sentence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetWord: currentCard.german,
          learnerSentence: userSentence.trim(),
          level,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.isCorrect !== 'boolean' || typeof data.feedback !== 'string') throw new Error('The tutor could not check this sentence. Please try again.');
        setSentenceFeedback(data);
        setIsAnswerChecked(true);
        setIsOptionCorrect(data.isCorrect);
      }
    } catch (e) {
      console.error('Failed to evaluate sentence:', e);
      setSentenceFeedback(null);
      setIsAnswerChecked(false);
      setIsOptionCorrect(null);
      setSentenceError(e instanceof Error ? e.message : 'Sentence checking is unavailable. Your sentence is still here. Try again or choose a recall mode.');
    } finally {
      setIsEvaluatingSentence(false);
    }
  };

  // Speech recognition for producing sentence
  const toggleSpeechRecognition = () => {
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSentenceError('Voice input is not available in this browser. You can type your sentence instead.');
      return;
    }

    if (isRecording) {
      recognitionRef.current?.stop();
      setIsRecording(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.lang = 'de-DE';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      setIsRecording(true);

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setUserSentence((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setIsRecording(false);
      };

      recognition.onerror = () => {
        setIsRecording(false);
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognition.start();
    } catch (e) {
      console.warn('Speech recognition start failed:', e);
      setIsRecording(false);
    }
  };

  // Fill in the blank sentence text
  const renderBlankSentence = () => {
    const parts = vocabularySentenceParts(currentCard.exampleSentence, currentCard.german);

    return (
      <div className="text-base sm:text-lg text-stone-800 dark:text-stone-200 leading-relaxed font-medium">
        {parts.map((part, i) =>
          part.blank ? (
            <span
              key={i}
              className="inline-block px-3 py-0.5 mx-1 border-b-2 border-amber-600 font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded"
            >
              {isAnswerChecked ? part.text : '______'}
            </span>
          ) : (
            <span key={i}>{part.text}</span>
          )
        )}
      </div>
    );
  };

  return (
    <div id="flashcard-practice-root" className="max-w-2xl mx-auto space-y-4">
      {/* Header Controls & Progress */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-stone-900 p-3.5 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
            {currentIndex + 1} / {cards.length}
          </span>
          <span className="text-xs font-semibold text-stone-500 dark:text-stone-400">
            CEFR {level}
          </span>
          {currentCard.masteryStatus === 'struggling' && (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 border border-rose-300/50">
              Needs Practice
            </span>
          )}
          {currentCard.masteryStatus === 'mastered' && (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-300/50">
              Mastered
            </span>
          )}
        </div>

        {/* Practice Mode Selector */}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <select
            id="practice-mode-selector"
            aria-label="Vocabulary practice mode"
            value={selectedPracticeMode}
            onChange={(e) =>
              setSelectedPracticeMode(e.target.value as FlashcardPracticeType | 'smart_mixed')
            }
            className="h-8 px-2.5 rounded-lg text-xs font-medium bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200"
          >
            <option value="smart_mixed">Mixed practice</option>
            <option value="german_to_english">German → English</option>
            <option value="english_to_german">English → German</option>
            <option value="article_recall">Article (der/die/das)</option>
            <option value="fill_in_blank">Fill in the Blank</option>
            <option value="meaning_recognition">Meaning Recognition</option>
            <option value="produce_sentence">Produce Sentence</option>
          </select>

          <button
            onClick={onCancel}
            className="h-8 px-2.5 rounded-lg text-xs font-medium text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            Exit
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-stone-200 dark:bg-stone-800 h-1.5 rounded-full overflow-hidden">
        <div
          className="bg-amber-600 h-full transition-all duration-300 ease-out"
          style={{ width: `${(currentIndex / cards.length) * 100}%` }}
        />
      </div>

      {/* Mode Tag */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1 text-stone-500 dark:text-stone-400">
        <span className="font-medium">
          Mode: <strong className="text-stone-700 dark:text-stone-300">{PRACTICE_MODE_LABELS[effectiveMode]}</strong>
        </span>
        <span>Tap card or flip to see complete details</span>
      </div>

      {/* --- FLASHCARD DISPLAY --- */}
      <div
        id="interactive-flashcard"
        tabIndex={effectiveMode === 'german_to_english' || effectiveMode === 'english_to_german' ? 0 : -1}
        aria-label="Vocabulary flashcard. Press Enter or Space to flip."
        onKeyDown={event => {
          if (event.target === event.currentTarget && [' ', 'Enter'].includes(event.key) && (effectiveMode === 'german_to_english' || effectiveMode === 'english_to_german')) {
            event.preventDefault(); setIsFlipped(value => !value);
          }
        }}
        onClick={() => {
          // If in standard flip modes, clicking the card flips it
          if (effectiveMode === 'german_to_english' || effectiveMode === 'english_to_german') {
            setIsFlipped(!isFlipped);
          }
        }}
        className={`relative min-h-[300px] sm:min-h-[340px] rounded-3xl p-6 sm:p-8 flex flex-col justify-between transition-all duration-300 shadow-md border ${
          isFlipped
            ? 'bg-amber-50/60 dark:bg-stone-900 border-amber-300/80 dark:border-stone-700'
            : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800'
        } cursor-pointer select-none`}
      >
        {/* Card Header */}
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300">
              {currentCard.wordType}
            </span>
            {currentCard.isUserCreated && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                User Added
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => playAudio(currentCard.german)}
              aria-label="Pronounce German"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-amber-100 dark:hover:bg-amber-950/60 hover:text-amber-800 transition-colors"
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsFlipped(!isFlipped)}
              aria-label="Flip card"
              className="w-9 h-9 rounded-xl flex items-center justify-center text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Card Body - Varies by Mode and Flip State */}
        <div className="my-auto py-4 text-center space-y-3">
          {!isFlipped ? (
            /* FRONT OF CARD */
            <div className="space-y-3 animate-in fade-in duration-200">
              {/* 1. German to English front */}
              {effectiveMode === 'german_to_english' && (
                <div className="space-y-2">
                  <div className="text-3xl sm:text-4xl font-extrabold text-stone-900 dark:text-stone-50 tracking-tight">
                    {germanWordLabel(currentCard)}
                  </div>
                  {currentCard.plural && (
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      Plural: {currentCard.plural}
                    </div>
                  )}
                  <p className="text-xs text-stone-400 dark:text-stone-500 pt-2">
                    (Click or press space to reveal English meaning & usage)
                  </p>
                </div>
              )}

              {/* 2. English to German front */}
              {effectiveMode === 'english_to_german' && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    German word for:
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-50">
                    "{currentCard.english}"
                  </div>
                  <p className="text-xs text-stone-400 dark:text-stone-500 pt-2">
                    (Try to recall with correct article & spelling)
                  </p>
                </div>
              )}

              {/* 3. Article recall front */}
              {effectiveMode === 'article_recall' && (
                <div className="space-y-4" onClick={(e) => e.stopPropagation()}>
                  <div className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Welcher Artikel passt?
                  </div>
                  <div className="text-3xl sm:text-4xl font-extrabold text-stone-900 dark:text-stone-50">
                    <span className="text-amber-600 underline decoration-dotted">___</span>{' '}
                    {currentCard.german.replace(/^(der|die|das)\s+/i, '')}
                  </div>
                  {currentCard.plural && (
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      Plural: {currentCard.plural}
                    </div>
                  )}

                  {/* der / die / das choice buttons */}
                  <div className="grid grid-cols-3 gap-2.5 max-w-sm mx-auto pt-2">
                    {(['der', 'die', 'das'] as const).map((art) => {
                      const isChosen = selectedOption === art;
                      const isCorrectArt = (currentCard.article || '').toLowerCase() === art;

                      let btnStyle =
                        'bg-stone-50 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:border-amber-500';
                      if (isAnswerChecked) {
                        if (isCorrectArt) {
                          btnStyle =
                            'bg-emerald-600 text-white border-emerald-600 font-bold';
                        } else if (isChosen && !isCorrectArt) {
                          btnStyle = 'bg-rose-600 text-white border-rose-600';
                        }
                      }

                      return (
                        <button
                          key={art}
                          type="button"
                          disabled={isAnswerChecked}
                          onClick={() => handleSelectOption(art)}
                          className={`min-h-[50px] rounded-xl text-base font-bold border transition-all active:scale-95 flex items-center justify-center ${btnStyle}`}
                        >
                          {art}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 4. Fill in the blank front */}
              {effectiveMode === 'fill_in_blank' && (
                <div className="space-y-4" onClick={(e) => e.stopPropagation()}>
                  <div className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Fill in the missing word:
                  </div>
                  {renderBlankSentence()}
                  <div className="text-xs text-stone-500 dark:text-stone-400">
                    {isAnswerChecked ? currentCard.exampleSentenceEnglish : 'Choose the word that completes the sentence.'}
                  </div>

                  {/* 4 options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 max-w-md mx-auto text-left">
                    {currentOptions.map((opt, i) => {
                      const isChosen = selectedOption === opt;
                      const correctWord = withoutArticle(currentCard.german);
                      const isOptCorrect = opt.toLowerCase() === correctWord.toLowerCase();

                      let optClass =
                        'bg-stone-50 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:border-amber-500';
                      if (isAnswerChecked) {
                        if (isOptCorrect) {
                          optClass = 'bg-emerald-600 text-white border-emerald-600 font-bold';
                        } else if (isChosen && !isOptCorrect) {
                          optClass = 'bg-rose-600 text-white border-rose-600';
                        }
                      }

                      return (
                        <button
                          key={i}
                          type="button"
                          disabled={isAnswerChecked}
                          onClick={() => handleSelectOption(opt)}
                          className={`p-3 rounded-xl text-xs sm:text-sm border transition-all active:scale-95 ${optClass}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 5. Meaning Recognition front */}
              {effectiveMode === 'meaning_recognition' && (
                <div className="space-y-4" onClick={(e) => e.stopPropagation()}>
                  <div className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Select the correct English meaning:
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-50">
                    {germanWordLabel(currentCard)}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 max-w-md mx-auto text-left">
                    {currentOptions.map((opt, i) => {
                      const isChosen = selectedOption === opt;
                      const isOptCorrect = opt === currentCard.english;

                      let optClass =
                        'bg-stone-50 dark:bg-stone-800 border-stone-200 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:border-amber-500';
                      if (isAnswerChecked) {
                        if (isOptCorrect) {
                          optClass = 'bg-emerald-600 text-white border-emerald-600 font-bold';
                        } else if (isChosen && !isOptCorrect) {
                          optClass = 'bg-rose-600 text-white border-rose-600';
                        }
                      }

                      return (
                        <button
                          key={i}
                          type="button"
                          disabled={isAnswerChecked}
                          onClick={() => handleSelectOption(opt)}
                          className={`p-3 rounded-xl text-xs sm:text-sm border transition-all active:scale-95 ${optClass}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 6. Produce your own sentence */}
              {effectiveMode === 'produce_sentence' && (
                <div className="space-y-3" onClick={(e) => e.stopPropagation()}>
                  <div className="text-xs font-semibold text-stone-400 uppercase tracking-wider">
                    Write or speak a German sentence using:
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-50">
                    {germanWordLabel(currentCard)}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-stone-400">
                    Meaning: {currentCard.english}
                  </div>

                  {/* Input area */}
                  <div className="max-w-md mx-auto space-y-2 pt-1">
                    <div className="relative">
                      <textarea
                        aria-label="Your German sentence"
                        lang="de"
                        value={userSentence}
                        onChange={(e) => setUserSentence(e.target.value)}
                        placeholder={`e.g., Ich mag ${currentCard.german}...`}
                        rows={2}
                        className="w-full p-3 pr-12 rounded-xl text-sm bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-amber-600 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={toggleSpeechRecognition}
                        title="Speak your sentence"
                        className={`absolute right-2.5 top-2.5 w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                          isRecording
                            ? 'bg-rose-600 text-white animate-pulse'
                            : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-300'
                        }`}
                      >
                        {isRecording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isEvaluatingSentence || !userSentence.trim()}
                      onClick={handleEvaluateSentence}
                      className="min-h-[40px] w-full px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-xs transition-all disabled:opacity-50"
                    >
                      {isEvaluatingSentence ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Checking with AI...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                          <span>Check Sentence with AI</span>
                        </>
                      )}
                    </button>

                    {sentenceError && <p role="alert" className="lw-alert text-left">{sentenceError}</p>}
                    {/* Sentence Feedback Display */}
                    {sentenceFeedback && (
                      <div
                        className={`p-3 rounded-xl text-left text-xs space-y-1.5 border ${
                          sentenceFeedback.isCorrect
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 text-emerald-900 dark:text-emerald-200'
                            : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 text-amber-900 dark:text-amber-200'
                        }`}
                      >
                        <div className="font-bold flex items-center gap-1.5">
                          {sentenceFeedback.isCorrect ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <AlertCircle className="w-4 h-4 text-amber-600" />
                          )}
                          <span>AI Feedback (in English):</span>
                        </div>
                        <p>{sentenceFeedback.feedback}</p>
                        {sentenceFeedback.correctedSentence && (
                          <div className="pt-1 text-[11px] text-stone-600 dark:text-stone-300">
                            Correction:{' '}
                            <strong className="text-stone-900 dark:text-stone-100 font-semibold">
                              {sentenceFeedback.correctedSentence}
                            </strong>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* BACK OF CARD: RICH GRAMMATICAL DETAILS */
            <div className="space-y-4 animate-in fade-in duration-200 text-left">
              {/* English Meaning */}
              <div className="border-b border-stone-200 dark:border-stone-800 pb-3">
                <span className="text-[11px] font-semibold uppercase text-stone-400">
                  English Meaning
                </span>
                <div className="text-2xl sm:text-3xl font-bold text-stone-900 dark:text-stone-50">
                  {currentCard.english}
                </div>
              </div>

              {/* Noun Details: Article & Plural */}
              {currentCard.wordType === 'noun' && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-stone-100/70 dark:bg-stone-800/60 text-xs">
                  <div>
                    <span className="text-stone-500 dark:text-stone-400 block">Article:</span>
                    <span className="font-bold text-stone-900 dark:text-stone-100 text-sm">
                      {currentCard.article || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="text-stone-500 dark:text-stone-400 block">Plural:</span>
                    <span className="font-bold text-stone-900 dark:text-stone-100 text-sm">
                      {currentCard.plural || '—'}
                    </span>
                  </div>
                </div>
              )}

              {/* Verb Details: Conjugation & Attributes */}
              {currentCard.wordType === 'verb' && (
                <div className="space-y-2 p-3 rounded-xl bg-stone-100/70 dark:bg-stone-800/60 text-xs">
                  {currentCard.conjugationInfo && (
                    <div>
                      <span className="text-stone-500 dark:text-stone-400 block font-medium">
                        Conjugation (Pres, Prät, Perfekt):
                      </span>
                      <span className="font-bold text-stone-900 dark:text-stone-100">
                        {currentCard.conjugationInfo}
                      </span>
                    </div>
                  )}
                  {currentCard.verbAttributes && (
                    <div>
                      <span className="text-stone-500 dark:text-stone-400 block font-medium">
                        Properties:
                      </span>
                      <span className="font-semibold text-amber-800 dark:text-amber-300">
                        {currentCard.verbAttributes}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Adjective Details: Comparative / Superlative */}
              {currentCard.wordType === 'adjective' && currentCard.comparativeSuperlative && (
                <div className="p-3 rounded-xl bg-stone-100/70 dark:bg-stone-800/60 text-xs">
                  <span className="text-stone-500 dark:text-stone-400 block font-medium">
                    Comparative & Superlative:
                  </span>
                  <span className="font-bold text-stone-900 dark:text-stone-100">
                    {currentCard.comparativeSuperlative}
                  </span>
                </div>
              )}

              {/* Example Sentence with Audio */}
              {currentCard.exampleSentence && (
                <div className="p-3.5 rounded-xl bg-white dark:bg-stone-850 border border-stone-200 dark:border-stone-750 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase text-stone-400">
                      Example Sentence
                    </span>
                    <button
                      type="button"
                      aria-label={`Listen to the German example sentence for ${currentCard.german}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        playAudio(currentCard.exampleSentence);
                      }}
                      className="text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 p-1"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-sm font-semibold text-stone-900 dark:text-stone-100 italic">
                    "{currentCard.exampleSentence}"
                  </div>
                  {currentCard.exampleSentenceEnglish && (
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {currentCard.exampleSentenceEnglish}
                    </div>
                  )}
                </div>
              )}

              {/* Usage Note */}
              {currentCard.usageNote && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/40 text-xs text-amber-900 dark:text-amber-200">
                  <span className="font-bold">Usage Note: </span>
                  {currentCard.usageNote}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Card Footer: Smart Repetition Status */}
        <div className="flex items-center justify-between text-xs text-stone-400 border-t border-stone-100 dark:border-stone-800 pt-3">
          <span>Reviewed {currentCard.timesReviewed} times</span>
          <span>{isFlipped ? 'Click card to flip back' : 'Click card to view details'}</span>
        </div>
      </div>

      {/* --- ACTION SCORING BUTTONS --- */}
      {/* For interactive multiple-choice or produce modes: show Next once answered, OR flip scoring for recall modes */}
      <div className="flex items-center justify-between gap-3 pt-2">
        {isAnswerChecked ? (
          <button
            type="button"
            id="next-card-btn"
            onClick={() => handleScoreCard(Boolean(isOptionCorrect))}
            className="w-full min-h-[48px] rounded-2xl bg-amber-700 hover:bg-amber-800 text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 active:scale-95"
          >
            <span>{currentIndex === cards.length - 1 ? 'Finish vocabulary review' : 'Next card'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (effectiveMode === 'german_to_english' || effectiveMode === 'english_to_german') && !isFlipped ? (
          <button type="button" className="lw-button w-full" onClick={() => setIsFlipped(true)}>Reveal the answer</button>
        ) : (effectiveMode === 'german_to_english' || effectiveMode === 'english_to_german') ? (
          <>
            <button
              type="button"
              id="score-still-learning-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleScoreCard(false);
              }}
              className="flex-1 min-h-[48px] rounded-2xl bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900 font-semibold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 active:scale-95"
            >
              <XCircle className="w-4 h-4 text-rose-600" />
              <span>Needs another look</span>
            </button>

            <button
              type="button"
              id="score-know-this-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleScoreCard(true);
              }}
              className="flex-1 min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm shadow-sm transition-all flex items-center justify-center gap-2 active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Recalled correctly</span>
            </button>
          </>
        ) : <p className="w-full text-center text-sm text-stone-500">{effectiveMode === 'produce_sentence' ? 'Write a sentence and check it above. You can switch practice mode at any time.' : 'Tap your answer above to continue.'}</p>}
      </div>
    </div>
  );
};
