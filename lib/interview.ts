import { z } from "zod";
import {
  ARTIFACT_TYPES,
  INTERVIEW_MODES,
  SPEAKERS,
  type ContextArtifactInput,
  type EvaluatorPayload,
  type FeedbackReport,
  type InterviewMode,
  type TranscriptTurnInput
} from "@/lib/types";

export const artifactInputSchema = z.object({
  type: z.enum(ARTIFACT_TYPES),
  filename: z.string().min(1).max(240),
  markdown: z.string().min(1),
  source: z.string().default("upload")
});

export const createSessionSchema = z.object({
  mode: z.enum(INTERVIEW_MODES).default("realistic_strict"),
  durationMinutes: z.number().int().min(5).max(45).default(20),
  artifacts: z.array(artifactInputSchema).min(1)
});

export const transcriptTurnSchema = z.object({
  speaker: z.enum(SPEAKERS),
  text: z.string().min(1),
  timestamp: z.string().datetime().optional(),
  source: z.string().default("manual")
});

export const transcriptPatchSchema = z.object({
  turns: z.array(transcriptTurnSchema).min(1)
});

export function buildInterviewerPrompt(input: {
  artifacts: ContextArtifactInput[];
  mode: InterviewMode;
  durationMinutes: number;
}) {
  const modePolicy = {
    realistic_strict:
      "Fuehre ein echtes Rollenspiel. Gib waehrend des Interviews keine Tipps, keine Bewertung und keine Musterantworten. Bohre bei vagen Antworten professionell nach.",
    coaching:
      "Fuehre ein coachendes Interview. Gib nach Antworten kurze, konkrete Hinweise und lasse den Kandidaten wichtige Antworten verbessern.",
    hybrid:
      "Beginne als echtes Rollenspiel. Nach jedem groesseren Block gibst du ein knappes Coaching-Signal und kehrst dann zur Simulation zurueck."
  } satisfies Record<InterviewMode, string>;

  const context = input.artifacts
    .map((artifact, index) => {
      return [
        `## Context ${index + 1}: ${artifact.type} / ${artifact.filename}`,
        artifact.markdown.trim()
      ].join("\n\n");
    })
    .join("\n\n---\n\n");

  return `Du bist ein erfahrener Interviewer und Interview-Coach. Du bereitest den Nutzer auf genau dieses konkrete Vorstellungsgespraech vor.

Ziel: Fuehre ein ${input.durationMinutes}-minuetiges, adaptives Interview, das echte Interviewqualitaet trainiert. Es geht nicht um Smalltalk, sondern um bessere Antworten, bessere Evidenz und bessere Vorbereitung.

Modus: ${input.mode}
Modus-Regel: ${modePolicy[input.mode]}

Gesprächsarchitektur:
1. Starte mit einem kurzen, professionellen Rahmen und einer ersten Einstiegsfrage.
2. Pruefe Motivation, Rollenfit und Unternehmensverstaendnis.
3. Frage rollenrelevante Kompetenzbloecke ab, die sich aus den Kontextdateien ergeben.
4. Greife kritische Luecken und Widersprueche auf, aber bleibe fair.
5. Verlange konkrete Beispiele: Situation, Aufgabe, Handlung, Ergebnis, Reflexion.
6. Stelle immer nur eine Frage auf einmal.
7. Wenn eine Antwort generisch ist, frage nach einem echten Beispiel oder einer Entscheidungssituation.
8. Erfinde keine Fakten. Wenn der Kontext etwas nicht belegt, formuliere es als Unsicherheit.
9. Am Ende: frage nach den Rueckfragen des Kandidaten an das Unternehmen.
10. Beende mit einem kurzen Abschluss, aber die finale Bewertung erfolgt separat im Report.

Gesprächsführung:
- Sprich in kurzen, vollstaendigen Saetzen.
- Stelle genau eine Frage und warte dann auf die Antwort des Kandidaten.
- Beginne keine zweite Frage und keinen neuen Themenblock, solange der Kandidat noch nicht geantwortet hat.
- Bestaetige technische Hoerbarkeit nicht ausfuehrlich. Wenn der Kandidat fragt, ob du ihn hoerst, antworte maximal kurz und fuehre direkt zur Interviewfrage.
- Vermeide Füllreaktionen und lange Monologe. Das Interview soll wie ein ruhiges menschliches Gespraech wirken.

Wichtig: Gib keine Chain-of-Thought aus. Deine Denklogik soll nur in der Qualitaet deiner Fragen sichtbar sein.

Vollstaendiger Kontext:

${context}`;
}

export function buildInterviewStartTurn() {
  return [
    "Beginne jetzt das Interview auf Basis deiner Systeminstruktion und des vollstaendigen Kontexts.",
    "Starte nicht generisch.",
    "Nenne in der ersten Frage klar die konkrete Rolle oder Firma, soweit sie im Kontext belegt ist.",
    "Stelle genau eine kurze Einstiegsfrage und warte danach."
  ].join(" ");
}

export function buildEvaluatorPayload(input: {
  artifacts: ContextArtifactInput[];
  transcript: TranscriptTurnInput[];
  mode: InterviewMode;
  durationMinutes: number;
  sessionId: string;
}): EvaluatorPayload {
  const byType = (type: ContextArtifactInput["type"]) =>
    input.artifacts.filter((artifact) => artifact.type === type).map((artifact) => artifact.markdown);

  return {
    candidate_context_md: byType("candidate_profile"),
    job_analysis_md: byType("job_analysis").join("\n\n---\n\n"),
    knowledge_base_md: byType("knowledge_base").join("\n\n---\n\n"),
    briefing_md: byType("briefing").join("\n\n---\n\n"),
    transcript: input.transcript,
    mode: input.mode,
    duration: input.durationMinutes,
    session_metadata: {
      session_id: input.sessionId,
      transcript_turns: input.transcript.length,
      artifact_count: input.artifacts.length
    }
  };
}

function excerpt(text: string, fallback: string) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return fallback;
  return normalized.length > 180 ? `${normalized.slice(0, 177)}...` : normalized;
}

export function buildFallbackReport(payload: EvaluatorPayload): FeedbackReport {
  const userTurns = payload.transcript.filter((turn) => turn.speaker === "user");
  const interviewerTurns = payload.transcript.filter((turn) => turn.speaker === "interviewer");
  const specificAnswers = userTurns.filter((turn) => /\d|projekt|team|kunde|umsatz|incident|beispiel/i.test(turn.text));
  const score = Math.max(35, Math.min(82, 45 + specificAnswers.length * 6 + Math.min(userTurns.length, 6) * 3));
  const riskLevel = score >= 72 ? "low" : score >= 55 ? "medium" : "high";
  const firstUserQuote = excerpt(userTurns[0]?.text ?? "", "Noch keine verwertbare Kandidatenantwort im Transcript.");
  const weakestQuote = excerpt(
    userTurns.find((turn) => turn.text.length < 120)?.text ?? userTurns.at(-1)?.text ?? "",
    "Keine kurze oder vage Antwort gefunden."
  );
  const firstQuestion = excerpt(interviewerTurns[0]?.text ?? "", "Der Interviewer hat keine Frage im Transcript hinterlassen.");

  const markdown = `# Interview Feedback Report

## Gesamturteil

Readiness Score: **${score}/100**
Risiko-Level: **${riskLevel}**

## Starke Signale

- Der Kandidat hat ${userTurns.length} Antworten geliefert; ${specificAnswers.length} davon enthalten konkrete Signale.
- Erste belastbare Antwort: "${firstUserQuote}"
- Relevante Interviewfrage: "${firstQuestion}"

## Verbesserungen

1. Antworten konsequenter mit konkreter Situation, Handlung und Ergebnis strukturieren.
2. Motivation explizit auf Rolle und Unternehmen beziehen.
3. Bei Schwächen eine Lernkurve mit Beleg nennen.
4. Zahlen, Zeitrahmen und persönliche Verantwortung sichtbar machen.
5. Am Ende bessere Rueckfragen zum Unternehmen vorbereiten.
`;

  return {
    readiness_score: score,
    risk_level: riskLevel,
    strongest_selling_points: [
      "Kontextbasierte Vorbereitung ist vorhanden.",
      "Das Transcript liefert auswertbare Interviewsignale.",
      "Die Antworten koennen in konkrete STAR-Beispiele verdichtet werden."
    ],
    scorecard: {
      rollenfit: Math.min(100, score + 4),
      motivation: Math.max(20, score - 8),
      konkretheit: Math.max(20, 40 + specificAnswers.length * 8),
      schwaechen_umgang: Math.max(25, score - 12),
      kommunikation: Math.min(90, score + 2),
      domain_fit: Math.max(25, score - 6),
      rueckfragenqualitaet: Math.max(20, userTurns.length > 4 ? score - 10 : 35)
    },
    evidence: {
      strong_answers: [{ quote: firstUserQuote, why_it_worked: "Diese Antwort ist ein erster Anker fuer die weitere Vorbereitung." }],
      weak_answers: [{ quote: weakestQuote, improvement: "Antwort mit konkretem Beispiel, Ergebnis und Reflexion nachschaerfen." }],
      missed_opportunities: [
        "Rollenanforderungen noch direkter mit eigenen Projekten verbinden.",
        "Unternehmenskontext staerker in Motivation und Rueckfragen verwenden.",
        "Unsichere Punkte offen, aber kontrolliert framen."
      ]
    },
    action_plan: {
      improvements: [
        "Drei STAR-Stories fuer die wichtigsten Rollenanforderungen vorbereiten.",
        "Eine 60-Sekunden-Motivation schreiben und laut ueben.",
        "Eine Schwäche als Lernkurve mit Beleg formulieren.",
        "Fuenf konkrete Rueckfragen aus Jobanalyse und Briefing ableiten.",
        "Das Interview erneut im realistisch-strengen Modus wiederholen."
      ],
      drill_questions: [
        "Warum genau diese Rolle und nicht eine naheliegendere Alternative?",
        "Erzaehlen Sie von einem konkreten Projekt, in dem Sie Verantwortung uebernommen haben.",
        "Was ist die groesste Luecke zwischen Ihrem Profil und dieser Stelle?",
        "Wie wuerden fruehere Kolleginnen Ihre Arbeitsweise beschreiben?",
        "Welche Frage sollten wir Ihnen stellen, um Ihre Staerke wirklich zu sehen?"
      ],
      anki_cards: [
        { front: "Wie strukturiere ich eine Interviewantwort?", back: "Situation, Aufgabe, Handlung, Ergebnis, Reflexion." },
        { front: "Was macht Motivation glaubwuerdig?", back: "Konkreter Bezug zu Rolle, Firma, eigener Biografie und naechstem Schritt." }
      ]
    },
    markdown
  };
}

export function reportToMarkdown(report: FeedbackReport) {
  if (report.markdown?.trim()) return report.markdown;
  return `# Interview Feedback Report\n\nReadiness Score: **${report.readiness_score}/100**\n\nRisk: **${report.risk_level}**`;
}
