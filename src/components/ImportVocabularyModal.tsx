import { useAccessibleDialog } from '../hooks/useAccessibleDialog.ts';
import { fetchLearning } from '../services/moduleRequest.ts';
import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  FileUp,
  Image as ImageIcon,
  FileText,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  Check,
  Edit2,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { FlashcardItem, WordType, CEFRLevel } from '../types.ts';
import { flashcardStorage } from '../services/flashcardStorage.ts';

interface ImportVocabularyModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLevel: CEFRLevel;
  onImportSuccess: (importedCards: FlashcardItem[]) => void;
}

interface ExtractedCandidate {
  id: string;
  german: string;
  english: string;
  wordType: WordType;
  article?: 'der' | 'die' | 'das' | '';
  plural?: string;
  infinitive?: string;
  conjugationInfo?: string;
  verbAttributes?: string;
  comparativeSuperlative?: string;
  exampleSentence?: string;
  exampleSentenceEnglish?: string;
  usageNote?: string;
  selected: boolean;
  isEditing?: boolean;
}

export const ImportVocabularyModal: React.FC<ImportVocabularyModalProps> = ({
  isOpen,
  onClose,
  currentLevel,
  onImportSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'image' | 'text'>('image');
  const [targetLevel, setTargetLevel] = useState<CEFRLevel>(currentLevel);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string>('image/jpeg');
  const [fileName, setFileName] = useState<string | null>(null);
  const [documentText, setDocumentText] = useState('');
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedList, setExtractedList] = useState<ExtractedCandidate[]>([]);
  const [step, setStep] = useState<'upload' | 'review'>('upload');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (isOpen) setTargetLevel(currentLevel); }, [isOpen, currentLevel]);

  useAccessibleDialog(isOpen, onClose, 'import-vocabulary-modal', !isExtracting);

  if (!isOpen) return null;

  const handleImageSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please choose a valid image file (PNG, JPG, JPEG, WEBP).');
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError('Image is too large. Please select an image under 12MB.');
      return;
    }

    setError(null);
    setFileName(file.name);
    setImageMimeType(file.type);

    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDocFileSelect = (file: File) => {
    setError(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result as string;
      setDocumentText(text.slice(0, 10000));
    };
    reader.readAsText(file);
  };

  const handleExtract = async () => {
    setError(null);
    if (activeTab === 'image' && !imagePreview) {
      setError('Please upload or drag a photo/image first.');
      return;
    }
    if (activeTab === 'text' && !documentText.trim()) {
      setError('Please enter or paste German text first.');
      return;
    }

    setIsExtracting(true);

    try {
      const payload: any = {
        level: targetLevel,
      };

      if (activeTab === 'image') {
        payload.imageBase64 = imagePreview;
        payload.mimeType = imageMimeType;
      } else {
        payload.documentText = documentText.trim();
      }

      const res = await fetchLearning('/api/vocabulary/extract-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to extract vocabulary. Please try again.');
      }

      const items: any[] = await res.json();
      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('No vocabulary could be identified from this file. Try a clearer image or more text.');
      }

      const candidates: ExtractedCandidate[] = items.map((item, idx) => ({
        id: `cand-${Date.now()}-${idx}`,
        german: item.german || '',
        english: item.english || '',
        wordType: (item.wordType as WordType) || 'noun',
        article: item.article || (item.german?.startsWith('der ') ? 'der' : item.german?.startsWith('die ') ? 'die' : item.german?.startsWith('das ') ? 'das' : ''),
        plural: item.plural || '',
        infinitive: item.infinitive || '',
        conjugationInfo: item.conjugationInfo || '',
        verbAttributes: item.verbAttributes || '',
        comparativeSuperlative: item.comparativeSuperlative || '',
        exampleSentence: item.exampleSentence || '',
        exampleSentenceEnglish: item.exampleSentenceEnglish || '',
        usageNote: item.usageNote || '',
        selected: true,
      }));

      setExtractedList(candidates);
      setStep('review');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to extract vocabulary.';
      setError(msg);
    } finally {
      setIsExtracting(false);
    }
  };

  const toggleSelect = (id: string) => {
    setExtractedList((prev) =>
      prev.map((c) => (c.id === id ? { ...c, selected: !c.selected } : c))
    );
  };

  const toggleSelectAll = () => {
    const allSelected = extractedList.every((c) => c.selected);
    setExtractedList((prev) => prev.map((c) => ({ ...c, selected: !allSelected })));
  };

  const handleCandidateChange = (id: string, field: keyof ExtractedCandidate, val: any) => {
    setExtractedList((prev) =>
      prev.map((c) => (c.id === id ? { ...c, [field]: val } : c))
    );
  };

  const handleSaveImported = () => {
    const selected = extractedList.filter((c) => c.selected && c.german.trim() && c.english.trim());
    if (selected.length === 0) {
      setError('Please select at least one word to import.');
      return;
    }

    const newCards: FlashcardItem[] = selected.map((cand, idx) => {
      const cleanGerman = cand.german.trim();
      return {
        id: `user-import-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        german: cleanGerman,
        english: cand.english.trim(),
        wordType: cand.wordType,
        level: targetLevel,
        article: cand.article || undefined,
        plural: cand.plural?.trim() || undefined,
        infinitive: cand.infinitive?.trim() || (cand.wordType === 'verb' ? cleanGerman.replace(/^sich\s+/i, '') : undefined),
        conjugationInfo: cand.conjugationInfo?.trim() || undefined,
        verbAttributes: cand.verbAttributes?.trim() || undefined,
        comparativeSuperlative: cand.comparativeSuperlative?.trim() || undefined,
        exampleSentence: cand.exampleSentence?.trim() || `Das Wort "${cleanGerman}" ist nützlich im Alltag.`,
        exampleSentenceEnglish: cand.exampleSentenceEnglish?.trim() || `The word "${cleanGerman}" is useful in everyday life.`,
        usageNote: cand.usageNote?.trim() || undefined,
        consecutiveCorrect: 0,
        timesReviewed: 0,
        timesIncorrect: 0,
        masteryStatus: 'new' as const,
        isUserCreated: true,
        createdAt: new Date().toISOString(),
      };
    });

    flashcardStorage.addBatchCards(newCards);
    onImportSuccess(newCards);
    onClose();
  };

  const selectedCount = extractedList.filter((c) => c.selected).length;

  return (
    <div
      id="import-vocabulary-modal-backdrop"
      className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isExtracting) {
          onClose();
        }
      }}
    >
      <div
        id="import-vocabulary-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-vocab-modal-title"
        className="w-full max-w-2xl bg-white dark:bg-stone-900 rounded-2xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between bg-stone-50/70 dark:bg-stone-850/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 flex items-center justify-center shrink-0 font-bold">
              <FileUp className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="import-vocab-modal-title"
                className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100"
              >
                Import Vocabulary from Image / Document
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Textbook photos, homework scans, articles, or German notes
              </p>
            </div>
          </div>
          <button
            id="close-import-vocab-modal-btn"
            disabled={isExtracting}
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 max-h-[72dvh] overflow-y-auto space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {step === 'upload' ? (
            <div className="space-y-4">
              {/* Distinct Note: Clearly Separated from Manual Add */}
              <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/40 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                <div>
                  <span className="font-semibold">Smart Batch Vocabulary Extraction:</span> Upload a photo of a textbook page, vocabulary list, homework worksheet, or paste text. Gemini AI analyzes the content and creates ready-to-study flashcards with articles, plurals, and examples.
                </div>
              </div>

              {/* Mode Tabs */}
              <div className="flex rounded-xl bg-stone-100 dark:bg-stone-800 p-1">
                <button
                  type="button"
                  id="tab-import-image"
                  onClick={() => {
                    setActiveTab('image');
                    setError(null);
                  }}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    activeTab === 'image'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-2xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Photo / Image Scan</span>
                </button>
                <button
                  type="button"
                  id="tab-import-text"
                  onClick={() => {
                    setActiveTab('text');
                    setError(null);
                  }}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                    activeTab === 'text'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-2xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Document / German Text</span>
                </button>
              </div>

              {/* CEFR Level Selector */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/70 dark:border-stone-750">
                <label
                  htmlFor="import-target-level"
                  className="text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Target Vocabulary Level:
                </label>
                <select
                  id="import-target-level"
                  value={targetLevel}
                  onChange={(e) => setTargetLevel(e.target.value as CEFRLevel)}
                  className="h-9 px-3 rounded-lg text-xs font-semibold bg-white dark:bg-stone-750 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
                >
                  <option value="A1">A1 — Beginner</option>
                  <option value="A2">A2 — Elementary</option>
                  <option value="B1">B1 — Intermediate</option>
                  <option value="B2">B2 — Upper Intermediate</option>
                </select>
              </div>

              {/* Upload Interface */}
              {activeTab === 'image' ? (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageSelect(file);
                    }}
                  />

                  {imagePreview ? (
                    <div className="space-y-3">
                      <div className="relative rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-700 max-h-64 bg-stone-950/5 flex items-center justify-center">
                        <img
                          src={imagePreview}
                          alt="Uploaded material"
                          className="max-h-64 object-contain rounded-2xl"
                          referrerPolicy="no-referrer"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setImagePreview(null);
                            setFileName(null);
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          className="absolute top-3 right-3 p-1.5 rounded-full bg-stone-900/80 hover:bg-stone-900 text-white shadow-md transition-all"
                          aria-label="Remove image"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-xs text-stone-500">
                        <span>Selected file: <strong>{fileName}</strong></span>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="text-amber-800 dark:text-amber-400 font-semibold underline"
                        >
                          Change photo
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      id="image-dropzone"
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const file = e.dataTransfer.files?.[0];
                        if (file) handleImageSelect(file);
                      }}
                      className="border-2 border-dashed border-stone-300 dark:border-stone-700 hover:border-amber-500 dark:hover:border-amber-500 rounded-2xl p-8 flex flex-col items-center justify-center text-center cursor-pointer bg-stone-50/50 dark:bg-stone-850/40 transition-all group"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                        <UploadCloud className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        Click to upload photo or drag & drop
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-sm">
                        Textbook page, homework sheet, handwritten German notes, or street signs (JPG, PNG, WEBP up to 12MB)
                      </p>
                      <span className="mt-4 px-3 py-1.5 rounded-lg bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-semibold border border-stone-200 dark:border-stone-700 shadow-2xs">
                        Browse Files
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="input-document-text"
                      className="text-xs font-semibold text-stone-700 dark:text-stone-300"
                    >
                      Paste German Text or Article:
                    </label>
                    <input
                      ref={docInputRef}
                      type="file"
                      accept=".txt,.md"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleDocFileSelect(file);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => docInputRef.current?.click()}
                      className="text-xs text-amber-800 dark:text-amber-400 font-semibold hover:underline flex items-center gap-1"
                    >
                      <FileUp className="w-3.5 h-3.5" />
                      <span>Upload .txt file</span>
                    </button>
                  </div>
                  <textarea
                    id="input-document-text"
                    rows={7}
                    value={documentText}
                    onChange={(e) => setDocumentText(e.target.value)}
                    placeholder="Paste a German textbook paragraph, news article, dialog, or list of words here...&#10;&#10;e.g. Mein neuer Nachbar kommt aus Österreich. Er arbeitet als Architekt in Berlin und spricht fließend drei Sprachen..."
                    className="w-full p-3.5 rounded-xl text-sm bg-stone-50 dark:bg-stone-800/80 border border-stone-300 dark:border-stone-700 text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-600 resize-none font-sans"
                  />
                  <div className="flex items-center justify-between text-xs text-stone-500">
                    <span>{documentText.length} characters</span>
                    {documentText && (
                      <button
                        type="button"
                        onClick={() => setDocumentText('')}
                        className="text-stone-500 hover:text-rose-600 transition-colors"
                      >
                        Clear text
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Extract Action Button */}
              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  id="start-extract-btn"
                  disabled={
                    isExtracting ||
                    (activeTab === 'image' && !imagePreview) ||
                    (activeTab === 'text' && !documentText.trim())
                  }
                  onClick={handleExtract}
                  className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-amber-700 hover:bg-amber-800 text-white shadow-xs transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:pointer-events-none active:scale-95"
                >
                  {isExtracting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Extracting Vocabulary with AI...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-amber-200" />
                      <span>Extract Vocabulary with AI</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            /* Review Extracted List Step */
            <div className="space-y-4">
              <div className="flex items-center justify-between bg-stone-50 dark:bg-stone-800/60 p-3 rounded-xl border border-stone-200/70 dark:border-stone-750">
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100">
                    Found {extractedList.length} Vocabulary Words
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {selectedCount} selected for import to your deck
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="text-xs font-semibold text-amber-800 dark:text-amber-400 hover:underline px-2 py-1"
                  >
                    {extractedList.every((c) => c.selected) ? 'Deselect All' : 'Select All'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep('upload')}
                    className="text-xs text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 px-2 py-1"
                  >
                    Upload Another
                  </button>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-2.5 max-h-[50vh] overflow-y-auto pr-1">
                {extractedList.map((cand) => (
                  <div
                    key={cand.id}
                    className={`p-3.5 rounded-xl border transition-all ${
                      cand.selected
                        ? 'border-amber-400 dark:border-amber-600/80 bg-amber-50/20 dark:bg-amber-950/20 shadow-2xs'
                        : 'border-stone-200 dark:border-stone-800 bg-stone-50/40 dark:bg-stone-850/40 opacity-70'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleSelect(cand.id)}
                        className={`w-5 h-5 rounded-md flex items-center justify-center mt-0.5 transition-colors ${
                          cand.selected
                            ? 'bg-amber-700 text-white'
                            : 'border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-800'
                        }`}
                      >
                        {cand.selected && <Check className="w-3.5 h-3.5" />}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className="font-bold text-sm text-stone-900 dark:text-stone-100">
                            {cand.german}
                          </span>
                          <span className="text-xs text-stone-500 dark:text-stone-400">
                            — {cand.english}
                          </span>
                          <span className="ml-auto text-[10px] font-semibold px-2 py-0.5 rounded-md bg-stone-200 dark:bg-stone-750 text-stone-700 dark:text-stone-300 uppercase tracking-wider">
                            {cand.wordType}
                          </span>
                        </div>

                        {cand.plural && (
                          <div className="text-xs text-stone-600 dark:text-stone-300 mb-1">
                            <span className="text-stone-400 font-medium">Plural:</span> {cand.plural}
                          </div>
                        )}

                        {cand.exampleSentence && (
                          <div className="text-xs text-stone-600 dark:text-stone-300 italic mb-0.5">
                            "{cand.exampleSentence}"
                          </div>
                        )}
                        {cand.exampleSentenceEnglish && (
                          <div className="text-[11px] text-stone-500 dark:text-stone-400">
                            "{cand.exampleSentenceEnglish}"
                          </div>
                        )}
                        {cand.usageNote && (
                          <div className="text-[11px] text-amber-800 dark:text-amber-300/90 mt-1 bg-amber-50/50 dark:bg-amber-950/40 p-1.5 rounded-md">
                            <strong>Note:</strong> {cand.usageNote}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Bottom Actions */}
              <div className="pt-3 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep('upload')}
                  className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                >
                  Back
                </button>
                <button
                  type="button"
                  id="confirm-import-cards-btn"
                  disabled={selectedCount === 0}
                  onClick={handleSaveImported}
                  className="min-h-[44px] px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-amber-700 hover:bg-amber-800 text-white shadow-xs transition-all flex items-center gap-2 disabled:opacity-50 disabled:pointer-events-none active:scale-95"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Import {selectedCount} Selected Cards</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
