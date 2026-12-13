import { useAccessibleDialog } from '../hooks/useAccessibleDialog.ts';
import { fetchLearning } from '../services/moduleRequest.ts';
import React, { useState, useEffect } from 'react';
import {
  X,
  Sparkles,
  Plus,
  Loader2,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { FlashcardItem, WordType, CEFRLevel } from '../types.ts';
import { flashcardStorage } from '../services/flashcardStorage.ts';

interface AddVocabularyModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLevel: CEFRLevel;
  onCardAdded: (newCard: FlashcardItem, shouldImmediatelyPractice?: boolean) => void;
}

export const AddVocabularyModal: React.FC<AddVocabularyModalProps> = ({
  isOpen,
  onClose,
  currentLevel,
  onCardAdded,
}) => {
  const [german, setGerman] = useState('');
  const [english, setEnglish] = useState('');
  const [wordType, setWordType] = useState<WordType>('noun');
  const [article, setArticle] = useState<'der' | 'die' | 'das' | ''>('');
  const [plural, setPlural] = useState('');
  const [exampleSentence, setExampleSentence] = useState('');
  const [exampleSentenceEnglish, setExampleSentenceEnglish] = useState('');
  const [conjugationInfo, setConjugationInfo] = useState('');
  const [verbAttributes, setVerbAttributes] = useState('');
  const [comparativeSuperlative, setComparativeSuperlative] = useState('');
  const [usageNote, setUsageNote] = useState('');
  const [targetLevel, setTargetLevel] = useState<CEFRLevel>(currentLevel);

  const [isAiCompleting, setIsAiCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiSuccessMessage, setAiSuccessMessage] = useState<string | null>(null);

  useEffect(() => { if (isOpen) setTargetLevel(currentLevel); }, [isOpen, currentLevel]);

  useAccessibleDialog(isOpen, onClose, 'add-vocabulary-modal', !isAiCompleting);

  if (!isOpen) return null;

  const handleGermanInputChange = (val: string) => {
    setGerman(val);
    const match = val.trim().match(/^(der|die|das)\s+/i);
    if (match) {
      const art = match[1].toLowerCase() as 'der' | 'die' | 'das';
      setArticle(art);
      setWordType('noun');
    }
  };

  const handleAiComplete = async () => {
    if (!german.trim() && !english.trim()) {
      setError('Please enter at least a German word or English meaning for AI to complete.');
      return;
    }
    setError(null);
    setAiSuccessMessage(null);
    setIsAiCompleting(true);

    try {
      const res = await fetchLearning('/api/vocabulary/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          german: german.trim(),
          english: english.trim(),
          article: article || undefined,
          plural: plural.trim() || undefined,
          exampleSentence: exampleSentence.trim() || undefined,
          level: targetLevel,
        }),
      });

      if (!res.ok) {
        throw new Error('AI completion failed. Please check your internet connection.');
      }

      const completed = await res.json();
      if (completed.german) setGerman(completed.german);
      if (completed.english) setEnglish(completed.english);
      if (completed.wordType) setWordType(completed.wordType as WordType);
      if (completed.article) setArticle(completed.article as 'der' | 'die' | 'das');
      if (completed.plural) setPlural(completed.plural);
      if (completed.conjugationInfo) setConjugationInfo(completed.conjugationInfo);
      if (completed.verbAttributes) setVerbAttributes(completed.verbAttributes);
      if (completed.comparativeSuperlative) setComparativeSuperlative(completed.comparativeSuperlative);
      if (completed.exampleSentence) setExampleSentence(completed.exampleSentence);
      if (completed.exampleSentenceEnglish) setExampleSentenceEnglish(completed.exampleSentenceEnglish);
      if (completed.usageNote) setUsageNote(completed.usageNote);

      setAiSuccessMessage('AI completed all grammatical details, example sentence, and usage notes!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not auto-complete with AI.';
      setError(msg);
    } finally {
      setIsAiCompleting(false);
    }
  };

  const saveCardInternal = (): FlashcardItem | null => {
    const cleanGerman = german.trim();
    const cleanEnglish = english.trim();

    if (!cleanGerman || !cleanEnglish) {
      setError('Both German word and English meaning are required.');
      return null;
    }

    const newCard = flashcardStorage.addCard({
      german: cleanGerman,
      english: cleanEnglish,
      wordType,
      level: targetLevel,
      article: article || undefined,
      plural: plural.trim() || undefined,
      infinitive: wordType === 'verb' ? cleanGerman.replace(/^sich\s+/i, '') : undefined,
      conjugationInfo: conjugationInfo.trim() || undefined,
      verbAttributes: verbAttributes.trim() || undefined,
      comparativeSuperlative: comparativeSuperlative.trim() || undefined,
      exampleSentence: exampleSentence.trim() || `Das Wort "${cleanGerman}" ist nützlich im Alltag.`,
      exampleSentenceEnglish: exampleSentenceEnglish.trim() || `The word "${cleanGerman}" is useful in everyday life.`,
      usageNote: usageNote.trim() || undefined,
    });

    return newCard;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newCard = saveCardInternal();
    if (newCard) {
      onCardAdded(newCard, false);
      onClose();
    }
  };

  const handleSaveAndAddAnother = (e: React.MouseEvent) => {
    e.preventDefault();
    const newCard = saveCardInternal();
    if (newCard) {
      onCardAdded(newCard, false);
      // Reset form fields
      setGerman('');
      setEnglish('');
      setArticle('');
      setPlural('');
      setExampleSentence('');
      setExampleSentenceEnglish('');
      setConjugationInfo('');
      setVerbAttributes('');
      setComparativeSuperlative('');
      setUsageNote('');
      setError(null);
      setAiSuccessMessage('Card saved! Ready to enter your next word.');
    }
  };

  return (
    <div
      id="add-vocabulary-modal-backdrop"
      className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isAiCompleting) {
          onClose();
        }
      }}
    >
      <div
        id="add-vocabulary-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-vocab-modal-title"
        className="w-full max-w-xl bg-white dark:bg-stone-900 rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between bg-stone-50/70 dark:bg-stone-850/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 flex items-center justify-center shrink-0 font-bold">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="add-vocab-modal-title"
                className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100"
              >
                Add My Own Vocabulary
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Eigenen Wortschatz zur Kartei hinzufügen
              </p>
            </div>
          </div>
          <button
            id="close-add-vocab-modal-btn"
            disabled={isAiCompleting}
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {aiSuccessMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{aiSuccessMessage}</span>
            </div>
          )}

          {/* Quick AI Completion Tip */}
          <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 flex items-center justify-between gap-3">
            <div className="text-xs text-amber-900 dark:text-amber-200">
              <span className="font-semibold">Tip:</span> Just type the German word or English meaning, then click <strong>Complete with AI</strong> to auto-fill articles, plurals, example sentences, and usage notes!
            </div>
            <button
              type="button"
              id="ai-complete-vocab-btn"
              disabled={isAiCompleting || (!german.trim() && !english.trim())}
              onClick={handleAiComplete}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs shrink-0 transition-all disabled:opacity-50 active:scale-95"
            >
              {isAiCompleting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Filling...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 text-amber-200" />
                  <span>Complete with AI</span>
                </>
              )}
            </button>
          </div>

          {/* German Word & English Meaning */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="input-vocab-german"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
              >
                German Word / Phrase *
              </label>
              <input
                id="input-vocab-german"
                type="text"
                value={german}
                onChange={(e) => handleGermanInputChange(e.target.value)}
                placeholder="e.g., der Feierabend, anrufen, schön"
                className="w-full h-11 px-3.5 rounded-xl text-sm bg-stone-50 dark:bg-stone-800/80 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-600"
                required
              />
            </div>

            <div>
              <label
                htmlFor="input-vocab-english"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
              >
                English Meaning *
              </label>
              <input
                id="input-vocab-english"
                type="text"
                value={english}
                onChange={(e) => setEnglish(e.target.value)}
                placeholder="e.g., end of work, to call, beautiful"
                className="w-full h-11 px-3.5 rounded-xl text-sm bg-stone-50 dark:bg-stone-800/80 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-600"
                required
              />
            </div>
          </div>

          {/* Word Type and Level */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="select-vocab-type"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
              >
                Word Type
              </label>
              <select
                id="select-vocab-type"
                value={wordType}
                onChange={(e) => setWordType(e.target.value as WordType)}
                className="w-full h-11 px-3 rounded-xl text-sm bg-stone-50 dark:bg-stone-800/80 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
              >
                <option value="noun">Noun (Nomen / Substantiv)</option>
                <option value="verb">Verb (Tätigkeitswort)</option>
                <option value="adjective">Adjective (Eigenschaftswort)</option>
                <option value="adverb">Adverb (Umstandswort)</option>
                <option value="phrase">Phrase / Redewendung</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="select-vocab-level"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
              >
                CEFR Level
              </label>
              <select
                id="select-vocab-level"
                value={targetLevel}
                onChange={(e) => setTargetLevel(e.target.value as CEFRLevel)}
                className="w-full h-11 px-3 rounded-xl text-sm bg-stone-50 dark:bg-stone-800/80 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
              >
                <option value="A1">A1 — Beginner</option>
                <option value="A2">A2 — Elementary</option>
                <option value="B1">B1 — Intermediate</option>
                <option value="B2">B2 — Upper Intermediate</option>
              </select>
            </div>
          </div>

          {/* Conditional: Noun details (Article + Plural) */}
          {wordType === 'noun' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/70 dark:border-stone-750">
              <div>
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                  Article (der / die / das)
                </label>
                <div className="flex gap-2">
                  {(['der', 'die', 'das'] as const).map((art) => (
                    <button
                      key={art}
                      type="button"
                      onClick={() => setArticle(art)}
                      className={`flex-1 h-10 rounded-lg text-xs font-bold border transition-all ${
                        article === art
                          ? art === 'der'
                            ? 'bg-blue-600 text-white border-blue-600'
                            : art === 'die'
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-stone-800 border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {art}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="input-vocab-plural"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
                >
                  Plural Form
                </label>
                <input
                  id="input-vocab-plural"
                  type="text"
                  value={plural}
                  onChange={(e) => setPlural(e.target.value)}
                  placeholder="e.g., die Bahnhöfe"
                  className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                />
              </div>
            </div>
          )}

          {/* Conditional: Verb details (Conjugation + Attributes) */}
          {wordType === 'verb' && (
            <div className="space-y-2 p-3 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/70 dark:border-stone-750">
              <div>
                <label
                  htmlFor="input-vocab-conjugation"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
                >
                  Conjugation Info (3rd pres, Präteritum, Perfekt)
                </label>
                <input
                  id="input-vocab-conjugation"
                  type="text"
                  value={conjugationInfo}
                  onChange={(e) => setConjugationInfo(e.target.value)}
                  placeholder="e.g., ruft an, rief an, hat angerufen"
                  className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                />
              </div>
              <div>
                <label
                  htmlFor="input-vocab-verb-attrs"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
                >
                  Verb Properties (separable, reflexive, irregular, case)
                </label>
                <input
                  id="input-vocab-verb-attrs"
                  type="text"
                  value={verbAttributes}
                  onChange={(e) => setVerbAttributes(e.target.value)}
                  placeholder="e.g., separable (an|rufen), irregular, takes Akkusativ"
                  className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100"
                />
              </div>
            </div>
          )}

          {/* Conditional: Adjective details (Comparative / Superlative) */}
          {wordType === 'adjective' && (
            <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/70 dark:border-stone-750">
              <label
                htmlFor="input-vocab-comp-sup"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
              >
                Comparative & Superlative
              </label>
              <input
                id="input-vocab-comp-sup"
                type="text"
                value={comparativeSuperlative}
                onChange={(e) => setComparativeSuperlative(e.target.value)}
                placeholder="e.g., schnell – schneller – am schnellsten"
                className="w-full h-10 px-3 rounded-lg text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              />
            </div>
          )}

          {/* Example Sentence & English Translation */}
          <div className="space-y-2">
            <div>
              <label
                htmlFor="input-vocab-sentence"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
              >
                German Example Sentence
              </label>
              <input
                id="input-vocab-sentence"
                type="text"
                value={exampleSentence}
                onChange={(e) => setExampleSentence(e.target.value)}
                placeholder="e.g., Wir machen um 17 Uhr Feierabend."
                className="w-full h-10 px-3.5 rounded-xl text-sm bg-stone-50 dark:bg-stone-800/80 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              />
            </div>

            <div>
              <label
                htmlFor="input-vocab-sentence-en"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
              >
                Sentence English Translation
              </label>
              <input
                id="input-vocab-sentence-en"
                type="text"
                value={exampleSentenceEnglish}
                onChange={(e) => setExampleSentenceEnglish(e.target.value)}
                placeholder="e.g., We finish work at 5 PM."
                className="w-full h-10 px-3.5 rounded-xl text-sm bg-stone-50 dark:bg-stone-800/80 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100"
              />
            </div>
          </div>

          {/* Important Usage Information */}
          <div>
            <label
              htmlFor="input-vocab-usage"
              className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1"
            >
              Important Usage Information / Grammar Note
            </label>
            <input
              id="input-vocab-usage"
              type="text"
              value={usageNote}
              onChange={(e) => setUsageNote(e.target.value)}
              placeholder="e.g., Takes 'am': Ich bin am Bahnhof. / Preposition 'auf' + Akk."
              className="w-full h-10 px-3.5 rounded-xl text-sm bg-stone-50 dark:bg-stone-800/80 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100"
            />
          </div>

          {/* Modal Footer */}
          <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2.5 flex-wrap">
            <button
              type="button"
              disabled={isAiCompleting}
              onClick={onClose}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              Cancel
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="save-and-add-another-btn"
                disabled={isAiCompleting || !german.trim() || !english.trim()}
                onClick={handleSaveAndAddAnother}
                className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-all disabled:opacity-50 disabled:pointer-events-none active:scale-95"
              >
                Save & Add Another
              </button>
              <button
                id="save-user-vocab-btn"
                type="submit"
                disabled={isAiCompleting || !german.trim() || !english.trim()}
                className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-amber-700 hover:bg-amber-800 text-white shadow-xs transition-all flex items-center gap-2 disabled:opacity-50 disabled:pointer-events-none active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Save Flashcard</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
