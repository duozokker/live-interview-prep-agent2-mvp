import { NextResponse } from "next/server";
import { evaluateInterview } from "@/lib/agent2";
import { buildEvaluatorPayload, reportToMarkdown } from "@/lib/interview";
import { prisma } from "@/lib/prisma";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await prisma.interviewSession.findUnique({
    where: { id },
    include: {
      artifacts: { include: { artifact: true } },
      transcript: { orderBy: { timestamp: "asc" } }
    }
  });

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const artifacts = session.artifacts.map(({ artifact }) => ({
    type: artifact.type,
    filename: artifact.filename,
    markdown: artifact.markdown,
    source: artifact.source
  }));
  const transcript = session.transcript.map((turn) => ({
    speaker: turn.speaker,
    text: turn.text,
    timestamp: turn.timestamp.toISOString(),
    source: turn.source
  }));

  const payload = buildEvaluatorPayload({
    artifacts,
    transcript,
    mode: session.mode,
    durationMinutes: session.durationMinutes,
    sessionId: session.id
  });
  const report = await evaluateInterview(payload);
  const markdown = reportToMarkdown(report);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.interviewSession.update({
      where: { id },
      data: {
        status: "evaluated",
        endedAt: new Date()
      }
    });
    return tx.interviewReport.upsert({
      where: { sessionId: id },
      update: { json: report, markdown },
      create: { sessionId: id, json: report, markdown }
    });
  });

  return NextResponse.json({
    report: updated.json,
    markdown: updated.markdown
  });
}
