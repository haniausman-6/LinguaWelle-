import React from 'react';
import {
  Coffee,
  MessageCircle,
  Compass,
  Briefcase,
  Stethoscope,
  Home,
  Sparkles,
} from 'lucide-react';
import { Scenario, CEFRLevel } from '../types.ts';

export const SCENARIOS: Scenario[] = [
  {
    id: 'casual',
    title: 'Casual Chat',
    germanTitle: 'Alltagsgespräch',
    description: 'Talk about your day, weekend plans, hobbies, and life in natural German.',
    initialPrompt:
      'Hallo! Schön, dass wir heute wieder Deutsch sprechen. Wie geht es dir heute und was hast du schönes gemacht?',
    starterUserPhrases: [
      'Hallo! Mir geht es gut, danke. Und dir?',
      'Heute hatte ich viel zu tun, aber es war ganz gut.',
      'Am Wochenende möchte ich Freunde treffen.',
    ],
    iconName: 'MessageCircle',
    levelContent: {
      A1: {
        initialPrompt:
          'Hallo! Wie geht es dir? Ich heiße Lukas. Wie heißt du und woher kommst du?',
        starterUserPhrases: [
          'Hallo Lukas! Ich heiße Alex. Mir geht es gut.',
          'Ich komme aus den USA und lerne Deutsch.',
          'Wie geht es dir heute?',
        ],
      },
      A2: {
        initialPrompt:
          'Hallo! Schön, dass wir sprechen. Wie war dein Tag heute und was hast du Schönes gemacht?',
        starterUserPhrases: [
          'Hallo! Mein Tag war gut, ich habe lange gearbeitet.',
          'Gestern habe ich meine Freunde in der Stadt getroffen.',
          'Am Wochenende möchte ich einen Ausflug machen.',
        ],
      },
      B1: {
        initialPrompt:
          'Hallo! Freut mich sehr. Erzähl mal, wie läuft deine Woche bisher? Gibt es etwas Neues oder Interessantes?',
        starterUserPhrases: [
          'Eigentlich ganz gut, obwohl ich diese Woche ziemlich viel Stress bei der Arbeit hatte.',
          'Ich habe vor kurzem ein neues Hobby angefangen, das mir sehr viel Spaß macht.',
          'Was hältst du davon, wenn wir über unsere Reisepläne sprechen?',
        ],
      },
      B2: {
        initialPrompt:
          'Guten Tag! Schön, dass wir uns wieder austauschen können. Worüber möchtest du heute debattieren oder sprechen? Hast du kürzlich einen interessanten Artikel oder eine spannende Diskussion verfolgt?',
        starterUserPhrases: [
          'Ich habe mich in letzter Zeit intensiv mit dem Thema Work-Life-Balance und Remote-Arbeit auseinandergesetzt.',
          'Meines Erachtens gibt es sowohl Vor- als auch Nachteile bei der zunehmenden Digitalisierung unseres Alltags.',
          'Lass uns über aktuelle gesellschaftliche Trends und nachhaltige Mobilitätskonzepte sprechen.',
        ],
      },
    },
  },
  {
    id: 'cafe',
    title: 'At the Café',
    germanTitle: 'Im Café / Restaurant',
    description: 'Practice ordering drinks, pastries, asking recommendations, and paying.',
    initialPrompt:
      'Guten Tag! Willkommen im Café Sonnenschein. Möchten Sie drinnen oder draußen auf der Terrasse sitzen? Was darf ich Ihnen bringen?',
    starterUserPhrases: [
      'Ich hätte gerne einen Cappuccino und ein Stück Apfelkuchen.',
      'Was können Sie mir heute empfehlen?',
      'Könnten wir bitte zahlen? Zusammen oder getrennt?',
    ],
    iconName: 'Coffee',
    levelContent: {
      A1: {
        initialPrompt:
          'Guten Tag! Willkommen. Was möchten Sie trinken? Einen Kaffee oder einen Tee?',
        starterUserPhrases: [
          'Guten Tag! Einen Kaffee bitte.',
          'Haben Sie auch Apfelkuchen?',
          'Ich möchte bitte zahlen. Was kostet das?',
        ],
      },
      A2: {
        initialPrompt:
          'Guten Tag! Willkommen im Café. Möchten Sie drinnen oder draußen auf der Terrasse sitzen? Was darf ich Ihnen bringen?',
        starterUserPhrases: [
          'Ich hätte gerne einen Cappuccino und ein Stück Kuchen.',
          'Können Sie mir einen Kuchen empfehlen?',
          'Wir möchten bitte zahlen, zusammen bitte.',
        ],
      },
      B1: {
        initialPrompt:
          'Herzlich willkommen! Schön, dass Sie bei uns vorbeischauen. Heute haben wir frisch gebackenen Rhabarberkuchen und Bio-Kaffeespezialitäten. Was darf es für Sie sein?',
        starterUserPhrases: [
          'Ich würde gerne den hausgemachten Kuchen probieren, falls er frisch ist.',
          'Bieten Sie auch vegane Milchalternativen wie Hafermilch an?',
          'Könnten wir bitte getrennt mit Karte bezahlen?',
        ],
      },
      B2: {
        initialPrompt:
          'Guten Tag! Herzlich willkommen im Bistro. Neben unserer festen Speisekarte führen wir heute einige saisonale Spezialitäten aus regionalem Anbau. Darf ich Ihnen einen Aperitif oder eine Empfehlung des Hauses anbieten?',
        starterUserPhrases: [
          'Ich lege großen Wert auf regionale Zutaten – welche Spezialität würden Sie besonders hervorheben?',
          'Könnten Sie mir bitte erläutern, wie dieses Gericht zubereitet wird?',
          'Wir würden gerne die Rechnung begleichen und bitten um eine Quittung mit ausgewiesener Mehrwertsteuer.',
        ],
      },
    },
  },
  {
    id: 'directions',
    title: 'Asking Directions',
    germanTitle: 'Nach dem Weg fragen',
    description: 'Navigating German cities, using public transport, and asking locals.',
    initialPrompt:
      'Entschuldigung, kann ich Ihnen helfen? Sie sehen aus, als ob Sie etwas suchen.',
    starterUserPhrases: [
      'Entschuldigung, wie komme ich zum Hauptbahnhof?',
      'Fährt diese U-Bahn direkt zum Alexanderplatz?',
      'Ist das Museum zu Fuß erreichbar?',
    ],
    iconName: 'Compass',
    levelContent: {
      A1: {
        initialPrompt:
          'Hallo! Kann ich helfen? Wo möchten Sie hin?',
        starterUserPhrases: [
          'Wo ist der Bahnhof bitte?',
          'Fährt der Bus hier nach Berlin-Mitte?',
          'Ist das weit weg oder nah?',
        ],
      },
      A2: {
        initialPrompt:
          'Entschuldigung, kann ich Ihnen helfen? Sie sehen aus, als ob Sie etwas suchen.',
        starterUserPhrases: [
          'Entschuldigung, wie komme ich am schnellsten zum Hauptbahnhof?',
          'Muss ich bei der nächsten Station umsteigen?',
          'Kann man das Museum gut zu Fuß erreichen?',
        ],
      },
      B1: {
        initialPrompt:
          'Hallo! Brauchen Sie Orientierung? Die Baustelle vorne sperrt zurzeit einige Fußgängerwege ab.',
        starterUserPhrases: [
          'Könnten Sie mir bitte erklären, wie ich trotz der Sperrung am besten zur Universität gelange?',
          'Welche Fahrkarte benötige ich für das Tarifgebiet AB, wenn ich nur zwei Stationen fahre?',
          'Wissen Sie zufällig, ob die S-Bahn pünktlich verkehrt oder ob es Schienenersatzverkehr gibt?',
        ],
      },
      B2: {
        initialPrompt:
          'Guten Tag! Suchen Sie den Weg? Das neue Verkehrsnetz hier im Viertel ist wegen der Umbaumaßnahmen etwas unübersichtlich.',
        starterUserPhrases: [
          'Könnten Sie mir bitte die verlässlichste Nahverkehrsverbindung zum Messegelände schildern?',
          'Lohnt es sich in Anbetracht der Hauptverkehrszeit eher, ein Leihrad zu mieten, statt die Straßenbahn zu nehmen?',
          'Gibt es hier in fußläufiger Entfernung eine Touristeninformation, wo man detaillierte Stadtpläne erhält?',
        ],
      },
    },
  },
  {
    id: 'interview',
    title: 'Job Interview',
    germanTitle: 'Vorstellungsgespräch',
    description: 'Introduce yourself, describe your background, strengths, and questions.',
    initialPrompt:
      'Guten Tag! Freut mich sehr, dass Sie da sind. Nehmen Sie gerne Platz. Können Sie sich kurz auf Deutsch vorstellen?',
    starterUserPhrases: [
      'Guten Tag, vielen Dank für die Einladung.',
      'Ich arbeite seit drei Jahren als Softwareentwickler.',
      'Ich möchte mein Deutsch im Beruf aktiv anwenden.',
    ],
    iconName: 'Briefcase',
    levelContent: {
      A1: {
        initialPrompt:
          'Guten Tag! Willkommen. Wie heißen Sie und welcher Beruf ist Ihr Traum?',
        starterUserPhrases: [
          'Guten Tag! Mein Name ist Alex und ich lerne Deutsch.',
          'Ich bin Programmierer von Beruf.',
          'Ich wohne seit zwei Monaten in Deutschland.',
        ],
      },
      A2: {
        initialPrompt:
          'Guten Tag! Freut mich sehr, dass Sie da sind. Bitte nehmen Sie Platz. Können Sie sich kurz vorstellen und erzählen, wo Sie bisher gearbeitet haben?',
        starterUserPhrases: [
          'Guten Tag! Vielen Dank für das Gespräch.',
          'In meinem letzten Job habe ich viele Kunden betreut.',
          'Ich möchte gerne in Ihrem Team arbeiten, weil mich die Aufgaben interessieren.',
        ],
      },
      B1: {
        initialPrompt:
          'Guten Tag! Herzlich willkommen zu unserem Bewerbungsgespräch. Ihr Lebenslauf hat uns neugierig gemacht. Welche Erfahrungen bringen Sie mit und warum bewerben Sie sich gerade bei unserem Unternehmen?',
        starterUserPhrases: [
          'In den vergangenen drei Jahren war ich für die Projektkoordination zuständig und konnte meine Fachkenntnisse vertiefen.',
          'Da Ihr Unternehmen viel Wert auf Innovation legt, möchte ich mich hier beruflich weiterentwickeln.',
          'Wie gestaltet sich bei Ihnen die Einarbeitungsphase für neue Teammitglieder?',
        ],
      },
      B2: {
        initialPrompt:
          'Guten Tag und herzlich willkommen! Wir haben Ihre Bewerbungsunterlagen mit großem Interesse geprüft. Vor dem Hintergrund Ihrer bisherigen Führungs- und Projekterfahrung: Welche wesentlichen Herausforderungen sehen Sie in diesem Aufgabenbereich und wie gehen Sie strategisch damit um?',
        starterUserPhrases: [
          'Aus meiner Sicht besteht die größte Herausforderung darin, interdisziplinäre Teams effizient zu koordinieren und klare Prioritäten zu setzen.',
          'In meiner vorigen Position habe ich bewiesen, dass ich auch unter Zeitdruck pragmatische und zugleich nachhaltige Lösungen erarbeite.',
          'Welche Erwartungen knüpft die Geschäftsleitung an die Besetzung dieser Schlüsselposition im ersten Quartal?',
        ],
      },
    },
  },
  {
    id: 'doctor',
    title: "Doctor's Visit",
    germanTitle: 'Beim Arzt / Apotheke',
    description: 'Describe symptoms, pain, asking about medicines and dosage.',
    initialPrompt:
      'Guten Tag! Nehmen Sie bitte Platz. Was führt Sie heute zu mir? Wo tut es Ihnen weh?',
    starterUserPhrases: [
      'Guten Tag, Herr Doktor. Ich habe seit gestern starke Kopfschmerzen.',
      'Muss ich dieses Medikament vor oder nach dem Essen einnehmen?',
      'Haben Sie etwas gegen Halsschmerzen?',
    ],
    iconName: 'Stethoscope',
    levelContent: {
      A1: {
        initialPrompt:
          'Guten Tag! Nehmen Sie bitte Platz. Wo haben Sie Schmerzen? Haben Sie Fieber?',
        starterUserPhrases: [
          'Guten Tag. Mein Kopf tut weh.',
          'Ich habe Fieber und Husten seit gestern.',
          'Brauche ich eine Tablette?',
        ],
      },
      A2: {
        initialPrompt:
          'Guten Tag! Was führt Sie heute zu mir? Seit wann fühlen Sie sich krank?',
        starterUserPhrases: [
          'Guten Tag, Herr Doktor. Seit zwei Tagen habe ich Halsschmerzen und Fieber.',
          'Muss ich die Medizin morgens oder abends nehmen?',
          'Können Sie mir eine Krankschreibung für meinen Arbeitgeber geben?',
        ],
      },
      B1: {
        initialPrompt:
          'Guten Tag! Setzen Sie sich. Erzählen Sie mir genau von Ihren Beschwerden. Nehmen Sie bereits regelmäßig Medikamente ein oder haben Sie bekannte Unverträglichkeiten?',
        starterUserPhrases: [
          'Seit Anfang der Woche leide ich unter anhaltender Übelkeit und Schwindelgefühl.',
          'Ich habe eine leichte Penicillin-Allergie, weshalb ich ein alternatives Antibiotikum bräuchte.',
          'Gibt es bestimmte Nebenwirkungen, auf die ich während der Einnahme achten sollte?',
        ],
      },
      B2: {
        initialPrompt:
          'Guten Tag! Schildern Sie mir bitte Ihren bisherigen Krankheitsverlauf. Treten die Symptome eher anfallsartig oder kontinuierlich auf, und wie schätzen Sie die Beeinträchtigung im Alltag ein?',
        starterUserPhrases: [
          'Die Beschwerden treten vorwiegend bei körperlicher Belastung auf und strahlen in den Schulterbereich aus.',
          'Könnten wir vorsorglich ein Blutbild anfertigen lassen, um Entzündungswerte und Mangelerscheinungen auszuschließen?',
          'Ich würde eine ganzheitliche Therapiemethode bevorzugen, bevor wir zu invasiven Schritten übergehen.',
        ],
      },
    },
  },
  {
    id: 'apartment',
    title: 'Apartment Search',
    germanTitle: 'Wohnungssuche & WG',
    description: 'Inquire about flat viewings, rent, Kaution, and roommate living.',
    initialPrompt:
      'Hallo! Sie interessieren sich für die 2-Zimmer-Wohnung in der Stadtmitte? Haben Sie ein paar Fragen dazu?',
    starterUserPhrases: [
      'Ist die Wohnung noch frei und ab wann?',
      'Sind die Nebenkosten in der Warmmiete enthalten?',
      'Gibt es eine Einbauküche in der Wohnung?',
    ],
    iconName: 'Home',
    levelContent: {
      A1: {
        initialPrompt:
          'Hallo! Sie suchen ein Zimmer? Wie groß soll das Zimmer sein?',
        starterUserPhrases: [
          'Hallo! Wie viel kostet das Zimmer im Monat?',
          'Ab wann ist die Wohnung frei?',
          'Gibt es ein Bett und einen Schrank?',
        ],
      },
      A2: {
        initialPrompt:
          'Hallo! Sie interessieren sich für die Wohnung? Haben Sie Fragen zu den Kosten oder der Lage?',
        starterUserPhrases: [
          'Ist die Wohnung noch frei und ab welchem Monat?',
          'Sind die Heizkosten schon in der Warmmiete enthalten?',
          'Wie hoch ist die Kaution für die Wohnung?',
        ],
      },
      B1: {
        initialPrompt:
          'Schönen guten Tag! Vielen Dank für Ihr Interesse an unserer 2-Zimmer-Wohnung. Möchten Sie einen Besichtigungstermin vereinbaren oder vorab noch vertragliche Details klären?',
        starterUserPhrases: [
          'Ich würde gerne wissen, welche Unterlagen (wie Gehaltsnachweise oder Schufa-Auskunft) für die Bewerbung erforderlich sind.',
          'Besteht die Möglichkeit, bestimmte Möbel oder die Einbauküche vom Vormieter abzulösen?',
          'Wann würde Ihnen ein Besichtigungstermin am besten passen? Ich bin zeitlich relativ flexibel.',
        ],
      },
      B2: {
        initialPrompt:
          'Guten Tag! Schön, dass Sie sich bezüglich des Mietobjekts melden. Da die Nachfrage sehr hoch ist, führen wir Einzelbesichtigungen durch. Welche Rahmenbedingungen sind Ihnen beim Mietverhältnis besonders wichtig?',
        starterUserPhrases: [
          'Mich interessiert insbesondere die vertragliche Staffelmietvereinbarung sowie die Aufteilung der Betriebskostenabrechnung.',
          'Da ich im Homeoffice arbeite, lege ich großen Wert auf eine ruhige Hausgemeinschaft und eine leistungsfähige Glasfaseranbindung.',
          'Meine vollständige Bewerbungsmappe samt Bonitätsauskunft und Mietschuldenfreiheitsbescheinigung liegt bereits digital vor.',
        ],
      },
    },
  },
];

export function getScenarioInitialPrompt(scenario: Scenario, level: CEFRLevel): string {
  return scenario.levelContent?.[level]?.initialPrompt || scenario.initialPrompt;
}

export function getScenarioStarterPhrases(scenario: Scenario, level: CEFRLevel): string[] {
  return scenario.levelContent?.[level]?.starterUserPhrases || scenario.starterUserPhrases;
}

/** Direct curriculum links should open the conversation they describe. */
export function getScenarioForCurriculumTopic(topicId?: string): Scenario | undefined {
  const scenarioIds: Record<string, string> = {
    'a1-spk-1': 'casual', 'a1-spk-2': 'cafe',
    'a2-spk-1': 'casual', 'a2-spk-2': 'doctor',
    'b1-spk-1': 'interview',
  };
  if (topicId === 'b2-spk-1') return {
    id: 'curriculum-b2-spk-1', title: 'Business negotiation', germanTitle: 'Strategiemeeting & Verhandlung',
    description: 'Discuss proposals, respond to objections, and agree on a compromise.',
    iconName: 'Briefcase', isCustom: true, customTopic: 'Strategiemeeting und Vertragsverhandlung',
    initialPrompt: 'Guten Tag! Wir möchten heute die Bedingungen unserer Zusammenarbeit besprechen. Unser Vorschlag ist eine Laufzeit von zwei Jahren. Welche Punkte sind Ihnen besonders wichtig?',
    starterUserPhrases: [
      'Grundsätzlich klingt Ihr Vorschlag interessant. Allerdings würde ich gern über die Vertragslaufzeit sprechen.',
      'Wenn Sie uns bei den Zahlungsbedingungen entgegenkommen, könnten wir einer längeren Laufzeit zustimmen.',
      'Ich verstehe Ihre Bedenken. Vielleicht könnten wir zunächst eine sechsmonatige Testphase vereinbaren.',
    ],
  };
  return topicId ? SCENARIOS.find(scenario => scenario.id === scenarioIds[topicId]) : undefined;
}

interface ScenarioSelectorProps {
  currentScenario: Scenario;
  currentLevel?: CEFRLevel;
  onSelectScenario: (scenario: Scenario) => void;
  onOpenCustomTopicModal?: () => void;
  disabled?: boolean;
}

export const ScenarioSelector: React.FC<ScenarioSelectorProps> = ({
  currentScenario,
  onSelectScenario,
  onOpenCustomTopicModal,
  disabled,
}) => {
  const getIcon = (name: string) => {
    switch (name) {
      case 'Coffee':
        return <Coffee className="w-3.5 h-3.5" />;
      case 'Compass':
        return <Compass className="w-3.5 h-3.5" />;
      case 'Briefcase':
        return <Briefcase className="w-3.5 h-3.5" />;
      case 'Stethoscope':
        return <Stethoscope className="w-3.5 h-3.5" />;
      case 'Home':
        return <Home className="w-3.5 h-3.5" />;
      case 'Sparkles':
        return <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />;
      default:
        return <MessageCircle className="w-3.5 h-3.5" />;
    }
  };

  const isCustomTopicActive = Boolean(currentScenario.isCustom);

  return (
    <div id="scenario-selector" className="min-w-0 w-full">
      <div className="flex sm:hidden items-end gap-2">
        <label className="flex-1 min-w-0 text-xs text-stone-600">
          <span className="block mb-1.5 font-semibold">Conversation topic</span>
          <select aria-label="Conversation topic" className="lw-input !text-sm" value={isCustomTopicActive ? 'custom' : currentScenario.id} disabled={disabled} onChange={event => {
            const scenario = SCENARIOS.find(item => item.id === event.target.value);
            if (scenario) onSelectScenario(scenario);
          }}>
            {isCustomTopicActive && <option value="custom">{currentScenario.germanTitle}</option>}
            {SCENARIOS.map(scenario => <option key={scenario.id} value={scenario.id}>{scenario.title}</option>)}
          </select>
        </label>
        {onOpenCustomTopicModal && <button type="button" className="lw-button-secondary !px-3 !text-xs shrink-0" disabled={disabled} onClick={onOpenCustomTopicModal} aria-label="Choose your own conversation topic"><Sparkles size={15} aria-hidden="true"/>Your topic</button>}
      </div>
      <div className="hidden sm:flex flex-wrap items-center gap-2 py-0.5">
      {/* Option: Choose Your Own Topic */}
      {onOpenCustomTopicModal && (
        <button
          type="button"
          id="choose-custom-topic-btn"
          disabled={disabled}
          onClick={onOpenCustomTopicModal}
          title="Type any topic you want to discuss with Lukas"
          className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs whitespace-nowrap transition-all flex items-center gap-1.5 border shrink-0 active:scale-95 ${
            isCustomTopicActive
              ? 'bg-amber-100 dark:bg-amber-950/80 border-amber-400 dark:border-amber-700 text-amber-950 dark:text-amber-200 font-bold shadow-2xs ring-1 ring-amber-400/60'
              : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-300/80 dark:border-amber-800/60 text-amber-900 dark:text-amber-300 hover:bg-amber-100/90 dark:hover:bg-amber-900/40 font-semibold'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          <span>
            {isCustomTopicActive
              ? `${currentScenario.germanTitle}`
              : 'Choose your own topic'}
          </span>
          {isCustomTopicActive && (
            <span className="text-[10px] opacity-80 underline ml-0.5">Edit</span>
          )}
        </button>
      )}

      {onOpenCustomTopicModal && (
        <div className="h-4 w-px bg-stone-300 dark:bg-stone-700 shrink-0 mx-0.5" />
      )}

      {/* Suggested / Predefined Scenarios */}
      {SCENARIOS.map((sc) => {
        const isSelected = !isCustomTopicActive && sc.id === currentScenario.id;
        return (
          <button
            key={sc.id}
            id={`scenario-tab-${sc.id}`}
            disabled={disabled}
            onClick={() => onSelectScenario(sc)}
            title={sc.description}
            className={`min-h-[44px] px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all flex items-center gap-1.5 border shrink-0 active:scale-95 ${
              isSelected
                ? 'bg-amber-100/95 dark:bg-amber-950/70 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-semibold shadow-2xs ring-1 ring-amber-400/50'
                : 'bg-white dark:bg-stone-800 border-stone-200/80 dark:border-stone-700/60 text-stone-600 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-750'
            }`}
          >
            {getIcon(sc.iconName)}
            <span>{sc.germanTitle}</span>
          </button>
        );
      })}
      </div>
    </div>
  );
};
