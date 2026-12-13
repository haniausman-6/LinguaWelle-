import type {
  CEFRLevel, MistakeCategory, WeaknessProblemArea, TargetedRevisionExercise,
} from '../types.ts';
import { DAILY_TOPICS, buildDailyPractice, questionKey } from '../data/dailyPracticeBank.ts';
import { getGrammarLessons, GRAMMAR_PRACTICE_TOPICS } from '../data/grammarLessons.ts';

export interface DiagnosedWeakness {
  key: string;
  problemArea: WeaknessProblemArea;
  title: string;
  patternExplanationEnglish: string;
  goldenRuleEnglish: string;
  recommendedDrillType: 'multiple-choice' | 'fill-blank' | 'word-order';
  sourceTopic?: string;
}
export interface MistakeDiagnosticInput {
  concept: string;
  userMistake: string;
  correction: string;
  explanationEnglish: string;
  level: CEFRLevel;
  sourceContext?: string;
  sourceTopic?: string;
  category?: MistakeCategory;
}
export interface RevisionDrillOptions { sourceTopic?: string; previous?: string[] }
export const sameSavedAnswer = (left: string, right: string) => left.normalize('NFC').trim().replace(/\s+/g, ' ') === right.normalize('NFC').trim().replace(/\s+/g, ' ');

const TOPICS = [...new Set(Object.values(DAILY_TOPICS).flat())];
const normalizeTopic = (value: string) => value.normalize('NFC').toLocaleLowerCase('de').trim();
export const grammarWeaknessKey = (topic: string) => `grammar_${normalizeTopic(topic).replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_')}`;
const TOPIC_AREAS: Partial<Record<string, WeaknessProblemArea>> = {
  'Präsens': 'verb-conjugation', 'Verbposition': 'verb-position', 'Artikel': 'article-selection',
  'Akkusativ': 'akkusativ-vs-dativ', 'Dativ': 'akkusativ-vs-dativ',
  'Trennbare Verben': 'separable-verbs', 'Personalpronomen': 'article-selection', 'Plural': 'article-selection',
  'Perfekt': 'tenses', 'Präteritum': 'tenses', 'Plusquamperfekt': 'tenses',
  'Konjunktiv I': 'tenses', 'Konjunktiv II': 'tenses',
  'Wechselpräpositionen': 'prepositions', 'Adjektivendungen': 'adjective-endings',
  'Adjektivdeklination': 'adjective-endings', 'Partizipialattribute': 'adjective-endings',
  'weil und dass': 'word-order', 'Nebensätze': 'word-order', 'Fragen': 'word-order',
  'Relativsätze': 'word-order', 'Erweiterte Relativsätze': 'word-order', 'Temporalsätze': 'word-order',
  'weil/da/obwohl/trotzdem': 'word-order', 'deshalb/deswegen/sodass': 'word-order',
};

function explicitTopic(value: string | undefined, level: CEFRLevel): string | undefined {
  if (!value) return undefined;
  const normalized = normalizeTopic(value);
  const lesson = getGrammarLessons(level).find(item => [item.id, item.curriculumId, item.title, item.germanTitle].some(label => label && normalizeTopic(label) === normalized));
  if (lesson && GRAMMAR_PRACTICE_TOPICS[lesson.id]) return GRAMMAR_PRACTICE_TOPICS[lesson.id];
  // Longer names first: Passiv mit Modalverben and Konjunktiv II must stay distinct.
  return [...TOPICS].sort((a, b) => b.length - a.length).find(topic => {
    const name = normalizeTopic(topic);
    return normalized === name || normalized.startsWith(`${name}:`) || normalized.startsWith(`${name} –`) || normalized.startsWith(`${name} (`);
  });
}

function topicDiagnosis(topic: string, explanation = ''): DiagnosedWeakness {
  return {
    key: grammarWeaknessKey(topic), sourceTopic: topic, title: topic,
    problemArea: TOPIC_AREAS[topic] || 'sentence-structure',
    patternExplanationEnglish: explanation || `This correction concerns ${topic}. Practise the same structure in a new sentence.`,
    goldenRuleEnglish: explanation || 'Use the rule in the original correction to check your next answer.',
    recommendedDrillType: 'multiple-choice',
  };
}
function generalDiagnosis(input: MistakeDiagnosticInput, identical = false): DiagnosedWeakness {
  return {
    key: `general_${input.category || 'grammar'}_remediation`,
    title: identical ? 'Original error unavailable — review the saved example' : 'General review — topic not identified',
    problemArea: input.category === 'vocabulary' ? 'vocabulary-meaning-usage' : 'sentence-structure',
    patternExplanationEnglish: identical
      ? 'The saved answer and correction are identical, so this record cannot reliably identify the original mistake. It does not count as evidence of a specific weakness.'
      : 'The saved information does not identify a single grammar rule reliably. Review the original answer and explanation before choosing extra practice.',
    goldenRuleEnglish: 'Use the original correction as context; no specific grammar weakness has been inferred.',
    recommendedDrillType: 'multiple-choice',
  };
}

/** Diagnose the tested rule from explicit metadata, not incidental words in a sentence. */
export class WeaknessAnalysisService {
  private static instance: WeaknessAnalysisService;
  public static getInstance(): WeaknessAnalysisService {
    if (!WeaknessAnalysisService.instance) WeaknessAnalysisService.instance = new WeaknessAnalysisService();
    return WeaknessAnalysisService.instance;
  }

  public diagnoseMistake(input: MistakeDiagnosticInput): DiagnosedWeakness {
    if (!input.userMistake?.trim() || !input.correction?.trim()) return generalDiagnosis(input);
    if (sameSavedAnswer(input.userMistake, input.correction)) return generalDiagnosis(input, true);
    const topic = explicitTopic(input.sourceTopic, input.level) || explicitTopic(input.concept, input.level);
    if (topic) return topicDiagnosis(topic, input.explanationEnglish);

    // Descriptions of the tested rule may identify a topic; context alone never does.
    const evidence = `${input.concept} ${input.explanationEnglish}`.toLocaleLowerCase('de');
    const corrected = input.correction.toLocaleLowerCase('de');
    let inferredTopic: string | undefined;
    if (/passiv(?:e)? (?:with|mit) modal|modal passive|passive.*modal verb/.test(evidence)) inferredTopic = 'Passiv mit Modalverben';
    else if (/passivvarianten|passive alternatives/.test(evidence)) inferredTopic = 'Passivvarianten';
    else if (/\bpassiv(?:e)?\b/.test(evidence)) inferredTopic = 'Passiv';
    else if (/konjunktiv\s*ii\b|subjunctive\s*(?:ii|2)\b/.test(evidence) || (/polite request|höflich|unreal condition/.test(evidence) && /hätte|hättest|hätten|wäre|wären|würde|würden|könnte|könnten/.test(corrected))) inferredTopic = 'Konjunktiv II';
    else if (/konjunktiv\s*i\b|indirect speech/.test(evidence)) inferredTopic = 'Konjunktiv I';
    else if (/plusquamperfekt|past perfect/.test(evidence)) inferredTopic = 'Plusquamperfekt';
    else if (/präteritum|simple past tense/.test(evidence)) inferredTopic = 'Präteritum';
    else if (/\bperfekt\b|haben vs\.? sein|auxiliary (?:selection|choice)/.test(evidence)) inferredTopic = 'Perfekt';
    else if (/genitiv|genitive (?:case|ending)/.test(evidence)) inferredTopic = 'Genitiv';
    else if (/adjective (?:ending|declension)|adjektivdeklination|adjektivendung/.test(evidence)) inferredTopic = input.level === 'A2' ? 'Adjektivendungen' : 'Adjektivdeklination';
    else if (/separable verb|trennbare? verben?/.test(evidence)) inferredTopic = 'Trennbare Verben';
    else if (/two.way preposition|wechselpräposition/.test(evidence)) inferredTopic = 'Wechselpräpositionen';
    else if (/verb.second|\bv2\b|verb.*position (?:2|two)/.test(evidence)) inferredTopic = 'Verbposition';
    else if (/subordinate.*verb.*(?:end|final)|verb.final.*subordinate/.test(evidence)) inferredTopic = 'Nebensätze';
    if (inferredTopic) return topicDiagnosis(inferredTopic, input.explanationEnglish);

    // A preposition counts only when the changed answer actually concerns case.
    const caseForms = /^(?:der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines|mein|meine|meinen|meinem|meiner|meines|mir|mich|dir|dich|ihm|ihn)$/i;
    const mitPhraseChanged = /\bmit\s+\S+/i.test(input.userMistake) && /\bmit\s+\S+/i.test(input.correction)
      && input.userMistake.match(/\bmit\s+(\S+)/i)?.[1] !== input.correction.match(/\bmit\s+(\S+)/i)?.[1];
    const caseAnswerChanged = caseForms.test(input.userMistake.trim()) && caseForms.test(input.correction.trim());
    if (/dativ|dative/.test(evidence) && /\bmit\b/i.test(`${input.sourceContext || ''} ${input.userMistake} ${input.correction}`)
      && (mitPhraseChanged || caseAnswerChanged)) {
      return { key: 'preposition_dative_mit', title: 'Dative after mit', problemArea: 'prepositions', patternExplanationEnglish: input.explanationEnglish, goldenRuleEnglish: 'Mit takes the dative case.', recommendedDrillType: 'multiple-choice' };
    }
    if (/accusative vs\.? dative|akkusativ vs\.? dativ|direct (?:and|vs\.?) indirect object/.test(evidence)) {
      return { key: 'case_akkusativ_vs_dativ', title: 'Accusative and dative objects', problemArea: 'akkusativ-vs-dativ', patternExplanationEnglish: input.explanationEnglish, goldenRuleEnglish: 'Check the case required by the verb and the role of the object.', recommendedDrillType: 'multiple-choice' };
    }
    return generalDiagnosis(input);
  }

  public generateTargetedExerciseForWeakness(
    weaknessKey: string, level: CEFRLevel, mistakeId: string, options: RevisionDrillOptions = {},
  ): TargetedRevisionExercise {
    const previous = new Set(options.previous || []);
    const sourceTopic = options.sourceTopic || TOPICS.find(topic => grammarWeaknessKey(topic) === weaknessKey);
    if (sourceTopic && grammarWeaknessKey(sourceTopic) === weaknessKey && DAILY_TOPICS[level].includes(sourceTopic)) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const bank = buildDailyPractice({ level, topics: [sourceTopic], extra: true, count: 6,
          seed: `revision-${mistakeId}-${Date.now()}-${Math.random()}-${attempt}`, previous: [...previous] });
        const chosen = bank.questions.find(question => question.topic === sourceTopic && question.section === 'grammar'
          && question.format !== 'typed' && !previous.has(questionKey(question)) && !previous.has(question.prompt)
          && !previous.has(`Sentence:${question.example}`));
        if (chosen) return {
          id: `rev-bank-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, mistakeId,
          targetConcept: sourceTopic, sourceTopic, level, activityType: 'exercises',
          exerciseType: chosen.format === 'order' ? 'word-order' : 'multiple-choice', answerFormat: chosen.format === 'order' ? 'order' : 'choice',
          question: chosen.prompt, options: chosen.options, correctAnswer: chosen.answer,
          acceptedAnswers: chosen.acceptedAnswers, explanationEnglish: chosen.explanation,
          instructionEnglish: chosen.format === 'order' ? 'Tap the blocks in the correct order. Tap a selected block to remove it.' : 'Choose the answer that completes this new sentence.',
          hintEnglish: chosen.hint, ruleSummaryEnglish: chosen.explanation,
          weaknessKey, weaknessTitle: sourceTopic, weaknessProblemArea: TOPIC_AREAS[sourceTopic] || 'sentence-structure',
          source: 'practice-bank', masteryEligible: true, questionKey: questionKey(chosen),
        };
      }
      throw new Error('You have reviewed the available new sentences for this topic. Your earlier results are saved; choose another topic for now.');
    }

    // Keep original authored drills only for an exact supported weakness and level.
    const chosen = DRILL_BANK_BY_WEAKNESS[weaknessKey]?.find(drill => drill.level === level
      && !previous.has(drill.question) && !previous.has(`${drill.question} [answer: ${drill.correctAnswer}]`));
    if (!chosen) throw new Error('A verified new drill is not available for this saved correction at your level. You can review the original explanation or choose a known grammar topic for extra practice.');
    return {
      id: `rev-authored-${Date.now()}`, mistakeId, targetConcept: chosen.title, level, activityType: 'exercises',
      exerciseType: chosen.exerciseType, answerFormat: 'choice', question: chosen.question,
      instructionEnglish: chosen.instructionEnglish, options: chosen.options, correctAnswer: chosen.correctAnswer,
      explanationEnglish: chosen.explanationEnglish, hintEnglish: chosen.hintEnglish, ruleSummaryEnglish: chosen.ruleSummaryEnglish,
      weaknessKey, weaknessTitle: chosen.title, weaknessProblemArea: chosen.problemArea,
      source: 'practice-bank', masteryEligible: true, questionKey: `${chosen.question} [answer: ${chosen.correctAnswer}]`,
    };
  }
}
export const weaknessAnalysisService = WeaknessAnalysisService.getInstance();

interface DrillTemplate {
  level: CEFRLevel;
  problemArea: WeaknessProblemArea;
  title: string;
  exerciseType: 'multiple-choice' | 'fill-blank' | 'word-order';
  question: string;
  instructionEnglish: string;
  options: string[];
  correctAnswer: string;
  explanationEnglish: string;
  hintEnglish: string;
  ruleSummaryEnglish: string;
}

const DRILL_BANK_BY_WEAKNESS: Record<string, DrillTemplate[]> = {
  preposition_dative_mit: [
    {
      level: 'A1',
      problemArea: 'prepositions',
      title: 'Dative after certain prepositions, especially mit',
      exerciseType: 'multiple-choice',
      question: 'Er fährt jeden Morgen mit ______ Bus zur Schule.',
      instructionEnglish: 'Targeted drill for Dative with "mit": Select the correct article form.',
      options: ['dem', 'den', 'der', 'das'],
      correctAnswer: 'dem',
      explanationEnglish: '"Der Bus" is masculine. The preposition "mit" ALWAYS requires the Dative case: der -> dem.',
      hintEnglish: 'Remember: "mit" + masculine noun = mit dem.',
      ruleSummaryEnglish: 'Always use DATIV after "mit": der/das -> dem; die -> der.',
    },
    {
      level: 'A2',
      problemArea: 'prepositions',
      title: 'Dative after certain prepositions, especially mit',
      exerciseType: 'multiple-choice',
      question: 'Wir haben gestern lange mit ______ netten Lehrerin gesprochen.',
      instructionEnglish: 'Targeted drill for Dative with "mit": Select the correct feminine article.',
      options: ['der', 'die', 'den', 'dem'],
      correctAnswer: 'der',
      explanationEnglish: '"Die Lehrerin" is feminine. After the dative preposition "mit", feminine "die" shifts to "der".',
      hintEnglish: 'Feminine dative article is "der".',
      ruleSummaryEnglish: 'Feminine nouns in Dative take "der": mit der Lehrerin.',
    },
    {
      level: 'B1',
      problemArea: 'prepositions',
      title: 'Dative after certain prepositions, especially mit',
      exerciseType: 'multiple-choice',
      question: 'Der Manager verhandelt heute mit ______ internationalen Partnern.',
      instructionEnglish: 'Targeted drill for plural Dative with "mit": Select the correct article.',
      options: ['den', 'die', 'der', 'dem'],
      correctAnswer: 'den',
      explanationEnglish: 'Plural nouns in the Dative case always take the article "den" (and add an "-n" to the noun when possible).',
      hintEnglish: 'Plural dative article is "den".',
      ruleSummaryEnglish: 'Plural Dativ after "mit" takes "den": mit den Partnern.',
    },
  ],

  case_akkusativ_vs_dativ: [
    {
      level: 'A1',
      problemArea: 'akkusativ-vs-dativ',
      title: 'Akkusativ vs. Dativ: Direct vs. Indirect Objects',
      exerciseType: 'multiple-choice',
      question: 'Ich kaufe heute ______ neuen Tisch (m.) für mein Zimmer.',
      instructionEnglish: 'Case distinction: Choose the direct object (Akkusativ) form.',
      options: ['einen', 'einem', 'einer', 'eines'],
      correctAnswer: 'einen',
      explanationEnglish: '"Kaufen" takes a direct object in the Accusative case (Akkusativ). Masculine "ein" becomes "einen".',
      hintEnglish: 'Masculine direct object = einen.',
      ruleSummaryEnglish: 'Direct object (Akkusativ) masculine receives "-en": einen Tisch.',
    },
    {
      level: 'A2',
      problemArea: 'akkusativ-vs-dativ',
      title: 'Akkusativ vs. Dativ: Special Dative Verbs',
      exerciseType: 'multiple-choice',
      question: 'Kannst du ______ bitte helfen? Ich verstehe die Übung nicht.',
      instructionEnglish: 'Case distinction: "helfen" is a dative-governing verb.',
      options: ['mir', 'mich', 'ich', 'mein'],
      correctAnswer: 'mir',
      explanationEnglish: 'The verb "helfen" strictly governs the Dative case. The dative pronoun for "ich" is "mir" (NOT "mich").',
      hintEnglish: 'helfen + DATIV (mir, dir, ihm, ihr, uns, euch, ihnen).',
      ruleSummaryEnglish: '"Helfen" always takes Dativ: Hilf mir!',
    },
  ],

  verb_position_v2_main_clause: [
    {
      level: 'A1',
      problemArea: 'verb-position',
      title: 'Verb position: The V2 (Verb-Second) rule in main clauses',
      exerciseType: 'word-order',
      question: 'Welcher Satz hat die richtige Verbposition?',
      instructionEnglish: 'Verb position drill: Identify the sentence adhering to the V2 rule after a time adverbial.',
      options: [
        'Heute koche ich eine leckere Suppe.',
        'Heute ich koche eine leckere Suppe.',
        'Heute eine Suppe ich koche.',
      ],
      correctAnswer: 'Heute koche ich eine leckere Suppe.',
      explanationEnglish: 'When the sentence opens with an adverbial ("Heute"), the conjugated verb MUST occupy position 2, followed by the subject ("ich").',
      hintEnglish: 'Position 1: Heute; Position 2: koche; Position 3: ich.',
      ruleSummaryEnglish: 'Main clauses require the verb in Position 2: Inversion occurs if position 1 is not the subject.',
    },
  ],

  word_order_subordinate_verb_final: [
    {
      level: 'A2',
      problemArea: 'word-order',
      title: 'Word order: Verb-final position in subordinate clauses (weil, dass, wenn)',
      exerciseType: 'multiple-choice',
      question: 'Er kommt heute nicht ins Büro, weil er krank ______.',
      instructionEnglish: 'Subordinate clause drill: Where does the conjugated verb belong with "weil"?',
      options: ['ist', 'hat', 'wird', 'sein'],
      correctAnswer: 'ist',
      explanationEnglish: '"Weil" is a subordinating conjunction that forces the conjugated verb ("ist") to the absolute end of the subordinate clause.',
      hintEnglish: 'Conjugated verb sits at the very end after "weil".',
      ruleSummaryEnglish: 'Subordinating conjunctions send the conjugated verb to the end of the clause.',
    },
  ],

  separable_verbs_prefix_position: [
    {
      level: 'A2',
      problemArea: 'separable-verbs',
      title: 'Separable Verbs: Prefix detachment and clause-final placement',
      exerciseType: 'multiple-choice',
      question: 'Der Zug fährt pünktlich um acht Uhr ______.',
      instructionEnglish: 'Separable verb drill for "abfahren": Select the correct prefix position.',
      options: ['ab', 'an', 'auf', 'aus'],
      correctAnswer: 'ab',
      explanationEnglish: 'The separable verb is "abfahren". In the present tense, "fährt" takes position 2 and the prefix "ab" moves to the absolute end.',
      hintEnglish: 'The prefix for "abfahren" is "ab".',
      ruleSummaryEnglish: 'Separable verb prefixes uncouple and stand at the end of the clause.',
    },
  ],

  article_selection_gender_assignment: [
    {
      level: 'A1',
      problemArea: 'article-selection',
      title: 'Article selection: German grammatical gender (der / die / das)',
      exerciseType: 'multiple-choice',
      question: '______ Wohnung im zweiten Stock ist sehr hell und ruhig.',
      instructionEnglish: 'Article selection drill: Choose the correct definite article for "Wohnung".',
      options: ['Die', 'Der', 'Das', 'Den'],
      correctAnswer: 'Die',
      explanationEnglish: 'Nouns ending in "-ung" are always feminine in German: "die Wohnung".',
      hintEnglish: '-ung nouns are always feminine (die).',
      ruleSummaryEnglish: 'Nouns with suffixes -ung, -heit, -keit, -schaft, -tät are always feminine (die).',
    },
  ],

  adjective_endings_declension: [
    {
      level: 'B1',
      problemArea: 'adjective-endings',
      title: 'Adjective endings: Declension after definite and indefinite articles',
      exerciseType: 'multiple-choice',
      question: 'Ich trinke morgens gerne einen heiß______ Kaffee.',
      instructionEnglish: 'Adjective declension: Select the correct ending for masculine accusative after "einen".',
      options: ['-en', '-er', '-es', '-e'],
      correctAnswer: '-en',
      explanationEnglish: 'Masculine nouns in the Accusative case (einen Kaffee) require the adjective ending "-en": "einen heißen Kaffee".',
      hintEnglish: 'Masculine accusative takes "-en".',
      ruleSummaryEnglish: 'Adjectives preceding masculine accusative nouns take "-en".',
    },
  ],

  tenses_perfekt_auxiliary_selection: [
    {
      level: 'A2',
      problemArea: 'tenses',
      title: 'Tenses: Perfekt auxiliary verb selection (haben vs. sein)',
      exerciseType: 'multiple-choice',
      question: 'Wir ______ am Wochenende nach München gefahren.',
      instructionEnglish: 'Tense drill: Select the correct auxiliary verb (haben vs. sein) for "fahren".',
      options: ['sind', 'haben', 'werden', 'waren'],
      correctAnswer: 'sind',
      explanationEnglish: '"Fahren" describes motion and a change of location, which requires the auxiliary "sein": "Wir sind gefahren".',
      hintEnglish: 'Motion verb = sein.',
      ruleSummaryEnglish: 'Verbs of motion and state change take "sein" in the Perfekt.',
    },
  ],
};

const DEFAULT_DRILLS: DrillTemplate[] = [
  {
    level: 'A2',
    problemArea: 'sentence-structure',
    title: 'Sentence structure and word placement',
    exerciseType: 'multiple-choice',
    question: 'Wähle den grammatikalisch korrekten deutschen Satz:',
    instructionEnglish: 'Choose the sentence with correct German syntax and case agreement.',
    options: [
      'Ich habe gestern mit meiner Familie telefoniert.',
      'Ich habe gestern mit meine Familie telefoniert.',
      'Gestern ich habe mit meiner Familie telefoniert.',
    ],
    correctAnswer: 'Ich habe gestern mit meiner Familie telefoniert.',
    explanationEnglish: '"Mit" requires the dative case (meiner Familie), and the auxiliary "habe" sits in position 2 with participle at the end.',
    hintEnglish: 'Check Dativ after "mit" and verb positions.',
    ruleSummaryEnglish: 'Preposition case agreement + V2 order.',
  },
];
