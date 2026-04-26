"""Structured output schema for the interview evaluator."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, model_validator


RubricKey = Literal[
    "rollenfit",
    "motivation",
    "konkretheit",
    "schwaechen_umgang",
    "kommunikation",
    "domain_fit",
    "rueckfragenqualitaet",
]


class ContextSummary(BaseModel):
    """What the evaluator understood before reading the transcript."""

    target_role: str = Field(default="Unklar")
    company: str = Field(default="Unklar")
    interview_language: str = Field(default="de")
    must_prove: list[str] = Field(min_length=3, max_length=7)
    candidate_assets: list[str] = Field(default_factory=list, max_length=7)
    candidate_risks: list[str] = Field(default_factory=list, max_length=7)


class RoleTarget(BaseModel):
    """One role-specific success criterion derived from the context files."""

    requirement: str
    context_basis: str = Field(description="Short reference to job analysis, briefing, or knowledge base")
    status: Literal["proven", "partial", "missing"]
    transcript_evidence: str = Field(
        description="Candidate quote or 'Nicht belegt im Transcript.'"
    )
    practice_focus: str


class EvidenceStrongAnswer(BaseModel):
    quote: str = Field(description="Short candidate transcript quote that supports a positive signal")
    why_it_worked: str
    reuse_strategy: str = Field(description="How the candidate should reuse this answer in the real interview")


class EvidenceWeakAnswer(BaseModel):
    quote: str = Field(description="Short candidate transcript quote that shows a weakness")
    diagnosis: str
    improvement: str


class Evidence(BaseModel):
    strong_answers: list[EvidenceStrongAnswer] = Field(default_factory=list)
    weak_answers: list[EvidenceWeakAnswer] = Field(default_factory=list)
    missed_opportunities: list[str] = Field(default_factory=list)


class RubricScore(BaseModel):
    key: RubricKey
    score: int = Field(ge=0, le=100)
    verdict: str
    evidence: str = Field(description="Candidate quote or concise explanation if no evidence exists")
    next_improvement: str


class AnswerReview(BaseModel):
    """Review of a single meaningful candidate answer."""

    interviewer_question: str
    candidate_quote: str
    signal: Literal["strong", "usable", "weak", "missing"]
    diagnosis: str
    better_answer_strategy: str
    upgraded_answer_skeleton: str = Field(
        description="A concrete answer outline using only known facts; mark placeholders clearly."
    )


class GapAnalysisItem(BaseModel):
    gap: str
    why_it_matters_for_role: str
    transcript_signal: str
    repair_strategy: str


class LearningDrill(BaseModel):
    skill: str
    prompt: str
    success_criteria: list[str] = Field(min_length=2, max_length=4)


class AnkiCard(BaseModel):
    front: str
    back: str
    source_weakness: str


class ActionPlan(BaseModel):
    improvements: list[str] = Field(min_length=5, max_length=5)
    drill_questions: list[str] = Field(min_length=5, max_length=5)
    anki_cards: list[AnkiCard] = Field(default_factory=list, max_length=10)


class LearningPlan(BaseModel):
    next_24h: list[str] = Field(min_length=3, max_length=5)
    next_session_focus: list[str] = Field(min_length=3, max_length=5)
    drills: list[LearningDrill] = Field(min_length=3, max_length=6)


class TranscriptQuality(BaseModel):
    usable_turns: int = Field(ge=0)
    limitations: list[str] = Field(default_factory=list)
    confidence_in_review: float = Field(ge=0.0, le=1.0)


class InterviewEvaluatorResult(BaseModel):
    readiness_score: int = Field(ge=0, le=100)
    risk_level: Literal["low", "medium", "high"]
    strongest_selling_points: list[str] = Field(min_length=1, max_length=5)
    context_summary: ContextSummary
    role_success_profile: list[RoleTarget] = Field(min_length=3, max_length=7)
    scorecard: dict[str, int]
    rubric: list[RubricScore] = Field(min_length=7, max_length=7)
    evidence: Evidence
    answer_reviews: list[AnswerReview] = Field(default_factory=list, max_length=6)
    gap_analysis: list[GapAnalysisItem] = Field(default_factory=list, max_length=6)
    action_plan: ActionPlan
    learning_plan: LearningPlan
    transcript_quality: TranscriptQuality
    next_session_brief: str
    markdown: str

    @model_validator(mode="after")
    def _check_report_consistency(self) -> "InterviewEvaluatorResult":
        required = {
            "rollenfit",
            "motivation",
            "konkretheit",
            "schwaechen_umgang",
            "kommunikation",
            "domain_fit",
            "rueckfragenqualitaet",
        }
        missing = required.difference(self.scorecard)
        if missing:
            raise ValueError(f"scorecard missing keys: {sorted(missing)}")
        extra = set(self.scorecard).difference(required)
        if extra:
            raise ValueError(f"scorecard has unknown keys: {sorted(extra)}")
        for key, value in self.scorecard.items():
            if value < 0 or value > 100:
                raise ValueError(f"scorecard value for {key} must be between 0 and 100")

        rubric_keys = {item.key for item in self.rubric}
        if rubric_keys != required:
            raise ValueError("rubric must contain exactly the required rubric keys")

        if self.risk_level == "low" and self.readiness_score < 70:
            raise ValueError("risk_level low requires readiness_score >= 70")
        if self.risk_level == "high" and self.readiness_score > 65:
            raise ValueError("risk_level high requires readiness_score <= 65")
        if not self.markdown.strip().startswith("#"):
            raise ValueError("markdown must be a report document with a heading")
        return self
