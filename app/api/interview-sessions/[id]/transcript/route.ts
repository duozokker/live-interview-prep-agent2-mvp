import { NextResponse } from "next/server";
import { transcriptPatchSchema } from "@/lib/interview";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const json = await request.json();
  const parsed = transcriptPatchSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const session = await prisma.interviewSession.findUnique({ where: { id } });
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.interviewSession.update({
      where: { id },
      data: {
        status: session.status === "draft" ? "live" : session.status,
        startedAt: session.startedAt ?? new Date()
      }
    }),
    prisma.transcriptTurn.createMany({
      data: parsed.data.turns.map((turn) => ({
        sessionId: id,
        speaker: turn.speaker,
        text: turn.text,
        timestamp: turn.timestamp ? new Date(turn.timestamp) : new Date(),
        source: turn.source
      }))
    })
  ]);

  const count = await prisma.transcriptTurn.count({ where: { sessionId: id } });
  return NextResponse.json({ ok: true, transcriptTurns: count });
}
