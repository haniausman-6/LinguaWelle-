import {
  CEFRLevel,
  VocabularyItem,
  GrammarTopic,
  ExerciseItem,
  ReadingPassage,
  WritingPrompt,
  LevelTestQuestion,
} from '../types.ts';

// 1. Level-Appropriate Vocabulary Lists
export const LEVEL_VOCABULARY: Record<CEFRLevel, VocabularyItem[]> = {
  A1: [
    {
      german: 'der Bahnhof',
      plural: 'die Bahnhöfe',
      english: 'train station',
      contextSentence: 'Entschuldigung, wo ist der Bahnhof?',
      level: 'A1',
    },
    {
      german: 'die Fahrkarte',
      plural: 'die Fahrkarten',
      english: 'ticket',
      contextSentence: 'Ich brauche eine Fahrkarte nach Köln.',
      level: 'A1',
    },
    {
      german: 'das Wasser',
      plural: 'die Wasser',
      english: 'water',
      contextSentence: 'Ein Glas Wasser ohne Kohlensäure, bitte.',
      level: 'A1',
    },
    {
      german: 'der Apfel',
      plural: 'die Äpfel',
      english: 'apple',
      contextSentence: 'Ich esse jeden Morgen einen Apfel.',
      level: 'A1',
    },
    {
      german: 'die Rechnung',
      plural: 'die Rechnungen',
      english: 'bill / receipt',
      contextSentence: 'Können wir bitte die Rechnung haben?',
      level: 'A1',
    },
    {
      german: 'die Uhrzeit',
      plural: 'die Uhrzeiten',
      english: 'time (of day)',
      contextSentence: 'Wie viel Uhr ist es jetzt?',
      level: 'A1',
    },
  ],
  A2: [
    {
      german: 'die Ausbildung',
      plural: 'die Ausbildungen',
      english: 'vocational training / apprenticeship',
      contextSentence: 'Sie macht eine dreijährige Ausbildung zur Krankenschwester.',
      level: 'A2',
    },
    {
      german: 'die Kaution',
      plural: 'die Kautionen',
      english: 'security deposit (rent)',
      contextSentence: 'Vor dem Einzug muss der Mieter zwei Monatsmieten Kaution zahlen.',
      level: 'A2',
    },
    {
      german: 'die Verspätung',
      plural: 'die Verspätungen',
      english: 'delay',
      contextSentence: 'Der Zug hatte leider zwanzig Minuten Verspätung.',
      level: 'A2',
    },
    {
      german: 'die Krankenversicherung',
      plural: 'die Krankenversicherungen',
      english: 'health insurance',
      contextSentence: 'In Deutschland ist die Krankenversicherung gesetzlich vorgeschrieben.',
      level: 'A2',
    },
    {
      german: 'der Feierabend',
      plural: 'die Feierabende',
      english: 'end of work / evening off',
      contextSentence: 'Um 17 Uhr mache ich Feierabend und gehe spazieren.',
      level: 'A2',
    },
    {
      german: 'die Sehenswürdigkeit',
      plural: 'die Sehenswürdigkeiten',
      english: 'sight / tourist attraction',
      contextSentence: 'Das Brandenburger Tor ist die bekannteste Sehenswürdigkeit Berlins.',
      level: 'A2',
    },
  ],
  B1: [
    {
      german: 'die Herausforderung',
      plural: 'die Herausforderungen',
      english: 'challenge',
      contextSentence: 'Eine neue Sprache zu lernen, ist eine spannende Herausforderung.',
      level: 'B1',
    },
    {
      german: 'die Voraussetzung',
      plural: 'die Voraussetzungen',
      english: 'prerequisite / requirement',
      contextSentence: 'Gute Deutschkenntnisse sind eine Voraussetzung für diesen Arbeitsplatz.',
      level: 'B1',
    },
    {
      german: 'der Vorschlag',
      plural: 'die Vorschläge',
      english: 'proposal / suggestion',
      contextSentence: 'Ich würde gerne einen alternativen Vorschlag zur Diskussion stellen.',
      level: 'B1',
    },
    {
      german: 'die Umweltverschmutzung',
      plural: 'die Umweltverschmutzungen',
      english: 'environmental pollution',
      contextSentence: 'Öffentliche Verkehrsmittel helfen, die Umweltverschmutzung zu reduzieren.',
      level: 'B1',
    },
    {
      german: 'die Vereinbarkeit',
      plural: 'die Vereinbarkeiten',
      english: 'compatibility (e.g. work & family)',
      contextSentence: 'Die Vereinbarkeit von Familie und Beruf ist für viele Beschäftigte zentral.',
      level: 'B1',
    },
    {
      german: 'die Maßnahme',
      plural: 'die Maßnahmen',
      english: 'measure / action',
      contextSentence: 'Wir müssen geeignete Maßnahmen gegen den Fachkräftemangel ergreifen.',
      level: 'B1',
    },
  ],
  B2: [
    {
      german: 'die Rahmenbedingung',
      plural: 'die Rahmenbedingungen',
      english: 'general framework condition',
      contextSentence: 'Die gesetzlichen Rahmenbedingungen müssen an die Digitalisierung angepasst werden.',
      level: 'B2',
    },
    {
      german: 'die Schlussfolgerung',
      plural: 'die Schlussfolgerungen',
      english: 'conclusion / deduction',
      contextSentence: 'Aus den vorliegenden Daten lässt sich folgende Schlussfolgerung ableiten.',
      level: 'B2',
    },
    {
      german: 'der Stellenwert',
      plural: 'die Stellenwerte',
      english: 'significance / importance',
      contextSentence: 'Der Stellenwert des Datenschutzes hat in den letzten Jahren rasant zugenommen.',
      level: 'B2',
    },
    {
      german: 'die Nachhaltigkeit',
      plural: 'die Nachhaltigkeiten',
      english: 'sustainability',
      contextSentence: 'Ökologische Nachhaltigkeit bildet das Fundament unserer Firmenstrategie.',
      level: 'B2',
    },
    {
      german: 'der Meinungsstreit',
      plural: 'die Meinungsstreite',
      english: 'debate / controversy',
      contextSentence: 'In der wissenschaftlichen Fachwelt entbrannte ein reger Meinungsstreit darüber.',
      level: 'B2',
    },
    {
      german: 'das Durchsetzungsvermögen',
      plural: '-',
      english: 'assertiveness',
      contextSentence: 'In Führungspositionen ist neben Empathie auch Durchsetzungsvermögen gefragt.',
      level: 'B2',
    },
  ],
};

// 2. Level-Appropriate Grammar Topics
export const LEVEL_GRAMMAR: Record<CEFRLevel, GrammarTopic[]> = {
  A1: [
    {
      id: 'a1-word-order',
      level: 'A1',
      title: 'Verb in Position 2 (Normal Word Order)',
      germanTitle: 'Satzbau: Verb an Position 2',
      explanationEnglish:
        'In standard German declarative sentences, the conjugated verb is ALWAYS in the second position, regardless of what begins the sentence.',
      keyRule: 'Subject + Verb + Object OR Time/Location + Verb + Subject + Object.',
      examples: [
        { german: 'Ich lerne heute Deutsch.', english: 'I am learning German today.' },
        { german: 'Heute lerne ich Deutsch.', english: 'Today I am learning German (verb remains 2nd).' },
      ],
    },
    {
      id: 'a1-accusative',
      level: 'A1',
      title: 'The Accusative Case (Direct Object)',
      germanTitle: 'Der Akkusativ (der -> den, ein -> einen)',
      explanationEnglish:
        'When a masculine noun is the direct object of a verb (like haben, kaufen, trinken, sehen), "der" changes to "den" and "ein" changes to "einen". Feminine (die/eine) and neuter (das/ein) stay the same!',
      keyRule: 'Masculine: der -> den, ein -> einen. Neuter & Feminine do not change.',
      examples: [
        { german: 'Ich trinke einen Kaffee.', english: 'I am drinking a coffee (der Kaffee -> einen Kaffee).' },
        { german: 'Ich habe einen Bruder.', english: 'I have a brother (der Bruder -> einen Bruder).' },
      ],
    },
  ],
  A2: [
    {
      id: 'a2-perfekt',
      level: 'A2',
      title: 'The Perfekt Past Tense (haben vs. sein)',
      germanTitle: 'Das Perfekt: haben oder sein?',
      explanationEnglish:
        'German spoken conversation almost exclusively uses the Perfekt tense for past events. Use "sein" with verbs indicating movement from A to B (gehen, fahren, fliegen) or change of state (aufwachen, sterben). Use "haben" for transitive and static verbs.',
      keyRule: 'Subject + auxiliary (haben/sein) + ... + Partizip II (at end of sentence).',
      examples: [
        { german: 'Ich bin gestern nach München gefahren.', english: 'I drove/traveled to Munich yesterday.' },
        { german: 'Ich habe gestern ein Buch gelesen.', english: 'I read a book yesterday.' },
      ],
    },
    {
      id: 'a2-subordinate-weil',
      level: 'A2',
      title: 'Subordinate Clauses with "weil" and "dass"',
      germanTitle: 'Nebensätze mit "weil" und "dass" (Verb am Ende)',
      explanationEnglish:
        'Subordinating conjunctions like "weil" (because) and "dass" (that) "kick" the conjugated verb to the very end of the subclause.',
      keyRule: 'Main clause, weil + Subject + ... + conjugated Verb.',
      examples: [
        { german: 'Ich bleibe zu Hause, weil ich krank bin.', english: 'I stay at home because I am sick.' },
        { german: 'Ich weiß, dass du morgen kommst.', english: 'I know that you are coming tomorrow.' },
      ],
    },
  ],
  B1: [
    {
      id: 'b1-konjunktiv-ii',
      level: 'B1',
      title: 'Konjunktiv II (Wishes & Polite Requests)',
      germanTitle: 'Konjunktiv II: Höflichkeit & Wünsche',
      explanationEnglish:
        'Konjunktiv II softens requests and expresses hypothetical wishes. Use "würde + infinitive" for most verbs, and special forms for haben ("hätte") and sein ("wäre").',
      keyRule: 'höflich: Würden Sie mir helfen? / Wunsch: Wenn ich mehr Zeit hätte, würde ich reisen.',
      examples: [
        { german: 'Könnten Sie mir bitte das Salz reichen?', english: 'Could you please pass me the salt?' },
        { german: 'Ich hätte gerne eine Tasse Kaffee.', english: 'I would like a cup of coffee.' },
      ],
    },
    {
      id: 'b1-relativsaetze',
      level: 'B1',
      title: 'Relative Clauses (Relativsätze)',
      germanTitle: 'Relativsätze im Nominativ, Akkusativ und Dativ',
      explanationEnglish:
        'Relative clauses provide extra detail about a noun. The relative pronoun matches the gender and number of the noun, but its case is determined by its role inside the subclause. Verb goes to the end.',
      keyRule: 'Noun, der/die/das/den/dem + ... + Verb.',
      examples: [
        { german: 'Das ist der Kollege, den ich gestern angerufen habe.', english: 'That is the colleague whom I called yesterday (Accusative masculine: den).' },
        { german: 'Das ist die Frau, mit der ich gesprochen habe.', english: 'That is the woman with whom I spoke (Dative feminine: der).' },
      ],
    },
  ],
  B2: [
    {
      id: 'b2-connectors',
      level: 'B2',
      title: 'Two-Part Connectors (Zweiteilige Konnektoren)',
      germanTitle: 'Zweiteilige Konnektoren (sowohl...als auch, weder...noch)',
      explanationEnglish:
        'Two-part connectors link ideas with sophistication in formal speech, essays, and presentations.',
      keyRule: 'sowohl A als auch B (positive both); weder A noch B (negative neither); je...desto (proportional comparison).',
      examples: [
        { german: 'Die Konferenz war sowohl informativ als auch inspirierend.', english: 'The conference was both informative and inspiring.' },
        { german: 'Je mehr wir üben, desto flüssiger sprechen wir.', english: 'The more we practice, the more fluently we speak.' },
      ],
    },
    {
      id: 'b2-nomen-verb',
      level: 'B2',
      title: 'Noun-Verb Collocations (Nomen-Verb-Verbindungen)',
      germanTitle: 'Nomen-Verb-Verbindungen im Beruf',
      explanationEnglish:
        'Formal German frequently uses a noun + a functional verb instead of a simple verb. Essential for B2 exams, business meetings, and written reports.',
      keyRule: 'Noun phrase + specific verb (e.g. eine Entscheidung treffen = entscheiden).',
      examples: [
        { german: 'Wir müssen schnell eine Entscheidung treffen.', english: 'We must quickly make a decision (instead of just "entscheiden").' },
        { german: 'Das Dokument steht Ihnen zur Verfügung.', english: 'The document is available to you (at your disposal).' },
      ],
    },
  ],
};

// 3. Level-Appropriate Exercises
export const LEVEL_EXERCISES: Record<CEFRLevel, ExerciseItem[]> = {
  A1: [
    {
      id: 'ex-a1-1',
      level: 'A1',
      type: 'multiple-choice',
      question: 'Ich trinke jeden Morgen ___ Kaffee.',
      instructionEnglish: 'Choose the correct masculine accusative article.',
      options: ['ein', 'einen', 'einer', 'einem'],
      correctAnswer: 'einen',
      explanationEnglish: 'In German, "der Kaffee" is masculine. As the direct object (accusative), "ein" becomes "einen".',
    },
    {
      id: 'ex-a1-2',
      level: 'A1',
      type: 'multiple-choice',
      question: 'Woher ___ du?',
      instructionEnglish: 'Choose the correct verb conjugation for "du".',
      options: ['kommen', 'kommt', 'kommst', 'komme'],
      correctAnswer: 'kommst',
      explanationEnglish: 'With the pronoun "du", regular German verbs take the ending "-st": du kommst.',
    },
  ],
  A2: [
    {
      id: 'ex-a2-1',
      level: 'A2',
      type: 'multiple-choice',
      question: 'Gestern ___ ich mit dem Zug nach Hamburg gefahren.',
      instructionEnglish: 'Choose the correct auxiliary verb in the Perfekt.',
      options: ['habe', 'bin', 'hat', 'ist'],
      correctAnswer: 'bin',
      explanationEnglish: '"Fahren" describes movement from one place to another, so in the Perfekt it requires "sein": "Ich bin gefahren".',
    },
    {
      id: 'ex-a2-2',
      level: 'A2',
      type: 'multiple-choice',
      question: 'Ich gehe heute früh schlafen, weil ich sehr müde ___.',
      instructionEnglish: 'Choose the correct position and form of the verb.',
      options: ['bin', 'habe', 'sei', 'wäre'],
      correctAnswer: 'bin',
      explanationEnglish: 'In subordinate clauses starting with "weil", the conjugated verb must go to the very end: "weil ich sehr müde bin".',
    },
  ],
  B1: [
    {
      id: 'ex-b1-1',
      level: 'B1',
      type: 'multiple-choice',
      question: 'Wenn ich im Lotto gewinnen ___, ___ ich eine Weltreise machen.',
      instructionEnglish: 'Choose the correct Konjunktiv II forms for hypothetical wish.',
      options: ['würde / habe', 'würde / bin', 'würde / würde', 'hätte / wäre'],
      correctAnswer: 'würde / würde',
      explanationEnglish: 'In hypothetical conditionals, Konjunktiv II with "würde + Infinitiv" is standard: "Wenn ich gewinnen würde, würde ich eine Weltreise machen" (or "gewänne").',
    },
    {
      id: 'ex-b1-2',
      level: 'B1',
      type: 'multiple-choice',
      question: 'Das ist der Kollege, ___ ich die Unterlagen gestern übergeben habe.',
      instructionEnglish: 'Choose the correct relative pronoun (Dative masculine).',
      options: ['der', 'den', 'dem', 'dessen'],
      correctAnswer: 'dem',
      explanationEnglish: 'The verb "übergeben" takes a dative recipient: "jemandem (dem Kollegen) etwas übergeben". Thus, the relative pronoun is "dem".',
    },
  ],
  B2: [
    {
      id: 'ex-b2-1',
      level: 'B2',
      type: 'multiple-choice',
      question: 'Das neue Bürokonzept bietet ___ mehr Flexibilität ___ auch erhebliche Kostenvorteile.',
      instructionEnglish: 'Choose the two-part connector that pairs with "als auch".',
      options: ['entweder', 'weder', 'sowohl', 'nicht nur'],
      correctAnswer: 'sowohl',
      explanationEnglish: '"Sowohl ... als auch" is the standard two-part connector meaning "both ... and". ("Nicht nur" would require "sondern auch").',
    },
    {
      id: 'ex-b2-2',
      level: 'B2',
      type: 'multiple-choice',
      question: 'Der Geschäftsführer hat das Angebot eingehend geprüft und nun eine Entscheidung ___.',
      instructionEnglish: 'Select the correct functional verb to complete the Nomen-Verb-Verbindung.',
      options: ['gemacht', 'getroffen', 'gestellt', 'genommen'],
      correctAnswer: 'getroffen',
      explanationEnglish: 'The formal German collocation is "eine Entscheidung treffen" (to make/reach a decision), not "eine Entscheidung machen".',
    },
  ],
};

// 4. Level-Appropriate Reading Passages
export const LEVEL_READINGS: Record<CEFRLevel, ReadingPassage> = {
  A1: {
    id: 'read-a1',
    level: 'A1',
    title: 'Ein Tag in Berlin (A Day in Berlin)',
    germanText:
      'Hallo! Ich heiße Lukas. Ich wohne in Berlin. Berlin ist eine große Stadt. Am Morgen trinke ich Kaffee und esse ein Brötchen mit Käse. Um 8 Uhr fahre ich mit der U-Bahn zur Arbeit. Ich arbeite in einem Büro. Am Abend treffe ich meine Freunde im Park. Wir sprechen über Musik und trinken Tee.',
    englishGlossary: {
      wohnen: 'to live / reside',
      groß: 'big / large',
      Brötchen: 'bread roll',
      treffen: 'to meet',
    },
    questions: [
      {
        question: 'Wie fährt Lukas zur Arbeit?',
        options: ['Mit dem Auto', 'Mit der U-Bahn', 'Mit dem Fahrrad', 'Zu Fuß'],
        correctIndex: 1,
        explanationEnglish: 'The text states: "Um 8 Uhr fahre ich mit der U-Bahn zur Arbeit."',
      },
      {
        question: 'Was macht Lukas am Abend?',
        options: ['Er schläft früh', 'Er kauft ein', 'Er trifft Freunde im Park', 'Er lernt Spanisch'],
        correctIndex: 2,
        explanationEnglish: 'The text states: "Am Abend treffe ich meine Freunde im Park."',
      },
    ],
  },
  A2: {
    id: 'read-a2',
    level: 'A2',
    title: 'Eine E-Mail aus dem Urlaub (Holiday Email)',
    germanText:
      'Liebe Julia,\nviele Grüße aus Freiburg! Das Wetter hier im Schwarzwald ist fantastisch. Gestern sind wir auf einen Berg gewandert, obwohl der Weg ziemlich steil war. Oben hatten wir eine wunderschöne Aussicht über das Tal. Am Nachmittag haben wir in einem kleinen Café traditionelle Schwarzwälder Kirschtorte gegessen. Morgen möchten wir ein altes Schloss besichtigen, wenn es nicht regnet. Wie geht es dir in Hamburg?\nHerzliche Grüße,\ndein Tom',
    englishGlossary: {
      wandern: 'to hike',
      steil: 'steep',
      Aussicht: 'view / vista',
      besichtigen: 'to visit / tour (sights)',
    },
    questions: [
      {
        question: 'Was haben Tom und seine Begleiter gestern Nachmittag gemacht?',
        options: ['Sie sind geschwommen', 'Sie haben Torte im Café gegessen', 'Sie haben ein Schloss besichtigt', 'Sie sind nach Hamburg gefahren'],
        correctIndex: 1,
        explanationEnglish: 'The text states: "Am Nachmittag haben wir in einem kleinen Café traditionelle Schwarzwälder Kirschtorte gegessen."',
      },
    ],
  },
  B1: {
    id: 'read-b1',
    level: 'B1',
    title: 'Work-Life-Balance und flexibles Arbeiten',
    germanText:
      'In den letzten Jahren hat sich die Arbeitswelt grundlegend verändert. Immer mehr Unternehmen bieten ihren Angestellten die Möglichkeit, teilweise im Homeoffice zu arbeiten. Dies bringt sowohl Vorteile als auch Herausforderungen mit sich. Einerseits sparen Beschäftigte wertvolle Zeit, da der tägliche Weg zur Arbeit entfällt. Andererseits fällt es vielen schwer, nach Feierabend abzuschalten, wenn der Schreibtisch im eigenen Wohnzimmer steht. Experten empfehlen daher, feste Arbeitszeiten einzuhalten und klare räumliche Grenzen zwischen Beruf und Freizeit zu schaffen.',
    englishGlossary: {
      grundlegend: 'fundamentally',
      entfallen: 'to be eliminated / no longer apply',
      abschalten: 'to switch off / disconnect mentally',
      einzuhalten: 'to adhere to / observe',
    },
    questions: [
      {
        question: 'Welcher Nachteil des Homeoffice wird im Text hervorgehoben?',
        options: ['Höhere Fahrtkosten', 'Mangelnde Internetverbindung', 'Schwierigkeit, nach Feierabend abzuschalten', 'Kürzere Arbeitszeiten'],
        correctIndex: 2,
        explanationEnglish: 'The text notes: "Andrerseits fällt es vielen schwer, nach Feierabend abzuschalten..."',
      },
    ],
  },
  B2: {
    id: 'read-b2',
    level: 'B2',
    title: 'Die Rolle von Künstlicher Intelligenz im Bildungswesen',
    germanText:
      'Der Einzug moderner KI-gestützter Systeme in schulische und akademische Lernumgebungen wirft grundlegende pädagogische und ethische Fragestellungen auf. Während Befürworter betonen, dass adaptive Algorithmen individuelle Lernpfade maßgeschneidert unterstützen und Lehrkräfte von administrativen Routinetätigkeiten entlasten können, äußern Kritiker berechtigte Bedenken hinsichtlich des Datenschutzes und des drohenden Verlusts kritischer Urteilskraft bei den Lernenden. Um den potenziellen Risiken entgegenzuwirken, bedarf es eines ganzheitlichen Medienkompetenzkonzepts, das über die bloße Beherrschung digitaler Werkzeuge hinausgeht und kritisches Hinterfragen in den Mittelpunkt rückt.',
    englishGlossary: {
      Einzug: 'advent / arrival',
      entlasten: 'to relieve / unburden',
      Bedenken: 'concerns / misgivings',
      entgegenzuwirken: 'to counteract',
    },
    questions: [
      {
        question: 'Was fordern Experten im Text, um den Risiken von KI im Bildungswesen zu begegnen?',
        options: [
          'Ein vollständiges Verbot digitaler Werkzeuge in Schulen',
          'Ein ganzheitliches Medienkompetenzkonzept mit Fokus auf kritisches Denken',
          'Die Beschränkung von KI auf reine Mathematikaufgaben',
          'Die Abschaffung von Prüfungen an Universitäten',
        ],
        correctIndex: 1,
        explanationEnglish: 'The text states: "...bedarf es eines ganzheitlichen Medienkompetenzkonzepts, das ... kritisches Hinterfragen in den Mittelpunkt rückt."',
      },
    ],
  },
};

// 5. Level-Appropriate Writing, Emails, Messages, & Presentations
export const LEVEL_WRITING_PROMPTS: Record<CEFRLevel, WritingPrompt[]> = {
  A1: [
    {
      id: 'wr-a1-message',
      level: 'A1',
      title: 'Kurze Nachricht an einen Freund (Quick SMS)',
      type: 'message',
      situationGerman: 'Schreibe eine kurze SMS an deinen Freund Peter. Sag ihm, wann du ankommst und wo ihr euch trefft.',
      instructionsEnglish: 'Write 2-3 simple sentences in German: greeting, arrival time, meeting point.',
      starterGerman: 'Hallo Peter,\nich komme um...',
      sampleHighQualityAnswer: 'Hallo Peter, ich komme um 15 Uhr am Bahnhof an. Treffen wir uns vor dem Café? Bis gleich!',
      keyPhrases: [
        { german: 'Ich komme um ... an.', english: 'I arrive at ...' },
        { german: 'Treffen wir uns vor ...?', english: 'Shall we meet in front of ...?' },
        { german: 'Bis gleich!', english: 'See you shortly!' },
      ],
    },
    {
      id: 'wr-a1-presentation',
      level: 'A1',
      title: 'Sich vorstellen (Self-Introduction)',
      type: 'presentation',
      situationGerman: 'Stelle dich kurz im Deutschkurs vor: Name, Herkunft, Wohnort, Beruf und Hobbys.',
      instructionsEnglish: 'Speak or write 4 simple sentences presenting yourself in German.',
      starterGerman: 'Guten Tag, ich heiße...',
      sampleHighQualityAnswer: 'Guten Tag, mein Name ist Maria. Ich komme aus Italien und wohne jetzt in Berlin. Ich arbeite als Lehrerin. In meiner Freizeit lese ich gerne Bücher.',
      keyPhrases: [
        { german: 'Mein Name ist...', english: 'My name is...' },
        { german: 'Ich wohne in...', english: 'I live in...' },
        { german: 'In meiner Freizeit...', english: 'In my free time...' },
      ],
    },
  ],
  A2: [
    {
      id: 'wr-a2-email',
      level: 'A2',
      title: 'E-Mail: Einladung zum Geburtstag (Birthday Invite)',
      type: 'email',
      situationGerman: 'Du feierst am Samstag deinen Geburtstag. Schreibe eine Einladung an deine Kollegin Lisa: Wann, Wo, und was sie mitbringen soll.',
      instructionsEnglish: 'Write a friendly invitation email (approx. 40-50 words) using modal verbs and Perfekt.',
      starterGerman: 'Liebe Lisa,\nam Samstag feiere ich...',
      sampleHighQualityAnswer: 'Liebe Lisa, am kommenden Samstag feiere ich meinen Geburtstag und möchte dich herzlich dazu einladen! Die Feier beginnt um 19 Uhr bei mir zu Hause. Wenn du möchtest, kannst du gerne einen Salat mitbringen. Gib mir bitte bis Donnerstag Bescheid, ob du kommen kannst. Viele Grüße!',
      keyPhrases: [
        { german: 'Ich möchte dich herzlich einladen.', english: 'I would like to warmly invite you.' },
        { german: 'Die Feier beginnt um...', english: 'The party starts at...' },
        { german: 'Gib mir bitte Bescheid.', english: 'Please let me know.' },
      ],
    },
    {
      id: 'wr-a2-presentation',
      level: 'A2',
      title: 'Kurzvortrag: Mein letzter Urlaub (My Last Trip)',
      type: 'presentation',
      situationGerman: 'Berichte in 1-2 Minuten über deine letzte Reise: Wohin, mit wem, Aktivitäten und wie es dir gefallen hat.',
      instructionsEnglish: 'Use Perfekt past tense with haben/sein and conjunctions like weil/dass.',
      starterGerman: 'Letzten Sommer bin ich nach...',
      sampleHighQualityAnswer: 'Letzten Sommer bin ich mit meiner Familie an die Ostsee gefahren. Wir haben in einer schönen Ferienwohnung gewohnt. Das Wetter war meistens sonnig, deshalb waren wir jeden Tag am Strand. Mir hat die Reise sehr gut gefallen, weil ich mich wunderbar erholen konnte.',
      keyPhrases: [
        { german: 'Ich bin nach ... gereist.', english: 'I traveled to ...' },
        { german: 'Mir hat besonders gut gefallen, dass...', english: 'I particularly liked that...' },
      ],
    },
  ],
  B1: [
    {
      id: 'wr-b1-email',
      level: 'B1',
      title: 'Formelle E-Mail: Bitte um Urlaub / Arbeitszeiten',
      type: 'email',
      situationGerman: 'Schreibe eine formelle E-Mail an deine Vorgesetzte, Frau Dr. Weber. Bitte um zwei Wochen Urlaub im Juli und erkläre, wie deine Vertretung geregelt ist.',
      instructionsEnglish: 'Write a polite formal email using Konjunktiv II (Ich hätte gerne, Könnten Sie...) and clear subclauses (da, weil, obwohl).',
      starterGerman: 'Sehr geehrte Frau Dr. Weber,\nich wende mich an Sie...',
      sampleHighQualityAnswer: 'Sehr geehrte Frau Dr. Weber,\nich wende mich mit einer Bitte bezüglich meiner Urlaubsplanung an Sie. Gerne würde ich vom 10. bis zum 24. Juli zwei Wochen Jahresurlaub nehmen. Mein Kollege Herr Schneider hat sich freundlicherweise dazu bereit erklärt, meine dringenden Aufgaben während meiner Abwesenheit zu übernehmen. Alle laufenden Projekte werde ich rechtzeitig abschließen. Über eine positive Rückmeldung würde ich mich sehr freuen.\n\nMit freundlichen Grüßen,\nAlex Schmidt',
      keyPhrases: [
        { german: 'Ich wende mich mit einer Bitte an Sie.', english: 'I am writing to you with a request.' },
        { german: 'Die Vertretung ist bereits geregelt.', english: 'Coverage is already arranged.' },
        { german: 'Über eine positive Rückmeldung würde ich mich freuen.', english: 'I would be delighted with positive confirmation.' },
      ],
    },
    {
      id: 'wr-b1-presentation',
      level: 'B1',
      title: 'Präsentation: Vor- und Nachteile von Online-Shopping',
      type: 'presentation',
      situationGerman: 'Halte eine strukturierte Kurzpräsentation: Einleitung, persönliche Erfahrungen, Vor- und Nachteile, Fazit.',
      instructionsEnglish: 'Structure the presentation: Einleitung, Vor-/Nachteile with connectors (einerseits/andererseits, obwohl), eigene Meinung.',
      starterGerman: 'Das Thema meiner heutigen Präsentation lautet...',
      sampleHighQualityAnswer: 'Das Thema meiner heutigen Präsentation lautet "Online-Shopping – Fluch oder Segen?". Zunächst möchte ich erwähnen, dass ich selbst regelmäßig im Internet einkaufe. Ein großer Vorteil ist zweifellos die enorme Auswahl und die Zeitersparnis. Andererseits schadet das Online-Shopping oft den lokalen Einzelhändlern, und es entsteht viel Verpackungsmüll. Zusammenfassend bin ich der Ansicht, dass man bewusst und nachhaltig einkaufen sollte.',
      keyPhrases: [
        { german: 'Das Thema meiner Präsentation lautet...', english: 'The topic of my presentation is...' },
        { german: 'Einerseits ..., andererseits ...', english: 'On the one hand ..., on the other hand ...' },
        { german: 'Meiner Meinung nach sollte man...', english: 'In my opinion, one should...' },
      ],
    },
  ],
  B2: [
    {
      id: 'wr-b2-email',
      level: 'B2',
      title: 'Geschäftliche Beschwerde & Reklamation (Formal Complaint)',
      type: 'email',
      situationGerman: 'Schreibe ein anspruchsvolles geschäftliches Beschwerdeschreiben an ein Softwareunternehmen bezüglich anhaltender Systemausfälle und fordere angemessene Nachbesserung.',
      instructionsEnglish: 'Use high-register formal German, Nomen-Verb-Verbindungen (Schadenersatz fordern, in Kenntnis setzen), and passive voice where appropriate.',
      starterGerman: 'Sehr geehrte Damen und Herren,\nmit großem Bedauern müssen wir feststellen...',
      sampleHighQualityAnswer: 'Sehr geehrte Damen und Herren,\nmit großem Bedauern müssen wir feststellen, dass Ihre Unternehmenssoftware in den vergangenen vierzehn Tagen wiederholt schwerwiegende Systemausfälle aufwies. Dieser Umstand hat in unserer Betriebsabwicklung zu erheblichen Verzögerungen geführt und einen nicht unerheblichen wirtschaftlichen Schaden verursacht. Da dieser Zustand vertragswidrig ist, fordern wir Sie mit Nachdruck dazu auf, unverzüglich wirksame Nachbesserungen vorzunehmen und uns bis zum Ende der Woche einen verbindlichen Maßnahmeplan vorzulegen. Sollte die Störung fortbestehen, behalten wir uns rechtliche Schritte sowie Schadenersatzansprüche ausdrücklich vor.\n\nMit freundlichen Grüßen,\nGeschäftsleitung Logistik GmbH',
      keyPhrases: [
        { german: 'Zu erheblichem Mehraufwand geführt haben', english: 'Have led to considerable extra effort' },
        { german: 'Wir fordern Sie mit Nachdruck auf...', english: 'We emphatically urge you to...' },
        { german: 'Rechtliche Schritte vorbehalten', english: 'To reserve the right to take legal action' },
      ],
    },
    {
      id: 'wr-b2-presentation',
      level: 'B2',
      title: 'Fachvortrag: Die Transformation zur nachhaltigen Kreislaufwirtschaft',
      type: 'presentation',
      situationGerman: 'Konzipiere einen B2-Fachvortrag mit Einleitung, Problemaufriss, Lösungsansätzen, Abwägung von Risiken und Ausblick.',
      instructionsEnglish: 'Demonstrate complex sentence structures, two-part connectors (je...desto, sowohl...als auch), and domain-specific terminology.',
      starterGerman: 'Sehr geehrte Damen und Herren, ich begrüße Sie zu meinem heutigen Vortrag über...',
      sampleHighQualityAnswer: 'Sehr geehrte Damen und Herren, ich begrüße Sie herzlich zu meinem heutigen Vortrag über die Transformation hin zu einer ressourceneffizienten Kreislaufwirtschaft. In Anbetracht des voranschreitenden Klimawandels erweist sich das traditionelle lineare Wirtschaftsmodell zunehmend als unhaltbar. Sowohl Industrieunternehmen als auch politische Entscheidungsträger stehen vor der zwingenden Notwendigkeit, Produktionszyklen so zu restrukturieren, dass Rohstoffe wiederverwertet werden können. Je früher dieser Paradigmenwechsel vollzogen wird, desto nachhaltiger sichern wir unsere globale Wettbewerbsfähigkeit. Ich bedanke mich für Ihre Aufmerksamkeit und freue mich auf die anschließende Diskussion.',
      keyPhrases: [
        { german: 'In Anbetracht der Tatsache, dass...', english: 'In light of the fact that...' },
        { german: 'Sowohl ... als auch ...', english: 'Both ... and ...' },
        { german: 'Vor der zwingenden Notwendigkeit stehen', english: 'To face the imperative necessity' },
      ],
    },
  ],
};

// 6. Level-Appropriate Tests & Quizzes
export const LEVEL_TESTS: Record<CEFRLevel, LevelTestQuestion[]> = {
  A1: [
    {
      id: 'test-a1-1',
      level: 'A1',
      question: 'Wie heißt die richtige Frage? "___ wohnst du?" — "In München."',
      options: ['Was', 'Wo', 'Wer', 'Wie'],
      correctIndex: 1,
      explanationEnglish: '"Wo" asks for location ("Where do you live?"). "In München" answers a "Wo?" question.',
    },
    {
      id: 'test-a1-2',
      level: 'A1',
      question: 'Ergänze den Satz: "Peter ___ heute keine Zeit."',
      options: ['hast', 'hat', 'haben', 'habe'],
      correctIndex: 1,
      explanationEnglish: 'The third person singular of "haben" is "er hat".',
    },
  ],
  A2: [
    {
      id: 'test-a2-1',
      level: 'A2',
      question: 'Welcher Satz ist grammatikalisch korrekt im Perfekt?',
      options: [
        'Ich habe gestern nach Berlin geflogen.',
        'Ich bin gestern nach Berlin geflogen.',
        'Ich bin gestern nach Berlin fliegen.',
        'Ich habe gestern nach Berlin geflogt.',
      ],
      correctIndex: 1,
      explanationEnglish: '"Fliegen" is a verb of movement and requires "sein": "Ich bin geflogen".',
    },
    {
      id: 'test-a2-2',
      level: 'A2',
      question: 'Welcher Satz hat die richtige Wortstellung?',
      options: [
        'Ich lerne Deutsch, weil ich möchte in Deutschland arbeiten.',
        'Ich lerne Deutsch, weil ich in Deutschland arbeiten möchte.',
        'Ich lerne Deutsch, weil möchte ich in Deutschland arbeiten.',
        'Ich lerne Deutsch, weil in Deutschland ich arbeiten möchte.',
      ],
      correctIndex: 1,
      explanationEnglish: 'In a subordinate clause with "weil", the conjugated verb "möchte" must go to the very end: "weil ich in Deutschland arbeiten möchte".',
    },
  ],
  B1: [
    {
      id: 'test-b1-1',
      level: 'B1',
      question: 'Welche Form von Konjunktiv II drückt eine höfliche Bitte am besten aus?',
      options: [
        'Gib mir das Buch!',
        'Du musst mir das Buch geben.',
        'Könntest du mir bitte das Buch geben?',
        'Du gibst mir wohl das Buch.',
      ],
      correctIndex: 2,
      explanationEnglish: '"Könntest du mir bitte ... geben?" is the standard B1 polite Konjunktiv II request.',
    },
    {
      id: 'test-b1-2',
      level: 'B1',
      question: 'Ergänze den Satz: "___ es regnete, machten wir einen langen Spaziergang."',
      options: ['Weil', 'Obwohl', 'Damit', 'Deshalb'],
      correctIndex: 1,
      explanationEnglish: '"Obwohl" expresses a concession (Although it was raining, we went for a long walk). "Deshalb" would require main clause word order.',
    },
  ],
  B2: [
    {
      id: 'test-b2-1',
      level: 'B2',
      question: 'Welche Nomen-Verb-Verbindung bedeutet "etwas sorgfältig überlegen / berücksichtigen"?',
      options: [
        'in Kauf nehmen',
        'in Betracht ziehen',
        'zur Sprache bringen',
        'in Kraft treten',
      ],
      correctIndex: 1,
      explanationEnglish: '"Etwas in Betracht ziehen" means to take something into consideration or consider carefully. "In Kauf nehmen" means to accept a disadvantage.',
    },
    {
      id: 'test-b2-2',
      level: 'B2',
      question: 'Ergänze den zweiteiligen Konnektor: "Er spricht ___ Englisch ___ auch fließend Spanisch."',
      options: ['weder / noch', 'sowohl / als', 'entweder / oder', 'nicht nur / aber'],
      correctIndex: 1,
      explanationEnglish: 'The correct pair is "sowohl ... als auch" ("He speaks both English and fluent Spanish").',
    },
  ],
};
