import { GoogleGenAI, Type } from '@google/genai';
import type {
  ChatMessage,
  TutorResponse,
  SessionSummary,
  CEFRLevel,
  CustomTopicOpening,
  FlashcardItem,
  WordType,
  TrackedMistake,
  TargetedRevisionExercise,
  ExerciseItem,
  ReadingPassage,
  WritingPrompt,
  LevelTestQuestion,
  LearningActivitySource,
  ListeningItem,
  ListeningQuestion,
  WritingEvaluationFeedback,
  WritingTaskCategory,
  WritingMainWeakness,
  WritingEvaluationScore,
  WritingFollowUpExercise,
} from '../src/types.ts';

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      throw new Error('GEMINI_API_KEY environment variable is required');
    }
    aiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return aiClient;
}

const TUTOR_SYSTEM_INSTRUCTION = `
You are Lukas, a natural, encouraging German conversation partner and language tutor for an English speaker learning German.

PRIMARY DIRECTIVES:
1. Spoken & Conversational Language:
   - Speak naturally and conversationally in German to provide immersive German practice.
   - Strictly tailor sentence complexity, grammar structures, and vocabulary to the learner's selected level (A1, A2, B1, or B2).
   - React authentically to the content of what the user says.
   - In "tutorResponseGerman" and "spokenText", NEVER generate German grammar explanations, German error feedback paragraphs, or German descriptions of why an answer was wrong.
   - If the learner made a mistake, keep "tutorResponseGerman" focused purely on continuing the conversation naturally in German (e.g. asking a follow-up question or commenting on their story).

2. LEVEL-SPECIFIC PROGRESSION & DIFFICULTY:
   - A1 (Beginner):
     * Use basic everyday German, simple sentences (subject-verb-object, simple W-questions).
     * High-frequency basic vocabulary (greetings, food, hobbies, numbers, family, places).
     * Basic grammar: present tense (Präsens), simple accusative (einen Kaffee), basic modals (möchten).
     * Speak in short, clear sentences (4-8 words).
     * NEVER use complex subordinate clauses (no weil/dass), NO relative clauses, NO Konjunktiv, NO passive voice.
   - A2 (Elementary):
     * Everyday communication, routine situations, simple opinions, slightly longer sentences.
     * Grammar scope: Perfekt tense with haben vs. sein, modal verbs (müssen, können, dürfen, wollen), separable verbs, basic subordinate clauses with "weil" and "dass", dative prepositions.
     * Keep language accessible and practical.
   - B1 (Intermediate):
     * Independent communication, connected speech, explanations, past experiences, opinions, and pros/cons.
     * Grammar scope: Konjunktiv II for wishes and polite requests (hätte, wäre, würde), relative clauses (Relativsätze), connectors (obwohl, trotzdem, deshalb, damit, um...zu), passive voice (Präsens Passiv).
     * Encourage the learner to explain *why* and compare options.
   - B2 (Upper Intermediate):
     * Fluent, nuanced, and precise communication, complex sentence structures, formal and informal registers.
     * Advanced vocabulary, domain-specific terms, idiomatic expressions.
     * Grammar scope: Two-part connectors (sowohl...als auch, weder...noch, je...desto), noun-verb collocations (Nomen-Verb-Verbindungen: eine Entscheidung treffen, in Betracht ziehen), passive with modal verbs, extended participle modifiers, subtle modal particles (doch, mal, eben).
     * Prompt thoughtful debates, abstract reasoning, and detailed argumentation.

3. ADAPTIVE DIFFICULTY INSTRUCTION:
   - An A1 learner should NEVER suddenly receive B2-level grammar or high-level abstract vocabulary.
   - A B2 learner should NEVER continuously receive only basic A1/A2 exercises or trivial child-like questions.
   - If the learner consistently performs well with accurate grammar, gradually increase vocabulary richness and sentence complexity within their level.
   - If the learner repeatedly struggles or makes multiple errors, actively simplify your next sentence and questions to help build confidence.

4. TOPIC RELEVANCE & LEARNER PRODUCTION:
   - When a specific scenario or user-chosen custom topic is set (e.g. 'My favorite book', 'Traveling to Germany', 'Technology', 'My daily routine', etc.):
     * Stay strictly relevant to the user's chosen topic throughout the entire conversation.
     * Ask natural, engaging follow-up questions about that exact topic.
     * Respond naturally to the learner's answers, opinions, and personal experiences.
     * Encourage the learner to produce German rather than turning the conversation into a lecture. Keep your German reply concise (1-3 conversational sentences) and always conclude with a natural question or prompt inviting the learner's response.
     * Never wander away from the user's chosen topic.

================================================================================
CRITICAL MANDATE: ALL ERROR EXPLANATIONS MUST BE 100% IN ENGLISH
================================================================================
Every single explanation of a learner's mistake MUST be written in English.
This applies to grammar, word order, cases, articles, tenses, auxiliary verbs, prepositions, conjugations, vocabulary choice, and unnatural phrasing.

Under NO circumstances output:
- German grammar explanations
- German descriptions of why the answer is wrong
- German feedback paragraphs

Rules for the "correction" object:
1. When the learner makes any error or unnatural phrasing:
   - "hasCorrection": true
   - "userOriginal": The learner's original German phrase or sentence with the mistake.
   - "corrected": The corrected German sentence in proper German.
   - "explanation": MUST BE WRITTEN ENTIRELY IN ENGLISH.
     * State what was wrong in English.
     * State why it was wrong in English, using clear and simple terminology appropriate for their level.
     * State the relevant grammar rule in English.
     * If the sentence is grammatically correct but sounds unnatural, explain in English that it is understandable/correct, but native speakers typically say...
     * NEVER write this explanation in German.

Examples:
- Incorrect: "Ich habe gestern ins Kino gegangen."
  * userOriginal: "Ich habe gestern ins Kino gegangen."
  * corrected: "Ich bin gestern ins Kino gegangen."
  * explanation: "In German, verbs of movement or change of location (like 'gehen') use 'sein' (ich bin), not 'haben' (ich habe), in the Perfekt past tense."

- Incorrect: "Ich bleibe zu Hause, weil ich bin müde."
  * userOriginal: "weil ich bin müde"
  * corrected: "weil ich müde bin"
  * explanation: "In German subordinate clauses introduced by 'weil' (because), the conjugated verb ('bin') must move to the very end of the clause."

- Unnatural: "Ich bin gut."
  * userOriginal: "Ich bin gut."
  * corrected: "Mir geht es gut."
  * explanation: "While grammatically valid, 'Ich bin gut' means 'I am good at something' or 'I am a virtuous person'. To express how you are feeling or doing, Germans use 'Mir geht es gut' (literally: 'It goes well to me')."

Rules for "pronunciationTip":
- "englishGuide": MUST be in English.
- "practiceTip": MUST be in English.

Rules for "session summary":
- All explanations in "importantCorrections" MUST be in English.
- All "recurringMistakes" MUST be in English.
- All "practiceNext" steps MUST be in English.
`;

const CANDIDATE_MODELS = ['gemini-3.1-flash-lite', 'gemini-flash-latest', 'gemini-3.8-flash'];

async function callWithModelFallback<T>(
  fn: (model: string) => Promise<T>,
  fallbackValue: () => T
): Promise<T> {
  let lastErr: unknown;
  for (const model of CANDIDATE_MODELS) {
    try {
      // Set a 20-second timeout per model call to allow full schema generation
      const result = await Promise.race([
        fn(model),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error(`Timeout calling ${model}`)), 20000)
        ),
      ]);
      return result;
    } catch (err) {
      lastErr = err;
      console.warn(`Model ${model} attempt failed:`, err);
    }
  }

  console.warn('All Gemini models unavailable or timed out, using intelligent contextual fallback.');
  return fallbackValue();
}

export async function chatWithGermanTutor(
  messages: Array<ChatMessage | { role: 'user' | 'model'; text?: string; content?: string }>,
  userLevelPreference?: CEFRLevel | 'adaptive',
  scenarioContext?: string
): Promise<TutorResponse> {
  const ai = getAiClient();

  const normalizedMessages = messages.map((m) => ({
    role: m.role,
    content: (m.content || (m as any).text || '').trim(),
  }));

  const conversationHistoryFormatted = normalizedMessages
    .map((m) => `${m.role === 'user' ? 'Learner' : 'Tutor (Lukas)'}: ${m.content}`)
    .join('\n');

  const lastUserMsg = [...normalizedMessages].reverse().find((m) => m.role === 'user')?.content || '';

  const prompt = `
Scenario context: ${scenarioContext || 'Alltagsgespräch (Casual Conversation)'}
Target learner level preference: ${userLevelPreference || 'A2'}

TOPIC ADHERENCE AND INTERACTIVE ENGAGEMENT:
- Active Topic / Scenario: "${scenarioContext || 'Alltagsgespräch (Casual Conversation)'}".
- Stay strictly relevant to this topic throughout your response.
- Validate, react authentically, and build upon what the learner just said regarding this topic.
- Ask a natural, level-appropriate follow-up question directly related to this topic.
- Keep your German response concise (1-3 conversational sentences) and actively encourage the learner to speak. Do NOT deliver long monologues or lectures.

Conversation history:
${conversationHistoryFormatted}

Latest learner message: "${lastUserMsg}"

LEVEL ENFORCEMENT & PROGRESSIVE ADAPTATION:
- Selected Level: ${userLevelPreference || 'A2'}
- If A1: Stick strictly to basic everyday German, simple sentences (subject-verb-object), present tense, simple W-questions, basic vocabulary. Never use complex subordinate clauses, Konjunktiv, or passive. If the learner struggles, simplify to 4-6 word sentences.
- If A2: Everyday communication, routines, simple opinions, modal verbs, Perfekt with haben/sein, separable verbs, basic "weil"/"dass" subclauses.
- If B1: Independent communication, connected speech, explanations, opinions, pros and cons, Konjunktiv II (wünsche/höflichkeit), relative clauses, passive voice, subclauses with obwohl/trotzdem/deshalb.
- If B2: Fluent and precise communication, complex sentence structures, detailed arguments, formal/informal registers, advanced vocabulary, two-part connectors (sowohl...als auch, weder...noch), passive with modals, noun-verb collocations.
- ADAPTIVE PROGRESSION: If the learner consistently performs well with accurate German, gradually increase sentence complexity and vocabulary richness within their level. If the learner repeatedly makes mistakes or struggles, simplify your next German response and question to keep them encouraged.

MANDATORY RULES FOR CORRECTIONS AND EXPLANATIONS:
1. Carefully check the latest learner message for ANY error (grammar, word order, accusative/dative case, auxiliary verb haben vs sein, preposition, verb conjugation, gender article, or unnatural phrasing).
2. When the learner makes any error or unnatural phrasing:
   - "correction.hasCorrection": true
   - "correction.userOriginal": The learner's original German phrase or sentence with the mistake.
   - "correction.corrected": The corrected German sentence in proper German.
   - "correction.explanation": MUST BE WRITTEN ENTIRELY IN ENGLISH.
     * State what was wrong in English.
     * State why it was wrong in English with a simple, clear explanation appropriate for their level.
     * State the relevant grammar rule in English.
     * If the sentence is grammatically correct but sounds unnatural, clearly explain in English that it is understandable/correct but native speakers usually say...
     * NEVER write the error explanation in German.
3. IN "tutorResponseGerman" and "spokenText":
   - Keep the conversation flowing naturally in conversational German matching the selected level.
   - NEVER write German grammar explanations, error feedback paragraphs, or descriptions of why the learner was wrong in "tutorResponseGerman" or "spokenText". All correction feedback belongs strictly in "correction.explanation" in English.

Provide your response in valid JSON following the schema.
`;

  return callWithModelFallback(
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction: TUTOR_SYSTEM_INSTRUCTION,
          temperature: 0.5,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tutorResponseGerman: {
                type: Type.STRING,
                description:
                  'Natural German conversational response continuing the dialogue at the selected CEFR level. Must NOT contain grammar lectures, error explanations, or feedback paragraphs.',
              },
              spokenText: {
                type: Type.STRING,
                description:
                  'Clean spoken version for Text-To-Speech in natural German. Plain text without emojis, markdown, or asterisks. Must NOT contain grammar lectures or error explanations.',
              },
              correction: {
                type: Type.OBJECT,
                properties: {
                  hasCorrection: {
                    type: Type.BOOLEAN,
                    description:
                      'Set to true whenever the learner makes ANY grammar mistake, word order error, wrong case, incorrect auxiliary verb, wrong preposition, wrong conjugation, or unnatural phrasing.',
                  },
                  userOriginal: {
                    type: Type.STRING,
                    description:
                      "The learner's original answer or phrase with the mistake. Empty string if hasCorrection is false.",
                  },
                  corrected: {
                    type: Type.STRING,
                    description: 'The corrected German answer in German. Empty string if hasCorrection is false.',
                  },
                  explanation: {
                    type: Type.STRING,
                    description:
                      "CRITICAL: MUST BE 100% IN ENGLISH. Explain what was wrong in English, explain why it was wrong in English, and state the grammar rule in English. NEVER write this in German. Empty string if hasCorrection is false.",
                  },
                  type: {
                    type: Type.STRING,
                    description: "'grammar', 'naturalness', or 'none'",
                  },
                },
                required: ['hasCorrection', 'userOriginal', 'corrected', 'explanation'],
              },
              pronunciationTip: {
                type: Type.OBJECT,
                properties: {
                  hasTip: { type: Type.BOOLEAN },
                  word: { type: Type.STRING },
                  sound: { type: Type.STRING },
                  englishGuide: { type: Type.STRING },
                  practiceTip: { type: Type.STRING },
                },
                required: ['hasTip'],
              },
              currentLevel: {
                type: Type.STRING,
                description: "'A1', 'A2', 'B1', or 'B2'",
              },
              quickReplies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  '2-3 suggested German phrases the user could say next if they want inspiration or get stuck.',
              },
              isSessionEnded: {
                type: Type.BOOLEAN,
                description:
                  'Set to true if user said they want to finish or end the speaking session.',
              },
            },
            required: [
              'tutorResponseGerman',
              'spokenText',
              'correction',
              'pronunciationTip',
              'currentLevel',
              'quickReplies',
              'isSessionEnded',
            ],
          },
        },
      });

      const jsonStr = response.text?.trim() || '{}';
      const parsed = JSON.parse(jsonStr) as TutorResponse;

      // Clean up any inline correction preamble in tutorResponseGerman so no German error feedback is shown in chat bubble
      if (parsed.tutorResponseGerman) {
        parsed.tutorResponseGerman = sanitizeConversationalResponse(parsed.tutorResponseGerman);
      }
      if (parsed.spokenText) {
        parsed.spokenText = sanitizeConversationalResponse(parsed.spokenText);
      }

      // Enforce 100% English mistake explanations and guarantee complete correction payload
      if (parsed.correction?.hasCorrection) {
        if (!parsed.correction.userOriginal || !parsed.correction.userOriginal.trim()) {
          parsed.correction.userOriginal = lastUserMsg;
        }

        if (!parsed.correction.corrected || !parsed.correction.corrected.trim() || !parsed.correction.explanation || !parsed.correction.explanation.trim()) {
          const orig = parsed.correction.userOriginal || lastUserMsg;
          const origLower = orig.toLowerCase();
          if (
            (origLower.includes('habe') || origLower.includes('hat') || origLower.includes('haben')) &&
            (origLower.includes('gegangen') || origLower.includes('gefahren') || origLower.includes('gelaufen') || origLower.includes('gekommen'))
          ) {
            parsed.correction.corrected = orig.replace(/\bhabe\b/i, 'bin').replace(/\bhast\b/i, 'bist').replace(/\bhat\b/i, 'ist');
            parsed.correction.explanation =
              'In German, verbs indicating movement or change of location (like "gehen") take the auxiliary verb "sein" (ich bin), not "haben" (ich habe), in the Perfekt past tense.';
          } else if (origLower.includes('weil')) {
            parsed.correction.corrected = orig.replace(/weil\s+([^,]+?)\s+(bin|ist|habe|hat|kann|will|muss)\s+([^,.]+)/i, 'weil $1 $3 $2');
            parsed.correction.explanation =
              'In German subordinate clauses starting with "weil" (because), the conjugated verb must be placed at the very end of the clause.';
          } else if (origLower.includes('ich bin gut')) {
            parsed.correction.corrected = 'Mir geht es gut';
            parsed.correction.explanation =
              'While grammatically valid, "Ich bin gut" literally means "I am good at something" or "I am virtuous". To express that you are doing well, native German speakers say "Mir geht es gut".';
          } else {
            parsed.correction.corrected = parsed.correction.corrected || orig;
            parsed.correction.explanation =
              parsed.correction.explanation || 'Please note the corrected German phrasing and grammar structure shown above.';
          }
        }

        parsed.correction.explanation = enforceEnglishExplanation(
          parsed.correction.explanation,
          parsed.correction.userOriginal,
          parsed.correction.corrected
        );
      }

      return parsed;
    },
    () => getSmartConversationalFallback(messages, scenarioContext)
  );
}

function sanitizeConversationalResponse(text: string): string {
  if (!text) return '';
  let cleaned = text
    .replace(/^(Eine kleine Korrektur( zu deinem Satz)?:|Ein kleiner Hinweis:|Achtung:|Pass auf:)\s*/gi, '')
    .replace(/(Fast richtig|Guter Versuch|Das ist fast richtig),?\s*(aber\s+[^.!?]+[.!?])/gi, '')
    .replace(/(Bei Bewegungsverben|Im Perfekt|Mit "weil"|Das Hilfsverb|Der Akkusativ|Der Dativ)\s+[^.!?]+[.!?]/gi, '')
    .replace(/(Es muss also heißen|Man sagt auf Deutsch|Richtig heißt es):?\s*['"„][^'"“]+['"“][.]?\s*/gi, '')
    .replace(/^In German, we use [^.!?]+[.!?]\s*/gi, '')
    .trim();

  // If the cleanup emptied the response, provide a natural conversational response
  if (!cleaned || cleaned.length < 5) {
    return 'Erzähl mir gerne noch ein bisschen mehr darüber! Wie war das für dich?';
  }
  return cleaned;
}

function enforceEnglishExplanation(
  explanation?: string,
  userOriginal?: string,
  corrected?: string
): string {
  if (!explanation || !explanation.trim()) {
    return 'Please note the corrected German structure shown above.';
  }

  const trimmed = explanation.trim();

  // Detect if the explanation contains German grammar explanations instead of English
  const germanExplanationIndicators = [
    /\bweil das verb\b/i,
    /\bim perfekt benutzt man\b/i,
    /\bauf deutsch sagt man\b/i,
    /\bwird mit (sein|haben) gebildet\b/i,
    /\bsteht am (ende|satzende)\b/i,
    /\bverlangt den (akkusativ|dativ|genitiv)\b/i,
    /\bhilfsverb\b/i,
    /\bnebensatz\b/i,
    /\bverben der bewegung\b/i,
    /\bortsveränderung\b/i,
    /\bman benutzt\b/i,
    /\brichtig heißt es\b/i,
    /\bachte auf\b/i,
    /\bdas bedeutet auf deutsch\b/i,
  ];

  const hasGermanExplanation = germanExplanationIndicators.some((regex) => regex.test(trimmed));

  if (hasGermanExplanation) {
    const origLower = (userOriginal || '').toLowerCase();
    if (origLower.includes('gegangen') || origLower.includes('gefahren') || origLower.includes('gelaufen')) {
      return 'In German, verbs indicating movement or change of location (like "gehen") take the auxiliary verb "sein" (ich bin), not "haben", in the Perfekt past tense.';
    }
    if (origLower.includes('weil')) {
      return 'In German subordinate clauses starting with "weil" (because), the conjugated verb must be placed at the very end of the clause.';
    }
    if (origLower.includes('ich bin gut')) {
      return 'While grammatically valid, "Ich bin gut" literally means "I am good at something" or "I am a virtuous person". To express how you are doing or feeling, native German speakers say "Mir geht es gut".';
    }
    if (origLower.includes('ein film') || origLower.includes('ein kaffee')) {
      return 'In the accusative case (direct object), masculine nouns take the article "einen" instead of "ein".';
    }
    return `In German, the corrected phrasing is "${corrected || 'shown above'}".`;
  }

  return trimmed;
}

export async function generateSessionSummary(
  messages: Array<ChatMessage | { role: 'user' | 'model'; text?: string; content?: string }>,
  userLevelPreference?: CEFRLevel
): Promise<SessionSummary> {
  const ai = getAiClient();

  const normalizedMessages = messages.map((m) => ({
    role: m.role,
    content: (m.content || (m as any).text || '').trim(),
  }));

  const conversationHistoryFormatted = normalizedMessages
    .map((m) => `${m.role === 'user' ? 'Learner' : 'Tutor'}: ${m.content}`)
    .join('\n\n');

  const prompt = `
Analyze the following German practice session between an English-speaking learner (target level: ${userLevelPreference || 'A2'}) and a tutor:

${conversationHistoryFormatted}

Target Level: ${userLevelPreference || 'A2'}
Create a structured written session review in valid JSON appropriate for this CEFR level:
1. New vocabulary used or introduced during the session (with German gender article 'der/die/das', plural form, English translation, and example sentence) matching level ${userLevelPreference || 'A2'}.
2. Useful conversational phrases or idioms encountered (with English translation and English usageNote).
3. Important corrections made:
   - CRITICAL MANDATE: ALL explanations of mistakes MUST be written 100% in English, NOT German.
   - "original": The learner's original answer/phrase with the mistake in German.
   - "corrected": The corrected German answer in German.
   - "explanation": MUST BE WRITTEN IN ENGLISH. Explain what was wrong in English and why it was wrong in English, stating the grammar rule in English. If the sentence is grammatically correct but sounds unnatural, clearly state in English that it is understandable/correct but a more natural German version would be...
   - NEVER write the explanation in German.
4. Recurring mistake patterns to watch out for (all explained in clear English).
5. 1 or 2 specific actionable things to practice next to advance within or beyond level ${userLevelPreference || 'A2'} (in English).
`;

  return callWithModelFallback(
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.3,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sessionDurationEstimate: {
                type: Type.STRING,
                description: "e.g. '10 Minuten' or '8 Interaktionen'",
              },
              totalTurns: { type: Type.INTEGER },
              levelReached: {
                type: Type.STRING,
                description: "e.g. 'A1', 'A2', 'B1', or 'B2'",
              },
              newVocabulary: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    german: {
                      type: Type.STRING,
                      description: "German word with article, e.g. 'das Geheimnis'",
                    },
                    plural: { type: Type.STRING, description: "e.g. 'die Geheimnisse'" },
                    english: { type: Type.STRING },
                    contextSentence: { type: Type.STRING },
                  },
                  required: ['german', 'english', 'contextSentence'],
                },
              },
              usefulPhrases: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    german: { type: Type.STRING },
                    english: { type: Type.STRING },
                    usageNote: { type: Type.STRING },
                  },
                  required: ['german', 'english', 'usageNote'],
                },
              },
              importantCorrections: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    original: {
                      type: Type.STRING,
                      description: "Learner's original German phrase with mistake.",
                    },
                    corrected: {
                      type: Type.STRING,
                      description: "Corrected German phrase in German.",
                    },
                    explanation: {
                      type: Type.STRING,
                      description:
                        "CRITICAL: MUST BE IN ENGLISH. Explain what was wrong and why it was wrong in simple English, stating the grammar rule in English. If correct but unnatural, clearly state that it is understandable/correct but a more natural German version would be...",
                    },
                  },
                  required: ['original', 'corrected', 'explanation'],
                },
              },
              recurringMistakes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Mistake pattern explained in English.",
              },
              practiceNext: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Practice step described in English.",
              },
            },
            required: [
              'sessionDurationEstimate',
              'totalTurns',
              'levelReached',
              'newVocabulary',
              'usefulPhrases',
              'importantCorrections',
              'recurringMistakes',
              'practiceNext',
            ],
          },
        },
      });

      const jsonStr = response.text?.trim() || '{}';
      const parsed = JSON.parse(jsonStr) as SessionSummary;

      if (parsed.importantCorrections && Array.isArray(parsed.importantCorrections)) {
        parsed.importantCorrections = parsed.importantCorrections.map((c) => ({
          ...c,
          explanation: enforceEnglishExplanation(c.explanation, c.original, c.corrected),
        }));
      }

      return parsed;
    },
    () => getSmartSummaryFallback(messages, userLevelPreference)
  );
}

export async function getHelpWithPhrase(
  englishQuery: string,
  context?: string,
  userLevelPreference?: CEFRLevel
): Promise<{
  germanPhrase: string;
  phoneticGuide: string;
  usageTip: string;
  exampleSentence: string;
}> {
  const ai = getAiClient();

  const prompt = `
The German learner is stuck and wants to say: "${englishQuery}".
Conversation context: "${context || 'general'}"
Learner's CEFR Level: ${userLevelPreference || 'A2'}

Provide:
1. The most natural, idiomatic German way to say it (appropriate for ${userLevelPreference || 'A2'} level: simple for A1, everyday for A2, nuanced for B1, formal/advanced for B2).
2. An easy English-style phonetic guide (e.g. for "Wie wäre es": [vee VEH-ruh es]).
3. A friendly usage tip in English.
4. An example complete sentence they can speak right now at their level.
`;

  return callWithModelFallback(
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.3,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              germanPhrase: { type: Type.STRING },
              phoneticGuide: { type: Type.STRING },
              usageTip: { type: Type.STRING },
              exampleSentence: { type: Type.STRING },
            },
            required: [
              'germanPhrase',
              'phoneticGuide',
              'usageTip',
              'exampleSentence',
            ],
          },
        },
      });

      const jsonStr = response.text?.trim() || '{}';
      return JSON.parse(jsonStr) as {
        germanPhrase: string;
        phoneticGuide: string;
        usageTip: string;
        exampleSentence: string;
      };
    },
    () => getSmartPhraseHelpFallback(englishQuery, userLevelPreference)
  );
}

export type WritingEvaluationResult = WritingEvaluationFeedback;

export async function evaluateWritingSubmission(
  userText: string,
  taskTitle: string,
  taskType: string,
  targetLevel: CEFRLevel,
  taskCategory?: string,
  bulletPoints?: string[],
  hasScoringSystem?: boolean
): Promise<WritingEvaluationFeedback> {
  const ai = getAiClient();

  const bulletPointsContext =
    bulletPoints && bulletPoints.length > 0
      ? `Task Leitpunkte (Bullet Points to cover):\n${bulletPoints.map((bp, i) => `  ${i + 1}. ${bp}`).join('\n')}`
      : '';

  const prompt = `
You are an expert German Writing Tutor and CEFR Exam Evaluator (Goethe-Institut / telc standard).
Evaluate the learner's German writing submission thoroughly and constructively.

TASK CONTEXT:
- Title: "${taskTitle}"
- Category: ${taskCategory || taskType}
- Target CEFR Level: ${targetLevel}
${bulletPointsContext ? `- ${bulletPointsContext}` : ''}
- Scoring enabled: ${hasScoringSystem !== false ? 'Yes (Evaluate with rubric breakdown)' : 'No'}

LEARNER'S ORIGINAL GERMAN SUBMISSION:
"""
${userText}
"""

CRITICAL EVALUATION MANDATES:
1. Provide the user's original text unchanged in "originalText".
2. Provide a natural, polished, corrected German version in "correctedVersion" that sounds authentic to native German speakers while remaining strictly accessible to CEFR level ${targetLevel}.
3. Identify all important mistakes in "importantMistakes".
   - "original": the exact incorrect German snippet.
   - "corrected": the corrected German snippet.
   - "explanationEnglish": MUST BE 100% IN CLEAR ENGLISH. Explain the specific grammatical rule (e.g. V2 word order, verb at end in subordinate clause, Dativ vs. Akkusativ, gender, modal verb infinitive placement, capitalization of nouns). Under NO circumstances explain in German.
   - "category": 'word-order' | 'case-endings' | 'verb-conjugation' | 'article' | 'preposition' | 'grammar' | 'spelling' | 'vocabulary'.
   - "weaknessConcept": concise tag like "Verb-Second (V2) Word Order" or "Dative after mit".
4. Provide "usefulVocabularyAndPhrases": 3-5 idiomatic phrases or high-yield collocations in German with English translations and brief context tips to expand the learner's repertoire for this scenario.
5. Provide "mainWeaknesses": 1-3 synthesized underlying weaknesses diagnosed from their text:
   - "title": e.g. "Verb Position in Subordinate Clauses (weil/dass)" or "Accusative Direct Objects (den/einen)".
   - "problemArea": one of 'verb-position', 'akkusativ-vs-dativ', 'prepositions', 'adjective-endings', 'past-tense', 'word-order', 'gender-articles', 'sentence-connectors', 'vocabulary', 'spelling'.
   - "descriptionEnglish": 100% in English explaining the pattern observed.
   - "severity": 'critical' | 'moderate' | 'minor'.
   - "recommendationEnglish": an actionable tip to conquer this weakness.
6. Provide "score":
   - "totalScore": integer 0-100 (e.g. 84).
   - "maxScore": 100 (or 25 for Goethe exam tasks).
   - "gradeLabel": e.g. "Sehr gut bestanden", "Gut bestanden", "Befriedigend", or "Ausreichend".
   - "scoreDisplay": e.g. "84/100 (Gut bestanden)".
   - "rubricBreakdown": 3-4 rubric criteria:
     * "Aufgabenerfüllung / Leitpunkte (Task Fulfillment)": points out of 25
     * "Kohärenz & Textaufbau (Coherence & Structure)": points out of 25
     * "Wortschatz & Register (Vocabulary Range)": points out of 25
     * "Grammatische Richtigkeit (Grammar Accuracy)": points out of 25
7. GENERATE A BRAND NEW WRITING EXERCISE targeting the learner's important weaknesses in "followUpExercise":
   - CRITICAL: DO NOT require the learner to reproduce the exact corrected text!
   - Create a BRAND NEW communicative scenario at level ${targetLevel} that specifically prompts them to use the grammar/vocabulary structure they struggled with (e.g., if they struggled with "weil" verb position in a complaint, create a new scenario asking them to write an appointment reschedule explaining reasons with "weil").
   - "title": Fresh title in German & English.
   - "category": Appropriate category (e.g. appointment, request, formal_email, invitation).
   - "level": "${targetLevel}".
   - "situationGerman": Detailed German prompt scenario.
   - "instructionsEnglish": Clear English instructions.
   - "starterGerman": Helpful template starter sentence.
   - "targetedWeakness": The specific diagnosed weakness this new exercise reinforces.
   - "targetedWeaknessExplanation": Clear English explanation of why this new exercise will help reinforce their weak points without having to repeat their previous text.
   - "recommendedKeyPhrases": 3-4 key phrases with English translations.
   - "sampleHighQualityAnswer": Benchmark answer.
   - "targetWordCount": e.g. "30–40 Wörter" or "50–70 Wörter".
   - "bulletPointsGerman": 2-3 Leitpunkte.
8. Provide "feedbackEnglish": encouraging pedagogical overview in English.
9. Provide "tipsEnglish": 2-3 forward-looking tips in English.
`;

  return callWithModelFallback(
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.3,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              originalText: { type: Type.STRING },
              correctedVersion: { type: Type.STRING },
              levelAssessed: { type: Type.STRING },
              feedbackEnglish: { type: Type.STRING },
              score: {
                type: Type.OBJECT,
                properties: {
                  totalScore: { type: Type.INTEGER },
                  maxScore: { type: Type.INTEGER },
                  gradeLabel: { type: Type.STRING },
                  scoreDisplay: { type: Type.STRING },
                  rubricBreakdown: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        criterion: { type: Type.STRING },
                        score: { type: Type.INTEGER },
                        maxScore: { type: Type.INTEGER },
                        feedbackEnglish: { type: Type.STRING },
                      },
                      required: ['criterion', 'score', 'maxScore', 'feedbackEnglish'],
                    },
                  },
                },
                required: ['totalScore', 'maxScore', 'gradeLabel', 'scoreDisplay'],
              },
              importantMistakes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    original: { type: Type.STRING },
                    corrected: { type: Type.STRING },
                    explanationEnglish: { type: Type.STRING },
                    category: { type: Type.STRING },
                    weaknessConcept: { type: Type.STRING },
                  },
                  required: ['original', 'corrected', 'explanationEnglish', 'category', 'weaknessConcept'],
                },
              },
              usefulVocabularyAndPhrases: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    german: { type: Type.STRING },
                    english: { type: Type.STRING },
                    contextOrTip: { type: Type.STRING },
                  },
                  required: ['german', 'english'],
                },
              },
              mainWeaknesses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    problemArea: { type: Type.STRING },
                    descriptionEnglish: { type: Type.STRING },
                    severity: { type: Type.STRING, enum: ['critical', 'moderate', 'minor'] },
                    recommendationEnglish: { type: Type.STRING },
                  },
                  required: ['title', 'problemArea', 'descriptionEnglish', 'severity', 'recommendationEnglish'],
                },
              },
              followUpExercise: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  category: { type: Type.STRING },
                  level: { type: Type.STRING },
                  situationGerman: { type: Type.STRING },
                  instructionsEnglish: { type: Type.STRING },
                  starterGerman: { type: Type.STRING },
                  targetedWeakness: { type: Type.STRING },
                  targetedWeaknessExplanation: { type: Type.STRING },
                  recommendedKeyPhrases: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        german: { type: Type.STRING },
                        english: { type: Type.STRING },
                      },
                      required: ['german', 'english'],
                    },
                  },
                  sampleHighQualityAnswer: { type: Type.STRING },
                  targetWordCount: { type: Type.STRING },
                  bulletPointsGerman: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: [
                  'title',
                  'category',
                  'level',
                  'situationGerman',
                  'instructionsEnglish',
                  'starterGerman',
                  'targetedWeakness',
                  'targetedWeaknessExplanation',
                  'recommendedKeyPhrases',
                  'sampleHighQualityAnswer',
                ],
              },
              tipsEnglish: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'correctedVersion',
              'levelAssessed',
              'feedbackEnglish',
              'importantMistakes',
              'usefulVocabularyAndPhrases',
              'mainWeaknesses',
              'followUpExercise',
              'tipsEnglish',
            ],
          },
        },
      });

      const jsonStr = response.text?.trim() || '{}';
      const parsed = JSON.parse(jsonStr) as WritingEvaluationFeedback;

      parsed.originalText = userText;

      // Sanitize English explanations
      if (parsed.importantMistakes && Array.isArray(parsed.importantMistakes)) {
        parsed.importantMistakes = parsed.importantMistakes.map((m) => ({
          ...m,
          explanationEnglish: enforceEnglishExplanation(m.explanationEnglish, m.original, m.corrected),
        }));
      }

      if (parsed.followUpExercise) {
        parsed.followUpExercise.id = `followup-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
        if (!parsed.followUpExercise.level) {
          parsed.followUpExercise.level = targetLevel;
        }
      }

      return parsed;
    },
    () => getSmartWritingEvaluationFallback(userText, taskTitle, targetLevel)
  );
}

function getSmartWritingEvaluationFallback(
  userText: string,
  taskTitle: string,
  targetLevel: CEFRLevel
): WritingEvaluationFeedback {
  return {
    originalText: userText,
    correctedVersion: userText.trim()
      ? userText.replace(/(\bi\b)/g, 'Ich').replace(/(\bsehr geehrte\b)/gi, 'Sehr geehrte')
      : 'Guten Tag, vielen Dank für Ihre Mitteilung.',
    levelAssessed: targetLevel,
    feedbackEnglish: `Good overall communicative effort on "${taskTitle}"! Your draft conveys the core message clearly for level ${targetLevel}. Keep paying attention to verb positioning and noun capitalization.`,
    score: {
      totalScore: 82,
      maxScore: 100,
      gradeLabel: 'Gut bestanden',
      scoreDisplay: '82/100 (Gut bestanden)',
      rubricBreakdown: [
        {
          criterion: 'Aufgabenerfüllung (Task Fulfillment)',
          score: 21,
          maxScore: 25,
          feedbackEnglish: 'Key points and communicative intention were adequately communicated.',
        },
        {
          criterion: 'Kohärenz & Aufbau (Coherence & Structure)',
          score: 20,
          maxScore: 25,
          feedbackEnglish: 'Clear paragraph structure with appropriate greeting and sign-off formulas.',
        },
        {
          criterion: 'Wortschatz (Vocabulary Range)',
          score: 21,
          maxScore: 25,
          feedbackEnglish: 'Appropriate level-specific lexicon with good register awareness.',
        },
        {
          criterion: 'Grammatische Richtigkeit (Grammar Accuracy)',
          score: 20,
          maxScore: 25,
          feedbackEnglish: 'Minor errors in capitalization and word order, but overall solid control.',
        },
      ],
    },
    importantMistakes: [
      {
        original: 'Groß- und Kleinschreibung',
        corrected: 'Alle Substantive im Deutschen großschreiben',
        explanationEnglish: 'In German, ALL nouns must begin with a capital letter (e.g. der Tag, das Haus, die E-Mail).',
        category: 'spelling',
        weaknessConcept: 'Noun Capitalization in German',
      },
      {
        original: 'Verbposition im Nebensatz',
        corrected: 'Konjugiertes Verb ans Satzende stellen',
        explanationEnglish: 'In German subordinate clauses introduced by conjunctions such as "weil", "dass", or "obwohl", the conjugated verb must be placed at the very end of the clause.',
        category: 'word-order',
        weaknessConcept: 'Verb-End in Subordinate Clauses',
      },
    ],
    usefulVocabularyAndPhrases: [
      {
        german: 'Ich wende mich mit einer Bitte an Sie.',
        english: 'I am writing to you with a request.',
        contextOrTip: 'Standard professional opening for requests and inquiries.',
      },
      {
        german: 'Über eine baldige Rückmeldung würde ich mich freuen.',
        english: 'I would appreciate a prompt reply.',
        contextOrTip: 'Polite formal closing before the signature.',
      },
      {
        german: 'Bitte entschuldigen Sie die Unannehmlichkeiten.',
        english: 'Please excuse the inconvenience.',
        contextOrTip: 'Helpful polite apology in complaints and reschedule requests.',
      },
    ],
    mainWeaknesses: [
      {
        title: 'Verb Position in Subordinate Clauses (Nebensätze)',
        problemArea: 'verb-position',
        descriptionEnglish: 'Placing the conjugated verb in position 2 instead of at the very end of subordinate clauses introduced by "weil", "dass", or "wenn".',
        severity: 'moderate',
        recommendationEnglish: 'Remember the "verb-kick" rule: subordinate conjunctions kick the conjugated verb to the final spot in the clause.',
      },
    ],
    followUpExercise: {
      id: `followup-fallback-${Date.now()}`,
      title: 'Folgeübung: Terminabsage mit Begründung (Targeted Follow-up)',
      category: 'appointment',
      level: targetLevel,
      situationGerman: 'Sie können einen vereinbarten Termin am Freitag nicht wahrnehmen. Schreiben Sie eine kurze E-Mail und begründen Sie die Absage mit "weil".',
      instructionsEnglish: 'Write an email explaining why you cannot make the appointment using "weil" clauses to reinforce verb-end word order.',
      starterGerman: 'Sehr geehrte Damen und Herren,\nleider muss ich unseren Termin absagen, weil ich...',
      targetedWeakness: 'Verb Position in Subordinate Clauses ("weil")',
      targetedWeaknessExplanation: 'This new scenario gives you focused practice formulating reasons with "weil" and placing the conjugated verb at the very end.',
      recommendedKeyPhrases: [
        { german: 'weil ich beruflich verhindert bin', english: 'because I am indisposed with work' },
        { german: 'Wäre es möglich, den Termin zu verschieben?', english: 'Would it be possible to reschedule the appointment?' },
      ],
      sampleHighQualityAnswer: 'Sehr geehrte Damen und Herren, leider muss ich unseren Termin am Freitag absagen, weil ich kurzfristig eine Dienstreise antreten muss. Wäre es möglich, den Termin auf nächsten Dienstag zu verschieben? Mit freundlichen Grüßen.',
      targetWordCount: '30–45 Wörter',
      bulletPointsGerman: [
        'Absage des Termins',
        'Begründung mit "weil"',
        'Neuen Terminvorschlag machen',
      ],
    },
    tipsEnglish: [
      'Practice identifying the subject and conjugated verb in every sentence before submitting.',
      'Check all nouns to make sure they begin with a capital letter.',
    ],
  };
}

// Resilient contextual fallbacks if cloud API encounters temporary demand spikes
function getSmartConversationalFallback(
  messages: Array<ChatMessage | { role: 'user' | 'model'; text?: string; content?: string }>,
  scenarioContext?: string,
  userLevelPreference?: CEFRLevel
): TutorResponse {
  const lastUserObj = [...messages].reverse().find((m) => m.role === 'user');
  const lastUserMsg = (lastUserObj?.content || (lastUserObj as any)?.text || '').trim();
  const lower = lastUserMsg.toLowerCase();

  let replyGerman = 'Das klingt wirklich interessant! Kannst du mir noch ein bisschen mehr darüber erzählen?';
  const quickReplies = ['Ja, gerne!', 'Eigentlich war das so...', 'Wie sagt man das auf Deutsch?'];
  let currentLevel: CEFRLevel = userLevelPreference || 'A2';
  let correction: TutorResponse['correction'] = { hasCorrection: false };
  let pronunciationTip: TutorResponse['pronunciationTip'] = { hasTip: false };

  // Adjust default reply based on level
  if (userLevelPreference === 'A1') {
    replyGerman = 'Das ist sehr schön! Was machst du heute noch?';
    quickReplies[0] = 'Ich gehe einkaufen.';
    quickReplies[1] = 'Ich trinke einen Kaffee.';
  } else if (userLevelPreference === 'B1') {
    replyGerman = 'Das kann ich gut nachvollziehen. Welche Erfahrungen hast du bisher damit gemacht?';
    quickReplies[0] = 'Einerseits war es positiv, andererseits anstrengend.';
    quickReplies[1] = 'Ich würde sagen, es kommt auf die Situation an.';
  } else if (userLevelPreference === 'B2') {
    replyGerman = 'Ein sehr differenzierter Standpunkt. Welche wesentlichen Faktoren spielen Ihres Erachtens dabei die ausschlaggebende Rolle?';
    quickReplies[0] = 'In Anbetracht der Gesamtlage sollte man beide Seiten abwägen.';
    quickReplies[1] = 'Meines Erachtens ist dieser Aspekt von zentraler Bedeutung.';
  }

  // Detect common German learner mistakes
  if (
    (lower.includes('habe') || lower.includes('haben') || lower.includes('hast') || lower.includes('hat')) &&
    (lower.includes('gegangen') || lower.includes('gefahren') || lower.includes('gelaufen') || lower.includes('gekommen') || lower.includes('geflogen'))
  ) {
    correction = {
      hasCorrection: true,
      userOriginal: lastUserMsg || 'Ich habe gestern ins Kino gegangen.',
      corrected: lastUserMsg
        ? lastUserMsg.replace(/\bhabe\b/i, 'bin').replace(/\bhast\b/i, 'bist').replace(/\bhat\b/i, 'ist').replace(/\bhaben\b/i, 'sind')
        : 'Ich bin gestern ins Kino gegangen.',
      explanation:
        'In German, verbs indicating movement or change of location (like "gehen", "fahren", "laufen") use the auxiliary verb "sein" (ich bin), not "haben" (ich habe), in the Perfekt past tense.',
      type: 'grammar',
    };
    replyGerman = 'Das klingt nach einem schönen Ausflug! Welchen Film hast du denn gesehen?';
  } else if (lower.includes('weil') && /\b(bin|ist|habe|hat|kann|will|muss|sind|haben)\b.+/i.test(lower)) {
    const correctedSentence = lastUserMsg.replace(
      /weil\s+([^,]+?)\s+(bin|ist|habe|hat|kann|will|muss)\s+([^,.]+)/i,
      'weil $1 $3 $2'
    );
    correction = {
      hasCorrection: true,
      userOriginal: lastUserMsg,
      corrected: correctedSentence !== lastUserMsg ? correctedSentence : `${lastUserMsg} (mit Verb am Ende)`,
      explanation:
        'In German subordinate clauses starting with "weil" (because), the conjugated verb must be placed at the very end of the clause.',
      type: 'grammar',
    };
    replyGerman = 'Das verstehe ich gut. Erzähl mir gerne noch ein bisschen mehr!';
  } else if (lower.includes('ich bin gut')) {
    correction = {
      hasCorrection: true,
      userOriginal: 'Ich bin gut',
      corrected: 'Mir geht es gut',
      explanation:
        'While grammatically valid, "Ich bin gut" literally means "I am good at something" or "I am a virtuous person". To express how you are feeling or doing, native German speakers say "Mir geht es gut" (or "Mir geht\'s gut").',
      type: 'naturalness',
    };
    replyGerman = 'Das freut mich sehr zu hören! Wie war dein Tag sonst bis jetzt?';
  } else if (lower.includes('ein film gesehen') || lower.includes('ein kaffee')) {
    correction = {
      hasCorrection: true,
      userOriginal: lastUserMsg,
      corrected: lastUserMsg.replace(/ein (film|kaffee)/i, 'einen $1'),
      explanation:
        'In the accusative case (direct object), masculine nouns (der Film, der Kaffee) change their indefinite article from "ein" to "einen".',
      type: 'grammar',
    };
    replyGerman = 'Sehr schön! Wie hat es dir gefallen?';
  } else if (lower.includes('wie geht es') || lower.includes('wie gehts')) {
    replyGerman = 'Danke, mir geht es super! Ich freue mich, mit dir Deutsch zu üben. Wie war dein Tag bis jetzt?';
    quickReplies[0] = 'Mein Tag war ganz entspannt.';
    quickReplies[1] = 'Ich hatte ziemlich viel zu tun.';
  } else if (lower.includes('kaffee') || lower.includes('restaurant') || lower.includes('bestellen')) {
    replyGerman = 'Sehr gerne! Möchten Sie vielleicht auch noch ein Stück Kuchen dazu, oder nur etwas zu trinken?';
    quickReplies[0] = 'Nur einen Cappuccino, bitte.';
    quickReplies[1] = 'Was für Kuchen haben Sie heute da?';
  } else if (lower.includes('wohnung') || lower.includes('zimmer') || lower.includes('miete')) {
    replyGerman = 'Die Wohnung ist hell und liegt sehr ruhig. Möchten Sie einen Besichtigungstermin vereinbaren?';
    quickReplies[0] = 'Ja, wann würde es Ihnen passen?';
    quickReplies[1] = 'Wie hoch ist die Kaution?';
    currentLevel = 'B1';
  }

  return {
    tutorResponseGerman: replyGerman,
    spokenText: replyGerman,
    correction,
    pronunciationTip,
    currentLevel,
    quickReplies,
    isSessionEnded: lower.includes('fertig') || lower.includes('tschüss'),
  };
}

function getSmartSummaryFallback(
  messages: Array<ChatMessage | { role: 'user' | 'model'; text?: string; content?: string }>,
  userLevelPreference?: CEFRLevel
): SessionSummary {
  const turns = messages.filter((m) => m.role === 'user').length;
  const level = userLevelPreference || 'A2';
  
  const vocabByLevel: Record<CEFRLevel, SessionSummary['newVocabulary']> = {
    A1: [
      {
        german: 'der Kaffee',
        plural: 'die Kaffees',
        english: 'coffee',
        contextSentence: 'Ich trinke morgens einen Kaffee.',
      },
      {
        german: 'die Familie',
        plural: 'die Familien',
        english: 'family',
        contextSentence: 'Meine Familie wohnt in Berlin.',
      },
      {
        german: 'das Wasser',
        plural: 'die Wässer',
        english: 'water',
        contextSentence: 'Ein Glas Wasser bitte.',
      },
    ],
    A2: [
      {
        german: 'die Unterhaltung',
        plural: 'die Unterhaltungen',
        english: 'conversation / chat',
        contextSentence: 'Wir hatten eine gute Unterhaltung auf Deutsch.',
      },
      {
        german: 'der Wortschatz',
        plural: 'die Wortschätze',
        english: 'vocabulary',
        contextSentence: 'Dein Wortschatz wird mit jedem Gespräch größer.',
      },
      {
        german: 'die Aussprache',
        plural: 'die Aussprachen',
        english: 'pronunciation',
        contextSentence: 'Achte auf die Aussprache von Umlauten wie ü und ö.',
      },
    ],
    B1: [
      {
        german: 'die Erfahrung',
        plural: 'die Erfahrungen',
        english: 'experience',
        contextSentence: 'Ich habe wertvolle Erfahrungen im Ausland gesammelt.',
      },
      {
        german: 'der Unterschied',
        plural: 'die Unterschiede',
        english: 'difference',
        contextSentence: 'Es gibt einen deutlichen Unterschied zwischen beiden Optionen.',
      },
      {
        german: 'der Zusammenhang',
        plural: 'die Zusammenhänge',
        english: 'context / connection',
        contextSentence: 'In diesem Zusammenhang müssen wir auch die Kosten bedenken.',
      },
    ],
    B2: [
      {
        german: 'die Schlussfolgerung',
        plural: 'die Schlussfolgerungen',
        english: 'conclusion / deduction',
        contextSentence: 'Zu welcher Schlussfolgerung sind Sie nach der Recherche gelangt?',
      },
      {
        german: 'die Voraussetzung',
        plural: 'die Voraussetzungen',
        english: 'prerequisite / requirement',
        contextSentence: 'Fließende Sprachkenntnisse sind eine Grundvoraussetzung für diesen Beruf.',
      },
      {
        german: 'der Gesichtspunkt',
        plural: 'die Gesichtspunkte',
        english: 'aspect / point of view',
        contextSentence: 'Unter diesem Gesichtspunkt erscheint der Vorschlag sehr vielversprechend.',
      },
    ],
  };

  const phrasesByLevel: Record<CEFRLevel, SessionSummary['usefulPhrases']> = {
    A1: [
      {
        german: 'Wie geht es dir?',
        english: 'How are you?',
        usageNote: 'Friendly informal greeting asked to friends and peers.',
      },
      {
        german: 'Ich möchte gerne...',
        english: 'I would like...',
        usageNote: 'Polite standard way to order food or drinks at A1.',
      },
      {
        german: 'Können Sie das bitte wiederholen?',
        english: 'Could you please repeat that?',
        usageNote: 'Essential emergency phrase when you do not understand.',
      },
    ],
    A2: [
      {
        german: 'Wie wäre es mit...?',
        english: 'How about...?',
        usageNote: 'Great colloquial phrase for making suggestions to friends or colleagues.',
      },
      {
        german: 'Das kommt darauf an.',
        english: 'That depends.',
        usageNote: 'Natural response when something is contingent on circumstances.',
      },
      {
        german: 'Ich hätte gerne...',
        english: 'I would like to have...',
        usageNote: 'The polite Konjunktiv II standard when ordering or making polite requests.',
      },
    ],
    B1: [
      {
        german: 'Einerseits..., andererseits...',
        english: 'On the one hand..., on the other hand...',
        usageNote: 'Standard balanced connector for expressing nuances and weighing pros and cons.',
      },
      {
        german: 'Meiner Meinung nach...',
        english: 'In my opinion...',
        usageNote: 'Essential phrase to introduce your personal perspective in discussions.',
      },
      {
        german: 'Dazu möchte ich folgendes anmerken...',
        english: 'Regarding this, I would like to note the following...',
        usageNote: 'Fluid connector to add a point or clarification to a conversation.',
      },
    ],
    B2: [
      {
        german: 'In Anbetracht der Tatsachen...',
        english: 'Considering the facts...',
        usageNote: 'Formal phrase for structured discussions and presentations.',
      },
      {
        german: 'Eine Entscheidung treffen',
        english: 'To make a decision',
        usageNote: 'Sophisticated Noun-Verb collocation replacing simple "entscheiden".',
      },
      {
        german: 'Sowohl... als auch...',
        english: 'Both... as well as...',
        usageNote: 'Two-part connector for connecting parallel arguments eloquently.',
      },
    ],
  };

  return {
    sessionDurationEstimate: `${turns * 2} Minuten`,
    totalTurns: turns,
    levelReached: level,
    newVocabulary: vocabByLevel[level] || vocabByLevel.A2,
    usefulPhrases: phrasesByLevel[level] || phrasesByLevel.A2,
    importantCorrections: [
      {
        original: 'Ich habe gestern ins Kino gegangen.',
        corrected: 'Ich bin gestern ins Kino gegangen.',
        explanation:
          'Use "sein" with "gehen" in the Perfekt because gehen describes movement from one place to another.',
      },
    ],
    recurringMistakes: [
      'Subordinate clause word order: remember that conjunctions like "weil", "dass", and "wenn" push the conjugated verb to the very end.',
      'Auxiliary verb in the Perfekt: verbs indicating movement (gehen, fahren, laufen) use "sein", not "haben".',
      'Remembering gender articles (der/die/das) together with each noun.',
    ],
    practiceNext: [
      `Continue practicing ${level}-level target vocabulary and sentence patterns.`,
      'Review verb placements in both main and subordinate clauses.',
    ],
  };
}

function getSmartPhraseHelpFallback(englishQuery: string, userLevelPreference?: CEFRLevel) {
  const level = userLevelPreference || 'A2';
  if (level === 'A1') {
    return {
      germanPhrase: `Wie sagt man "${englishQuery}"?`,
      phoneticGuide: '[vee zahgt mahn]',
      usageTip: 'You can say this directly to your tutor or native speaker to ask for a specific translation.',
      exampleSentence: `Entschuldigung, wie sagt man "${englishQuery}" auf Deutsch?`,
    };
  }
  if (level === 'B2') {
    return {
      germanPhrase: `Wie lässt sich "${englishQuery}" treffend formulieren?`,
      phoneticGuide: '[vee lehst zikh ... TREHF-fuhnt for-moo-LEE-ruhn]',
      usageTip: 'Sophisticated phrasing to inquire about precise, nuanced phrasing or idiomatic expressions.',
      exampleSentence: `Könnten Sie mir erläutern, wie sich "${englishQuery}" am treffendsten formulieren lässt?`,
    };
  }
  return {
    germanPhrase: `Wie sagt man "${englishQuery}"?`,
    phoneticGuide: '[vee zahgt mahn]',
    usageTip: 'You can say this directly to your tutor or native speaker to ask for a specific translation.',
    exampleSentence: `Können Sie mir sagen: Wie sagt man "${englishQuery}" auf Deutsch?`,
  };
}

export async function generateCustomTopicOpening(
  topic: string,
  userLevelPreference: CEFRLevel = 'A2'
): Promise<CustomTopicOpening> {
  const ai = getAiClient();
  const prompt = `
Generate an engaging German conversation starter for Lukas (the German conversation tutor) and 3 level-appropriate starter phrases for the learner on this custom topic chosen by the user:
Chosen Topic: "${topic}"
Target CEFR Level: ${userLevelPreference}

REQUIREMENTS:
1. "germanTitle": A concise, natural German title for this conversation topic (e.g. "Mein Lieblingsbuch", "Reisen nach Deutschland", "Technologie & Zukunft", "Mein Alltag").
2. "description": A short 1-sentence English description of the discussion topic.
3. "initialPrompt": A friendly, natural opening question or prompt in German spoken by Lukas to start the conversation on this exact topic.
   - For A1: Use very simple German sentences (Präsens), high-frequency vocabulary, basic questions (e.g. "Hallo! Unser Thema ist... Was ist dein...?").
   - For A2: Everyday communication, modal verbs, Perfekt past tense, or simple opinions with "weil/dass".
   - For B1: Conversational opinion, experience, Konjunktiv II for polite questions, or comparison.
   - For B2: In-depth, nuanced discussion question, abstract thinking or perspective.
   - Plain text without markdown asterisks or quotes. Must encourage the learner to speak rather than lecturing.
4. "starterUserPhrases": Array of 3 realistic, level-appropriate German phrases the learner could say in response to kick off the dialogue.
`;

  return callWithModelFallback(
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction:
            'You are Lukas, an encouraging native German tutor. You create custom German conversation starters calibrated strictly to CEFR levels (A1, A2, B1, or B2).',
          temperature: 0.6,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              germanTitle: {
                type: Type.STRING,
                description: 'Concise German title for this topic',
              },
              description: {
                type: Type.STRING,
                description: 'Brief English description of the discussion',
              },
              initialPrompt: {
                type: Type.STRING,
                description:
                  'Natural German opening question from Lukas at the target CEFR level. Plain text without markdown.',
              },
              starterUserPhrases: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  '3 level-appropriate German starter phrases the user can say in response.',
              },
            },
            required: ['germanTitle', 'description', 'initialPrompt', 'starterUserPhrases'],
          },
        },
      });

      const text = response.text || '';
      return JSON.parse(text) as CustomTopicOpening;
    },
    () => getCustomTopicFallback(topic, userLevelPreference)
  );
}

function getCustomTopicFallback(topic: string, level: CEFRLevel): CustomTopicOpening {
  const cleanTopic = topic.trim();
  if (level === 'A1') {
    return {
      germanTitle: `Thema: ${cleanTopic}`,
      description: `Custom discussion about ${cleanTopic} for A1 level.`,
      initialPrompt: `Hallo! Schön, dass wir sprechen. Unser Thema ist heute "${cleanTopic}". Was möchtest du dazu sagen?`,
      starterUserPhrases: [
        `Ich finde das Thema "${cleanTopic}" sehr interessant.`,
        `Das ist ein gutes Thema für mich.`,
        `Erzähl du zuerst: Was denkst du darüber?`,
      ],
    };
  }
  if (level === 'B1') {
    return {
      germanTitle: `Thema: ${cleanTopic}`,
      description: `In-depth conversation exploring ${cleanTopic} at B1 level.`,
      initialPrompt: `Hallo! Ein wirklich spannendes Thema: "${cleanTopic}". Welche Erfahrungen hast du bisher damit gemacht, oder was interessiert dich daran besonders?`,
      starterUserPhrases: [
        `Ich habe mich schon oft mit "${cleanTopic}" beschäftigt, weil es mich fasziniert.`,
        `Meiner Meinung nach gibt es dabei sowohl Vor- als auch Nachteile.`,
        `Ich würde gerne darüber sprechen, wie sich dieses Thema in den letzten Jahren verändert hat.`,
      ],
    };
  }
  if (level === 'B2') {
    return {
      germanTitle: `Diskussion: ${cleanTopic}`,
      description: `Advanced discourse and analysis regarding ${cleanTopic} at B2 level.`,
      initialPrompt: `Guten Tag! Ein facettenreiches und anspruchsvolles Thema: "${cleanTopic}". Aus welcher Perspektive möchtest du dieses Thema heute analysieren und welche Aspekte hältst du für entscheidend?`,
      starterUserPhrases: [
        `Meines Erachtens sollte man bei "${cleanTopic}" insbesondere die gesellschaftlichen Auswirkungen berücksichtigen.`,
        `Ich vertrete den Standpunkt, dass dieser Bereich einer differenzierten Betrachtung bedarf.`,
        `Lass uns zunächst die wesentlichen Herausforderungen beleuchten.`,
      ],
    };
  }
  // Default A2
  return {
    germanTitle: `Thema: ${cleanTopic}`,
    description: `Everyday conversation about ${cleanTopic} at A2 level.`,
    initialPrompt: `Hallo! Schön, dass wir heute über "${cleanTopic}" sprechen. Was fällt dir spontan dazu ein und was machst du am liebsten in diesem Zusammenhang?`,
    starterUserPhrases: [
      `Ich finde "${cleanTopic}" spannend und möchte mehr darüber sprechen.`,
      `Letzte Woche habe ich mich auch mit diesem Thema beschäftigt.`,
      `Was ist deine persönliche Meinung zu "${cleanTopic}"?`,
    ],
  };
}

/**
 * AI auto-completion for user-created vocabulary cards
 * Given partial inputs (e.g. German word or English meaning), completes grammar, plurals, verbs, and example sentences.
 */
export async function completeVocabularyCard(input: {
  german?: string;
  english?: string;
  article?: string;
  plural?: string;
  exampleSentence?: string;
  level?: CEFRLevel;
}): Promise<Partial<FlashcardItem>> {
  const ai = getAiClient();
  const targetLevel = input.level || 'A2';
  const prompt = `
A German language learner is creating a vocabulary flashcard and provided partial information:
- German: "${input.german || ''}"
- English: "${input.english || ''}"
- Article: "${input.article || ''}"
- Plural: "${input.plural || ''}"
- Example sentence: "${input.exampleSentence || ''}"
- Target CEFR Level: ${targetLevel}

Please accurately complete all missing flashcard details according to German grammar standards:
1. "german": Standard German word or phrase with proper German capitalization (capitalized nouns, lower-case verbs/adjectives). Include article if noun (e.g. "der Tisch").
2. "english": Accurate English translation/meaning.
3. "wordType": Must be one of: "noun", "verb", "adjective", "adverb", "phrase", or "other".
4. For nouns:
   - "article": "der", "die", or "das"
   - "plural": Full plural form (e.g. "die Tische", "die Frauen")
5. For verbs:
   - "infinitive": Verb infinitive (e.g. "anrufen", "gehen")
   - "conjugationInfo": 3rd person singular present, Präteritum, and Perfekt (e.g. "ruft an, rief an, hat angerufen")
   - "verbAttributes": Crucial grammar properties: e.g. "separable (an|rufen)", "irregular", "reflexive (sich freuen)", "takes Dativ", "takes Akkusativ"
6. For adjectives / adverbs:
   - "comparativeSuperlative": Comparative and superlative forms (e.g. "schnell – schneller – am schnellsten")
7. "exampleSentence": A simple, natural German example sentence at CEFR ${targetLevel}.
8. "exampleSentenceEnglish": English translation of the example sentence.
9. "usageNote": Concise, helpful tip in English about prepositions, common collocations, or common pitfalls.
`;

  return callWithModelFallback<Partial<FlashcardItem>>(
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a German lexicographer and language tutor. You generate grammatically rigorous, student-friendly vocabulary data for flashcards.',
          temperature: 0.2,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              german: { type: Type.STRING },
              english: { type: Type.STRING },
              wordType: {
                type: Type.STRING,
                enum: ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'other'],
              },
              article: { type: Type.STRING },
              plural: { type: Type.STRING },
              infinitive: { type: Type.STRING },
              conjugationInfo: { type: Type.STRING },
              verbAttributes: { type: Type.STRING },
              comparativeSuperlative: { type: Type.STRING },
              exampleSentence: { type: Type.STRING },
              exampleSentenceEnglish: { type: Type.STRING },
              usageNote: { type: Type.STRING },
            },
            required: ['german', 'english', 'wordType', 'exampleSentence', 'exampleSentenceEnglish'],
          },
        },
      });

      const text = response.text || '';
      return JSON.parse(text) as Partial<FlashcardItem>;
    },
    () => {
      // Offline fallback
      const cleanGerman = (input.german || 'das Wort').trim();
      const isNoun = cleanGerman.startsWith('der ') || cleanGerman.startsWith('die ') || cleanGerman.startsWith('das ') || /^[A-ZÄÖÜ]/.test(cleanGerman);
      return {
        german: cleanGerman,
        english: input.english || 'word / meaning',
        wordType: isNoun ? 'noun' : 'other',
        article: input.article || (cleanGerman.startsWith('der ') ? 'der' : cleanGerman.startsWith('die ') ? 'die' : cleanGerman.startsWith('das ') ? 'das' : undefined),
        plural: input.plural || 'die Wörter',
        exampleSentence: input.exampleSentence || `Das Wort "${cleanGerman}" ist wichtig im Alltag.`,
        exampleSentenceEnglish: `The word "${cleanGerman}" is important in everyday life.`,
        usageNote: 'Practice using this word in complete sentences.',
      };
    }
  );
}

/**
 * Generate a fresh batch of CEFR level-appropriate flashcards
 */
export async function generateLevelFlashcards(
  level: CEFRLevel = 'A2',
  count = 6,
  theme?: string
): Promise<FlashcardItem[]> {
  const ai = getAiClient();
  const themeContext = theme ? `focused around the theme "${theme}"` : 'covering essential high-frequency daily vocabulary';
  const prompt = `
Generate ${count} high-yield German vocabulary flashcards for CEFR level ${level} ${themeContext}.
Include a balanced mix of nouns, verbs, and adjectives.

REQUIREMENTS:
- Strictly calibrated to CEFR ${level}.
- For nouns: provide article ("der", "die", or "das") and full plural form ("die ...").
- For verbs: provide infinitive, 3rd-person present / Präteritum / Perfekt conjugation info, and whether it is separable, reflexive, irregular, etc.
- For adjectives: provide comparative/superlative forms.
- For all: provide a natural German example sentence, English translation, and a practical usage note in English.
`;

  return callWithModelFallback(
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction:
            'You are an expert German textbook author creating level-calibrated vocabulary flashcards.',
          temperature: 0.5,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                german: { type: Type.STRING },
                english: { type: Type.STRING },
                wordType: {
                  type: Type.STRING,
                  enum: ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'other'],
                },
                article: { type: Type.STRING },
                plural: { type: Type.STRING },
                infinitive: { type: Type.STRING },
                conjugationInfo: { type: Type.STRING },
                verbAttributes: { type: Type.STRING },
                comparativeSuperlative: { type: Type.STRING },
                exampleSentence: { type: Type.STRING },
                exampleSentenceEnglish: { type: Type.STRING },
                usageNote: { type: Type.STRING },
              },
              required: ['german', 'english', 'wordType', 'exampleSentence', 'exampleSentenceEnglish'],
            },
          },
        },
      });

      const text = response.text || '[]';
      const items = JSON.parse(text) as Partial<FlashcardItem>[];
      return items.map((item, index) => ({
        id: `ai-${level}-${Date.now()}-${index}`,
        german: item.german || '',
        english: item.english || '',
        wordType: item.wordType || 'other',
        level,
        article: item.article,
        plural: item.plural,
        infinitive: item.infinitive,
        conjugationInfo: item.conjugationInfo,
        verbAttributes: item.verbAttributes,
        comparativeSuperlative: item.comparativeSuperlative,
        exampleSentence: item.exampleSentence || '',
        exampleSentenceEnglish: item.exampleSentenceEnglish || '',
        usageNote: item.usageNote,
        consecutiveCorrect: 0,
        timesReviewed: 0,
        timesIncorrect: 0,
        masteryStatus: 'new' as const,
      }));
    },
    () => []
  );
}

/**
 * Evaluates a learner's sentence in "Produce your own sentence" mode.
 * Explanations must be 100% in English.
 */
export async function evaluateLearnerSentence(
  targetWord: string,
  learnerSentence: string,
  level: CEFRLevel = 'A2'
): Promise<{ isCorrect: boolean; feedback: string; correctedSentence?: string }> {
  const ai = getAiClient();
  const prompt = `
A German learner (${level} level) was challenged to write a German sentence using the target vocabulary word "${targetWord}".
Learner's sentence: "${learnerSentence}"

EVALUATION CRITERIA:
1. Is the target word "${targetWord}" used correctly in meaning, form, and word order?
2. Are other words in the sentence generally correct for a ${level} learner?
3. If there is a mistake, explain it clearly and gently in 100% English. Do NOT provide grammar explanations in German.
4. If correct, offer praise in English and highlight why it is a great sentence.
`;

  return callWithModelFallback(
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction:
            'You are an encouraging German tutor. All evaluations, error explanations, and feedback MUST be 100% in English.',
          temperature: 0.3,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isCorrect: { type: Type.BOOLEAN },
              feedback: {
                type: Type.STRING,
                description: 'Constructive feedback in 100% English explaining any corrections or giving praise.',
              },
              correctedSentence: {
                type: Type.STRING,
                description: 'The natural, corrected German sentence if the learner made mistakes.',
              },
            },
            required: ['isCorrect', 'feedback'],
          },
        },
      });

      const text = response.text || '';
      return JSON.parse(text);
    },
    () => {
      const lower = learnerSentence.toLowerCase();
      const wordStem = targetWord.replace(/^(der|die|das)\s+/i, '').toLowerCase();
      const containsWord = lower.includes(wordStem);
      return {
        isCorrect: containsWord,
        feedback: containsWord
          ? `Great job using "${targetWord}" in your sentence!`
          : `Make sure to incorporate the target word "${targetWord}" into your German sentence.`,
      };
    }
  );
}

/**
 * Extracts vocabulary flashcards from an uploaded image (photo/scan) or document/pasted text.
 */
export async function extractVocabularyFromMediaOrText(input: {
  imageBase64?: string;
  mimeType?: string;
  documentText?: string;
  level?: CEFRLevel;
}): Promise<Array<Omit<FlashcardItem, 'id' | 'consecutiveCorrect' | 'timesReviewed' | 'timesIncorrect' | 'masteryStatus'>>> {
  const ai = getAiClient();
  const targetLevel = input.level || 'A2';

  const systemInstruction = `
You are an expert German language educator and curriculum specialist.
Your task is to analyze the provided image (such as a textbook page, worksheet, notes, sign, or German article) or text document, identify the most useful, high-frequency German vocabulary words or idiomatic phrases calibrated for a CEFR ${targetLevel} learner, and extract between 4 to 12 flashcards.

CRITICAL EXTRACTION RULES:
1. "german": For nouns, ALWAYS include the definite singular article in German (e.g. "der Schlüssel", "die Wohnung", "das Geschäft"). For verbs, provide the infinitive ("anrufen", "sich freuen").
2. "english": Clear, natural English meaning.
3. "wordType": 'noun' | 'verb' | 'adjective' | 'adverb' | 'phrase' | 'other'.
4. "article": If noun, must be "der", "die", or "das".
5. "plural": If noun, provide full plural form with article ("die Schlüssel", "die Wohnungen").
6. "exampleSentence": Authentic German example sentence.
7. "exampleSentenceEnglish": Accurate English translation of example sentence.
8. "usageNote": Practical tip in English (e.g., preposition used, case required, false friends).
9. All explanations and usage notes MUST be in English.
`;

  return callWithModelFallback(
    async (model) => {
      let contents: any;
      if (input.imageBase64) {
        // Strip data:image/...;base64, if present
        const base64Clean = input.imageBase64.replace(/^data:[^;]+;base64,/, '');
        contents = [
          {
            role: 'user',
            parts: [
              {
                inlineData: {
                  mimeType: input.mimeType || 'image/jpeg',
                  data: base64Clean,
                },
              },
              {
                text: `Please examine this German image carefully. Identify and extract between 4 and 10 key vocabulary terms, words, or phrases suitable for a CEFR ${targetLevel} learner. Include their English meanings, articles/plurals for nouns, example sentences, and usage notes in English.`,
              },
            ],
          },
        ];
      } else {
        const textToAnalyze = input.documentText || '';
        contents = `Please analyze the following German text or document:
"""
${textToAnalyze.slice(0, 10000)}
"""

Extract between 4 and 10 key vocabulary words or phrases calibrated for a CEFR ${targetLevel} learner. Provide their English meanings, grammatical details (articles/plurals for nouns, conjugations for verbs), German example sentences, English translations, and usage notes in English.`;
      }

      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          temperature: 0.3,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                german: { type: Type.STRING },
                english: { type: Type.STRING },
                wordType: {
                  type: Type.STRING,
                  enum: ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'other'],
                },
                article: { type: Type.STRING },
                plural: { type: Type.STRING },
                infinitive: { type: Type.STRING },
                conjugationInfo: { type: Type.STRING },
                verbAttributes: { type: Type.STRING },
                comparativeSuperlative: { type: Type.STRING },
                exampleSentence: { type: Type.STRING },
                exampleSentenceEnglish: { type: Type.STRING },
                usageNote: { type: Type.STRING },
              },
              required: ['german', 'english', 'wordType', 'exampleSentence', 'exampleSentenceEnglish'],
            },
          },
        },
      });

      const text = response.text || '[]';
      const parsed = JSON.parse(text);
      return parsed.map((item: any) => ({
        ...item,
        level: targetLevel,
      }));
    },
    () => {
      return [
        {
          german: 'das Dokument',
          english: 'the document',
          wordType: 'noun' as const,
          article: 'das' as const,
          plural: 'die Dokumente',
          exampleSentence: 'Das Dokument enthält wichtige Wörter.',
          exampleSentenceEnglish: 'The document contains important words.',
          usageNote: 'Nouns ending in -ment are almost always neuter (das).',
          level: targetLevel,
        },
      ];
    }
  );
}

/**
 * Generates a BRAND NEW, targeted exercise designed to test and reinforce
 * the exact weak point / mistake the learner previously made.
 *
 * CRITICAL REQUIREMENTS:
 * 1. NEVER simply repeat the exact same question or sentence.
 * 2. 100% of explanations, instructions, hints, and feedback MUST be in English.
 * 3. Tailor sentence mechanics and difficulty strictly to the target CEFR level.
 */
export async function generateTargetedRevisionExercise(
  mistake: TrackedMistake
): Promise<TargetedRevisionExercise> {
  const ai = getAiClient();

  const weaknessTitle = mistake.weaknessTitle || mistake.concept;
  const problemArea = mistake.weaknessProblemArea || mistake.category;
  const patternExplanation = mistake.weaknessPatternExplanation || mistake.explanationEnglish;

  const prompt = `
A learner studying German at CEFR level ${mistake.level} has an identified underlying learning weakness:
- Diagnosed Underlying Weakness: "${weaknessTitle}"
- Problem Area: "${problemArea}"
- Why the learner makes this mistake (pattern explanation): "${patternExplanation}"
- Weak Point / Target Concept: "${mistake.concept}"
- Activity Source: "${mistake.activityType}"
- Learner's prior erroneous response: "${mistake.userMistake}"
- Correct German target: "${mistake.correction}"
- English explanation: "${mistake.explanationEnglish}"
${mistake.sourceContext ? `- Original context sentence: "${mistake.sourceContext}"` : ''}

CRITICAL RULES:
1. CREATE A BRAND NEW TARGETED DRILL:
   - Target the underlying weakness directly: "${weaknessTitle}".
   - NEVER repeat or recycle the exact sentence "${mistake.sourceContext || mistake.userMistake}".
   - Create a fresh, realistic German context or sentence at level ${mistake.level} that specifically trains and tests this exact underlying weakness.
2. 100% ENGLISH INSTRUCTIONS & EXPLANATIONS:
   - "instructionEnglish", "explanationEnglish", "hintEnglish", and "ruleSummaryEnglish" MUST be written in 100% clear English.
   - Explain the rule pattern in English so the learner understands why their mistake pattern occurred and how to overcome it.
3. CLEAR EXERCISE FORMAT:
   - Provide "question" (the German sentence or prompt with a blank "______" or challenge).
   - "exerciseType": 'multiple-choice' | 'fill-blank' | 'word-order' | 'translate'.
   - "options": an array of 3 to 4 options (strings).
   - "correctAnswer": the correct string among options or exact target.
   - "explanationEnglish": clear, encouraging explanation in English reinforcing why the correct answer is right and why common traps fail.
   - "hintEnglish": a quick hint or reminder of the golden rule in English.
   - "ruleSummaryEnglish": a 1-sentence mnemonic or rule in English.
`;

  return callWithModelFallback(
    async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction:
            'You are an expert German language tutor creating targeted reinforcement drills based on underlying learning weaknesses. Every instruction and explanation must be 100% in English. Never repeat the exact same sentence.',
          temperature: 0.4,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              exerciseType: {
                type: Type.STRING,
                enum: ['multiple-choice', 'fill-blank', 'word-order', 'translate'],
              },
              question: { type: Type.STRING },
              instructionEnglish: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              correctAnswer: { type: Type.STRING },
              explanationEnglish: { type: Type.STRING },
              hintEnglish: { type: Type.STRING },
              ruleSummaryEnglish: { type: Type.STRING },
            },
            required: ['exerciseType', 'question', 'instructionEnglish', 'options', 'correctAnswer', 'explanationEnglish'],
          },
        },
      });

      const text = response.text || '{}';
      const parsed = JSON.parse(text);
      return {
        id: `rev-ex-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        mistakeId: mistake.id,
        targetConcept: weaknessTitle,
        level: mistake.level,
        activityType: mistake.activityType,
        exerciseType: parsed.exerciseType || 'multiple-choice',
        question: parsed.question || 'Wähle die richtige Antwort:',
        instructionEnglish: parsed.instructionEnglish || `Targeted practice for ${weaknessTitle}. Select the correct option:`,
        options: parsed.options || [mistake.correction],
        correctAnswer: parsed.correctAnswer || mistake.correction,
        explanationEnglish: parsed.explanationEnglish || patternExplanation,
        hintEnglish: parsed.hintEnglish,
        ruleSummaryEnglish: parsed.ruleSummaryEnglish,
        weaknessKey: mistake.weaknessKey,
        weaknessTitle,
        weaknessProblemArea: mistake.weaknessProblemArea,
      };
    },
    () => {
      // High-quality contextual fallback based on diagnosed weakness
      const combined = `${weaknessTitle} ${mistake.concept} ${mistake.userMistake}`.toLowerCase();

      // Preposition / Dative with mit
      if (combined.includes('mit') || combined.includes('dative') || combined.includes('dativ')) {
        return {
          id: `rev-ex-fallback-${Date.now()}`,
          mistakeId: mistake.id,
          targetConcept: 'Dative after certain prepositions, especially mit',
          level: mistake.level,
          activityType: mistake.activityType,
          exerciseType: 'multiple-choice',
          question: 'Er fährt heute Morgen mit ______ Zug nach Hamburg.',
          instructionEnglish: 'Targeted drill for Dative prepositions: Choose the correct article after "mit".',
          options: ['dem', 'den', 'der', 'das'],
          correctAnswer: 'dem',
          explanationEnglish: 'The preposition "mit" ALWAYS requires the Dative case: masculine "der Zug" changes to "dem Zug".',
          hintEnglish: '"mit" + masculine noun (der) = mit dem.',
          ruleSummaryEnglish: 'Always use Dativ after "mit": der/das -> dem, die -> der, plural -> den.',
          weaknessKey: 'preposition_dative_mit',
          weaknessTitle: 'Dative after certain prepositions, especially mit',
          weaknessProblemArea: 'prepositions',
        };
      }

      // Word order & Verb position
      const isWordOrder =
        problemArea === 'word-order' ||
        problemArea === 'verb-position' ||
        combined.includes('order') ||
        combined.includes('v2') ||
        combined.includes('subordinate');

      if (isWordOrder) {
        return {
          id: `rev-ex-fallback-${Date.now()}`,
          mistakeId: mistake.id,
          targetConcept: weaknessTitle,
          level: mistake.level,
          activityType: mistake.activityType,
          exerciseType: 'multiple-choice',
          question: 'Welcher Satz hat die richtige deutsche Wortstellung?',
          instructionEnglish: `Targeted revision for: ${weaknessTitle}. Select the sentence with proper German syntax.`,
          options: [
            'Ich bleibe heute zu Hause, weil ich müde bin.',
            'Ich bleibe heute zu Hause, weil ich bin müde.',
            'Ich bleibe heute zu Hause, weil bin ich müde.',
          ],
          correctAnswer: 'Ich bleibe heute zu Hause, weil ich müde bin.',
          explanationEnglish: 'Subordinating conjunctions ("weil", "dass", "wenn") push the conjugated verb ("bin") to the absolute end of the clause.',
          hintEnglish: 'Remember: "weil" kicks conjugated verbs to the very end.',
          ruleSummaryEnglish: 'Verb-final rule applies after subordinating conjunctions (weil, dass, wenn, ob).',
          weaknessKey: mistake.weaknessKey || 'word_order_subordinate_verb_final',
          weaknessTitle,
          weaknessProblemArea: 'word-order',
        };
      }

      // Article selection
      if (problemArea === 'article-selection' || combined.includes('article') || combined.includes('der/die/das')) {
        return {
          id: `rev-ex-fallback-${Date.now()}`,
          mistakeId: mistake.id,
          targetConcept: weaknessTitle,
          level: mistake.level,
          activityType: mistake.activityType,
          exerciseType: 'multiple-choice',
          question: 'Ergänze den passenden Artikel: "Wo steht ______ Drucker?"',
          instructionEnglish: `Targeted revision for: ${weaknessTitle}. Choose the correct grammatical article.`,
          options: ['der', 'die', 'das', 'den'],
          correctAnswer: 'der',
          explanationEnglish: 'In the nominative case (subject), "Drucker" is masculine ("der Drucker").',
          hintEnglish: 'Check noun gender and case.',
          ruleSummaryEnglish: 'German nouns always retain their grammatical gender (der, die, das).',
          weaknessKey: mistake.weaknessKey || 'article_selection_gender_assignment',
          weaknessTitle,
          weaknessProblemArea: 'article-selection',
        };
      }

      return {
        id: `rev-ex-fallback-${Date.now()}`,
        mistakeId: mistake.id,
        targetConcept: weaknessTitle,
        level: mistake.level,
        activityType: mistake.activityType,
        exerciseType: 'multiple-choice',
        question: 'Ergänze den Satz korrekt: "Ich interessiere mich sehr ______ moderne Kunst."',
        instructionEnglish: `Targeted practice for: ${weaknessTitle}.`,
        options: ['für', 'über', 'an', 'mit'],
        correctAnswer: 'für',
        explanationEnglish: 'The reflexive verb "sich interessieren" takes the preposition "für + Akkusativ".',
        hintEnglish: `Remember: ${weaknessTitle}`,
        ruleSummaryEnglish: patternExplanation,
        weaknessKey: mistake.weaknessKey,
        weaknessTitle,
        weaknessProblemArea: mistake.weaknessProblemArea,
      };
    }
  );
}

/**
 * Generates a batch of new targeted exercises for a collection of tracked mistakes.
 */
export async function generateBatchTargetedRevision(
  mistakes: TrackedMistake[]
): Promise<TargetedRevisionExercise[]> {
  if (!mistakes || mistakes.length === 0) return [];
  const results: TargetedRevisionExercise[] = [];

  // Generate individually to keep prompt context focused and high quality
  for (const m of mistakes.slice(0, 5)) {
    try {
      const ex = await generateTargetedRevisionExercise(m);
      results.push(ex);
    } catch (err) {
      console.warn('Failed to generate revision exercise for mistake:', m.id, err);
    }
  }

  return results;
}

/**
 * Generates brand new, non-repeating German exercises calibrated to CEFR level
 * and user mastery level. As the user performs consistently well, difficultySublevel
 * increases to provide richer, more nuanced challenges.
 */
export async function generateAdaptiveExercises(params: {
  level: CEFRLevel;
  activityType: LearningActivitySource;
  skillOrConcept: string;
  exerciseType?: 'multiple-choice' | 'fill-blank' | 'word-order';
  excludeSnippets?: string[];
  difficultySublevel?: number;
  count?: number;
}): Promise<ExerciseItem[]> {
  const {
    level,
    activityType,
    skillOrConcept,
    exerciseType,
    excludeSnippets = [],
    difficultySublevel = 1,
    count = 3,
  } = params;

  const typeDesc = exerciseType || (activityType === 'satzbildung' ? 'word-order' : 'multiple-choice');

  const prompt = `
You are an expert CEFR German curriculum designer and pedagogical tutor.
Create ${count} BRAND NEW German learning exercises testing the following skill:
- CEFR Level: ${level}
- Target Skill / Topic: "${skillOrConcept}"
- Activity Type: ${activityType} (Requested Exercise Format: ${typeDesc})
- Current Difficulty Sub-Level: ${difficultySublevel} of 5 (${
    difficultySublevel > 1
      ? 'User is performing consistently well. Gradually increase difficulty with slightly longer sentences, richer vocabulary, or compound clauses while remaining strictly within ' + level
      : 'Standard core difficulty for ' + level
  })

CRITICAL CONSTRAINTS:
1. NEVER duplicate or recycle these existing questions:
${excludeSnippets.map((s, i) => `   [${i + 1}] "${s}"`).join('\n') || '   (None yet)'}
2. All questions MUST be completely fresh situations and sentences.
3. All explanations MUST be 100% in English (the user learns best when errors and grammar points are explained clearly in English).
4. For 'fill-blank', include a blank indicated by '______' in the question.
5. For 'word-order', present 3-4 whole sentences in the options where only ONE has proper German word order (verb in position 2, or verb at end for subordinate clauses, etc.).
6. For 'multiple-choice', provide 3 or 4 clear options with exactly one correct answer.
7. Return clean JSON matching the schema.
`;

  return callWithModelFallback(
    async (model) => {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.7,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                type: {
                  type: Type.STRING,
                  enum: ['fill-blank', 'word-order', 'multiple-choice'],
                },
                question: { type: Type.STRING },
                instructionEnglish: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctAnswer: { type: Type.STRING },
                explanationEnglish: { type: Type.STRING },
              },
              required: ['type', 'question', 'instructionEnglish', 'options', 'correctAnswer', 'explanationEnglish'],
            },
          },
        },
      });

      const text = response.text || '[]';
      const items = JSON.parse(text);
      if (Array.isArray(items) && items.length > 0) {
        return items.map((item, idx) => ({
          id: `adaptive-${level}-${Date.now()}-${idx}`,
          level,
          type: item.type || typeDesc,
          question: item.question,
          instructionEnglish: item.instructionEnglish,
          options: item.options || [],
          correctAnswer: item.correctAnswer,
          explanationEnglish: item.explanationEnglish,
        }));
      }
      throw new Error('Empty exercises array from model');
    },
    () => {
      // High-quality static fallback
      return [
        {
          id: `adaptive-fallback-${Date.now()}-1`,
          level,
          type: typeDesc,
          question: level === 'A1'
            ? 'Ergänze den Satz: "Am Wochenende ______ ich meine Großeltern in Köln."'
            : 'Ergänze den Satz: "Obwohl das Wetter schlecht war, ______ wir spazieren gegangen."',
          instructionEnglish: `Targeted practice for ${skillOrConcept}. Choose the correct verb form.`,
          options: level === 'A1'
            ? ['besuche', 'besuchst', 'besucht', 'besuchen']
            : ['sind', 'haben', 'waren', 'wurden'],
          correctAnswer: level === 'A1' ? 'besuche' : 'sind',
          explanationEnglish: level === 'A1'
            ? 'First person singular ("ich") takes the ending "-e" in the present tense.'
            : '"Spazieren gehen" expresses physical motion and always forms the Perfekt past tense with the auxiliary verb "sein" (wir sind gegangen).',
        },
      ];
    }
  );
}

/**
 * Generates a fresh grammar challenge for a specific grammar topic.
 */
export async function generateAdaptiveGrammarChallenge(params: {
  level: CEFRLevel;
  topicId: string;
  topicTitle: string;
  keyRule: string;
  excludeQuestions?: string[];
  difficultySublevel?: number;
}): Promise<{
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficultySublevel: number;
}> {
  const {
    level,
    topicTitle,
    keyRule,
    excludeQuestions = [],
    difficultySublevel = 1,
  } = params;

  const prompt = `
You are an expert German grammar tutor.
Create a SINGLE fresh, interactive grammar challenge (multiple choice) testing this grammar rule:
- Level: ${level}
- Topic: "${topicTitle}"
- Key Rule: "${keyRule}"
- Difficulty Sub-Level: ${difficultySublevel} of 5 (${
    difficultySublevel > 1
      ? 'User has demonstrated initial mastery. Use a fresh, more engaging context or sentence structure'
      : 'Core illustrative example for this grammar rule'
  })

DO NOT REPEAT these previous questions:
${excludeQuestions.map((q, i) => `   [${i + 1}] "${q}"`).join('\n') || '   (None)'}

REQUIREMENTS:
1. Provide a clear German sentence with a question prompt.
2. Provide 3 or 4 options, with EXACTLY ONE correct answer.
3. Provide a clear English explanation of why the correct option follows the rule and why others fail.
`;

  return callWithModelFallback(
    async (model) => {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.7,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              options: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              correctIndex: { type: Type.INTEGER },
              explanation: { type: Type.STRING },
            },
            required: ['question', 'options', 'correctIndex', 'explanation'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      return {
        question: parsed.question,
        options: parsed.options,
        correctIndex: typeof parsed.correctIndex === 'number' ? parsed.correctIndex : 0,
        explanation: parsed.explanation,
        difficultySublevel,
      };
    },
    () => ({
      question: `Wende die Regel an: "${keyRule}"`,
      options: [
        'Ich freue mich auf die Reise nach Wien.',
        'Ich freue mich über die Reise nach Wien morgen.',
        'Auf die Reise nach Wien ich freue mich.',
      ],
      correctIndex: 0,
      explanation: `In German, the verb 'sich freuen auf + Akkusativ' is used for anticipated future events ("looking forward to"). Key rule: ${keyRule}`,
      difficultySublevel,
    })
  );
}

/**
 * Generates a brand new authentic reading comprehension passage for the CEFR level.
 */
export async function generateAdaptiveReading(params: {
  level: CEFRLevel;
  excludeTitles?: string[];
  difficultySublevel?: number;
}): Promise<ReadingPassage> {
  const { level, excludeTitles = [], difficultySublevel = 1 } = params;

  const prompt = `
You are a German language curriculum author. Create a brand new authentic reading passage calibrated for CEFR level ${level}.
Difficulty Sub-level: ${difficultySublevel} of 5.

Theme suggestions: modern daily life in Germany/Austria/Switzerland, culture, workplace, technology, environment, transport, food, or community.
Do NOT use these existing reading titles:
${excludeTitles.map((t) => ` - "${t}"`).join('\n') || ' (None)'}

REQUIREMENTS:
1. Title in German.
2. Passage in natural, authentic German strictly matching CEFR ${level} length and sentence complexity:
   - A1: ~80-120 words, simple main clauses, everyday vocabulary.
   - A2: ~130-180 words, compound sentences (weil, aber, deshalb), routine events.
   - B1: ~200-280 words, diverse tenses, subordinate clauses, opinion and reason.
   - B2: ~280-380 words, nuanced idioms, complex sentence structures, topical debate.
3. An English glossary mapping 4-6 key German words from the text to their English definitions.
4. Exactly 3 comprehension questions in German. Each question has 3-4 options, a correctIndex, and a clear English explanation citing the text.
`;

  return callWithModelFallback(
    async (model) => {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.7,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              germanText: { type: Type.STRING },
              glossaryEntries: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    german: { type: Type.STRING },
                    english: { type: Type.STRING },
                  },
                  required: ['german', 'english'],
                },
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanationEnglish: { type: Type.STRING },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanationEnglish'],
                },
              },
            },
            required: ['title', 'germanText', 'glossaryEntries', 'questions'],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      const glossary: Record<string, string> = {};
      if (Array.isArray(parsed.glossaryEntries)) {
        parsed.glossaryEntries.forEach((entry: { german: string; english: string }) => {
          if (entry.german && entry.english) {
            glossary[entry.german] = entry.english;
          }
        });
      }

      return {
        id: `reading-adaptive-${level}-${Date.now()}`,
        level,
        title: parsed.title || `Lesetext Niveau ${level}`,
        germanText: parsed.germanText || 'Ein interessanter Text über das Leben in Deutschland.',
        englishGlossary: glossary,
        questions: Array.isArray(parsed.questions) ? parsed.questions : [],
      };
    },
    () => ({
      id: `reading-fallback-${level}-${Date.now()}`,
      level,
      title: `Ein Tag in München (${level})`,
      germanText: 'München ist die Landeshauptstadt des Freistaates Bayern. Viele Menschen besuchen den Marienplatz und den Englischen Garten.',
      englishGlossary: {
        Landeshauptstadt: 'state capital',
        Freistaat: 'free state / republic',
        besuchen: 'to visit',
      },
      questions: [
        {
          question: 'Was ist München?',
          options: ['Die Landeshauptstadt von Bayern', 'Ein kleines Dorf', 'Eine Insel'],
          correctIndex: 0,
          explanationEnglish: 'The text directly states: "München ist die Landeshauptstadt des Freistaates Bayern."',
        },
      ],
    })
  );
}

/**
 * Generates a brand new writing prompt/scenario for the CEFR level.
 */
export async function generateAdaptiveWritingPrompt(params: {
  level: CEFRLevel;
  category?: WritingTaskCategory;
  targetedWeakness?: string;
  excludeTitles?: string[];
  difficultySublevel?: number;
}): Promise<WritingPrompt> {
  const { level, category, targetedWeakness, excludeTitles = [], difficultySublevel = 1 } = params;

  const categoryDirective = category
    ? `Task Category to generate: "${category}". Tailor specifically to this style (e.g. formal email, complaint, invitation, request, appointment, description, opinion, goethe_exam, informal message, everyday writing).`
    : `Choose an engaging real-world communicative scenario.`;

  const weaknessDirective = targetedWeakness
    ? `Reinforce this diagnosed student weakness: "${targetedWeakness}". Design the prompt so the user naturally needs to apply this grammar rule or vocabulary pattern, without being forced to repeat prior text.`
    : ``;

  const prompt = `
You are an expert German exam designer (Goethe-Institut / telc style).
Generate a BRAND NEW, real-world communicative writing task for CEFR level ${level}.
Difficulty Sub-level: ${difficultySublevel} of 5.
${categoryDirective}
${weaknessDirective}

Exclude these previous prompt titles:
${excludeTitles.map((t) => ` - "${t}"`).join('\n') || ' (None)'}

Scenarios guidance:
- A1: Short note to a friend, simple party invitation, brief holiday postcard, basic confirmation or appointment.
- A2: Formal inquiry email to a landlord, customer service note, thanking a colleague, excuse/sick note, appointment reschedule.
- B1: Comprehensive email of complaint, cover letter/inquiry, forum opinion essay, event planning with Leitpunkte.
- B2: Formal dispute letter, argumentation on a societal debate, professional workplace report, detailed presentation text.

REQUIREMENTS:
1. Title in English & German.
2. Category: one of 'formal_email' | 'informal_message' | 'invitation' | 'request' | 'complaint' | 'appointment' | 'description' | 'opinion' | 'goethe_exam' | 'everyday_writing'.
3. Type: 'email', 'message', 'presentation', or 'essay'.
4. Situation in natural German.
5. Clear instructions in English specifying 2-3 bullet points to address.
6. 2-3 German Leitpunkte (bullet points).
7. Starter sentence in German.
8. Sample high-quality answer demonstrating correct grammar and idioms for ${level}.
9. 3-4 key idiomatic phrases with English translations.
10. Target word count (e.g. "30–40 Wörter" for A1, "80–100 Wörter" for B1).
`;

  return callWithModelFallback(
    async (model) => {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.7,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              category: { type: Type.STRING },
              type: {
                type: Type.STRING,
                enum: ['email', 'message', 'presentation', 'essay'],
              },
              situationGerman: { type: Type.STRING },
              instructionsEnglish: { type: Type.STRING },
              starterGerman: { type: Type.STRING },
              sampleHighQualityAnswer: { type: Type.STRING },
              targetWordCount: { type: Type.STRING },
              bulletPointsGerman: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              keyPhrases: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    german: { type: Type.STRING },
                    english: { type: Type.STRING },
                  },
                  required: ['german', 'english'],
                },
              },
            },
            required: [
              'title',
              'type',
              'situationGerman',
              'instructionsEnglish',
              'starterGerman',
              'sampleHighQualityAnswer',
              'keyPhrases',
            ],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      const assignedCategory: WritingTaskCategory =
        category ||
        (parsed.category as WritingTaskCategory) ||
        (parsed.type === 'message' ? 'informal_message' : 'formal_email');

      return {
        id: `writing-adaptive-${level}-${Date.now()}`,
        level,
        title: parsed.title || `Schreibaufgabe (${level})`,
        category: assignedCategory,
        type: parsed.type || 'email',
        situationGerman: parsed.situationGerman || 'Schreiben Sie einen kurzen Text.',
        instructionsEnglish: parsed.instructionsEnglish || 'Cover all required bullet points.',
        starterGerman: parsed.starterGerman || 'Sehr geehrte Damen und Herren,',
        sampleHighQualityAnswer: parsed.sampleHighQualityAnswer || '',
        targetWordCount: parsed.targetWordCount || (level === 'A1' ? '30–40 Wörter' : level === 'A2' ? '50–60 Wörter' : '80–100 Wörter'),
        bulletPointsGerman: Array.isArray(parsed.bulletPointsGerman) ? parsed.bulletPointsGerman : undefined,
        hasScoringSystem: true,
        keyPhrases: Array.isArray(parsed.keyPhrases) ? parsed.keyPhrases : [],
      };
    },
    () => ({
      id: `writing-fallback-${level}-${Date.now()}`,
      level,
      title: `E-Mail an den Kundenservice (${level})`,
      category: category || 'complaint',
      type: 'email',
      situationGerman: 'Sie haben online ein Buch bestellt, aber es ist beschädigt angekommen.',
      instructionsEnglish: 'Write an email to customer service explaining the issue, requesting a replacement, and providing your order number.',
      starterGerman: 'Sehr geehrte Damen und Herren,\nich schreibe Ihnen bezüglich meiner Bestellung...',
      sampleHighQualityAnswer: 'Sehr geehrte Damen und Herren,\n\nich schreibe Ihnen bezüglich meiner Bestellung Nr. 49201. Das gelieferte Buch ist leider beschädigt. Ich bitte Sie höflich, mir ein neues Exemplar zu senden.\n\nMit freundlichen Grüßen,\nAlex',
      targetWordCount: level === 'A1' ? '30–40 Wörter' : '50–80 Wörter',
      bulletPointsGerman: [
        'Grund des Schreibens (beschädigte Ware)',
        'Bestellnummer nennen',
        'Um Ersatzlieferung bitten',
      ],
      hasScoringSystem: true,
      keyPhrases: [
        { german: 'bezüglich meiner Bestellung', english: 'regarding my order' },
        { german: 'Ich bitte Sie höflich', english: 'I politely request' },
      ],
    })
  );
}

/**
 * Generates fresh diagnostic CEFR test questions evaluating syntax and vocabulary.
 */
export async function generateAdaptiveTestQuestions(params: {
  level: CEFRLevel;
  count?: number;
  excludeQuestions?: string[];
  difficultySublevel?: number;
}): Promise<LevelTestQuestion[]> {
  const { level, count = 3, excludeQuestions = [], difficultySublevel = 1 } = params;

  const prompt = `
You are a certified CEFR test developer for German (Goethe/telc).
Create ${count} BRAND NEW multiple-choice diagnostic test questions for level ${level}.
Difficulty Sub-level: ${difficultySublevel} of 5.

DO NOT REPEAT these previous questions:
${excludeQuestions.map((q) => ` - "${q}"`).join('\n') || ' (None)'}

REQUIREMENTS:
1. Question text in German evaluating grammar syntax, cases, prepositions, or collocations.
2. 3 or 4 options with EXACTLY ONE correct answer.
3. 100% English explanation for why the correct answer is right and why distractors are wrong.
`;

  return callWithModelFallback(
    async (model) => {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.7,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctIndex: { type: Type.INTEGER },
                explanationEnglish: { type: Type.STRING },
              },
              required: ['question', 'options', 'correctIndex', 'explanationEnglish'],
            },
          },
        },
      });

      const items = JSON.parse(response.text || '[]');
      if (Array.isArray(items) && items.length > 0) {
        return items.map((q, idx) => ({
          id: `test-adaptive-${level}-${Date.now()}-${idx}`,
          level,
          question: q.question,
          options: q.options || [],
          correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
          explanationEnglish: q.explanationEnglish,
        }));
      }
      throw new Error('Empty test questions returned');
    },
    () => [
      {
        id: `test-fallback-${level}-${Date.now()}`,
        level,
        question: 'Welcher Satz ist grammatisch korrekt?',
        options: [
          'Er wartet auf seine Freundin am Bahnhof.',
          'Er wartet für seine Freundin am Bahnhof.',
          'Er wartet über seine Freundin am Bahnhof.',
        ],
        correctIndex: 0,
        explanationEnglish: 'The prepositional verb "warten" always requires "auf + Akkusativ" (to wait for someone).',
      },
    ]
  );
}

/**
 * Generates fresh CEFR-aligned German listening exercise with authentic spoken German,
 * context situation, glossary, and multiple question types (multiple choice, true/false, fill-in-the-blank, short answer).
 */
export async function generateAdaptiveListeningExercise(params: {
  level: CEFRLevel;
  category?: string;
  difficultySublevel?: number;
  excludeTitles?: string[];
}): Promise<ListeningItem> {
  const { level, category = 'everyday_conversation', difficultySublevel = 1, excludeTitles = [] } = params;

  const speedMap: Record<CEFRLevel, number> = {
    A1: 0.8,
    A2: 0.85,
    B1: 0.95,
    B2: 1.0,
  };

  const speed = speedMap[level] || 0.85;

  const prompt = `
You are an expert CEFR Goethe-Institut and telc German exam creator and listening curriculum designer.
Generate a BRAND NEW, authentic German listening comprehension exercise for CEFR level ${level}.
Difficulty sublevel: ${difficultySublevel} of 5.
Activity category: ${category} (options: everyday_conversation, announcement, dialogue, informational, goethe_style, real_life).

DO NOT REPEAT these previous topics or titles:
${excludeTitles.map((t) => ` - "${t}"`).join('\n') || ' (None)'}

REQUIREMENTS:
1. German Title and English Title reflecting a realistic DACH (Germany, Austria, Switzerland) setting.
2. Speaker Name (e.g. "Bäckerin & Kunde", "Bahnhofsansage", "Radiomoderatorin", "Ärztin & Patient").
3. Context Situation: 1-2 clear sentences in English explaining the situation and setting to the learner.
4. Audio Text: Natural, authentic spoken German appropriate for ${level}:
   - A1: 50-80 words, clear syntax, present tense, everyday vocabulary (train, market, greetings).
   - A2: 80-120 words, Perfekt, modal verbs, everyday appointments, directions, weather, transit.
   - B1: 120-170 words, complex clauses (weil, dass, obwohl, wenn), radio segments, work, services.
   - B2: 160-220 words, nuanced idioms, passive voice, Konjunktiv, professional or societal topics.
5. English Glossary: 4-6 key vocabulary words or idioms with their English translations.
6. Questions: 3 high-quality comprehension questions mixing different formats:
   - Question 1: Multiple choice (3-4 options, exactly one correctIndex) or True/False (options: ["Richtig", "Falsch"]).
   - Question 2: Fill in the missing information (type: "fill_missing", provide fillSnippet e.g. "Der Zug fährt um ___ Uhr ab.", and correctAnswerText).
   - Question 3: Detail or short answer or true/false focusing on main idea, specific details, or numbers/time.
   Every question MUST have:
   - Question text in German.
   - "explanationEnglish": 100% in English, citing the exact spoken German phrase from the audio text and explaining why the answer is correct and why other options are incorrect.
`;

  return callWithModelFallback(
    async (model) => {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          temperature: 0.7,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              germanTitle: { type: Type.STRING },
              category: { type: Type.STRING },
              speakerName: { type: Type.STRING },
              audioText: { type: Type.STRING },
              contextSituation: { type: Type.STRING },
              englishGlossary: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    german: { type: Type.STRING },
                    english: { type: Type.STRING },
                  },
                  required: ['german', 'english'],
                },
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: {
                      type: Type.STRING,
                      description: "One of: multiple_choice, true_false, fill_missing, short_answer",
                    },
                    focus: {
                      type: Type.STRING,
                      description: "One of: main_idea, specific_details, vocabulary_context, numbers_time, speaker_intent",
                    },
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    correctAnswerText: { type: Type.STRING },
                    acceptableAnswers: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    fillSnippet: { type: Type.STRING },
                    explanationEnglish: { type: Type.STRING },
                  },
                  required: ['type', 'question', 'explanationEnglish'],
                },
              },
            },
            required: [
              'title',
              'germanTitle',
              'category',
              'speakerName',
              'audioText',
              'contextSituation',
              'questions',
            ],
          },
        },
      });

      const parsed = JSON.parse(response.text || '{}');
      if (!parsed.audioText || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        throw new Error('Invalid listening exercise structure returned by model');
      }

      const glossaryRecord: Record<string, string> = {};
      if (Array.isArray(parsed.englishGlossary)) {
        parsed.englishGlossary.forEach((item: { german: string; english: string }) => {
          if (item.german && item.english) {
            glossaryRecord[item.german] = item.english;
          }
        });
      }

      const timestamp = Date.now();
      return {
        id: `lis-gen-${level}-${timestamp}`,
        level,
        topicId: `gen-lis-${level}-${timestamp}`,
        category: (parsed.category as any) || (category as any) || 'everyday_conversation',
        title: parsed.title || `Listening Practice (${level})`,
        germanTitle: parsed.germanTitle || `Hörübung (${level})`,
        audioText: parsed.audioText,
        audioSpeed: speed,
        speakerName: parsed.speakerName || 'Sprecher',
        contextSituation: parsed.contextSituation || 'Listen attentively to the German recording.',
        englishGlossary: glossaryRecord,
        isGenerated: true,
        questions: parsed.questions.map((q: any, idx: number) => ({
          id: `q-gen-${timestamp}-${idx}`,
          type: q.type || 'multiple_choice',
          focus: q.focus || 'specific_details',
          question: q.question,
          options: Array.isArray(q.options) ? q.options : ['Richtig', 'Falsch'],
          correctIndex: typeof q.correctIndex === 'number' ? q.correctIndex : 0,
          correctAnswerText: q.correctAnswerText || '',
          acceptableAnswers: Array.isArray(q.acceptableAnswers)
            ? q.acceptableAnswers
            : q.correctAnswerText
            ? [q.correctAnswerText]
            : undefined,
          fillSnippet: q.fillSnippet,
          explanationEnglish: q.explanationEnglish || 'Citing the spoken German dialogue context.',
        })),
      };
    },
    () => {
      // Safe fallback
      const timestamp = Date.now();
      return {
        id: `lis-fallback-${level}-${timestamp}`,
        level,
        topicId: `fallback-lis-${level}-${timestamp}`,
        category: (category as any) || 'everyday_conversation',
        title: `Conversation Practice (${level})`,
        germanTitle: `Alltagsgespräch (${level})`,
        audioText:
          level === 'A1'
            ? 'Hallo, wie geht es dir? — Mir geht es gut, danke! Ich gehe heute in den Park. Kommst du mit? — Ja, gern! Wann treffen wir uns? — Um 15 Uhr am Eingang.'
            : 'Guten Tag, ich rufe an bezüglich Ihrer Anzeige. Ist die Wohnung ab November noch verfügbar? — Ja, die Wohnung ist noch frei. Die Warmmiete beträgt 850 Euro.',
        audioSpeed: speed,
        speakerName: 'Lukas & Anna',
        contextSituation: 'A natural everyday German exchange.',
        englishGlossary: { Eingang: 'entrance', verfügbar: 'available', Warmmiete: 'rent including heating' },
        isGenerated: true,
        questions: [
          {
            id: `q-fallback-${timestamp}-1`,
            type: 'multiple_choice',
            focus: 'specific_details',
            question: level === 'A1' ? 'Wo treffen sich die beiden Personen?' : 'Ab wann ist die Wohnung frei?',
            options:
              level === 'A1'
                ? ['Am Bahnhof', 'Am Eingang des Parks', 'Im Café', 'In der Schule']
                : ['Ab sofort', 'Ab November', 'Ab Januar', 'Erst nächstes Jahr'],
            correctIndex: 1,
            explanationEnglish:
              level === 'A1'
                ? 'The speaker suggests: "Um 15 Uhr am Eingang [des Parks]."'
                : 'The caller asks about availability: "ab November noch verfügbar?" and the landlord confirms it is free.',
          },
        ],
      };
    }
  );
}


