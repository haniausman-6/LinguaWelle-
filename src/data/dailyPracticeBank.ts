import type { CEFRLevel, FlashcardItem } from '../types.ts';

export const DAILY_TOPICS: Record<CEFRLevel, string[]> = {
  A1: ['Präsens', 'Verbposition', 'Artikel', 'Akkusativ', 'Negation', 'Modalverben', 'Trennbare Verben', 'Personalpronomen', 'Fragen', 'Plural'],
  A2: ['Perfekt', 'Präteritum', 'Dativ', 'Wechselpräpositionen', 'weil und dass', 'Komparativ', 'Reflexive Verben', 'Modalverben', 'Adjektivendungen', 'Nebensätze'],
  B1: ['Genitiv', 'Adjektivdeklination', 'Passiv', 'Passiv mit Modalverben', 'Konjunktiv II', 'Plusquamperfekt', 'Präteritum', 'Infinitiv mit zu', 'um/ohne/statt zu', 'Lassen', 'Relativsätze', 'weil/da/obwohl/trotzdem', 'deshalb/deswegen/sodass', 'Temporalsätze'],
  B2: ['Passivvarianten', 'Partizipialattribute', 'Konjunktiv I', 'Konjunktiv II', 'Nominalisierung', 'Nomen-Verb-Verbindungen', 'Zweiteilige Konnektoren', 'Modalpartikeln', 'Erweiterte Relativsätze', 'Subjektive Modalverben'],
};

export type QuestionSection = 'grammar' | 'translation' | 'revision';
export interface DailyQuestion {
  section: QuestionSection;
  topic: string;
  prompt: string;
  options: string[];
  answer: string;
  acceptedAnswers?: string[];
  explanation: string;
  example: string;
  hint?: string;
  format: 'choice' | 'order' | 'typed';
  challenge?: boolean;
}
export interface DailyWritingTask {
  title: string;
  instructions: string;
  points: string[];
  words: string;
  model?: string;
}
export interface TopicStat {
  accuracy: number;
  attempts: number;
  sessions: number;
  difficulty: number;
  stage: string;
}
export interface DailyRequest {
  level: CEFRLevel;
  topics: string[];
  count: number;
  stats?: Record<string, Partial<TopicStat>>;
  weak?: string[];
  vocabulary?: (string | Partial<FlashcardItem>)[];
  previous?: string[];
  seed?: string;
  extra?: boolean;
  translationDifficulty?: number;
}
export interface GeneratedDailyPractice {
  questions: DailyQuestion[];
  writing: DailyWritingTask;
  source: 'ai' | 'practice-bank';
  notice?: string;
}

export function normalizeAnswer(value: string): string {
  return value.trim().normalize('NFC').replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').replace(/[.!?]$/, '').toLocaleLowerCase('de');
}

export function questionKey(question: Pick<DailyQuestion, 'prompt' | 'answer'>): string {
  return `${question.prompt} [answer: ${question.answer}]`;
}

export function answersMatch(question: DailyQuestion, answer: string): boolean {
  const normalized = normalizeAnswer(answer);
  return [question.answer, ...(question.acceptedAnswers || [])].some(value => normalizeAnswer(value) === normalized);
}

export function normalizeDailyRequest(input: unknown): DailyRequest {
  if (!input || typeof input !== 'object') throw new Error('Choose a learning level and at least one topic.');
  const body = input as Record<string, unknown>;
  if (!['A1', 'A2', 'B1', 'B2'].includes(String(body.level))) throw new Error('Choose a level from A1 to B2.');
  const level = body.level as CEFRLevel;
  const topics = Array.isArray(body.topics) ? [...new Set(body.topics.filter((topic): topic is string => typeof topic === 'string' && DAILY_TOPICS[level].includes(topic)))] : [];
  if (!topics.length) throw new Error('Choose at least one grammar topic.');
  const minimum = body.extra ? Math.max(6, topics.length * 2) : Math.max(20, topics.length * 2);
  const requested = Number(body.count);
  const count = Math.min(30, Math.max(minimum, Number.isFinite(requested) ? Math.floor(requested) : minimum));
  const stats: Record<string, Partial<TopicStat>> = {};
  if (body.stats && typeof body.stats === 'object') {
    for (const topic of DAILY_TOPICS[level]) {
      const stat = (body.stats as Record<string, Partial<TopicStat>>)[topic];
      if (stat && typeof stat === 'object') stats[topic] = {
        difficulty: Math.min(4, Math.max(1, Number(stat.difficulty) || 1)),
        accuracy: Math.min(1, Math.max(0, Number(stat.accuracy) || 0)),
        attempts: Math.max(0, Number(stat.attempts) || 0),
      };
    }
  }
  return {
    level, topics, count, stats, extra: body.extra === true,
    translationDifficulty: Math.min(4, Math.max(1, Number(body.translationDifficulty) || 1)),
    weak: Array.isArray(body.weak) ? body.weak.filter((topic): topic is string => typeof topic === 'string' && DAILY_TOPICS[level].includes(topic)) : [],
    vocabulary: Array.isArray(body.vocabulary) ? body.vocabulary.slice(0, 100) : [],
    previous: Array.isArray(body.previous) ? body.previous.filter((value): value is string => typeof value === 'string').slice(0, 300) : [],
    seed: typeof body.seed === 'string' ? body.seed.slice(0, 100) : String(Date.now()),
  };
}

function randomFor(seed: string): () => number {
  let state = 2166136261;
  for (const letter of seed) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state += 0x6D2B79F5;
    let value = Math.imul(state ^ (state >>> 15), state | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(values: T[], random = Math.random): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

type Template = Omit<DailyQuestion, 'section' | 'topic'>;
function choice(prompt: string, answer: string, wrong: string[], explanation: string, example?: string, hint?: string): Template {
  const naturalExample = prompt.replace(/^(Last week|Yesterday|Last summer|Last year|If only there were more time|If things had been different|If it had been possible|Only once|Every time|Formal reported speech|I am almost certain):\s*/, '').replace(/ asks politely:/, ' fragt höflich:').replace(/ encourages /, ' ermutigt ');
  return { prompt, answer, options: [answer, ...wrong], explanation, example: example || naturalExample.replace('___', answer), hint, format: 'choice' };
}
function order(prompt: string, chunks: string[], explanation: string, alternatives?: string[]): Template {
  return { prompt, answer: chunks.join(' '), options: chunks, explanation, example: chunks.join(' '), acceptedAnswers: alternatives, format: 'order' };
}

const names = ['Lena', 'Mara', 'Jonas', 'Amir', 'Sofia', 'Emil', 'Nora', 'Felix', 'Mila', 'Leon'];
const days = ['am Montag', 'am Dienstag', 'am Mittwoch', 'am Donnerstag', 'am Freitag', 'am Samstag', 'am Sonntag'];
const places = ['in Berlin', 'in Hamburg', 'in Köln', 'in Bonn', 'in Bremen', 'in Leipzig'];
const objects = ['den Termin', 'den Unterricht', 'den Kurs', 'den Ausflug', 'den Besuch', 'den Workshop'];

/** Authored sentence patterns; variations change people, times and contexts, not grammar rules. */
function grammarTemplate(level: CEFRLevel, topic: string, variant: number, difficulty = 1): Template {
  const person = names[variant % names.length];
  const friend = names[(variant + 3) % names.length];
  const day = days[Math.floor(variant / names.length) % days.length];
  const place = places[Math.floor(variant / 3) % places.length];
  const object = objects[Math.floor(variant / 2) % objects.length];
  const alternative = Math.floor(variant / 7) % 2 === 1;
  const context = `${person} ${day}`;

  if (level === 'B1' && difficulty >= 3) {
    // These stay attached to the original concept so stronger topics can move on independently.
    const bridgeTopics: Record<string, string> = {
      Genitiv: 'Nominalisierung', Adjektivdeklination: 'Partizipialattribute',
      Passiv: 'Passivvarianten', 'Konjunktiv II': 'Konjunktiv II', Relativsätze: 'Erweiterte Relativsätze',
    };
    if (difficulty >= 4 && bridgeTopics[topic]) return { ...grammarTemplate('B2', bridgeTopics[topic], variant), challenge: true };
    switch (topic) {
      case 'Genitiv': return choice(`Die Umsetzung ___ Vorschlags von ${person} wurde ${day} sorgfältig vorbereitet.`, 'des neuen', ['dem neuen', 'den neuen', 'der neuen'], 'Vorschlag is masculine. The genitive phrase is des neuen Vorschlags, with -en on the adjective and -s on the noun.');
      case 'Adjektivdeklination': return choice(`${person} arbeitet ${day} trotz ___ Bedingungen zuverlässig.`, 'schwieriger', ['schwierigen', 'schwierige', 'schwieriges'], 'trotz takes the genitive. Without an article, a plural adjective has the strong ending -er.');
      case 'Passiv': return choice(`Der Vorschlag von ${person} ist ${day} bereits berücksichtigt ___.`, 'worden', ['geworden', 'werden', 'wurde'], 'The perfect of the process passive uses sein + past participle + worden, without ge-.');
      case 'Passiv mit Modalverben': return choice(`Der Termin mit ${person} hätte ${day} früher verschoben ___ müssen.`, 'werden', ['worden', 'geworden', 'wird'], 'In the unreal past, the modal passive uses hätte + past participle + werden + müssen.');
      case 'Konjunktiv II': return choice(`If it had been possible: ${person} hätte ${day} gern geholfen, wenn ${person} mehr Zeit ___ hätte.`, 'gehabt', ['haben', 'hatte', 'hat'], 'An unreal condition about the past uses hätte + past participle: Zeit gehabt hätte.');
      case 'Plusquamperfekt': return choice(`Nachdem ${person} ${day} nach Hause zurückgekehrt ___, kümmerte sich ${person} um die Unterlagen.`, 'war', ['hatte', 'ist', 'wäre'], 'zurückkehren uses sein. Its past perfect is war zurückgekehrt, before a second past event.');
      case 'Präteritum': return choice(`Last year: ${person} ___ ${day} den Vorschlag ab, weil die Voraussetzungen fehlten.`, 'lehnte', ['lehnt', 'ablehnte', 'abgelehnt'], 'ablehnen is separable. In a main clause its simple past is lehnte … ab.');
      case 'Infinitiv mit zu': return choice(`${person} hat ${day} vor, die Entscheidung noch einmal ___.`, 'zu überdenken', ['überzudenken', 'überdenken zu', 'übergedacht'], 'überdenken has an inseparable prefix. Put zu before the entire infinitive: zu überdenken.');
      case 'um/ohne/statt zu': return choice(`${person} verschob ${day} den Termin, ohne die anderen darüber ___.`, 'zu informieren', ['informieren zu', 'informiert', 'zu informiert'], 'ohne … zu uses an infinitive clause. darüber refers back to the change of appointment.');
      case 'Lassen': return choice(`${person} hat ${day} das Fahrrad reparieren ___.`, 'lassen', ['gelassen', 'zu lassen', 'lässt'], 'When lassen is used with another infinitive, its perfect uses the double infinitive: hat reparieren lassen.');
      case 'Relativsätze': return choice(`Die Kollegin, ___ Entscheidung ${person} ${day} berücksichtigt, übernimmt die Verantwortung.`, 'deren', ['dessen', 'der', 'die'], 'deren is the possessive relative pronoun referring to a feminine noun: the colleague whose decision …');
      case 'weil/da/obwohl/trotzdem': return order(`Build the sentence. Start with “Obwohl”.`, ['Obwohl', `${person} ${day} zuverlässig gearbeitet hatte,`, 'musste', 'die Entscheidung überdacht werden.'], 'obwohl takes verb-final order; hatte follows the past participle. The main clause begins with musste.');
      case 'deshalb/deswegen/sodass': return order(`Build the sentence. Start with “Die Voraussetzungen”.`, ['Die Voraussetzungen', `waren ${day} nicht erfüllt,`, 'sodass', `${person} den Termin verschieben musste.`], 'sodass introduces a result. The conjugated modal musste comes after the infinitive in its subordinate clause.');
      case 'Temporalsätze': return choice(`Nachdem ${person} ${day} die Voraussetzungen geprüft hatte, ___ ${person} eine Entscheidung.`, 'traf', ['treffen', 'getroffen', 'trifft zu'], 'The earlier action uses the past perfect; the later action can use the simple past traf.');
    }
  }

  if (level === 'A1') {
    switch (topic) {
      case 'Präsens': return alternative
        ? choice(`${person} und ${friend} ___ ${place}.`, 'wohnen', ['wohnt', 'wohnst', 'wohne'], 'Two people form a plural subject, so the verb takes the -en ending.')
        : choice(`${person} ___ ${place}.`, 'wohnt', ['wohnen', 'wohnst', 'wohne'], 'A name is a third-person singular subject. wohnen becomes wohnt.');
      case 'Verbposition': return order(`Build the sentence. Start with “${person}”.`, [person, 'lernt', day, 'Deutsch.'], 'In a statement, the conjugated verb is in the second position.');
      case 'Artikel': return alternative
        ? choice(`${person} sagt ${day}: „___ Buch ist interessant.“`, 'Das', ['Der', 'Die', 'Den'], 'Buch is neuter: das Buch.')
        : choice(`${person} sagt ${day}: „___ Schule ist hier.“`, 'Die', ['Der', 'Das', 'Den'], 'Schule is feminine: die Schule.');
      case 'Akkusativ': return choice(`${person} kauft ${day} ___ Apfel.`, 'einen', ['ein', 'einem', 'einer'], 'The thing being bought is the direct object. Masculine ein becomes einen in the accusative.');
      case 'Negation': return alternative
        ? choice(`${person} trinkt ${day} ___ Kaffee.`, 'keinen', ['keinem', 'keine', 'kein'], 'Use kein to negate a noun without an article. Kaffee is masculine and the direct object: keinen Kaffee.')
        : choice(`${person} kommt ${day} ___.`, 'nicht', ['kein', 'keine', 'keinen'], 'Use nicht to negate the action of coming.');
      case 'Modalverben': return order(`Build the sentence. Start with “${person}”.`, [person, 'möchte', day, 'Deutsch lernen.'], 'The conjugated modal verb is second; the other verb stays in the infinitive at the end.');
      case 'Trennbare Verben': return choice(`${person} steht ${day} um sieben Uhr ___.`, 'auf', ['zu', 'mit', 'über'], 'aufstehen means to get up. In a main clause, its prefix auf moves to the end.');
      case 'Personalpronomen': return choice(`${person} spricht ${day} mit ${friend}: „___ lernst Deutsch.“`, 'Du', ['Ich', 'Er', 'Wir'], 'The ending -st matches du, the informal singular “you”.');
      case 'Fragen': return order(`Ask a question. Start with “Wann”.`, ['Wann', 'kommt', person, `${day}?`], 'In a question with a question word, the verb follows that word.');
      case 'Plural': return alternative
        ? choice(`${person} hat ${day} zwei ___.`, 'Bücher', ['Buch', 'Buchen', 'Buchs'], 'The plural of das Buch is die Bücher, with an umlaut.')
        : choice(`${person} sieht ${day} drei ___.`, 'Kinder', ['Kind', 'Kinds', 'Kinden'], 'The plural of das Kind is die Kinder.');
    }
  }
  if (level === 'A2') {
    switch (topic) {
      case 'Perfekt': return alternative
        ? choice(`${person} ___ ${day} nach Berlin gefahren.`, 'ist', ['hat', 'wird', 'sind'], 'fahren uses sein in the perfect when it describes a change of location.')
        : choice(`${person} hat ${day} Deutsch ___.`, 'gelernt', ['lernen', 'lernte', 'gelernen'], 'The perfect uses haben or sein plus a past participle. lernen becomes gelernt.');
      case 'Präteritum': return choice(`Last week: ${person} ___ ${day} krank.`, 'war', ['gewesen', 'sein', 'wart'], 'The simple past of sein for a singular name is war.');
      case 'Dativ': return choice(`${person} hilft ${day} ___ Nachbarin.`, 'der', ['die', 'den', 'das'], 'helfen always takes a dative object. Feminine die becomes der.');
      case 'Wechselpräpositionen': return alternative
        ? choice(`${person} legt das Buch ${day} auf ___ Tisch.`, 'den', ['dem', 'der', 'des'], 'legen describes movement towards a position: auf takes the accusative, den Tisch.')
        : choice(`Das Buch von ${person} liegt ${day} auf ___ Tisch.`, 'dem', ['den', 'der', 'des'], 'liegen describes a fixed location: auf takes the dative, dem Tisch.');
      case 'weil und dass': return order(`Build the sentence. Start with “${person}”.`, [person, `bleibt ${day} zu Hause,`, 'weil', `${friend} krank ist.`], 'weil introduces a subordinate clause, where the conjugated verb comes last.');
      case 'Komparativ': return choice(`${person} lernt ${day} ___ als gestern.`, 'länger', ['lang', 'am längsten', 'längste'], 'Use a comparative with als. lang becomes länger.');
      case 'Reflexive Verben': return choice(`${person} freut ___ ${day} auf den Kurs.`, 'sich', ['mich', 'dich', 'uns'], 'sich freuen auf uses a reflexive pronoun. A third-person name takes sich.');
      case 'Modalverben': return choice(`Yesterday: ${person} ___ ${day} lange arbeiten.`, 'musste', ['müssen', 'gemusst', 'müsst'], 'musste is the simple past of müssen for a singular subject.');
      case 'Adjektivendungen': return choice(`${person} kauft ${day} einen ___ Pullover.`, 'blauen', ['blau', 'blauer', 'blaues'], 'After einen, an adjective describing a masculine accusative noun takes -en.');
      case 'Nebensätze': return order(`Build the sentence. Start with “Wenn”.`, ['Wenn', `${person} ${day} Zeit hat,`, 'besucht', `${person} ${friend}.`], 'A subordinate clause can occupy the first position. The main clause then starts with its verb.');
    }
  }
  if (level === 'B1') {
    switch (topic) {
      case 'Genitiv': return alternative
        ? choice(`${person} berücksichtigt ${day} die Wünsche ___ Kundin.`, 'der', ['die', 'den', 'das'], 'The wishes belong to the customer. The feminine genitive article is der: die Wünsche der Kundin.')
        : choice(`${person} berücksichtigt ${day} die Entscheidung ___ Lehrers.`, 'des', ['dem', 'den', 'der'], 'Possession uses the genitive: des Lehrers. Masculine nouns usually also gain -s or -es.');
      case 'Adjektivdeklination': return alternative
        ? choice(`${person} arbeitet ${day} mit einem ___ Kollegen.`, 'zuverlässigen', ['zuverlässiger', 'zuverlässiges', 'zuverlässige'], 'After einem, the adjective takes -en. mit requires the dative.')
        : choice(`${person} braucht ${day} eine ___ Lösung.`, 'zuverlässige', ['zuverlässigen', 'zuverlässiger', 'zuverlässiges'], 'The feminine accusative after eine takes an adjective ending in -e.');
      case 'Passiv': return alternative
        ? choice(`Der Kurs von ${person} ___ ${day} verschoben.`, 'wird', ['hat', 'ist sich', 'werden'], 'The process passive uses werden plus the past participle. A singular subject takes wird.')
        : order(`Build the sentence. Start with “Die Entscheidung”.`, ['Die Entscheidung', 'wird', day, `von ${person} getroffen.`], 'The process passive uses a conjugated form of werden and a past participle at the end.');
      case 'Passiv mit Modalverben': return choice(`Der Termin mit ${person} muss ${day} verschoben ___.`, 'werden', ['wird', 'geworden', 'worden'], 'With a modal verb, the passive ends with past participle + werden: muss verschoben werden.');
      case 'Konjunktiv II': return alternative
        ? choice(`If only there were more time: Wenn ${person} mehr Zeit ___, würde ${person} ${day} helfen.`, 'hätte', ['hatte', 'hat', 'haben'], 'An unreal condition uses hätte. The result commonly uses würde plus the infinitive.')
        : choice(`${person} asks politely: „___ Sie ${object} verschieben?“`, 'Könnten', ['Konnten', 'Könnt', 'Gekonnt'], 'Könnten Sie …? is a polite request. The umlaut distinguishes könnten from the past tense konnten.');
      case 'Plusquamperfekt': return choice(`Nachdem ${person} ${day} die Aufgabe erledigt ___, ging ${person} nach Hause.`, 'hatte', ['hat', 'hätte', 'haben'], 'The first event happened before another past event. Use hatte + past participle for the earlier action.');
      case 'Präteritum': return alternative
        ? choice(`Last summer: ${person} ___ ${day} die Verantwortung für das Team.`, 'übernahm', ['übernimmt', 'übernehmen', 'übergenommen'], 'The simple past of übernehmen is übernahm. The separable pattern does not apply to übernehmen.')
        : choice(`Last year: ${person} ___ ${day} an die schwierige Entscheidung.`, 'dachte', ['denkte', 'denken', 'gedacht'], 'denken has the irregular simple past dachte.');
      case 'Infinitiv mit zu': return choice(`${person} versucht ${day}, ${object} ___.`, 'zu verschieben', ['verschieben zu', 'verschoben', 'zu verschiebt'], 'versuchen is followed by an infinitive clause with zu before the infinitive.');
      case 'um/ohne/statt zu': return alternative
        ? choice(`${person} ging ${day} nach Hause, ohne sich um die Aufgabe ___.`, 'zu kümmern', ['kümmern zu', 'kümmert', 'gekümmert'], 'ohne … zu describes an action that does not happen. The subject is shared with the main clause.')
        : choice(`${person} plant ${day} sorgfältig, um Fehler ___.`, 'zu vermeiden', ['vermeiden zu', 'vermieden', 'zu vermeidet'], 'um … zu states a purpose when both clauses have the same subject.');
      case 'Lassen': return choice(`${person} lässt ${day} das Fahrrad ___.`, 'reparieren', ['zu reparieren', 'repariert', 'reparierte'], 'lassen plus an infinitive means to have something done. Do not add zu.');
      case 'Relativsätze': return alternative
        ? choice(`${person} kennt eine Frau, ___ sich ${day} um die Kinder kümmert.`, 'die', ['der', 'den', 'das'], 'The relative pronoun is the subject of its clause and refers to a feminine noun: die.')
        : choice(`Das ist der Kollege, mit ___ ${person} ${day} arbeitet.`, 'dem', ['den', 'der', 'des'], 'mit requires dative. A masculine relative pronoun in the dative is dem.');
      case 'weil/da/obwohl/trotzdem': return alternative
        ? order(`Build the sentence. Start with “${person}”.`, [person, 'ist müde.', 'Trotzdem', 'übernimmt', `${person} die Verantwortung.`], 'trotzdem starts a main clause. The conjugated verb follows it directly.')
        : order(`Build the sentence. Start with “Obwohl”.`, ['Obwohl', `${person} ${day} wenig Zeit hat,`, 'hilft', `${person} dem Team.`], 'obwohl sends the verb to the end of its clause. The following main clause starts with the conjugated verb.');
      case 'deshalb/deswegen/sodass': return alternative
        ? order(`Build the sentence. Start with “${person}”.`, [person, `ist ${day} krank,`, 'sodass', 'der Kurs ausfällt.'], 'sodass introduces a consequence in a subordinate clause, with the verb at the end.')
        : order(`Build the sentence. Start with “${person}”.`, [person, `ist ${day} krank.`, 'Deshalb', 'wird', 'der Kurs verschoben.'], 'deshalb links two main clauses. It takes the first position, so the verb follows immediately.');
      case 'Temporalsätze': return alternative
        ? choice(`Every time: ___ ${person} ${day} Zeit hat, kümmert ${person} sich um den Garten.`, 'Wenn', ['Als', 'Seitdem als', 'Bevor als'], 'Use wenn for a repeated situation. als refers to a single situation in the past.')
        : choice(`Only once: ___ ${person} zum ersten Mal ${place} war, besuchte ${person} ${friend}.`, 'Als', ['Wenn', 'Jedes Mal wenn', 'Sobald wenn'], 'For a single event in the past, use als. zum ersten Mal makes the one-time meaning clear.');
    }
  }
  if (level === 'B2') {
    switch (topic) {
      case 'Passivvarianten': return alternative
        ? choice(`Die Aufgabe von ${person} ist ${day} noch ___.`, 'zu erledigen', ['erledigen zu', 'zu erledigt', 'erledigt zu'], 'sein + zu + infinitive can express something that needs to be done.')
        : choice(`Die Herausforderung von ${person} lässt sich ${day} leicht ___.`, 'bewältigen', ['zu bewältigen', 'bewältigt', 'bewältigte'], 'sich lassen + infinitive expresses possibility: it can be managed.');
      case 'Partizipialattribute': return choice(`Die ${day} von ${person} ___ Entscheidung wird morgen veröffentlicht.`, 'getroffene', ['getroffen', 'getroffener', 'getroffenes'], 'A past participle used before a noun takes an adjective ending: die getroffene Entscheidung.');
      case 'Konjunktiv I': return choice(`Formal reported speech: ${person} erklärt, ${person} ___ ${day} keine Zeit.`, 'habe', ['haben', 'gehabt', 'hätten'], 'In formal reported speech, habe is the third-person singular subjunctive form of haben.');
      case 'Konjunktiv II': return choice(`If things had been different: Wenn ${person} ${day} früher gekommen ___, hätte ${person} helfen können.`, 'wäre', ['würde', 'hat', 'ist'], 'An unreal condition in the past uses hätte/wäre + past participle. kommen uses wäre.');
      case 'Nominalisierung': return alternative
        ? choice(`___ der Entscheidung von ${person} wurde ${object} ${day} verschoben.`, 'Aufgrund', ['Weil', 'Obwohl', 'Deshalb'], 'Aufgrund can introduce a genitive noun phrase. weil and obwohl need a clause.')
        : choice(`Trotz ___ Bemühungen von ${person} blieb die Herausforderung ${day} ungelöst.`, 'großer', ['große', 'großen die', 'großes'], 'trotz normally takes the genitive. Without an article, the plural adjective takes -er.');
      case 'Nomen-Verb-Verbindungen': return choice(`${person} muss ${day} eine Entscheidung ___.`, 'treffen', ['machen', 'nehmen', 'stellen'], 'The standard expression is eine Entscheidung treffen, meaning to make a decision.');
      case 'Zweiteilige Konnektoren': return alternative
        ? choice(`${person} möchte ${day} entweder lernen ___ Sport treiben.`, 'oder', ['noch', 'als auch', 'sondern'], 'entweder pairs with oder to present two alternatives.')
        : choice(`${person} spricht ${day} sowohl Deutsch ___ Englisch.`, 'als auch', ['aber', 'noch', 'oder'], 'sowohl pairs with als auch to include both things.');
      case 'Modalpartikeln': return choice(`${person} encourages ${friend}: „Probier es ${day} doch ___!“`, 'mal', ['weil', 'denn dass', 'obwohl'], 'doch mal makes an invitation or suggestion sound warmer and less forceful.');
      case 'Erweiterte Relativsätze': return alternative
        ? choice(`${person} bekommt ${day} Unterstützung, ___ ${person} sich sehr freut.`, 'worüber', ['woran', 'womit', 'wofür'], 'sich freuen über describes pleasure about something. Referring to the whole preceding fact gives worüber.')
        : choice(`Der Kollege, ___ Vorschläge ${person} ${day} berücksichtigt, ist zuverlässig.`, 'dessen', ['deren', 'dem', 'den'], 'dessen expresses possession referring to a masculine or neuter noun: the colleague whose suggestions …');
      case 'Subjektive Modalverben': return choice(`I am almost certain: ${person} ___ ${day} zu Hause sein; das Licht ist an.`, 'muss', ['sollte zu', 'dürfen', 'könnt'], 'muss can express a strong deduction from evidence, not only an obligation.');
    }
  }
  throw new Error(`No practice pattern for ${level}: ${topic} (${context}, ${difficulty}).`);
}

const translationPairs: Record<CEFRLevel, [string, string, string][]> = {
  A1: [
    ['Ich lerne jeden Tag Deutsch.', 'I learn German every day.', 'The conjugated verb is second; every day is jeden Tag.'],
    ['Meine Schwester wohnt in Berlin.', 'My sister lives in Berlin.', 'Meine Schwester is the subject; wohnt agrees with the singular subject.'],
    ['Wir möchten einen Kaffee trinken.', 'We would like to drink a coffee.', 'möchten is followed by an infinitive at the end.'],
    ['Der Unterricht beginnt um neun Uhr.', 'The lesson starts at nine o’clock.', 'Use um for a clock time.'],
    ['Ich habe heute keine Zeit.', 'I have no time today.', 'Zeit is feminine, so negate it with keine.'],
    ['Kannst du mir bitte helfen?', 'Can you please help me?', 'helfen takes a dative object: mir.'],
    ['Am Samstag besuche ich meine Freundin.', 'On Saturday I visit my friend.', 'When the time expression comes first, the subject follows the verb.'],
    ['Das Buch liegt auf dem Tisch.', 'The book is on the table.', 'A location after auf takes the dative.'],
  ],
  A2: [
    ['Ich bin gestern nach Berlin gefahren.', 'I travelled to Berlin yesterday.', 'A change of location with fahren uses sein in the perfect.'],
    ['Wir bleiben zu Hause, weil es regnet.', 'We are staying at home because it is raining.', 'weil sends the conjugated verb to the end.'],
    ['Ich freue mich auf den Urlaub.', 'I am looking forward to the holiday.', 'sich freuen auf means to look forward to something.'],
    ['Dieser Kurs ist besser als der andere.', 'This course is better than the other one.', 'The irregular comparative of gut is besser; use als for comparisons.'],
    ['Kannst du mir bei der Aufgabe helfen?', 'Can you help me with the task?', 'helfen uses a dative person and bei + dative for the task.'],
    ['Ich muss morgen früher aufstehen.', 'I have to get up earlier tomorrow.', 'After müssen, the full infinitive aufstehen goes at the end.'],
    ['Wenn ich Zeit habe, lese ich ein Buch.', 'When I have time, I read a book.', 'A leading wenn clause is followed immediately by the main verb.'],
    ['Sie hat den Termin vergessen.', 'She forgot the appointment.', 'vergessen has the same form as its past participle and uses haben.'],
  ],
  B1: [
    ['Wir müssen die Entscheidung berücksichtigen.', 'We have to take the decision into account.', 'berücksichtigen takes a direct object; after müssen it remains an infinitive.'],
    ['Ich versuche, unnötige Fehler zu vermeiden.', 'I am trying to avoid unnecessary mistakes.', 'versuchen is followed by an infinitive with zu.'],
    ['Gute Vorbereitung ist eine wichtige Voraussetzung.', 'Good preparation is an important requirement.', 'Voraussetzung is feminine, so use eine wichtige Voraussetzung.'],
    ['Die Entscheidung muss morgen getroffen werden.', 'The decision has to be made tomorrow.', 'The passive with a modal ends in getroffen werden.'],
    ['Sie ist zuverlässig und übernimmt Verantwortung.', 'She is reliable and takes responsibility.', 'The standard expression is Verantwortung übernehmen.'],
    ['Ich kümmere mich um die neue Kollegin.', 'I am taking care of the new colleague.', 'sich kümmern um requires a reflexive pronoun and um + accusative.'],
    ['Obwohl es eine Herausforderung ist, gebe ich nicht auf.', 'Although it is a challenge, I am not giving up.', 'obwohl sends the verb to the end; the following main clause starts with its verb.'],
    ['Könnten wir den Termin bitte verschieben?', 'Could we please postpone the appointment?', 'Könnten wir …? is a polite suggestion.'],
    ['Wir planen sorgfältig, um Fehler zu verhindern.', 'We plan carefully in order to prevent mistakes.', 'um … zu expresses purpose with a shared subject.'],
    ['Nachdem sie die Verantwortung übernommen hatte, begann die Arbeit.', 'After she had taken responsibility, the work began.', 'The earlier event uses the past perfect: übernommen hatte.'],
    ['Wenn ich mehr Zeit hätte, würde ich dir helfen.', 'If I had more time, I would help you.', 'An unreal condition uses hätte, followed by würde + infinitive.'],
    ['Der Kollege, mit dem ich arbeite, ist zuverlässig.', 'The colleague I work with is reliable.', 'mit takes the dative relative pronoun dem.'],
  ],
  B2: [
    ['Die Herausforderung lässt sich gemeinsam bewältigen.', 'The challenge can be overcome together.', 'sich lassen + infinitive expresses possibility.'],
    ['Die gestern getroffene Entscheidung ist nachvollziehbar.', 'The decision made yesterday is understandable.', 'getroffene is a past participle used as an adjective.'],
    ['Er behauptet, er habe die Verantwortung übernommen.', 'He claims that he has taken responsibility.', 'Formal reported speech can use habe + past participle.'],
    ['Trotz sorgfältiger Planung musste der Termin verschoben werden.', 'Despite careful planning, the appointment had to be postponed.', 'trotz takes the genitive; the modal passive ends with verschoben werden.'],
    ['Je mehr ich übe, desto sicherer werde ich.', 'The more I practise, the more confident I become.', 'je … desto connects two comparative clauses.'],
    ['Wir sollten sowohl die Vorteile als auch die Nachteile berücksichtigen.', 'We should consider both the advantages and the disadvantages.', 'sowohl … als auch connects two parallel items.'],
    ['Hätte ich davon gewusst, hätte ich anders entschieden.', 'Had I known about it, I would have decided differently.', 'A conditional clause can omit wenn and put the verb first.'],
    ['Sie muss die Nachricht bereits gelesen haben.', 'She must have already read the message.', 'muss with a perfect infinitive expresses a deduction about the past.'],
  ],
};

function writingTask(request: DailyRequest, random: () => number): DailyWritingTask {
  const tasks: DailyWritingTask[] = [
    {
      title: 'A change of plans',
      instructions: 'Write an email in German to your language-course teacher. You cannot attend your next class and would like to arrange a solution. Use a suitable greeting and ending.',
      points: ['Explain why you cannot attend.', 'Suggest another time or ask for the lesson materials.', 'Offer to prepare the missed work and thank your teacher.'],
      words: '',
      model: 'Liebe Frau Weber,\n\nleider kann ich am Donnerstag nicht am Deutschkurs teilnehmen, weil ich einen wichtigen Termin beim Arzt habe. Der Termin wurde schon zweimal verschoben, deshalb möchte ich ihn diesmal unbedingt wahrnehmen.\n\nKönnten Sie mir bitte die Aufgaben und die neuen Wörter per E-Mail schicken? Ich würde den Stoff gern zu Hause nacharbeiten, damit ich in der nächsten Stunde wieder gut mitmachen kann. Falls es möglich ist, würde ich auch gern am Freitagskurs teilnehmen.\n\nBitte sagen Sie mir Bescheid, welche Lösung für Sie am besten ist. Vielen Dank für Ihr Verständnis und Ihre Unterstützung.\n\nMit freundlichen Grüßen\nMara',
    },
    {
      title: 'A helpful suggestion',
      instructions: 'Write a message in German to a friend who has just moved to your city and wants to learn German. Give practical advice and suggest studying together.',
      points: ['Welcome your friend and describe one local learning opportunity.', 'Suggest how to practise German in everyday life.', 'Arrange a time and place to study together.'],
      words: '',
      model: 'Liebe Anna,\n\nwie schön, dass du jetzt in meiner Stadt wohnst! Ich hoffe, du fühlst dich schon wohl. Du hast geschrieben, dass du gern einen Deutschkurs besuchen möchtest. Die Volkshochschule bietet gute Abendkurse an. Ich habe dort selbst gelernt und war sehr zufrieden.\n\nAußerdem könntest du in der Bibliothek einfache Bücher ausleihen und deutsche Filme mit Untertiteln ansehen. Im Alltag hilft es, beim Einkaufen kurze Gespräche zu führen, auch wenn du noch Fehler machst.\n\nWir könnten uns am Samstag um zehn Uhr in der Bibliothek treffen und gemeinsam lernen. Hast du Zeit? Danach können wir einen Kaffee trinken.\n\nLiebe Grüße\nMara',
    },
    {
      title: 'Your opinion matters',
      instructions: 'Your language class is discussing whether people learn better alone or with other people. Write a short contribution in German for the class forum.',
      points: ['State your opinion clearly.', 'Describe an experience and give a reason for your opinion.', 'Mention a possible disadvantage and suggest a solution.'],
      words: '',
      model: 'Meiner Meinung nach ist es hilfreich, mit anderen Menschen zu lernen. Als ich mit meinem Deutschkurs angefangen habe, war ich beim Sprechen sehr unsicher. In einer kleinen Lerngruppe konnte ich regelmäßig üben und Fragen stellen. Dadurch wurde ich mit der Zeit selbstbewusster.\n\nEin großer Vorteil ist, dass jeder etwas anderes gut kann. Wir erklären uns schwierige Regeln und motivieren einander. Allerdings ist es manchmal schwer, einen passenden Termin zu finden. Außerdem reden wir gelegentlich über andere Dinge.\n\nDeshalb sollten Lerngruppen feste Zeiten und klare Ziele vereinbaren. Für mich funktioniert eine Mischung am besten: Neue Wörter lerne ich allein, Gespräche übe ich mit anderen.',
    },
  ];
  const task = { ...tasks[Math.floor(random() * tasks.length)] };
  task.words = { A1: '30–50 words', A2: '60–80 words', B1: '100–120 words', B2: '150–180 words' }[request.level];
  if (request.level === 'A1') {
    task.instructions = 'Write a short message in German to a friend. Introduce yourself and invite your friend to study with you. Simple sentences are enough.';
    task.title = 'Let’s learn together';
    task.points = ['Say your name and where you live.', 'Say when you study German.', 'Suggest a day to meet.'];
    task.model = 'Hallo Anna,\n\nich heiße Mara und wohne in Berlin. Ich lerne jeden Tag Deutsch. Am Samstag habe ich Zeit. Möchtest du mit mir lernen? Wir können uns um zehn Uhr in der Bibliothek treffen. Ich freue mich!\n\nLiebe Grüße\nMara';
  } else if (request.level === 'A2') {
    task.instructions = 'Write an email in German to a friend. Tell them about your language course and invite them to join a study session.';
    task.title = 'My German course';
    task.points = ['Describe your course and when it takes place.', 'Explain what you enjoy or find difficult.', 'Invite your friend to study with you.'];
    task.model = 'Liebe Anna,\n\nich besuche seit zwei Wochen einen Deutschkurs. Der Unterricht findet am Montag und Mittwoch statt. Unsere Lehrerin ist sehr nett und erklärt alles gut. Mir gefallen die Gespräche in der Gruppe. Die Grammatik finde ich manchmal schwierig, deshalb übe ich auch zu Hause. Möchtest du am Samstag mit mir lernen? Wir können uns um zehn Uhr in der Bibliothek treffen. Bitte schreib mir, ob du Zeit hast.\n\nLiebe Grüße\nMara';
  } else if (request.level === 'B2') {
    task.points = [...task.points, 'Consider another perspective and develop a well-supported conclusion.'];
    // The optional authored model above is B1; never present it as a B2 model.
    delete task.model;
  }
  return task;
}

/** All topic allocations have two baseline items; remaining slots favour the learner's weak topics. */
export function allocateTopics(request: DailyRequest): string[] {
  const allocation = request.topics.flatMap(topic => [topic, topic]);
  const weighted = [...(request.weak || []).filter(topic => request.topics.includes(topic)), ...request.topics];
  while (allocation.length < request.count) allocation.push(weighted[(allocation.length - request.topics.length * 2) % weighted.length]);
  return allocation;
}

export function buildDailyPractice(input: DailyRequest | unknown): GeneratedDailyPractice {
  const request = normalizeDailyRequest(input);
  const random = randomFor(request.seed || 'practice');
  const used = new Set(request.previous || []);
  const questions: DailyQuestion[] = [];
  const create = (topic: string, section: QuestionSection): DailyQuestion => {
    const difficulty = request.stats?.[topic]?.difficulty || 1;
    let candidate!: Template;
    const start = Math.floor(random() * 10000);
    const correctionExercise = random() < 0.2;
    const independentExercise = difficulty >= 2 && random() < Math.min(0.4, (difficulty - 1) * 0.15);
    for (let n = 0; n < 420; n++) {
      candidate = grammarTemplate(request.level, topic, start + n, difficulty);
      if (candidate.format === 'choice' && correctionExercise && !candidate.prompt.includes(':')) {
        const original = candidate.prompt;
        candidate = {
          ...candidate,
          prompt: `Correct this sentence: “${original.replace('___', candidate.options[1])}”`,
          answer: original.replace('___', candidate.answer),
          options: candidate.options.map(option => original.replace('___', option)),
        };
      } else if (candidate.format === 'choice' && independentExercise) {
        candidate = { ...candidate, format: 'typed', options: [], hint: 'Use the form that fits the sentence. Your first attempt is what counts towards your score.' };
      }
      if (!used.has(questionKey(candidate)) && !used.has(`Sentence:${candidate.example}`)) break;
    }
    used.add(questionKey(candidate));
    used.add(`Sentence:${candidate.example}`);
    return { ...candidate, options: shuffle(candidate.options, random), section, topic };
  };
  for (const topic of allocateTopics(request)) questions.push(create(topic, 'grammar'));
  if (!request.extra) {
    const learned = request.vocabulary?.filter((entry): entry is Partial<FlashcardItem> => typeof entry === 'object' && !!entry && typeof entry.german === 'string') || [];
    const pairs = [...translationPairs[request.level]];
    for (const card of learned) {
      if (typeof card.exampleSentence === 'string' && typeof card.exampleSentenceEnglish === 'string' && card.exampleSentence.trim() && card.exampleSentenceEnglish.trim() && card.exampleSentence.length < 180 && card.exampleSentenceEnglish.length < 180) {
        pairs.unshift([card.exampleSentence, card.exampleSentenceEnglish, 'This example comes from a word in your vocabulary collection. Notice the complete sentence and the word’s context.']);
      }
    }
    const vocabularyWords = learned.map(card => String(card.german).toLocaleLowerCase('de').replace(/^(der|die|das) /, ''));
    const candidates = shuffle(pairs, random).sort((a, b) => Number(vocabularyWords.some(word => b[0].toLocaleLowerCase('de').includes(word))) - Number(vocabularyWords.some(word => a[0].toLocaleLowerCase('de').includes(word))));
    const fresh = [...candidates.filter(pair => !used.has(`Sentence:${pair[0]}`)), ...candidates];
    const chosen: [string, string, string][] = [];
    for (const pair of fresh) if (!chosen.some(existing => existing[0] === pair[0]) && chosen.length < 5) chosen.push(pair);
    chosen.forEach(([german, english, explanation], index) => {
      const toGerman = index % 2 === 0;
      const answer = toGerman ? german : english;
      const distractors = shuffle(pairs.filter(pair => pair[0] !== german && pair[1] !== english), random).slice(0, 3).map(pair => pair[toGerman ? 0 : 1]);
      const construct = toGerman && (request.translationDifficulty || 1) >= 2 && german.split(/\s+/).length <= 24;
      questions.push({ section: 'translation', topic: 'Translation', prompt: construct ? `Build the German translation of “${english}”. Start with “${german.split(/\s+/)[0]}”.` : `Translate into ${toGerman ? 'German' : 'English'}: “${toGerman ? english : german}”`, answer, options: shuffle(construct ? german.split(/\s+/) : [answer, ...distractors], random), format: construct ? 'order' : 'choice', explanation, example: german });
    });
    for (const topic of shuffle(request.weak || [], random).slice(0, 5)) questions.push(create(topic, 'revision'));
  }
  return { questions: shuffle(questions, random), writing: writingTask(request, random), source: 'practice-bank', notice: 'This session uses the built-in practice collection. Your answers, vocabulary reviews and progress are still saved.' };
}

export function validateGeneratedPractice(value: unknown, request: DailyRequest): value is GeneratedDailyPractice {
  if (!value || typeof value !== 'object') return false;
  const result = value as GeneratedDailyPractice;
  if (!Array.isArray(result.questions) || result.questions.length > 50 || !result.writing || typeof result.writing.title !== 'string' || typeof result.writing.instructions !== 'string' || typeof result.writing.words !== 'string' || !Array.isArray(result.writing.points) || !result.writing.points.length || !result.writing.points.every(point => typeof point === 'string')) return false;
  if (result.questions.filter(q => q.section === 'grammar').length !== request.count) return false;
  if (request.topics.some(topic => result.questions.filter(q => q.section === 'grammar' && q.topic === topic).length < 2)) return false;
  if (!request.extra && result.questions.filter(q => q.section === 'translation').length !== 5) return false;
  if (request.extra && result.questions.some(question => question.section !== 'grammar')) return false;
  if (result.questions.filter(question => question.section === 'revision').length > 5) return false;
  const prompts = new Set<string>();
  return result.questions.every(question => {
    if (!question || !['grammar', 'translation', 'revision'].includes(question.section) || !['choice', 'order', 'typed'].includes(question.format)) return false;
    if (![question.prompt, question.answer, question.explanation, question.example, question.topic].every(text => typeof text === 'string' && text.trim() && text.length < 2000)) return false;
    if (!Array.isArray(question.options) || !question.options.every(option => typeof option === 'string' && option.length > 0 && option.length < 1000)) return false;
    if (question.section === 'grammar' && !request.topics.includes(question.topic)) return false;
    if (prompts.has(`${question.section}:${questionKey(question)}`)) return false;
    prompts.add(`${question.section}:${questionKey(question)}`);
    if (question.format === 'choice' && (question.options.length < 2 || question.options.length > 6 || question.options.filter(option => normalizeAnswer(option) === normalizeAnswer(question.answer)).length !== 1)) return false;
    if (question.format === 'order') {
      const tokens = question.options.join(' ').split(/\s+/).sort().join('|');
      const answerTokens = question.answer.split(/\s+/).sort().join('|');
      if (!question.options.length || question.options.length > 24 || tokens !== answerTokens) return false;
    }
    return !question.acceptedAnswers || (Array.isArray(question.acceptedAnswers) && question.acceptedAnswers.every(answer => typeof answer === 'string'));
  });
}
