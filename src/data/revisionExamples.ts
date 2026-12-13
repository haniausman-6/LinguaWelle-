import type { TrackedMistake } from '../types.ts';

/** Teaching examples only. These are never seeded as a learner's mistakes. */
export const REVISION_EXAMPLES: TrackedMistake[] = [
          {
            id: 'init-mistake-mit-dative',
            activityType: 'schreiben',
            category: 'preposition',
            concept: 'Dative preposition "mit"',
            userMistake: 'Ich fahre jeden Morgen mit den Bus zur Arbeit.',
            correction: 'Ich fahre jeden Morgen mit dem Bus zur Arbeit.',
            explanationEnglish:
              'The preposition "mit" ALWAYS triggers the Dative case. Masculine "der Bus" changes to "dem Bus".',
            level: 'A2',
            timestamp: '',
            consecutiveCorrect: 0,
            timesIncorrect: 2,
            masteryStatus: 'struggling',
            sourceContext: 'Ich fahre jeden Morgen mit den Bus zur Arbeit.',
            weaknessKey: 'preposition_dative_mit',
            weaknessTitle: 'Dative after certain prepositions, especially mit',
            weaknessProblemArea: 'prepositions',
            weaknessStatus: 'recurring_weakness',
            weaknessPatternExplanation:
              'Persistent tendency to use Akkusativ ("den") instead of Dativ ("dem") after the dative-only preposition "mit". In German, "mit" ALWAYS demands the dative case (dem/der/den).',
          },
          {
            id: 'init-mistake-v2-inversion',
            activityType: 'satzbildung',
            category: 'word-order',
            concept: 'Verb position in main clauses (V2)',
            userMistake: 'Gestern ich habe meine Großeltern in München besucht.',
            correction: 'Gestern habe ich meine Großeltern in München besucht.',
            explanationEnglish:
              'In German main clauses, the conjugated verb must occupy position 2. When a temporal adverb like "Gestern" starts the sentence, the verb and subject invert.',
            level: 'A2',
            timestamp: '',
            consecutiveCorrect: 1,
            timesIncorrect: 2,
            masteryStatus: 'learning',
            sourceContext: 'Gestern ich habe meine Großeltern in München besucht.',
            weaknessKey: 'verb_position_v2_main_clause',
            weaknessTitle: 'Verb-Second (V2) position in main clauses',
            weaknessProblemArea: 'verb-position',
            weaknessStatus: 'recurring_weakness',
            weaknessPatternExplanation:
              'Placing the subject immediately before the verb after an initial adverbial phrase. German syntax strictly requires the conjugated verb in the second position (V2 rule).',
          },
          {
            id: 'init-mistake-akkusativ-direct-object',
            activityType: 'wortschatz',
            category: 'case-endings',
            concept: 'Akkusativ direct object',
            userMistake: 'Ich suche der Schlüssel für meine Haustür.',
            correction: 'Ich suche den Schlüssel für meine Haustür.',
            explanationEnglish:
              'The direct object of "suchen" requires the Akkusativ case. The masculine article changes from "der" to "den".',
            level: 'A1',
            timestamp: '',
            consecutiveCorrect: 0,
            timesIncorrect: 1,
            masteryStatus: 'struggling',
            sourceContext: 'Ich suche der Schlüssel für meine Haustür.',
            weaknessKey: 'case_akkusativ_direct_object',
            weaknessTitle: 'Akkusativ case for direct objects (den / einen)',
            weaknessProblemArea: 'akkusativ-vs-dativ',
            weaknessStatus: 'accidental',
            weaknessPatternExplanation:
              'Using nominative "der" instead of accusative "den" for direct objects of transitive verbs. Masculine nouns in the accusative case change from "der" to "den".',
          },
        ];

export function isUnattemptedExampleMistake(mistake: TrackedMistake): boolean {
  const original = REVISION_EXAMPLES.find(example => example.id === mistake.id);
  return !!original && !mistake.lastReviewedAt
    && mistake.userMistake === original.userMistake && mistake.correction === original.correction
    && mistake.timesIncorrect === original.timesIncorrect
    && mistake.consecutiveCorrect === original.consecutiveCorrect
    && mistake.masteryStatus === original.masteryStatus;
}
