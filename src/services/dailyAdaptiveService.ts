import type { CEFRLevel, FlashcardItem } from '../types.ts';
import {
  DAILY_TOPICS, answersMatch, questionKey, buildDailyPractice, normalizeDailyRequest, validateGeneratedPractice,
  type DailyQuestion, type DailyRequest, type DailyWritingTask, type GeneratedDailyPractice, type TopicStat,
} from '../data/dailyPracticeBank.ts';

export { DAILY_TOPICS, answersMatch, questionKey };
export type { DailyQuestion, DailyWritingTask, TopicStat };
export type DailySection = 'grammar' | 'vocabulary' | 'translation' | 'writing' | 'revision';
export interface DailyAnswer { answer: string; correct: boolean; retry?: string; retryCorrect?: boolean; revealed?: boolean }
export interface WritingAssessment {
  scores: number[];
  feedback: string;
  model: string;
  mistakes?: { topic: string; original: string; correction: string; explanation: string }[];
}
export interface DailySession {
  id: string;
  date: string;
  level?: CEFRLevel;
  createdAt?: string;
  finishedAt?: string;
  questions: DailyQuestion[];
  cards: FlashcardItem[];
  writing: DailyWritingTask;
  answers: Record<number, DailyAnswer>;
  vocab: Record<string, boolean>;
  text: string;
  assessment?: WritingAssessment;
  finished?: boolean;
  extra?: boolean;
  source?: 'ai' | 'practice-bank';
  notice?: string;
  writingSkipped?: boolean;
  submittedSections?: DailySection[];
  position?: { section: DailySection; index: number };
}

export const DAILY_STORAGE_PREFIX = 'linguawelle_daily_v1_';
export const DAILY_PROGRESS_EVENT = 'linguawelle:daily-progress';

export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const optionalString = (value: unknown): boolean => value == null || typeof value === 'string';
const optionalBoolean = (value: unknown): boolean => value == null || typeof value === 'boolean';

function readableStoredSession(value: unknown): value is DailySession {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.date !== 'string') return false;
  if (!Array.isArray(value.questions) || !value.questions.every(question => isRecord(question)
    && [question.prompt, question.answer, question.topic, question.explanation, question.example, question.section, question.format].every(field => typeof field === 'string')
    && Array.isArray(question.options) && question.options.every(option => typeof option === 'string')
    && ['grammar', 'translation', 'revision'].includes(String(question.section)) && ['choice', 'order', 'typed'].includes(String(question.format))
    && optionalString(question.hint)
    && (question.acceptedAnswers == null || (Array.isArray(question.acceptedAnswers) && question.acceptedAnswers.every(answer => typeof answer === 'string'))))) return false;
  if (!Array.isArray(value.cards) || !value.cards.every(card => isRecord(card)
    && [card.id, card.german, card.english].every(field => typeof field === 'string')
    && [card.article, card.plural, card.usageNote, card.verbAttributes, card.exampleSentence, card.exampleSentenceEnglish].every(optionalString))) return false;
  if (!isRecord(value.writing) || typeof value.writing.title !== 'string' || !Array.isArray(value.writing.points)
    || !value.writing.points.every(point => typeof point === 'string')
    || ![value.writing.instructions, value.writing.words, value.writing.model].every(optionalString)) return false;
  if (!isRecord(value.answers) || !Object.values(value.answers).every(answer => isRecord(answer)
    && typeof answer.answer === 'string' && typeof answer.correct === 'boolean'
    && optionalString(answer.retry) && optionalBoolean(answer.retryCorrect) && optionalBoolean(answer.revealed))) return false;
  if (!isRecord(value.vocab) || !Object.values(value.vocab).every(known => typeof known === 'boolean')) return false;
  return value.submittedSections == null || (Array.isArray(value.submittedSections) && value.submittedSections.every(section => typeof section === 'string'));
}

export function readDailyHistory(level: CEFRLevel): DailySession[] {
  if (typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(localStorage.getItem(DAILY_STORAGE_PREFIX + level) || '[]');
    if (!Array.isArray(value)) return [];
    return value.filter(readableStoredSession)
      .map(session => {
        const assessment = validWritingAssessment(session.assessment) ? session.assessment : undefined;
        // The old extra-practice mode included vocabulary and translations. Keep those sections reachable.
        const focused = !!session.extra && session.questions.every(question => question.section === 'grammar') && session.cards.length === 0;
        const availableSections: DailySection[] = focused ? ['grammar'] : ['grammar', 'vocabulary', 'translation', 'writing', 'revision'];
        const section = session.position && availableSections.includes(session.position.section) ? session.position.section : 'grammar';
        const count = section === 'vocabulary' ? session.cards.length : section === 'writing' ? 1 : session.questions.filter(question => question.section === section).length;
        const requestedIndex = Number.isInteger(session.position?.index) ? session.position!.index : 0;
        const position = session.position ? { section, index: Math.min(Math.max(0, requestedIndex), Math.max(0, count - 1)) } : undefined;
        return { ...session, extra: focused, text: typeof session.text === 'string' ? session.text : '', level, position, assessment,
          writing: { ...session.writing, instructions: session.writing.instructions ?? 'Use the points below to write a response in German.', words: session.writing.words ?? '' },
          ...(session.assessment && !assessment ? { legacyAssessment: session.assessment } : {}), ...(session.extra && !focused ? { legacyExtraPractice: true } : {}) };
      });
  } catch {
    return [];
  }
}

/** Preserve previously stored results and unknown legacy fields when saving a session. */
export function persistDailySession(level: CEFRLevel, session: DailySession, memoryHistory: DailySession[]): { history: DailySession[]; error?: string } {
  const current = readDailyHistory(level);
  const byId = new Map([...memoryHistory, ...current].map(entry => [entry.id, entry]));
  byId.set(session.id, session);
  const history = [...byId.values()].sort((a, b) => String(b.createdAt || b.date).localeCompare(String(a.createdAt || a.date)));
  try {
    const raw = localStorage.getItem(DAILY_STORAGE_PREFIX + level);
    let legacy: unknown[] = [];
    if (raw) {
      let parsed: unknown;
      try { parsed = JSON.parse(raw); } catch { return { history, error: 'Your existing practice history could not be read. This session is kept open, but please export your browser data before refreshing.' }; }
      if (!Array.isArray(parsed)) return { history, error: 'Your existing practice history needs recovery. Your current answers are kept open; avoid refreshing this page.' };
      legacy = parsed.filter(entry => !entry || typeof entry !== 'object' || !('id' in entry) || !byId.has(String((entry as { id: unknown }).id)));
    }
    localStorage.setItem(DAILY_STORAGE_PREFIX + level, JSON.stringify([...history, ...legacy]));
    window.dispatchEvent(new CustomEvent(DAILY_PROGRESS_EVENT));
    return { history };
  } catch {
    return { history, error: 'Your browser could not save this session. Keep this tab open and free up browser storage before leaving.' };
  }
}

export function getTopicStats(level: CEFRLevel, history: DailySession[]): Record<string, TopicStat> {
  const completed = history.filter(session => session.finished).sort((a, b) => String(b.finishedAt || b.createdAt || b.date).localeCompare(String(a.finishedAt || a.createdAt || a.date)));
  return Object.fromEntries(DAILY_TOPICS[level].map(topic => {
    const sessions = completed.map(session => session.questions.map((question, index) => ({ question, answer: session.answers[index] })).filter(item => item.question.topic === topic && item.question.section === 'grammar' && !!item.answer))
      .filter(answers => answers.length >= 2);
    const answers = sessions.slice(0, 3).flat();
    const accuracy = answers.length ? answers.filter(item => item.answer.correct).length / answers.length : 0;
    let consistent = 0;
    let longestRun = 0;
    for (const session of sessions) {
      if (session.filter(item => item.answer.correct).length / session.length >= 0.8) consistent++;
      else consistent = 0;
      longestRun = Math.max(longestRun, consistent);
    }
    const achieved = longestRun >= 9 ? 4 : longestRun >= 6 ? 3 : longestRun >= 3 ? 2 : 1;
    let weakRun = 0;
    for (const session of sessions) {
      if (session.filter(item => item.answer.correct).length / session.length >= .5) break;
      weakRun++;
    }
    const difficulty = Math.max(1, achieved - Math.floor(weakRun / 3));
    const stage = difficulty === 4 ? (level === 'B1' ? 'B2 bridge' : 'Independent practice') : difficulty === 3 ? `${level}+ challenges` : difficulty === 2 ? `Strong ${level}` : `Moderate ${level}`;
    return [topic, { accuracy, attempts: answers.length, sessions: sessions.length, difficulty, stage }];
  }));
}

/** Match established concept names across modules without guessing a learner's weak topic. */
export function matchDailyWeakTopics(level: CEFRLevel, concepts: string[]): string[] {
  const normalized = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const aliases: Record<string, string[]> = {
    Genitiv: ['genitive'], Adjektivdeklination: ['adjective declension', 'adjective endings', 'Adjektivendungen'],
    Adjektivendungen: ['adjective endings', 'adjective declension'],
    Passiv: ['passive voice'], 'Passiv mit Modalverben': ['passive with modal verbs'],
    'Konjunktiv II': ['subjunctive ii'], Plusquamperfekt: ['past perfect'], Präteritum: ['simple past'],
    'Infinitiv mit zu': ['infinitive with zu'], Relativsätze: ['relative clauses'],
    Temporalsätze: ['temporal clauses'], Dativ: ['dative'], Akkusativ: ['accusative'],
    'Wechselpräpositionen': ['two way prepositions'], Komparativ: ['comparative'],
  };
  const matches = new Set<string>();
  for (const concept of concepts) {
    const text = normalized(concept);
    const candidates = DAILY_TOPICS[level].flatMap(topic => [topic, ...(aliases[topic] || [])].map(alias => ({ topic, alias: normalized(alias) }))).sort((a, b) => b.alias.length - a.alias.length);
    const match = candidates.find(candidate => text === candidate.alias || (` ${text} `).includes(` ${candidate.alias} `));
    if (match) matches.add(match.topic);
  }
  return [...matches];
}

export function getDueDailyCards(cards: FlashcardItem[], level: CEFRLevel, now = Date.now()): FlashcardItem[] {
  const intervals = [1, 1, 3, 7, 14, 30, 60];
  return cards.filter(card => {
    if (card.level !== level && !card.isUserCreated) return false;
    if (!card.lastReviewedAt) return true;
    const reviewed = Date.parse(card.lastReviewedAt);
    if (!Number.isFinite(reviewed)) return true;
    const interval = intervals[Math.min(Math.max(0, card.consecutiveCorrect || 0), intervals.length - 1)];
    return now - reviewed >= interval * 86_400_000;
  }).sort((a, b) => Number(b.masteryStatus === 'struggling') - Number(a.masteryStatus === 'struggling') || (a.lastReviewedAt ? Date.parse(a.lastReviewedAt) : 0) - (b.lastReviewedAt ? Date.parse(b.lastReviewedAt) : 0)).slice(0, 20);
}

export function validWritingAssessment(value: unknown): value is WritingAssessment {
  if (!value || typeof value !== 'object') return false;
  const assessment = value as WritingAssessment;
  return Array.isArray(assessment.scores) && assessment.scores.length === 5 && assessment.scores.every(score => Number.isInteger(score) && score >= 0 && score <= 2) && typeof assessment.feedback === 'string' && assessment.feedback.trim().length > 0 && typeof assessment.model === 'string' && assessment.model.trim().length > 0 && (!assessment.mistakes || (Array.isArray(assessment.mistakes) && assessment.mistakes.every(mistake => !!mistake && [mistake.topic, mistake.original, mistake.correction, mistake.explanation].every(field => typeof field === 'string'))));
}

export function getDailySummary(session: DailySession) {
  const sectionScore = (section: string): number | null => {
    const questions = session.questions.map((question, index) => ({ question, answer: session.answers[index] })).filter(item => item.question.section === section);
    if (!questions.length || !questions.every(item => !!item.answer)) return null;
    return Math.round(questions.filter(item => item.answer.correct).length * 100 / questions.length);
  };
  const grammar = sectionScore('grammar');
  const translation = sectionScore('translation');
  const revision = sectionScore('revision');
  const vocabulary = session.cards.length && session.cards.every(card => typeof session.vocab[card.id] === 'boolean') ? Math.round(session.cards.filter(card => session.vocab[card.id]).length * 100 / session.cards.length) : null;
  const writingOutOf10 = validWritingAssessment(session.assessment) ? session.assessment.scores.reduce((sum, score) => sum + score, 0) : null;
  const writing = writingOutOf10 === null ? null : writingOutOf10 * 10;
  const values = [grammar, vocabulary, translation, writing, revision].filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  return {
    overall: values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null,
    grammar, vocabulary, translation, revision, writing, writingOutOf10,
    answered: session.questions.filter((_, index) => !!session.answers[index]).length + session.cards.filter(card => typeof session.vocab[card.id] === 'boolean').length + (session.extra ? 0 : Number(!!session.assessment || !!session.writingSkipped)),
    total: session.questions.length + session.cards.length + (session.extra ? 0 : 1),
    pendingWriting: !session.extra && !validWritingAssessment(session.assessment),
  };
}

export function sectionCounts(session: DailySession, section: DailySection): { done: number; total: number } {
  if (section === 'vocabulary') return { done: session.cards.filter(card => typeof session.vocab[card.id] === 'boolean').length, total: session.cards.length };
  if (section === 'writing') return { done: Number(!!session.assessment || !!session.writingSkipped), total: session.extra ? 0 : 1 };
  const questions = session.questions.map((question, index) => ({ question, index })).filter(item => item.question.section === section);
  return { done: questions.filter(item => !!session.answers[item.index]).length, total: questions.length };
}

async function postPractice(action: 'generate' | 'writing', body: unknown, signal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  const timer = window.setTimeout(abort, 40_000);
  try {
    const response = await fetch(`/api/daily-adaptive/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: controller.signal });
    if (!response.ok) throw new Error('This service is temporarily unavailable.');
    if (!response.headers.get('content-type')?.includes('application/json')) throw new Error('The practice service returned an unexpected response.');
    return await response.json();
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export async function generateDailySession(input: DailyRequest, cards: FlashcardItem[], signal?: AbortSignal): Promise<DailySession> {
  const request = normalizeDailyRequest(input);
  let generated: GeneratedDailyPractice;
  try {
    const response = await postPractice('generate', request, signal);
    if (!validateGeneratedPractice(response, request)) throw new Error('Invalid practice response.');
    generated = response;
  } catch (error) {
    if (signal?.aborted) throw error;
    generated = buildDailyPractice(request);
  }
  const now = new Date();
  return {
    id: globalThis.crypto?.randomUUID?.() || `daily-${now.getTime()}-${Math.random().toString(36).slice(2)}`,
    date: localDate(now), createdAt: now.toISOString(), level: request.level,
    questions: generated.questions, writing: generated.writing,
    cards: request.extra ? [] : getDueDailyCards(cards, request.level), answers: {}, vocab: {}, text: '',
    extra: !!request.extra, source: generated.source || 'ai', notice: generated.notice,
    position: { section: 'grammar', index: 0 }, submittedSections: [],
  };
}

export async function evaluateDailyWriting(level: CEFRLevel, session: DailySession, signal?: AbortSignal): Promise<WritingAssessment> {
  const response = await postPractice('writing', { level, task: session.writing, text: session.text }, signal);
  if (!validWritingAssessment(response)) throw new Error('Writing feedback is temporarily unavailable. Your draft is saved. You can finish the other sections and return to it later.');
  return response;
}
