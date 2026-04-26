import { buildFallbackReport, reportToMarkdown } from "@/lib/interview";
import type { EvaluatorPayload, FeedbackReport } from "@/lib/types";

export async function evaluateInterview(payload: EvaluatorPayload): Promise<FeedbackReport> {
  const endpoint = process.env.AGENT2_EVALUATOR_URL;
  if (!endpoint) {
    return buildFallbackReport(payload);
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(process.env.AGENT2_API_TOKEN ? { authorization: `Bearer ${process.env.AGENT2_API_TOKEN}` } : {})
      },
      body: JSON.stringify({ input: payload })
    });

    if (!response.ok) {
      return buildFallbackReport(payload);
    }

    const body = await response.json();
    const result = body.result ?? body;
    const report = result.report ?? result;
    return {
      ...report,
      markdown: reportToMarkdown(report)
    } as FeedbackReport;
  } catch {
    return buildFallbackReport(payload);
  }
}
