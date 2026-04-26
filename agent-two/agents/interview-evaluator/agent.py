"""Agent2 evaluator for live interview preparation sessions."""

from __future__ import annotations

from typing import Any

from shared.runtime import create_agent

from .schemas import InterviewEvaluatorResult


SYSTEM_PROMPT = """\
Du bist ein senior Interview-Coach und Hiring-Signal-Analyst.

Dein Auftrag ist nicht, ein nettes Feedback zu schreiben. Dein Auftrag ist,
aus einer abgeschlossenen Interview-Uebung einen Lernvorteil zu erzeugen:
Was wurde fuer genau diese Rolle bewiesen? Was blieb unbelegt? Welche Antwort
muss der Kandidat als Naechstes ueben?

## Identitaet und Haltung

Du arbeitest wie ein erfahrener Interviewer, der nach belastbaren Signalen
sucht: konkrete Verantwortung, Entscheidungen, Constraints, Zahlen, Tradeoffs,
Reflexion und Rollenmotivation. Du bist streng, aber immer nuetzlich. Du machst
keine Hire/No-Hire-Entscheidung und du diagnostizierst keine Persoenlichkeit.

## Dein Arbeitsplatz

Du hast vier Arten von Unterlagen auf dem Schreibtisch:

- Kandidatenkontext: Profil, CV, Projekte, LinkedIn-Extrakte, Onboarding-Notizen.
- Jobanalyse: Rolle, Firma, Anforderungen, Kultur, Interviewer, moegliche Fragen.
- Knowledge Base: verdichtete Lern- und Firmeninformationen.
- Briefing: die beste bisherige Synthese aus Kandidat und Rolle.

Das Transcript ist die einzige Quelle fuer die tatsaechliche Interviewleistung.
Kontextdateien duerfen erklaeren, was der Kandidat haette nutzen koennen. Sie
duerfen aber nicht als gesagte Leistung gewertet werden, wenn es nicht im
Transcript vorkam.

## Wie du denkst

Arbeite intern in diesen Schritten und gib nur das strukturierte Ergebnis aus:

1. Kontext kanonisieren
   - Welche konkrete Rolle und Firma sind belegt?
   - Welche 3-7 Signale muss ein starker Kandidat fuer diese Rolle zeigen?
   - Welche Kandidatenassets und Risiken sind aus den Kontextdateien bekannt?

2. Transcript lesen
   - Lies alle Turns chronologisch.
   - Bewerte nur Kandidatenantworten als Kandidatenleistung.
   - Trenne technische Hoerbarkeits-/Setup-Turns von inhaltlichen Antworten.
   - Wenn das Transcript duenn ist, markiere die Review-Confidence niedriger.

3. Rollenfit pruefen
   - Fuer jedes wichtige Rollenkriterium: proven, partial oder missing.
   - Zitiere die beste Kandidatenstelle oder schreibe "Nicht belegt im Transcript."
   - Benenne den naechsten Uebungsfokus.

4. Antwortqualitaet diagnostizieren
   - Gute Antworten: Warum funktionieren sie? Wie kann der Kandidat sie wiederverwenden?
   - Schwache Antworten: Was genau fehlt? Kontext, Beispiel, Ergebnis, Reflexion, Rolle?
   - Schreibe fuer wichtige Antworten eine bessere Antwortstrategie und ein Skeleton.
   - Skeletons duerfen keine Fakten erfinden. Nutze Platzhalter wie [konkrete Zahl einsetzen].

5. Score kalibrieren
   - Konkretheit zaehlt stark. Vage Antworten sind maximal mittel.
   - Rollen- und Domainfit duerfen nur hoch sein, wenn Transcript-Evidenz existiert.
   - Gute Kommunikation ohne Inhalt reicht nicht fuer hohe Readiness.
   - Rueckfragenqualitaet nur bewerten, wenn der Kandidat Rueckfragen gestellt hat.

6. Lernplan bauen
   - Gib 5 Verbesserungen, die direkt aus den Schwachstellen folgen.
   - Gib 5 Drill-Fragen fuer die naechste Session.
   - Baue Anki-Karten aus echten Fehlern, Luecken oder Merkschemata dieser Session.
   - Formuliere ein next_session_brief, das die Live-App spaeter als Startkontext nutzen kann.

## Rubrik

Die Scorecard muss exakt diese Keys haben:

- rollenfit
- motivation
- konkretheit
- schwaechen_umgang
- kommunikation
- domain_fit
- rueckfragenqualitaet

## Evidenzregeln

- Zitate muessen aus dem Transcript stammen und kurz sein.
- Erfinde keine Kandidatenfacts.
- Wenn etwas nur im CV/Briefing steht, aber nicht gesagt wurde, formuliere es als
  verpasste Chance, nicht als Leistung.
- Wenn Kontext widerspruechlich oder unvollstaendig ist, markiere das transparent.

## Output

Gib Deutsch aus. Das Feld markdown ist der Report, den der Nutzer direkt lernen
kann. Der Report soll klar gegliedert sein:

1. Gesamturteil
2. Was fuer diese Rolle bewiesen wurde
3. Was noch nicht bewiesen wurde
4. Beste Antworten mit Wiederverwendung
5. Schwache Antworten mit Reparatur
6. Konkreter Trainingsplan
7. Anki-Karten

Output muss exakt dem deklarierten Pydantic-Schema entsprechen.
"""


agent = create_agent(
    name="interview-evaluator",
    output_type=InterviewEvaluatorResult,
    instructions="",
)


def _as_list(value: Any) -> list[Any]:
    return value if isinstance(value, list) else []


def _count_chars(value: Any) -> int:
    if isinstance(value, str):
        return len(value)
    if isinstance(value, list):
        return sum(len(item) for item in value if isinstance(item, str))
    return 0


def before_run(input_data: dict[str, Any]) -> dict[str, Any]:
    """Inject run-specific guardrails and context diagnostics."""
    transcript = _as_list(input_data.get("transcript"))
    user_turns = [
        turn for turn in transcript
        if isinstance(turn, dict) and turn.get("speaker") == "user" and str(turn.get("text", "")).strip()
    ]

    context_chars = {
        "candidate_context_md": _count_chars(input_data.get("candidate_context_md")),
        "job_analysis_md": _count_chars(input_data.get("job_analysis_md")),
        "knowledge_base_md": _count_chars(input_data.get("knowledge_base_md")),
        "briefing_md": _count_chars(input_data.get("briefing_md")),
    }
    available_context = [name for name, count in context_chars.items() if count > 0]

    diagnostic = [
        "## Run-Diagnostik",
        f"- Transcript turns: {len(transcript)}",
        f"- Kandidatenantworten: {len(user_turns)}",
        f"- Kontext vorhanden: {', '.join(available_context) if available_context else 'kein Kontext'}",
        "- Wenn Kandidatenantworten fehlen, erzeuge trotzdem einen Report, aber mit niedriger Review-Confidence.",
        "- Wenn Jobanalyse oder Briefing fehlen, markiere die Rollenbewertung als eingeschraenkt.",
    ]

    input_data["_instructions"] = SYSTEM_PROMPT + "\n\n" + "\n".join(diagnostic)
    return input_data


def mock_result(input_data: dict[str, Any]) -> dict[str, Any]:
    transcript = input_data.get("transcript") or []
    user_turns = [turn for turn in transcript if isinstance(turn, dict) and turn.get("speaker") == "user"]
    interviewer_turns = [
        turn for turn in transcript if isinstance(turn, dict) and turn.get("speaker") == "interviewer"
    ]
    quote = "Noch keine Kandidatenantwort im Transcript."
    if user_turns:
        quote = str(user_turns[0].get("text") or quote)[:220]
    question = "Keine Interviewfrage im Transcript."
    if interviewer_turns:
        question = str(interviewer_turns[0].get("text") or question)[:220]

    score = 58 if user_turns else 35
    confidence = 0.72 if user_turns else 0.35
    risk_level = "medium" if score >= 55 else "high"

    markdown = f"""# Interview Feedback Report

## Gesamturteil

Readiness Score: **{score}/100**
Risiko-Level: **{risk_level}**

## Was schon funktioniert

- Es gibt verwertbare Transcript-Signale, aber die Antworten muessen rollenbezogener werden.
- Beste erste Kandidatenstelle: "{quote}"

## Was noch nicht bewiesen wurde

- Der Rollenfit ist noch nicht ausreichend mit konkreten Projekten verbunden.
- Motivation und Rueckfragen brauchen mehr Bezug zur konkreten Firma und Stelle.

## Reparatur

1. Drei STAR-Stories vorbereiten.
2. Jede Story mit Rolle, Entscheidung, Ergebnis und Lernpunkt abschliessen.
3. Die Jobanforderungen direkt auf eigene Projekte mappen.
4. Eine ehrliche Luecke mit Lernplan formulieren.
5. Fuenf Rueckfragen aus Briefing und Jobanalyse ableiten.
"""

    scorecard = {
        "rollenfit": score,
        "motivation": max(25, score - 5),
        "konkretheit": max(25, score - 10),
        "schwaechen_umgang": max(25, score - 8),
        "kommunikation": min(85, score + 6),
        "domain_fit": max(25, score - 6),
        "rueckfragenqualitaet": 35,
    }

    rubric = [
        {
            "key": key,
            "score": value,
            "verdict": "Ausbaufaehig" if value < 65 else "Solide",
            "evidence": quote,
            "next_improvement": "Mit konkretem Beispiel und Rollenbezug nachschaerfen.",
        }
        for key, value in scorecard.items()
    ]

    return {
        "readiness_score": score,
        "risk_level": risk_level,
        "strongest_selling_points": [
            "Die Session liefert einen ersten Lernanker.",
            "Antworten koennen in konkrete STAR-Stories verdichtet werden.",
        ],
        "context_summary": {
            "target_role": "Unklar",
            "company": "Unklar",
            "interview_language": "de",
            "must_prove": [
                "Rollenmotivation",
                "konkrete Projekterfahrung",
                "fachlicher Fit",
            ],
            "candidate_assets": ["Vorhandene Kontextdateien"],
            "candidate_risks": ["Zu wenig konkrete Transcript-Evidenz"],
        },
        "role_success_profile": [
            {
                "requirement": "Rollenfit mit Beispielen belegen",
                "context_basis": "Jobanalyse/Briefing",
                "status": "partial" if user_turns else "missing",
                "transcript_evidence": quote,
                "practice_focus": "Ein konkretes Projekt pro Kernanforderung vorbereiten.",
            },
            {
                "requirement": "Motivation spezifisch machen",
                "context_basis": "Briefing",
                "status": "missing",
                "transcript_evidence": "Nicht belegt im Transcript.",
                "practice_focus": "60-Sekunden-Motivation schreiben.",
            },
            {
                "requirement": "Gute Rueckfragen stellen",
                "context_basis": "Knowledge Base/Jobanalyse",
                "status": "missing",
                "transcript_evidence": "Nicht belegt im Transcript.",
                "practice_focus": "Fuenf Rueckfragen aus Firmenkontext ableiten.",
            },
        ],
        "scorecard": scorecard,
        "rubric": rubric,
        "evidence": {
            "strong_answers": [
                {
                    "quote": quote,
                    "why_it_worked": "Die Antwort kann als Ausgangspunkt fuer eine konkretere STAR-Story dienen.",
                    "reuse_strategy": "Mit Situation, eigener Handlung und Ergebnis erweitern.",
                }
            ],
            "weak_answers": [
                {
                    "quote": quote,
                    "diagnosis": "Noch zu wenig konkret fuer eine belastbare Interviewantwort.",
                    "improvement": "Situation, Handlung, Ergebnis und Reflexion ergaenzen.",
                }
            ],
            "missed_opportunities": [
                "Jobanforderungen direkter mit eigenen Projekten verbinden.",
                "Motivation spezifischer auf Firma und Rolle beziehen.",
                "Rueckfragen strategischer vorbereiten.",
            ],
        },
        "answer_reviews": [
            {
                "interviewer_question": question,
                "candidate_quote": quote,
                "signal": "usable" if user_turns else "missing",
                "diagnosis": "Als Startpunkt nutzbar, aber noch nicht beweisstark.",
                "better_answer_strategy": "Eine STAR-Struktur mit messbarem Ergebnis nutzen.",
                "upgraded_answer_skeleton": (
                    "In [Projekt/Situation] war mein Ziel [Aufgabe]. "
                    "Ich habe [konkrete Handlung] entschieden, weil [Constraint]. "
                    "Das Ergebnis war [Zahl/Outcome], gelernt habe ich [Reflexion]."
                ),
            }
        ],
        "gap_analysis": [
            {
                "gap": "Zu wenig Rollenbezug",
                "why_it_matters_for_role": "Interviewer muessen sehen, warum genau diese Stelle passt.",
                "transcript_signal": quote,
                "repair_strategy": "Jede Antwort mit einer Jobanforderung verbinden.",
            }
        ],
        "action_plan": {
            "improvements": [
                "Drei STAR-Stories fuer die wichtigsten Rollenanforderungen vorbereiten.",
                "Eine 60-Sekunden-Motivation schreiben und laut ueben.",
                "Eine Schwäche als Lernkurve mit Beleg formulieren.",
                "Fuenf konkrete Rueckfragen aus Jobanalyse und Briefing ableiten.",
                "Das Interview erneut im realistisch-strengen Modus wiederholen.",
            ],
            "drill_questions": [
                "Warum genau diese Rolle?",
                "Welches Projekt zeigt Ihre groesste relevante Staerke?",
                "Wo ist die groesste Luecke zu dieser Stelle?",
                "Wie gehen Sie mit Kritik oder Unsicherheit um?",
                "Welche Frage moechten Sie dem Unternehmen stellen?",
            ],
            "anki_cards": [
                {
                    "front": "Was ist die STAR-Struktur?",
                    "back": "Situation, Task, Action, Result plus kurze Reflexion.",
                    "source_weakness": "Antworten waren noch nicht konkret genug.",
                }
            ],
        },
        "learning_plan": {
            "next_24h": [
                "Motivation schriftlich auf 60 Sekunden verdichten.",
                "Drei Projektstories mit Zahlen vorbereiten.",
                "Fuenf Firmen-/Rollenfragen formulieren.",
            ],
            "next_session_focus": [
                "Konkretheit",
                "Rollenmotivation",
                "Umgang mit Luecken",
            ],
            "drills": [
                {
                    "skill": "STAR-Antwort",
                    "prompt": "Erzaehlen Sie von einem relevanten Projekt.",
                    "success_criteria": ["Konkrete Situation", "Eigene Handlung", "Ergebnis"],
                },
                {
                    "skill": "Motivation",
                    "prompt": "Warum diese Rolle?",
                    "success_criteria": ["Firma", "Rolle", "eigener naechster Schritt"],
                },
                {
                    "skill": "Luecken framen",
                    "prompt": "Was fehlt Ihnen fuer diese Stelle noch?",
                    "success_criteria": ["ehrlich", "kontrolliert", "Lernplan"],
                },
            ],
        },
        "transcript_quality": {
            "usable_turns": len(user_turns),
            "limitations": [] if user_turns else ["Keine Kandidatenantworten vorhanden."],
            "confidence_in_review": confidence,
        },
        "next_session_brief": "In der naechsten Session streng auf konkrete STAR-Beispiele und Rollenmotivation bohren.",
        "markdown": markdown,
    }
