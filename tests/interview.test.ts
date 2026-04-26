import { describe, expect, it } from "vitest";
import { buildEvaluatorPayload, buildFallbackReport, buildInterviewerPrompt, buildInterviewStartTurn } from "@/lib/interview";
import { LiveTranscriptAggregator } from "@/lib/live-transcript";
import type { ContextArtifactInput, TranscriptTurnInput } from "@/lib/types";

const artifacts: ContextArtifactInput[] = [
  { type: "candidate_profile", filename: "candidate.md", markdown: "# Candidate\n\nBuilt AI systems.", source: "test" },
  { type: "job_analysis", filename: "job.md", markdown: "# Job\n\nNeeds ownership.", source: "test" },
  { type: "knowledge_base", filename: "kb.md", markdown: "# KB\n\nProbe specificity.", source: "test" },
  { type: "briefing", filename: "brief.md", markdown: "# Brief\n\nAsk incidents.", source: "test" }
];

const transcript: TranscriptTurnInput[] = [
  { speaker: "interviewer", text: "Why this role?", source: "test" },
  { speaker: "user", text: "In my project I led 4 people and reduced latency by 30 percent.", source: "test" }
];

describe("interview prompt", () => {
  it("includes all markdown context and strict interview behavior", () => {
    const prompt = buildInterviewerPrompt({ artifacts, mode: "realistic_strict", durationMinutes: 20 });
    expect(prompt).toContain("Built AI systems");
    expect(prompt).toContain("Needs ownership");
    expect(prompt).toContain("Probe specificity");
    expect(prompt).toContain("Ask incidents");
    expect(prompt).toContain("keine Tipps");
    expect(prompt).toContain("eine Frage auf einmal");
    expect(prompt).toContain("warte dann auf die Antwort");
  });

  it("switches coaching behavior by mode", () => {
    const prompt = buildInterviewerPrompt({ artifacts, mode: "coaching", durationMinutes: 20 });
    expect(prompt).toContain("kurze, konkrete Hinweise");
  });

  it("creates a non-generic live start turn", () => {
    const startTurn = buildInterviewStartTurn();
    expect(startTurn).toContain("Basis deiner Systeminstruktion");
    expect(startTurn).toContain("Starte nicht generisch");
    expect(startTurn).toContain("konkrete Rolle oder Firma");
  });
});

describe("live transcript aggregation", () => {
  it("combines streamed interviewer chunks into one committed turn", () => {
    const aggregator = new LiveTranscriptAggregator();
    aggregator.pushPartial("interviewer", "Ich kann");
    aggregator.pushPartial("interviewer", "dich gut");
    aggregator.pushPartial("interviewer", " hören.");
    const turn = aggregator.consume("interviewer", "gemini-output-transcription");
    expect(turn).toMatchObject({
      speaker: "interviewer",
      text: "Ich kann dich gut hören.",
      source: "gemini-output-transcription"
    });
    expect(aggregator.consume("interviewer", "gemini-output-transcription")).toBeNull();
  });

  it("combines user transcription chunks until speech pause commit", () => {
    const aggregator = new LiveTranscriptAggregator();
    expect(aggregator.pushPartial("user", "So, hi,")).toBe("So, hi,");
    expect(aggregator.pushPartial("user", " kannst du mich")).toBe("So, hi, kannst du mich");
    expect(aggregator.pushPartial("user", " jetzt hören?")).toBe("So, hi, kannst du mich jetzt hören?");
    const turn = aggregator.consume("user", "gemini-input-transcription");
    expect(turn?.text).toBe("So, hi, kannst du mich jetzt hören?");
  });

  it("clears interrupted interviewer output before it is persisted", () => {
    const aggregator = new LiveTranscriptAggregator();
    aggregator.pushPartial("interviewer", "Ich wuerde jetzt");
    aggregator.clear("interviewer");
    expect(aggregator.consume("interviewer", "gemini-output-transcription")).toBeNull();
  });
});

describe("evaluator payload", () => {
  it("contains transcript plus typed markdown buckets", () => {
    const payload = buildEvaluatorPayload({
      artifacts,
      transcript,
      mode: "hybrid",
      durationMinutes: 20,
      sessionId: "session_1"
    });
    expect(payload.candidate_context_md).toHaveLength(1);
    expect(payload.job_analysis_md).toContain("Needs ownership");
    expect(payload.knowledge_base_md).toContain("Probe specificity");
    expect(payload.briefing_md).toContain("Ask incidents");
    expect(payload.transcript).toEqual(transcript);
  });
});

describe("fallback report", () => {
  it("creates a useful report without storing audio", () => {
    const payload = buildEvaluatorPayload({
      artifacts,
      transcript,
      mode: "realistic_strict",
      durationMinutes: 20,
      sessionId: "session_1"
    });
    const report = buildFallbackReport(payload);
    expect(report.readiness_score).toBeGreaterThan(0);
    expect(report.evidence.strong_answers[0]?.quote).toContain("reduced latency");
    expect(report.action_plan.drill_questions).toHaveLength(5);
    expect(report.markdown).toContain("Interview Feedback Report");
  });
});
