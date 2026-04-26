import { NextResponse } from "next/server";
import { getDemoUser } from "@/lib/demo-user";
import { buildInterviewerPrompt, createSessionSchema } from "@/lib/interview";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const json = await request.json();
  const parsed = createSessionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const user = await getDemoUser();
  const created = await prisma.$transaction(async (tx) => {
    const artifacts = await Promise.all(
      parsed.data.artifacts.map((artifact) =>
        tx.contextArtifact.create({
          data: {
            userId: user.id,
            type: artifact.type,
            filename: artifact.filename,
            markdown: artifact.markdown,
            source: artifact.source
          }
        })
      )
    );

    const session = await tx.interviewSession.create({
      data: {
        userId: user.id,
        mode: parsed.data.mode,
        durationMinutes: parsed.data.durationMinutes,
        status: "draft",
        artifacts: {
          create: artifacts.map((artifact) => ({ artifactId: artifact.id }))
        }
      },
      include: {
        artifacts: {
          include: { artifact: true }
        }
      }
    });

    return { session, artifacts };
  });

  const prompt = buildInterviewerPrompt({
    artifacts: created.artifacts,
    mode: parsed.data.mode,
    durationMinutes: parsed.data.durationMinutes
  });

  return NextResponse.json({
    session: {
      id: created.session.id,
      mode: created.session.mode,
      durationMinutes: created.session.durationMinutes,
      status: created.session.status
    },
    prompt,
    artifacts: created.artifacts.map((artifact) => ({
      id: artifact.id,
      type: artifact.type,
      filename: artifact.filename
    }))
  });
}
