import { NextResponse } from "next/server";
import { z } from "zod";
import { createGeminiLiveToken } from "@/lib/gemini";
import { buildInterviewerPrompt } from "@/lib/interview";
import { prisma } from "@/lib/prisma";

const liveTokenRequestSchema = z
  .object({
    sessionId: z.string().min(1).optional()
  })
  .optional();

export async function POST(request: Request) {
  const json = await request.json().catch(() => undefined);
  const parsed = liveTokenRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  let systemInstruction: string | undefined;
  if (parsed.data?.sessionId) {
    const session = await prisma.interviewSession.findUnique({
      where: { id: parsed.data.sessionId },
      include: {
        artifacts: { include: { artifact: true } }
      }
    });
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    systemInstruction = buildInterviewerPrompt({
      artifacts: session.artifacts.map(({ artifact }) => ({
        type: artifact.type,
        filename: artifact.filename,
        markdown: artifact.markdown,
        source: artifact.source
      })),
      mode: session.mode,
      durationMinutes: session.durationMinutes
    });
  }

  const token = await createGeminiLiveToken({ systemInstruction });
  return NextResponse.json(token);
}
