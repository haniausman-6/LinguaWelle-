import type { CEFRLevel, GrammarTopic } from '../types.ts';
import { LEVEL_GRAMMAR } from './levelCurriculum.ts';
import { CURRICULUM_TOPICS } from './curriculumData.ts';

export const GRAMMAR_TOPIC_ALIASES: Record<string, string> = {
  'a1-gram-2': 'a1-word-order', 'a1-gram-4': 'a1-accusative',
  'a2-gram-1': 'a2-perfekt', 'a2-gram-2': 'a2-subordinate-weil',
  'b1-gram-1': 'b1-konjunktiv-ii', 'b1-gram-2': 'b1-relativsaetze',
  'b2-gram-1': 'b2-connectors', 'b2-gram-2': 'b2-nomen-verb',
};
const RULES: Record<string, string> = {
  'a1-gram-1': 'ich lerne · du lernst · er/sie/es lernt · wir lernen · ihr lernt · sie/Sie lernen',
  'a1-gram-3': 'W-question: question word + verb + subject. Yes/no question: verb + subject + …?',
  'a1-gram-5': 'Negate an indefinite noun with kein/keine/keinen. Negate an adjective or action with nicht.',
  'a2-gram-3': 'Main clause: subject + conjugated verb + … + separated prefix. With a modal: modal + … + complete infinitive.',
  'a2-gram-4': 'Wo? (location) → dative. Wohin? (destination) → accusative. Movement within a location can still use the dative.',
  'b1-gram-3': 'obwohl/damit + subject + … + verb. trotzdem + verb + subject + … . um … zu usually shares the main-clause subject.',
  'b1-gram-4': 'Present process passive: werden + Partizip II. Past process passive: wurden/wurde + Partizip II.',
  'b2-gram-3': 'sich lassen + infinitive → possibility. sein + zu + infinitive → necessity or possibility, depending on context.',
};
const NOTES: Record<string, string> = {
  'a1-gram-1': 'These endings are for regular verbs. Common verbs such as sein and haben have irregular forms; learn them separately.',
  'a1-gram-3': 'In a yes/no question the conjugated verb comes first. A W-question starts with one question element, followed by the verb.',
  'a1-gram-5': 'Kein changes its ending with the noun’s gender, number and case: kein Kaffee, keine Milch, keinen Kaffee.',
  'a2-gram-3': 'In a subordinate clause, the conjugated verb and its prefix stay together: … weil ich früh aufstehe.',
  'a2-gram-4': 'Ask about a location or a destination, rather than whether the action involves movement: Ich laufe im Park describes movement within the park and uses the dative.',
  'b1-gram-3': 'Use damit when the two clauses have different subjects: Ich spreche langsam, damit du mich verstehst. Do not treat trotzdem as a subordinating conjunction.',
  'b1-gram-4': 'Distinguish a process from a state: Die Tür wird geöffnet describes the opening; Die Tür ist geöffnet describes the resulting open state.',
  'b2-gram-3': 'Das Problem lässt sich lösen means the problem can be solved. Der Antrag ist bis Freitag einzureichen expresses a requirement to submit it by Friday.',
};

export type GrammarLesson = GrammarTopic & { learningGoals?: string[]; note?: string; curriculumId?: string };

/** Reuse the existing curriculum descriptions and preserve legacy lesson IDs/progress. */
export function getGrammarLessons(level: CEFRLevel): GrammarLesson[] {
  const base = LEVEL_GRAMMAR[level] || [];
  const lessons: GrammarLesson[] = CURRICULUM_TOPICS.filter(topic => topic.level === level && topic.section === 'grammar').map(topic => {
    const id = GRAMMAR_TOPIC_ALIASES[topic.id] || topic.id;
    const existing = base.find(lesson => lesson.id === id);
    return existing ? {
      ...existing, curriculumId: topic.id, learningGoals: topic.learningGoals,
      examples: [...existing.examples, { german: topic.sampleSentence, english: topic.sampleTranslation }],
    } : {
      id, curriculumId: topic.id, level, title: topic.title, germanTitle: topic.germanTitle,
      explanationEnglish: topic.description, keyRule: RULES[id] || topic.description,
      examples: [{ german: topic.sampleSentence, english: topic.sampleTranslation }],
      learningGoals: topic.learningGoals, note: NOTES[id],
    };
  });
  for (const lesson of base) if (!lessons.some(item => item.id === lesson.id)) lessons.push(lesson);
  return lessons;
}

export function resolveGrammarTopicId(id?: string): string | undefined {
  return id ? GRAMMAR_TOPIC_ALIASES[id] || id : undefined;
}

export const GRAMMAR_PRACTICE_TOPICS: Record<string, string> = {
  'a1-word-order': 'Verbposition', 'a1-accusative': 'Akkusativ', 'a1-gram-1': 'Präsens', 'a1-gram-3': 'Fragen', 'a1-gram-5': 'Negation',
  'a2-perfekt': 'Perfekt', 'a2-subordinate-weil': 'weil und dass', 'a2-gram-4': 'Wechselpräpositionen',
  'b1-konjunktiv-ii': 'Konjunktiv II', 'b1-relativsaetze': 'Relativsätze', 'b1-gram-3': 'weil/da/obwohl/trotzdem', 'b1-gram-4': 'Passiv',
  'b2-connectors': 'Zweiteilige Konnektoren', 'b2-nomen-verb': 'Nomen-Verb-Verbindungen', 'b2-gram-3': 'Passivvarianten',
};
