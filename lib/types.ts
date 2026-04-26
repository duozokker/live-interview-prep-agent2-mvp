export const INTERVIEW_MODES = ["realistic_strict", "coaching", "hybrid"] as const;
export const ARTIFACT_TYPES = ["candidate_profile", "job_analysis", "knowledge_base", "briefing", "other"] as const;
export const SPEAKERS = ["user", "interviewer", "system"] as const;

export type InterviewMode = (typeof INTERVIEW_MODES)[number];
export type ArtifactType = (typeof ARTIFACT_TYPES)[number];
export type Speaker = (typeof SPEAKERS)[number];

export type ContextArtifactInput = {
  type: ArtifactType;
  filename: string;
  markdown: string;
  source?: string;
};

export type TranscriptTurnInput = {
  speaker: Speaker;
  text: string;
  timestamp?: string;
  source?: string;
};

export type EvaluatorPayload = {
  candidate_context_md: string[];
  job_analysis_md: string;
  knowledge_base_md: string;
  briefing_md: string;
  transcript: TranscriptTurnInput[];
  mode: InterviewMode;
  duration: number;
  session_metadata: Record<string, unknown>;
};

export type FeedbackReport = {
  readiness_score: number;
  risk_level: "low" | "medium" | "high";
  strongest_selling_points: string[];
  scorecard: Record<string, number>;
  evidence: {
    strong_answers: Array<{ quote: string; why_it_worked: string }>;
    weak_answers: Array<{ quote: string; improvement: string }>;
    missed_opportunities: string[];
  };
  action_plan: {
    improvements: string[];
    drill_questions: string[];
    anki_cards: Array<{ front: string; back: string }>;
  };
  markdown: string;
};
