#!/usr/bin/env node
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

const args = new Map();
for (let i = 2; i < process.argv.length; i += 1) {
  const arg = process.argv[i];
  if (arg.startsWith("--")) {
    const next = process.argv[i + 1];
    if (next && !next.startsWith("--")) {
      args.set(arg.slice(2), next);
      i += 1;
    } else {
      args.set(arg.slice(2), "true");
    }
  }
}

const baseUrl = args.get("base-url") ?? "http://localhost:3000";
const liveRequired = args.get("live-required") === "true";
const liveProbe = args.get("live-probe") === "true";

const defaultFiles = {
  candidate_profile: args.get("candidate") ?? "/Users/schayan/Downloads/interview_feedback.md",
  job_analysis: args.get("job") ?? "/Users/schayan/Downloads/20260425-164938-vollst-ndige-stellenbeschreibung-zur-ber.md",
  knowledge_base: args.get("knowledge") ?? "/Users/schayan/Downloads/interview_feedback.knowledge_base.md",
  briefing: args.get("briefing") ?? "/Users/schayan/Downloads/interview_feedback.md"
};

function fail(message, details) {
  console.error(`FAIL ${message}`);
  if (details) console.error(details);
  process.exit(1);
}

function ok(message) {
  console.log(`OK   ${message}`);
}

async function readArtifact(type, filePath) {
  if (!existsSync(filePath)) {
    fail(`Missing ${type} file`, filePath);
  }
  const markdown = await readFile(filePath, "utf8");
  if (!markdown.trim()) {
    fail(`Empty ${type} file`, filePath);
  }
  return {
    type,
    filename: path.basename(filePath),
    markdown,
    source: "smoke-cli"
  };
}

async function request(route, init) {
  const response = await fetch(`${baseUrl}${route}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {})
    }
  });
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    fail(`Invalid JSON from ${route}`, text);
  }
  if (!response.ok) {
    fail(`${route} returned ${response.status}`, JSON.stringify(body, null, 2));
  }
  return body;
}

const artifacts = [];
for (const [type, filePath] of Object.entries(defaultFiles)) {
  artifacts.push(await readArtifact(type, filePath));
}
ok(`Loaded ${artifacts.length} markdown artifacts`);

const token = await request("/api/live-token", { method: "POST" });
if (!token.model?.includes("gemini-3.1-flash-live-preview")) {
  fail("Live token is not locked to gemini-3.1-flash-live-preview", JSON.stringify(token, null, 2));
}
if (liveRequired && token.mock) {
  fail("Real Gemini Live requested but GEMINI_API_KEY is not configured");
}
ok(token.mock ? "Gemini token endpoint returned mock token because no GEMINI_API_KEY is configured" : "Gemini token endpoint returned real ephemeral token");

if (liveProbe) {
  if (token.mock) {
    fail("Live probe requested but Gemini token endpoint returned mock token");
  }
  const { GoogleGenAI, Modality } = await import("@google/genai");
  const ai = new GoogleGenAI({
    apiKey: token.token,
    httpOptions: { apiVersion: "v1alpha" }
  });
  let opened = false;
  let messages = 0;
  let gotAudio = false;
  let outputText = "";
  let errorMessage = "";
  const liveSession = await ai.live.connect({
    model: token.model,
    config: {
      responseModalities: [Modality.AUDIO],
      systemInstruction: "You are validating a live interview connection. Reply very briefly.",
      outputAudioTranscription: {},
      sessionResumption: {},
      contextWindowCompression: { slidingWindow: {} }
    },
    callbacks: {
      onopen: () => {
        opened = true;
      },
      onmessage: (message) => {
        messages += 1;
        const text = message?.serverContent?.outputTranscription?.text;
        if (text) outputText += text;
        const parts = message?.serverContent?.modelTurn?.parts ?? [];
        if (parts.some((part) => part.inlineData?.mimeType?.includes("audio/pcm"))) {
          gotAudio = true;
        }
      },
      onerror: (error) => {
        errorMessage = error?.message ?? String(error);
      }
    }
  });
  await new Promise((resolve) => setTimeout(resolve, 1000));
  liveSession.sendRealtimeInput({ text: "Say hello in one short sentence." });
  liveSession.sendRealtimeInput({ activityEnd: {} });
  const deadline = Date.now() + 20_000;
  while (!errorMessage && !(gotAudio || outputText.trim()) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  liveSession.close();
  await new Promise((resolve) => setTimeout(resolve, 500));
  if (errorMessage) fail("Gemini Live probe failed", errorMessage);
  if (!opened) fail("Gemini Live probe socket did not open");
  if (!messages) fail("Gemini Live probe did not receive server messages");
  if (!gotAudio && !outputText.trim()) {
    fail("Gemini Live probe received no model audio or output transcription");
  }
  ok(
    `Gemini Live probe passed (${messages} messages, audio=${gotAudio}, text=${outputText.trim() ? "yes" : "no"})`
  );
}

const created = await request("/api/interview-sessions", {
  method: "POST",
  body: JSON.stringify({
    mode: "realistic_strict",
    durationMinutes: 20,
    artifacts
  })
});
if (!created.session?.id) fail("Session response missing id", JSON.stringify(created, null, 2));
if (!created.prompt?.includes("eine Frage auf einmal")) fail("Interviewer prompt missing one-question policy");
if (!created.prompt?.includes(artifacts[0].markdown.slice(0, 30))) fail("Interviewer prompt missing artifact context");
ok(`Created session ${created.session.id}`);

const transcriptResult = await request(`/api/interview-sessions/${created.session.id}/transcript`, {
  method: "PATCH",
  body: JSON.stringify({
    turns: [
      {
        speaker: "interviewer",
        text: "Warum genau diese Rolle?",
        source: "smoke-cli"
      },
      {
        speaker: "user",
        text:
          "In einem konkreten Projekt habe ich die Verantwortung fuer den Rollout uebernommen, Stakeholder abgestimmt und die Antwortzeit um 30 Prozent reduziert.",
        source: "smoke-cli"
      },
      {
        speaker: "interviewer",
        text: "Was war dabei Ihre persoenliche Entscheidung unter Unsicherheit?",
        source: "smoke-cli"
      },
      {
        speaker: "user",
        text:
          "Ich habe mich fuer einen stufenweisen Rollout entschieden, weil das Risiko eines Big-Bang-Deployments fuer das Team zu hoch war.",
        source: "smoke-cli"
      }
    ]
  })
});
if (transcriptResult.transcriptTurns < 4) fail("Transcript turns were not appended", JSON.stringify(transcriptResult));
ok(`Transcript append-only path stored ${transcriptResult.transcriptTurns} turns`);

const finished = await request(`/api/interview-sessions/${created.session.id}/finish`, { method: "POST" });
const report = finished.report;
if (!report?.readiness_score || report.readiness_score < 1) fail("Report missing readiness score", JSON.stringify(finished, null, 2));
if (!/^#\s+\S/m.test(finished.markdown ?? "")) fail("Report markdown missing heading", finished.markdown);
if (!report.action_plan?.drill_questions || report.action_plan.drill_questions.length < 5) {
  fail("Report missing drill questions", JSON.stringify(report, null, 2));
}
ok(`Finished session and generated report with score ${report.readiness_score}/100`);

console.log("\nSmoke CLI completed successfully.");
