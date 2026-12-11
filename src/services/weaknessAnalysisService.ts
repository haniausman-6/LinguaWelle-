import {
  CEFRLevel,
  MistakeCategory,
  WeaknessProblemArea,
  TargetedRevisionExercise,
  LearningActivitySource,
} from '../types.ts';

export interface DiagnosedWeakness {
  key: string;
  problemArea: WeaknessProblemArea;
  title: string;
  patternExplanationEnglish: string;
  goldenRuleEnglish: string;
  recommendedDrillType: 'multiple-choice' | 'fill-blank' | 'word-order';
}

export interface MistakeDiagnosticInput {
  concept: string;
  userMistake: string;
  correction: string;
  explanationEnglish: string;
  level: CEFRLevel;
  sourceContext?: string;
  category?: MistakeCategory;
}

/**
 * Intelligent diagnostic engine that identifies the underlying learning weakness
 * behind user mistakes across all German competencies.
 */
export class WeaknessAnalysisService {
  private static instance: WeaknessAnalysisService;

  public static getInstance(): WeaknessAnalysisService {
    if (!WeaknessAnalysisService.instance) {
      WeaknessAnalysisService.instance = new WeaknessAnalysisService();
    }
    return WeaknessAnalysisService.instance;
  }

  /**
   * Analyzes an individual mistake and maps it to a canonical underlying weakness.
   */
  public diagnoseMistake(input: MistakeDiagnosticInput): DiagnosedWeakness {
    const combinedText = `
      ${input.concept}
      ${input.userMistake}
      ${input.correction}
      ${input.explanationEnglish}
      ${input.sourceContext || ''}
      ${input.category || ''}
    `.toLowerCase();

    // 1. SPECIFIC HIGHEST-FREQUENCY PATTERN: Dative after "mit"
    // e.g. "mit der Hund" -> "mit dem Hund", "mit meine Schwester" -> "mit meiner Schwester"
    const hasMit = /\bmit\b/i.test(input.userMistake) || /\bmit\b/i.test(input.correction) || /\bmit\b/i.test(input.concept);
    const mentionsDativeOrPreposition = combinedText.includes('dativ') || combinedText.includes('dative') || combinedText.includes('preposition') || combinedText.includes('präposition');
    const mentionsCaseOrArticle = combinedText.includes('case') || combinedText.includes('dem') || combinedText.includes('der') || combinedText.includes('meinem') || combinedText.includes('meiner') || combinedText.includes('einem') || combinedText.includes('einer');

    if (hasMit && (mentionsDativeOrPreposition || mentionsCaseOrArticle || combinedText.includes('mit'))) {
      return {
        key: 'preposition_dative_mit',
        problemArea: 'prepositions',
        title: 'Dative after certain prepositions, especially mit',
        patternExplanationEnglish:
          'In German, the preposition "mit" (with) strictly requires the Dative case (Dativ) for any following article, pronoun, or noun. Learners frequently default to the Nominative or Accusative case (e.g., using "der" or "den" instead of "dem", or "die" instead of "der").',
        goldenRuleEnglish:
          'Golden Rule: "mit" ALWAYS takes Dative: der/das -> dem; die (fem.) -> der; die (plural) -> den (+ n).',
        recommendedDrillType: 'multiple-choice',
      };
    }

    // 2. OTHER DATIVE PREPOSITIONS (aus, bei, nach, seit, von, zu, gegenüber)
    if (
      /\b(bei|nach|seit|von|zu|aus)\b/i.test(input.userMistake) ||
      /\b(bei|nach|seit|von|zu|aus)\b/i.test(input.correction) ||
      combinedText.includes('dative preposition') ||
      combinedText.includes('dativpräposition')
    ) {
      if (combinedText.includes('preposition') || combinedText.includes('case') || combinedText.includes('dativ') || combinedText.includes('dative')) {
        return {
          key: 'prepositions_dative_fixed',
          problemArea: 'prepositions',
          title: 'Fixed Dative prepositions (aus, bei, nach, seit, von, zu)',
          patternExplanationEnglish:
            'A fixed group of German prepositions (aus, bei, mit, nach, seit, von, zu) invariably demand the Dative case regardless of movement, location, or intention. Misidentifying the governing case leads to incorrect article declensions.',
          goldenRuleEnglish:
            'Mnemonic: "Aus, bei, mit, nach, seit, von, zu — always take the Dative crew!"',
          recommendedDrillType: 'multiple-choice',
        };
      }
    }

    // 3. ACCUSATIVE PREPOSITIONS (durch, für, gegen, ohne, um)
    if (
      /\b(für|ohne|durch|um|gegen)\b/i.test(input.userMistake) ||
      /\b(für|ohne|durch|um|gegen)\b/i.test(input.correction) ||
      combinedText.includes('accusative preposition') ||
      combinedText.includes('akkusativpräposition')
    ) {
      if (combinedText.includes('preposition') || combinedText.includes('akkusativ') || combinedText.includes('accusative') || combinedText.includes('case')) {
        return {
          key: 'prepositions_accusative_fixed',
          problemArea: 'prepositions',
          title: 'Accusative prepositions (durch, für, gegen, ohne, um)',
          patternExplanationEnglish:
            'Prepositions like "für", "ohne", "durch", "um", and "gegen" strictly govern the Accusative case (Akkusativ). Learners often mistakenly apply Dative endings or omit the masculine accusative marker "-en" (den/einen).',
          goldenRuleEnglish:
            'Golden Rule: "DOGFU" (durch, ohne, gegen, für, um) always triggers the Accusative (e.g., für den Mann, ohne einen Cent).',
          recommendedDrillType: 'multiple-choice',
        };
      }
    }

    // 4. TWO-WAY PREPOSITIONS (Wechselpräpositionen: in, an, auf, neben, hinter, über, unter, vor, zwischen)
    if (
      combinedText.includes('two-way') ||
      combinedText.includes('wechselpräposition') ||
      combinedText.includes('wo vs wohin') ||
      combinedText.includes('location vs motion') ||
      combinedText.includes('direction') ||
      (/\b(in|an|auf|neben|hinter|über|unter|vor|zwischen)\b/i.test(combinedText) && (combinedText.includes('dativ') || combinedText.includes('akkusativ')))
    ) {
      return {
        key: 'prepositions_two_way_cases',
        problemArea: 'akkusativ-vs-dativ',
        title: 'Two-Way Prepositions: Akkusativ (Destination) vs. Dativ (Location)',
        patternExplanationEnglish:
          'Two-way prepositions (in, an, auf, neben, hinter, über, unter, vor, zwischen) take Akkusativ when there is a change of location or destination ("Wohin? / Where to?"), and Dativ when indicating stationary location ("Wo? / Where?").',
        goldenRuleEnglish:
          'Ask: "Wohin?" (Movement to destination) = Akkusativ (in den Park); "Wo?" (Stationary location) = Dativ (im Park).',
        recommendedDrillType: 'multiple-choice',
      };
    }

    // 5. AKKUSATIV VS. DATIV (General Case Distinction & Verb Governing)
    if (
      combinedText.includes('akkusativ vs. dativ') ||
      combinedText.includes('accusative vs dative') ||
      combinedText.includes('dative verb') ||
      combinedText.includes('direct object') ||
      combinedText.includes('indirect object') ||
      combinedText.includes('wem vs wen') ||
      /\b(helfen|danken|gefallen|gehören|schmecken|passen|antworten)\b/i.test(combinedText)
    ) {
      return {
        key: 'case_akkusativ_vs_dativ',
        problemArea: 'akkusativ-vs-dativ',
        title: 'Akkusativ vs. Dativ: Direct vs. Indirect Objects & Special Dative Verbs',
        patternExplanationEnglish:
          'Accusative marks the direct recipient of an action ("Wen/Was?"), while Dative marks the indirect recipient ("Wem?"). Furthermore, core German verbs like "helfen", "danken", and "gefallen" unexpectedly require a Dative object.',
        goldenRuleEnglish:
          'Direct target = Akkusativ ("Ich sehe den Hund"); Beneficiary or Dative verb = Dativ ("Ich helfe dem Hund").',
        recommendedDrillType: 'multiple-choice',
      };
    }

    // 6. SEPARABLE VERBS (Trennbare Verben)
    if (
      combinedText.includes('separable') ||
      combinedText.includes('trennbar') ||
      combinedText.includes('prefix') ||
      combinedText.includes('präfix') ||
      /\b(aufstehen|einkaufen|mitkommen|fernsehen|anrufen|einladen|aussteigen|abholen)\b/i.test(combinedText)
    ) {
      return {
        key: 'separable_verbs_prefix_position',
        problemArea: 'separable-verbs',
        title: 'Separable Verbs: Prefix detachment and clause-final placement',
        patternExplanationEnglish:
          'In simple main clauses (present/past tense), separable prefixes (ab-, an-, auf-, aus-, ein-, mit-, vor-, zu-) detach from the root verb and relocate to the absolute final position of the clause.',
        goldenRuleEnglish:
          'Root verb takes Position 2; prefix jumps to the very end ("Ich stehe jeden Morgen früh auf").',
        recommendedDrillType: 'word-order',
      };
    }

    // 7. VERB POSITION: SUBORDINATE CLAUSE (Nebensatz: weil, dass, wenn, ob, obwohl)
    if (
      combinedText.includes('subordinate') ||
      combinedText.includes('nebensatz') ||
      combinedText.includes('verb at end') ||
      combinedText.includes('verb-at-the-end') ||
      combinedText.includes('verb-final') ||
      /\b(weil|dass|daß|wenn|ob|obwohl|als|bevor|während)\b/i.test(combinedText)
    ) {
      return {
        key: 'word_order_subordinate_verb_final',
        problemArea: 'word-order',
        title: 'Word order: Verb-final position in subordinate clauses (weil, dass, wenn)',
        patternExplanationEnglish:
          'Subordinating conjunctions (such as "weil", "dass", "wenn", "ob", "obwohl") introduce a Nebensatz where the conjugated verb MUST be placed at the very end of the clause, unlike the English subject-verb order.',
        goldenRuleEnglish:
          'Conjunction kicks the conjugated verb to the end: "... weil ich heute keine Zeit habe" (NOT "... weil ich habe keine Zeit").',
        recommendedDrillType: 'word-order',
      };
    }

    // 8. VERB POSITION: V2 IN MAIN CLAUSES (Inversion after adverbs/time)
    if (
      combinedText.includes('v2') ||
      combinedText.includes('verb-second') ||
      combinedText.includes('verb second') ||
      combinedText.includes('inversion') ||
      combinedText.includes('verb position') ||
      combinedText.includes('verbstellung') ||
      combinedText.includes('word order')
    ) {
      return {
        key: 'verb_position_v2_main_clause',
        problemArea: 'verb-position',
        title: 'Verb position: The V2 (Verb-Second) rule in main clauses',
        patternExplanationEnglish:
          'In standard German declarative main clauses, the conjugated verb ALWAYS occupies position 2. When an element other than the subject (such as a time adverb or place phrase) starts the sentence, the subject flips behind the verb.',
        goldenRuleEnglish:
          'Position 1: First element (e.g. "Heute"); Position 2: Conjugated verb ("gehe"); Position 3: Subject ("ich").',
        recommendedDrillType: 'word-order',
      };
    }

    // 9. VERB CONJUGATION: IRREGULAR STEM VOWEL CHANGES & MODALS
    if (
      combinedText.includes('stem vowel') ||
      combinedText.includes('vokalwechsel') ||
      combinedText.includes('irregular verb') ||
      combinedText.includes('unregelmäßig') ||
      combinedText.includes('conjugat') ||
      combinedText.includes('konjugation') ||
      combinedText.includes('modal')
    ) {
      return {
        key: 'verb_conjugation_stem_changes',
        problemArea: 'verb-conjugation',
        title: 'Verb conjugation: Stem vowel changes (e -> i/ie, a -> ä) in 2nd/3rd person',
        patternExplanationEnglish:
          'Many common German strong verbs modify their root stem vowel specifically for "du" and "er/sie/es" (e.g., geben -> du gibst/er gibt, fahren -> du fährst/er fährt, sehen -> du siehst/er sieht).',
        goldenRuleEnglish:
          'Watch 2nd & 3rd person singular: e becomes i/ie (sprechen -> spricht), a becomes ä (schlafen -> schläft).',
        recommendedDrillType: 'fill-blank',
      };
    }

    // 10. ADJECTIVE ENDINGS (Adjektivdeklination)
    if (
      combinedText.includes('adjective') ||
      combinedText.includes('adjektiv') ||
      combinedText.includes('declension') ||
      combinedText.includes('ending') ||
      combinedText.includes('endung')
    ) {
      return {
        key: 'adjective_endings_declension',
        problemArea: 'adjective-endings',
        title: 'Adjective endings: Declension after definite and indefinite articles',
        patternExplanationEnglish:
          'German adjective endings shift based on gender, grammatical case, and whether they follow a definite article ("der/die/das" = weak ending) or an indefinite article ("ein/eine/ein" = mixed ending).',
        goldenRuleEnglish:
          'Definite article nominative takes "-e"; Dative, Genitive, and plural always take "-en" (mit dem neuen Auto).',
        recommendedDrillType: 'multiple-choice',
      };
    }

    // 11. TENSES: PERFEKT AUXILIARY (haben vs. sein) & PARTICIPLES
    if (
      combinedText.includes('perfekt') ||
      combinedText.includes('haben vs sein') ||
      combinedText.includes('haben vs. sein') ||
      combinedText.includes('past participle') ||
      combinedText.includes('partizip ii') ||
      combinedText.includes('tense') ||
      combinedText.includes('präteritum')
    ) {
      return {
        key: 'tenses_perfekt_auxiliary_selection',
        problemArea: 'tenses',
        title: 'Tenses: Perfekt auxiliary verb selection (haben vs. sein)',
        patternExplanationEnglish:
          'In the conversational past tense (Perfekt), verbs indicating a change of location (gehen, fahren, fliegen) or change of physical state (aufwachen, einschlafen) take "sein", as do "bleiben" and "sein". Transitive verbs take "haben".',
        goldenRuleEnglish:
          'Motion/state change verbs = SEIN ("Ich bin gefahren"); all other standard action verbs = HABEN ("Ich habe gegessen").',
        recommendedDrillType: 'multiple-choice',
      };
    }

    // 12. ARTICLE SELECTION & NOUN GENDER
    if (
      combinedText.includes('article') ||
      combinedText.includes('artikel') ||
      combinedText.includes('gender') ||
      combinedText.includes('genus') ||
      combinedText.includes('der/die/das') ||
      combinedText.includes('der, die, das') ||
      input.category === 'article'
    ) {
      return {
        key: 'article_selection_gender_assignment',
        problemArea: 'article-selection',
        title: 'Article selection: German grammatical gender (der / die / das)',
        patternExplanationEnglish:
          'German nouns possess inherent grammatical gender (masculine "der", feminine "die", neuter "das") that do not correlate to biological gender. Suffix rules (e.g. -ung, -heit, -keit are feminine; -chen, -lein, -ment are neuter) provide helpful guideposts.',
        goldenRuleEnglish:
          'Always memorize German nouns together with their definite article and plural form as a single unit.',
        recommendedDrillType: 'multiple-choice',
      };
    }

    // 13. SENTENCE STRUCTURE & ADVERBIAL ORDER (TeKaMoLo & Negation)
    if (
      combinedText.includes('tekamolo') ||
      combinedText.includes('adverb') ||
      combinedText.includes('sentence structure') ||
      combinedText.includes('satzbau') ||
      combinedText.includes('nicht') ||
      combinedText.includes('negation')
    ) {
      return {
        key: 'sentence_structure_tekamolo_negation',
        problemArea: 'sentence-structure',
        title: 'Sentence structure: TeKaMoLo adverb order and "nicht" placement',
        patternExplanationEnglish:
          'When multiple adverbial phrases modify a clause, German adheres to TeKaMoLo order: Temporal (when) -> Kausal (why) -> Modal (how) -> Lokal (where). Furthermore, "nicht" sits before the specific word it negates, or at the end for whole clauses.',
        goldenRuleEnglish:
          'Te-Ka-Mo-Lo order: When? (heute) -> Why? (wegen des Regens) -> How? (mit dem Bus) -> Where? (zur Schule).',
        recommendedDrillType: 'word-order',
      };
    }

    // 14. VOCABULARY MEANING / USAGE / COLLOCATIONS
    if (
      combinedText.includes('vocabulary') ||
      combinedText.includes('wortschatz') ||
      combinedText.includes('meaning') ||
      combinedText.includes('collocation') ||
      combinedText.includes('false friend') ||
      combinedText.includes('word choice') ||
      input.category === 'vocabulary'
    ) {
      return {
        key: 'vocab_meaning_collocation_usage',
        problemArea: 'vocabulary-meaning-usage',
        title: 'Vocabulary meaning and contextual collocations',
        patternExplanationEnglish:
          'German vocabulary frequently employs nuanced distinction pairs (such as "wissen" for factual knowledge vs. "kennen" for personal acquaintance, or "bekommen" to receive vs. false-friend "become").',
        goldenRuleEnglish:
          'Learn verbs with their natural prepositions and collocations rather than isolated English word-for-word translations.',
        recommendedDrillType: 'multiple-choice',
      };
    }

    // Default fallback based on category
    return {
      key: `general_${input.category || 'grammar'}_remediation`,
      problemArea: (input.category as WeaknessProblemArea) || 'grammar' as any || 'sentence-structure',
      title: input.concept || 'Grammar and sentence mechanics',
      patternExplanationEnglish:
        input.explanationEnglish ||
        'German grammatical rules require precision with noun cases, verb agreements, and structural clause positions.',
      goldenRuleEnglish: 'Review this concept carefully to build fluent conversational precision.',
      recommendedDrillType: 'multiple-choice',
    };
  }

  /**
   * Generates a completely new, targeted drill tailored specifically to the diagnosed underlying weakness.
   * NEVER repeats the exact original sentence the learner got wrong.
   */
  public generateTargetedExerciseForWeakness(
    weaknessKey: string,
    level: CEFRLevel,
    fallbackMistakeId: string
  ): TargetedRevisionExercise {
    const drills = DRILL_BANK_BY_WEAKNESS[weaknessKey] || DEFAULT_DRILLS;
    const levelDrills = drills.filter((d) => d.level === level);
    const chosen = (levelDrills.length > 0 ? levelDrills : drills)[
      Math.floor(Math.random() * (levelDrills.length > 0 ? levelDrills.length : drills.length))
    ];

    return {
      id: `rev-weakness-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      mistakeId: fallbackMistakeId,
      targetConcept: chosen.title,
      level,
      activityType: 'exercises',
      exerciseType: chosen.exerciseType,
      question: chosen.question,
      instructionEnglish: chosen.instructionEnglish,
      options: chosen.options,
      correctAnswer: chosen.correctAnswer,
      explanationEnglish: chosen.explanationEnglish,
      hintEnglish: chosen.hintEnglish,
      ruleSummaryEnglish: chosen.ruleSummaryEnglish,
      weaknessKey,
      weaknessTitle: chosen.title,
      weaknessProblemArea: chosen.problemArea,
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
