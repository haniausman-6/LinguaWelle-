export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2';

export interface LevelInfo {
  code: CEFRLevel;
  name: string;
  badgeLabel: string; // "A1 — Beginner", "A2 — Elementary", etc.
  description: string;
  focus: string;
  typicalSentence: string;
  grammarScope: string[];
  speechSpeed: number;
}

export interface LevelScenarioContent {
  initialPrompt: string;
  starterUserPhrases: string[];
}

export interface MessageCorrection {
  hasCorrection: boolean;
  userOriginal?: string;
  corrected?: string;
  explanation?: string;
  type?: 'grammar' | 'naturalness' | 'none';
}

export interface PronunciationTip {
  hasTip: boolean;
  word?: string;
  sound?: string;
  englishGuide?: string;
  practiceTip?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: Date;
  spokenText?: string;
  correction?: MessageCorrection;
  pronunciationTip?: PronunciationTip;
  quickReplies?: string[];
  level?: CEFRLevel;
}

export interface Scenario {
  id: string;
  title: string;
  germanTitle: string;
  description: string;
  initialPrompt: string;
  starterUserPhrases: string[];
  iconName: string;
  levelContent?: Partial<Record<CEFRLevel, LevelScenarioContent>>;
  isCustom?: boolean;
  customTopic?: string;
}

export interface CustomTopicOpening {
  germanTitle: string;
  description: string;
  initialPrompt: string;
  starterUserPhrases: string[];
}

export interface VocabularyItem {
  german: string;
  plural?: string;
  english: string;
  contextSentence: string;
  level?: CEFRLevel;
}

export type WordType = 'noun' | 'verb' | 'adjective' | 'adverb' | 'phrase' | 'other';

export type FlashcardPracticeType =
  | 'german_to_english'
  | 'english_to_german'
  | 'article_recall'
  | 'fill_in_blank'
  | 'sentence_completion'
  | 'meaning_recognition'
  | 'produce_sentence';

export interface FlashcardItem {
  id: string;
  german: string; // Front: German word
  english: string; // Back: English meaning
  wordType: WordType;
  level: CEFRLevel;

  // For nouns:
  article?: 'der' | 'die' | 'das' | string;
  plural?: string;

  // For verbs:
  infinitive?: string;
  conjugationInfo?: string; // e.g. "sieht, sah, hat gesehen (3rd pers. pres, Prät, Perfekt)"
  verbAttributes?: string; // e.g. "irregular, separable (ab-), reflexive, takes Akkusativ"

  // For adjectives / adverbs:
  comparativeSuperlative?: string; // e.g. "schnell – schneller – am schnellsten"

  // Example & Usage:
  exampleSentence: string; // Simple German example sentence
  exampleSentenceEnglish?: string; // English translation of example
  usageNote?: string; // Important usage info / prepositions / collocations

  // Custom / Source:
  isUserCreated?: boolean;
  createdAt?: string;

  // Smart Repetition Stats:
  consecutiveCorrect: number;
  timesReviewed: number;
  timesIncorrect: number;
  lastReviewedAt?: string;
  masteryStatus: 'new' | 'learning' | 'struggling' | 'mastered';
}

export interface VocabularySessionReview {
  completedAt: string;
  level: CEFRLevel;
  totalPracticed: number;
  correctCount: number;
  wrongCount: number;
  newVocabulary: FlashcardItem[];
  struggledWords: FlashcardItem[];
  usefulPhrases: { german: string; english: string; note: string }[];
  usageNotes: string[];
}

export interface UsefulPhraseItem {
  german: string;
  english: string;
  usageNote: string;
  level?: CEFRLevel;
}

export interface CorrectionItem {
  original: string;
  corrected: string;
  explanation: string;
  level?: CEFRLevel;
}

export interface SessionSummaryData {
  sessionDurationEstimate: string;
  totalTurns: number;
  levelReached: string;
  newVocabulary: VocabularyItem[];
  usefulPhrases: UsefulPhraseItem[];
  importantCorrections: CorrectionItem[];
  recurringMistakes: string[];
  practiceNext: string[];
}

export type SessionSummary = SessionSummaryData;

export interface ChatMessage {
  role: 'user' | 'model';
  content: string;
}

export interface TutorResponse {
  tutorResponseGerman: string;
  spokenText: string;
  correction: MessageCorrection;
  pronunciationTip: PronunciationTip;
  currentLevel: CEFRLevel | string;
  quickReplies: string[];
  isSessionEnded: boolean;
}

// Level-appropriate learning activity types for A1-B2
export interface GrammarTopic {
  id: string;
  level: CEFRLevel;
  title: string;
  germanTitle: string;
  explanationEnglish: string;
  keyRule: string;
  examples: Array<{ german: string; english: string; highlight?: string }>;
}

export interface ExerciseItem {
  id: string;
  level: CEFRLevel;
  type: 'fill-blank' | 'word-order' | 'multiple-choice';
  question: string;
  instructionEnglish: string;
  options?: string[];
  correctAnswer: string;
  explanationEnglish: string;
}

export interface ReadingPassage {
  id: string;
  level: CEFRLevel;
  title: string;
  germanText: string;
  englishGlossary: Record<string, string>;
  questions: Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanationEnglish: string;
  }>;
}

export type WritingTaskCategory =
  | 'formal_email'
  | 'informal_message'
  | 'invitation'
  | 'request'
  | 'complaint'
  | 'appointment'
  | 'description'
  | 'opinion'
  | 'goethe_exam'
  | 'everyday_writing';

export interface WritingScoreRubric {
  criterion: string;
  score: number;
  maxScore: number;
  feedbackEnglish: string;
}

export interface WritingEvaluationScore {
  totalScore: number;
  maxScore: number;
  gradeLabel: string;
  scoreDisplay: string;
  rubricBreakdown?: WritingScoreRubric[];
}

export interface WritingMainWeakness {
  title: string;
  problemArea: WeaknessProblemArea;
  descriptionEnglish: string;
  severity: 'critical' | 'moderate' | 'minor';
  recommendationEnglish: string;
}

export interface WritingFollowUpExercise {
  id: string;
  title: string;
  category: WritingTaskCategory;
  level: CEFRLevel;
  situationGerman: string;
  instructionsEnglish: string;
  starterGerman: string;
  targetedWeakness: string;
  targetedWeaknessExplanation: string;
  recommendedKeyPhrases: Array<{ german: string; english: string; tip?: string }>;
  sampleHighQualityAnswer?: string;
  targetWordCount?: string;
  bulletPointsGerman?: string[];
}

export interface WritingEvaluationFeedback {
  originalText: string;
  correctedVersion: string;
  levelAssessed: CEFRLevel;
  feedbackEnglish: string;
  score?: WritingEvaluationScore;
  importantMistakes: Array<{
    original: string;
    corrected: string;
    explanationEnglish: string;
    category?: MistakeCategory;
    weaknessConcept?: string;
  }>;
  usefulVocabularyAndPhrases: Array<{
    german: string;
    english: string;
    contextOrTip?: string;
  }>;
  mainWeaknesses: WritingMainWeakness[];
  followUpExercise?: WritingFollowUpExercise;
  tipsEnglish: string[];
}

export interface WritingPrompt {
  id: string;
  level: CEFRLevel;
  title: string;
  category?: WritingTaskCategory;
  type: 'email' | 'message' | 'presentation' | 'essay' | string;
  situationGerman: string;
  instructionsEnglish: string;
  starterGerman: string;
  sampleHighQualityAnswer: string;
  keyPhrases: Array<{ german: string; english: string; tip?: string }>;
  targetWordCount?: string;
  bulletPointsGerman?: string[];
  hasScoringSystem?: boolean;
  scoringGuidelines?: string;
  targetedWeakness?: string;
  targetedWeaknessExplanation?: string;
  isFollowUp?: boolean;
}

export interface LevelTestQuestion {
  id: string;
  level: CEFRLevel;
  question: string;
  options: string[];
  correctIndex: number;
  explanationEnglish: string;
}

export type LearningActivitySource =
  | 'schreiben'
  | 'flashcards'
  | 'lesen'
  | 'grammatik'
  | 'wortschatz'
  | 'satzbildung'
  | 'uebersetzung'
  | 'sprechen'
  | 'hoeren'
  | 'test'
  | 'exercises'
  | 'curriculum';

export type MistakeCategory =
  | 'grammar'
  | 'vocabulary'
  | 'word-order'
  | 'case-endings'
  | 'article'
  | 'verb-conjugation'
  | 'preposition'
  | 'spelling'
  | 'comprehension'
  | 'pronunciation-intonation';

export type WeaknessProblemArea =
  | 'article-selection'
  | 'akkusativ-vs-dativ'
  | 'verb-position'
  | 'verb-conjugation'
  | 'prepositions'
  | 'word-order'
  | 'separable-verbs'
  | 'adjective-endings'
  | 'tenses'
  | 'vocabulary-meaning-usage'
  | 'sentence-structure';

export type WeaknessStatus = 'accidental' | 'recurring_weakness' | 'mastered';

export interface UnderlyingLearningWeakness {
  id: string; // e.g. "weakness-preposition_dative_mit-A2"
  key: string; // e.g. "preposition_dative_mit"
  sourceTopic?: string; // Explicit tested topic, kept separate from inferred labels.
  revisionQuestionKeys?: string[];
  problemArea: WeaknessProblemArea;
  title: string; // e.g. "Dative after certain prepositions, especially mit"
  level: CEFRLevel;
  patternExplanationEnglish: string; // Comprehensive English explanation of why learners struggle with this rule
  goldenRuleEnglish: string; // Quick mnemonic / golden rule in English
  status: WeaknessStatus; // 'accidental' (1 mistake), 'recurring_weakness' (2+ mistakes), 'mastered' (>=3 consecutive correct)
  timesEncountered: number; // total mistake instances mapped to this weakness
  consecutiveCorrect: number; // streak of correct answers during targeted practice
  lastPracticedAt?: string;
  lastMistakeAt: string;
  associatedMistakeIds: string[];
  examplesFromUser: Array<{
    userMistake: string;
    correction: string;
    context?: string;
    sourceTopic?: string;
    concept?: string;
    explanationEnglish?: string;
    activityType: LearningActivitySource;
    timestamp: string;
  }>;
  drillPriority: 'high' | 'medium' | 'low' | 'completed';
}

export interface TrackedMistake {
  id: string;
  activityType: LearningActivitySource;
  category: MistakeCategory;
  concept: string; // concise description of the tested rule or weak point
  userMistake: string; // what the learner answered / wrote / said
  correction: string; // correct German answer / phrase
  explanationEnglish: string; // 100% English explanation of the rule
  level: CEFRLevel;
  timestamp: string; // ISO string
  lastReviewedAt?: string;
  consecutiveCorrect: number; // for spaced repetition progression
  timesIncorrect: number; // number of times missed
  masteryStatus: 'struggling' | 'learning' | 'mastered';
  sourceContext?: string; // original exercise context/sentence
  sourceTopic?: string; // Original topic metadata when supplied by the activity.
  diagnosisChanged?: boolean; // Read-time overlay; raw historical records stay intact.
  revisionQuestionKeys?: string[];
  // Underlying learning weakness integration
  weaknessKey?: string;
  weaknessTitle?: string;
  weaknessProblemArea?: WeaknessProblemArea;
  weaknessStatus?: WeaknessStatus;
  weaknessPatternExplanation?: string;
}

export interface TargetedRevisionExercise {
  id: string;
  mistakeId: string;
  targetConcept: string;
  level: CEFRLevel;
  activityType: LearningActivitySource;
  exerciseType: 'multiple-choice' | 'fill-blank' | 'word-order' | 'translate';
  question: string; // Brand new German question/sentence (never repeating the exact same sentence)
  instructionEnglish: string; // Clear English instructions
  options?: string[]; // 3-4 options for multiple choice or word order
  correctAnswer: string;
  explanationEnglish: string; // 100% English explanation reinforcing the rule
  hintEnglish?: string; // Optional English hint
  ruleSummaryEnglish?: string; // Golden rule summary
  sourceTopic?: string;
  source?: 'practice-bank' | 'ai';
  answerFormat?: 'choice' | 'order';
  acceptedAnswers?: string[];
  masteryEligible?: boolean;
  questionKey?: string;
  // Underlying weakness fields
  weaknessKey?: string;
  weaknessTitle?: string;
  weaknessProblemArea?: WeaknessProblemArea;
}

export type ExerciseMasteryStatus = 'new' | 'learning' | 'needs_review' | 'mastered';

export interface ExerciseProgressRecord {
  id: string;
  activityType: LearningActivitySource;
  level: CEFRLevel;
  skillOrConcept: string;
  questionSnippet: string;
  timesAttempted: number;
  timesCorrect: number;
  timesIncorrect: number;
  consecutiveCorrect: number;
  masteryStatus: ExerciseMasteryStatus;
  difficultySublevel: number; // 1 (standard) to 5 (advanced nuance)
  lastAttemptedAt: string;
}

export interface AdaptiveExerciseBatchRequest {
  activityType: LearningActivitySource;
  level: CEFRLevel;
  skillOrConcept: string;
  exerciseType?: 'multiple-choice' | 'fill-blank' | 'word-order' | 'translate';
  excludeSnippets?: string[];
  difficultySublevel?: number;
  count?: number;
}

export type DailyPracticeCategory =
  | 'weak_point_revision'
  | 'vocabulary_review'
  | 'grammar_challenge'
  | 'reading_comprehension'
  | 'writing_task'
  | 'spoken_dialogue'
  | 'level_test';

export interface DailyPracticeItem {
  id: string;
  category: DailyPracticeCategory;
  activityType: LearningActivitySource;
  targetModule: 'dialogue' | 'vocabulary' | 'grammar' | 'reading' | 'writing' | 'exercises' | 'revision' | 'test';
  title: string;
  germanTitle: string;
  description: string;
  reason: string; // User-facing reason why the AI recommended this based on real history
  estimatedMinutes: number;
  priority: 'high' | 'medium' | 'normal';
  level: CEFRLevel;
  targetConcept?: string;
  mistakeId?: string;
  difficultySublevel?: number;
  completed?: boolean;
}

export interface DailyPracticePlan {
  id: string;
  dateString: string;
  level: CEFRLevel;
  headline: string;
  summary: string;
  focusArea: string;
  items: DailyPracticeItem[];
  completedItemIds: string[];
  lastGeneratedAt: string;
}

export type ActivityType =
  | 'daily-adaptive'
  | 'dashboard'
  | 'curriculum'
  | 'vocabulary'
  | 'grammar'
  | 'reading'
  | 'writing'
  | 'listening'
  | 'dialogue'
  | 'exercises'
  | 'revision'
  | 'test';

export type CurriculumSectionId =
  | 'vocabulary'
  | 'grammar'
  | 'reading'
  | 'writing'
  | 'speaking'
  | 'listening'
  | 'tests';

export type CurriculumTopicStatus =
  | 'mastered'
  | 'learning'
  | 'needs_practice'
  | 'up_next'
  | 'available';

export interface CurriculumTopic {
  id: string;
  level: CEFRLevel;
  section: CurriculumSectionId;
  order: number; // 1, 2, 3... within that section for this level (ordered from foundational to advanced)
  title: string;
  germanTitle: string;
  description: string;
  learningGoals: string[];
  sampleSentence: string;
  sampleTranslation: string;
  targetConcepts: string[];
  estimatedMinutes: number;
  difficultySublevelRange: [number, number]; // [1, 5]
  targetActivity: ActivityType; // which activity to jump to
  targetParams?: Record<string, any>; // topicId, cardId, etc.
}

export interface CurriculumLevelProgress {
  level: CEFRLevel;
  totalTopics: number;
  masteredTopics: number;
  learningTopics: number;
  needsPracticeTopics: number;
  completionPercentage: number;
  currentlyLearningTopic?: CurriculumTopic;
  recommendedNextTopic?: CurriculumTopic;
  weakAreasNeedingPractice: CurriculumTopic[];
}

export type ListeningActivityCategory =
  | 'everyday_conversation'
  | 'announcement'
  | 'dialogue'
  | 'informational'
  | 'goethe_style'
  | 'real_life';

export type ListeningQuestionType =
  | 'multiple_choice'
  | 'true_false'
  | 'fill_missing'
  | 'short_answer';

export type ListeningFocusArea =
  | 'main_idea'
  | 'specific_details'
  | 'vocabulary_context'
  | 'numbers_time'
  | 'speaker_intent';

export interface ListeningQuestion {
  id: string;
  type?: ListeningQuestionType;
  focus?: ListeningFocusArea;
  question: string;
  options?: string[];
  correctIndex?: number;
  correctAnswerText?: string;
  acceptableAnswers?: string[];
  fillSnippet?: string;
  explanationEnglish: string;
}

export interface ListeningItem {
  id: string;
  level: CEFRLevel;
  topicId: string;
  category?: ListeningActivityCategory;
  title: string;
  germanTitle: string;
  audioText: string; // Natural German spoken passage
  audioSpeed: number; // Level-calibrated speed: A1=0.8, A2=0.85, B1=0.95, B2=1.0
  speakerName: string;
  contextSituation: string;
  englishGlossary: Record<string, string>;
  questions: ListeningQuestion[];
  isGenerated?: boolean;
}

export type MilestoneCategory =
  | 'cefr-level'
  | 'core-skills'
  | 'practice-volume'
  | 'consistency';

export interface AchievementMilestone {
  id: string;
  title: string;
  germanTitle: string;
  description: string;
  category: MilestoneCategory;
  currentProgress: number;
  targetProgress: number;
  progressUnit: string; // e.g. "%", "words", "exercises", "tasks", "sessions", "days"
  isUnlocked: boolean;
  unlockedAt?: string; // ISO date string
  competencyNote: string; // Educational explanation of the milestone's pedagogical significance
  iconName: 'award' | 'book' | 'pen' | 'message' | 'target' | 'layers' | 'flame' | 'compass' | 'file-text';
}

export interface UserLearningStats {
  totalExercisesCompleted: number;
  masteredVocabularyCount: number;
  totalWritingTasksCompleted: number;
  totalSpeakingSessionsCompleted: number;
  totalReadingPassagesCompleted: number;
  currentStreakDays: number;
  longestStreakDays: number;
  lastActiveDate?: string;
  completedLevelCount: number;
  totalMilestonesCount: number;
  unlockedMilestonesCount: number;
}

// Global Search Types
export type GlobalSearchResultType = 'vocabulary' | 'grammar' | 'exercise' | 'concept';

export interface GlobalSearchVocabularyItem {
  id: string;
  type: 'vocabulary';
  german: string;
  english: string;
  level: CEFRLevel;
  wordType: WordType;
  article?: string;
  plural?: string;
  exampleSentence: string;
  exampleSentenceEnglish?: string;
  usageNote?: string;
  conjugationInfo?: string;
  verbAttributes?: string;
  comparativeSuperlative?: string;
  isUserCreated?: boolean;
  masteryStatus: 'new' | 'learning' | 'struggling' | 'mastered';
  timesReviewed: number;
  consecutiveCorrect: number;
  timesIncorrect: number;
  lastReviewedAt?: string;
  relatedWords?: Array<{ german: string; english: string; level?: CEFRLevel }>;
  relatedExerciseIds?: string[];
  flashcardId?: string;
}

export interface GlobalSearchGrammarItem {
  id: string;
  type: 'grammar';
  level: CEFRLevel;
  title: string;
  germanTitle: string;
  explanationEnglish: string;
  keyRule: string;
  examples: Array<{ german: string; english: string; highlight?: string }>;
  relatedExercises: ExerciseItem[];
}

export interface GlobalSearchExerciseItem {
  id: string;
  type: 'exercise';
  level: CEFRLevel;
  exerciseType: 'fill-blank' | 'word-order' | 'multiple-choice';
  question: string;
  instructionEnglish: string;
  options?: string[];
  correctAnswer: string;
  explanationEnglish: string;
  relatedGrammarTopicTitle?: string;
}

export type GlobalSearchResultItem =
  | GlobalSearchVocabularyItem
  | GlobalSearchGrammarItem
  | GlobalSearchExerciseItem;

