"use client";

import {
  ArrowClockwise,
  ArrowRight,
  CheckCircle,
  FileText,
  Microphone,
  PaperPlaneTilt,
  PencilSimpleLine,
  Prohibit,
  Pulse,
  Sparkle,
  Stop,
  UploadSimple,
  WarningCircle
} from "@phosphor-icons/react";
import { useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { buildInterviewStartTurn } from "@/lib/interview";
import { LiveTranscriptAggregator, type LiveTranscriptSpeaker } from "@/lib/live-transcript";
import type { ArtifactType, InterviewMode, Speaker, TranscriptTurnInput } from "@/lib/types";

type DraftArtifact = {
  id: string;
  type: ArtifactType;
  title: string;
  description: string;
  filename: string;
  markdown: string;
};

type SessionPayload = {
  session: { id: string; mode: InterviewMode; durationMinutes: number; status: string };
  prompt: string;
};

type AppPhase = "setup" | "interview" | "analyzing" | "review";
type Operation = "idle" | "preparing" | "connecting" | "saving" | "ending" | "analyzing";

const starterArtifacts: DraftArtifact[] = [
  {
    id: "candidate",
    type: "candidate_profile",
    title: "Person",
    description: "CV, LinkedIn, Projekte, Motivation und die runde Personen-MD.",
    filename: "candidate_profile.md",
    markdown:
      "# Candidate Profile\n\nPaste or upload the extracted rounded candidate profile here: projects, CV, LinkedIn, motivation, strengths, gaps."
  },
  {
    id: "job",
    type: "job_analysis",
    title: "Job",
    description: "Stellenanalyse, Firma, Rolle, Interviewer, Kultur und Anforderungen.",
    filename: "job_analysis.md",
    markdown: "# Job Analysis\n\nPaste or upload the markdown generated from the job analysis agent."
  },
  {
    id: "knowledge",
    type: "knowledge_base",
    title: "Knowledge",
    description: "Fit-Analyse, Luecken, Risiken, Signale und Trainingsmaterial.",
    filename: "interview_feedback.knowledge_base.md",
    markdown: "# Interview Fit Knowledge Base\n\nPaste or upload the fit analysis / knowledge base markdown here."
  },
  {
    id: "briefing",
    type: "briefing",
    title: "Briefing",
    description: "Konkreter Interviewplan, Frageblöcke und Evaluationssignale.",
    filename: "interview_feedback.md",
    markdown: "# Interview Briefing\n\nPaste or upload the handoff / briefing markdown here."
  }
];

const analysisSteps = [
  "Transcript sichern",
  "Kontext und Jobanalyse bündeln",
  "Agent2 bewertet Antworten",
  "Feedback und Drills schreiben"
];

function modeLabel(mode: InterviewMode) {
  return {
    realistic_strict: "Realistisch",
    coaching: "Coachend",
    hybrid: "Hybrid"
  }[mode];
}

function modeDescription(mode: InterviewMode) {
  return {
    realistic_strict: "Wie ein echtes Interview. Keine Tipps bis zum Ende.",
    coaching: "Direkte Hinweise und zweite Versuche während des Gesprächs.",
    hybrid: "Erst realistisch, dann kurze Coaching-Signale pro Block."
  }[mode];
}

function isArtifactReady(artifact: DraftArtifact) {
  const markdown = artifact.markdown.trim();
  return markdown.length > 80 && !markdown.toLowerCase().includes("paste or upload");
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

type PlaybackQueue = {
  scheduledTime: number;
  sources: Set<AudioBufferSourceNode>;
};

const recorderWorkletSource = `
class InterviewRecorderWorklet extends AudioWorkletProcessor {
  buffer = new Int16Array(2048);
  bufferWriteIndex = 0;

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i += 1) {
      const sample = Math.max(-1, Math.min(1, channel[i] || 0));
      this.buffer[this.bufferWriteIndex++] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      if (this.bufferWriteIndex >= this.buffer.length) this.sendAndClearBuffer();
    }
    return true;
  }

  sendAndClearBuffer() {
    if (!this.bufferWriteIndex) return;
    const payload = this.buffer.slice(0, this.bufferWriteIndex).buffer;
    this.port.postMessage(
      { int16arrayBuffer: payload },
      [payload]
    );
    this.bufferWriteIndex = 0;
  }
}

registerProcessor("interview-recorder-worklet", InterviewRecorderWorklet);
`;

async function playQueuedPcmBase64(base64: string, audioContext: AudioContext, queue: PlaybackQueue) {
  const binary = atob(base64);
  const buffer = new ArrayBuffer(binary.length);
  const view = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) view[i] = binary.charCodeAt(i);
  const pcm = new Int16Array(buffer);
  const audioBuffer = audioContext.createBuffer(1, pcm.length, 24000);
  const channel = audioBuffer.getChannelData(0);
  for (let i = 0; i < pcm.length; i += 1) channel[i] = (pcm[i] ?? 0) / 32768;
  const source = audioContext.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(audioContext.destination);
  source.onended = () => queue.sources.delete(source);
  const startTime = Math.max(queue.scheduledTime || 0, audioContext.currentTime + 0.06);
  source.start(startTime);
  queue.sources.add(source);
  queue.scheduledTime = startTime + audioBuffer.duration;
}

function clearPlaybackQueue(audioContext: AudioContext | null, queue: PlaybackQueue) {
  queue.sources.forEach((source) => {
    try {
      source.stop();
    } catch {
      // Already stopped or never started.
    }
  });
  queue.sources.clear();
  queue.scheduledTime = audioContext?.currentTime ?? 0;
}

function LoadingMark() {
  return <span className="loading-mark" aria-hidden="true" />;
}

export default function InterviewConsole() {
  const [phase, setPhase] = useState<AppPhase>("setup");
  const [operation, setOperation] = useState<Operation>("idle");
  const [artifacts, setArtifacts] = useState<DraftArtifact[]>(starterArtifacts);
  const [mode, setMode] = useState<InterviewMode>("realistic_strict");
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [turns, setTurns] = useState<TranscriptTurnInput[]>([]);
  const [manualAnswer, setManualAnswer] = useState("");
  const [status, setStatus] = useState("Kontext bereit");
  const [isLive, setIsLive] = useState(false);
  const [textFallback, setTextFallback] = useState(false);
  const [reportMarkdown, setReportMarkdown] = useState("");
  const [sessionHandle, setSessionHandle] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [liveInputPartial, setLiveInputPartial] = useState("");
  const [liveOutputPartial, setLiveOutputPartial] = useState("");
  const [error, setError] = useState("");
  const liveSessionRef = useRef<any>(null);
  const recorderNodeRef = useRef<AudioWorkletNode | null>(null);
  const recorderKeepAliveRef = useRef<GainNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const transcriptAggregatorRef = useRef(new LiveTranscriptAggregator());
  const inputCommitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const outputCommitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playbackQueueRef = useRef<PlaybackQueue>({ scheduledTime: 0, sources: new Set() });

  const totalContextChars = useMemo(
    () => artifacts.reduce((sum, artifact) => sum + artifact.markdown.length, 0),
    [artifacts]
  );
  const loadedArtifacts = useMemo(
    () => artifacts.filter((artifact) => isArtifactReady(artifact)).length,
    [artifacts]
  );
  const hasPendingTranscript = Boolean(liveInputPartial.trim() || liveOutputPartial.trim());
  const canStart = loadedArtifacts === artifacts.length && operation === "idle";
  const canFinish = (turns.length > 0 || hasPendingTranscript) && operation === "idle";

  function updateArtifact(id: string, patch: Partial<DraftArtifact>) {
    setArtifacts((current) => current.map((artifact) => (artifact.id === id ? { ...artifact, ...patch } : artifact)));
    setSession(null);
  }

  async function uploadArtifact(id: string, file: File) {
    const markdown = await file.text();
    updateArtifact(id, { filename: file.name, markdown });
  }

  function dropMarkdownText(id: string, markdown: string) {
    if (!markdown.trim()) return;
    updateArtifact(id, { filename: "dropped-markdown.md", markdown });
  }

  async function createSession() {
    setOperation("preparing");
    setStatus("Interview-Kontext wird vorbereitet");
    setReportMarkdown("");
    setError("");
    resetLiveBuffers();
    const response = await fetch("/api/interview-sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        mode,
        durationMinutes,
        artifacts: artifacts.map(({ type, filename, markdown }) => ({ type, filename, markdown, source: "browser" }))
      })
    });
    if (!response.ok) {
      throw new Error("Session konnte nicht erstellt werden. Bitte pruefe Datenbank und Prisma.");
    }
    const payload = (await response.json()) as SessionPayload;
    setSession(payload);
    setTurns([]);
    return payload;
  }

  async function appendTurns(nextTurns: TranscriptTurnInput[], sessionId = session?.session.id) {
    if (!nextTurns.length) return;
    setTurns((current) => [...current, ...nextTurns]);
    if (!sessionId) return;
    await fetch(`/api/interview-sessions/${sessionId}/transcript`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ turns: nextTurns })
    });
  }

  function clearCommitTimer(speaker: LiveTranscriptSpeaker) {
    const timerRef = speaker === "user" ? inputCommitTimerRef : outputCommitTimerRef;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  }

  function updatePartial(speaker: LiveTranscriptSpeaker, text: string) {
    if (speaker === "user") setLiveInputPartial(text);
    else setLiveOutputPartial(text);
  }

  async function commitBufferedTurn(speaker: LiveTranscriptSpeaker, source: string, sessionId = session?.session.id) {
    clearCommitTimer(speaker);
    const turn = transcriptAggregatorRef.current.consume(speaker, source);
    updatePartial(speaker, "");
    if (!turn) return;
    await appendTurns([turn], sessionId);
  }

  function scheduleBufferedCommit(speaker: LiveTranscriptSpeaker, source: string, delayMs: number, sessionId = session?.session.id) {
    clearCommitTimer(speaker);
    const timerRef = speaker === "user" ? inputCommitTimerRef : outputCommitTimerRef;
    timerRef.current = setTimeout(() => {
      void commitBufferedTurn(speaker, source, sessionId);
    }, delayMs);
  }

  async function flushTranscriptBuffers(sessionId = session?.session.id) {
    await commitBufferedTurn("user", "gemini-input-transcription", sessionId);
    await commitBufferedTurn("interviewer", "gemini-output-transcription", sessionId);
  }

  function resetLiveBuffers() {
    clearCommitTimer("user");
    clearCommitTimer("interviewer");
    transcriptAggregatorRef.current.clear();
    setLiveInputPartial("");
    setLiveOutputPartial("");
    clearPlaybackQueue(audioContextRef.current, playbackQueueRef.current);
  }

  async function startFallbackInterview(payload: SessionPayload) {
    setTextFallback(true);
    setIsLive(false);
    setPhase("interview");
    setStatus("Textmodus aktiv");
    const prompt = {
      realistic_strict:
        "Starten wir realistisch. Warum ist genau diese Rolle fuer Sie der richtige naechste Schritt?",
      coaching:
        "Wir starten coachend. Formulieren Sie Ihre Motivation fuer diese Rolle. Danach schaerfen wir die Antwort gemeinsam.",
      hybrid:
        "Wir starten als echtes Rollenspiel. Warum interessiert Sie diese Rolle? Danach gebe ich ein kurzes Coaching-Signal."
    }[mode];
    await appendTurns(
      [{ speaker: "interviewer", text: prompt, timestamp: new Date().toISOString(), source: "mock" }],
      payload.session.id
    );
  }

  async function connectLive(payload: SessionPayload) {
    setOperation("connecting");
    setStatus("Gemini Live Token wird angefordert");
    const tokenResponse = await fetch("/api/live-token", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sessionId: payload.session.id })
    });
    const tokenPayload = await tokenResponse.json();
    if (tokenPayload.mock) {
      await startFallbackInterview(payload);
      return;
    }

    const { GoogleGenAI, Modality } = await import("@google/genai");
    const ai = new GoogleGenAI({
      apiKey: tokenPayload.token,
      httpOptions: { apiVersion: "v1alpha" }
    } as any);
    const audioContext = new AudioContext({ sampleRate: 16000 });
    audioContextRef.current = audioContext;

    setStatus("Live-Verbindung wird aufgebaut");
    const liveSession = await (ai as any).live.connect({
      model: tokenPayload.model,
      config: {
        responseModalities: [Modality.AUDIO],
        inputAudioTranscription: {},
        outputAudioTranscription: {},
        sessionResumption: sessionHandle ? { handle: sessionHandle } : {},
        contextWindowCompression: { slidingWindow: {} }
      },
      callbacks: {
        onopen: () => setStatus("Mikrofon wird gestartet"),
        onmessage: async (message: any) => {
          const handle = message.sessionResumptionUpdate?.newHandle;
          if (message.sessionResumptionUpdate?.resumable && handle) setSessionHandle(handle);
          const serverContent = message.serverContent;
          const inputText = message.serverContent?.inputTranscription?.text;
          const outputText = message.serverContent?.outputTranscription?.text;
          const audioPart = message.serverContent?.modelTurn?.parts?.find((part: any) =>
            part.inlineData?.mimeType?.includes("audio/pcm")
          );
          if (serverContent?.interrupted) {
            transcriptAggregatorRef.current.clear("interviewer");
            setLiveOutputPartial("");
            clearCommitTimer("interviewer");
            clearPlaybackQueue(audioContextRef.current, playbackQueueRef.current);
          }
          if (inputText) {
            const partial = transcriptAggregatorRef.current.pushPartial("user", inputText);
            setLiveInputPartial(partial);
            scheduleBufferedCommit("user", "gemini-input-transcription", 1200, payload.session.id);
          }
          if (outputText) {
            void commitBufferedTurn("user", "gemini-input-transcription", payload.session.id);
            const partial = transcriptAggregatorRef.current.pushPartial("interviewer", outputText);
            setLiveOutputPartial(partial);
            scheduleBufferedCommit("interviewer", "gemini-output-transcription", 1400, payload.session.id);
          }
          if (audioPart?.inlineData?.data && audioContextRef.current) {
            await playQueuedPcmBase64(audioPart.inlineData.data, audioContextRef.current, playbackQueueRef.current);
          }
          if (serverContent?.generationComplete || serverContent?.turnComplete) {
            scheduleBufferedCommit("interviewer", "gemini-output-transcription", 700, payload.session.id);
          }
          if (message.goAway?.timeLeft) setStatus("Gemini Live erneuert bald die Verbindung");
        },
        onerror: (liveError: Error) => {
          setError(liveError.message);
          setStatus("Live-Verbindung hatte einen Fehler");
        },
        onclose: () => {
          if (isLive) setStatus("Live-Verbindung geschlossen");
        }
      }
    });
    liveSessionRef.current = liveSession;
    liveSession.sendRealtimeInput({ text: buildInterviewStartTurn() });
    liveSession.sendRealtimeInput({ activityEnd: {} });

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    const source = audioContext.createMediaStreamSource(stream);
    const workletUrl = URL.createObjectURL(new Blob([recorderWorkletSource], { type: "text/javascript" }));
    await audioContext.audioWorklet.addModule(workletUrl);
    URL.revokeObjectURL(workletUrl);
    const recorderNode = new AudioWorkletNode(audioContext, "interview-recorder-worklet");
    recorderNode.port.onmessage = (event) => {
      const buffer = event.data?.int16arrayBuffer;
      if (!buffer) return;
      liveSession.sendRealtimeInput({
        audio: {
          data: arrayBufferToBase64(buffer),
          mimeType: "audio/pcm;rate=16000"
        }
      });
    };
    const keepAliveGain = audioContext.createGain();
    keepAliveGain.gain.value = 0;
    source.connect(recorderNode);
    recorderNode.connect(keepAliveGain);
    keepAliveGain.connect(audioContext.destination);
    recorderNodeRef.current = recorderNode;
    recorderKeepAliveRef.current = keepAliveGain;
    setTextFallback(false);
    setIsLive(true);
    setPhase("interview");
    setStatus("Du sprichst jetzt mit Gemini");
  }

  async function startInterview() {
    if (!canStart) return;
    let payload: SessionPayload | null = null;
    try {
      payload = await createSession();
      await connectLive(payload);
    } catch (startError) {
      const message = startError instanceof Error ? startError.message : "Interview konnte nicht gestartet werden.";
      setError(message);
      await stopLive();
      if (payload) {
        await startFallbackInterview(payload);
      } else {
        setStatus("Start fehlgeschlagen");
      }
    } finally {
      setOperation("idle");
    }
  }

  async function stopLive() {
    recorderNodeRef.current?.disconnect();
    recorderKeepAliveRef.current?.disconnect();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    try {
      liveSessionRef.current?.sendRealtimeInput?.({ audioStreamEnd: true });
    } catch {
      // Best effort only. Some sessions are already closed at this point.
    }
    liveSessionRef.current?.close();
    clearPlaybackQueue(audioContextRef.current, playbackQueueRef.current);
    await audioContextRef.current?.close();
    recorderNodeRef.current = null;
    recorderKeepAliveRef.current = null;
    streamRef.current = null;
    liveSessionRef.current = null;
    audioContextRef.current = null;
    setIsLive(false);
  }

  async function submitManualAnswer() {
    if (!manualAnswer.trim() || operation !== "idle") return;
    setOperation("saving");
    const userTurn = {
      speaker: "user" as Speaker,
      text: manualAnswer.trim(),
      timestamp: new Date().toISOString(),
      source: "manual"
    };
    setManualAnswer("");
    await appendTurns([userTurn]);
    setOperation("idle");
  }

  async function finishInterview() {
    if (!session || !canFinish) return;
    setOperation("ending");
    setStatus("Interview wird beendet");
    setError("");
    await flushTranscriptBuffers(session.session.id);
    await stopLive();
    setPhase("analyzing");
    setOperation("analyzing");
    setStatus("Agent2 analysiert dein Interview");
    const response = await fetch(`/api/interview-sessions/${session.session.id}/finish`, { method: "POST" });
    if (!response.ok) {
      setError("Auswertung fehlgeschlagen. Bitte versuche es erneut.");
      setOperation("idle");
      setPhase("interview");
      return;
    }
    const payload = await response.json();
    setReportMarkdown(payload.markdown);
    setStatus("Feedback ist fertig");
    setOperation("idle");
    setPhase("review");
  }

  function resetFlow() {
    void stopLive();
    resetLiveBuffers();
    setPhase("setup");
    setOperation("idle");
    setSession(null);
    setTurns([]);
    setReportMarkdown("");
    setManualAnswer("");
    setError("");
    setTextFallback(false);
    setStatus("Kontext bereit");
  }

  return (
    <main className={`app-shell phase-${phase}`}>
      <div className="app-backdrop" />
      <section className="topbar">
        <div>
          <p className="eyebrow">Live Interview Prep</p>
          <h1>Sprich. Danach weisst du, was besser werden muss.</h1>
        </div>
        <div className="flow-steps" aria-label="Ablauf">
          {[
            ["setup", "Kontext"],
            ["interview", "Gespräch"],
            ["review", "Review"]
          ].map(([step, label], index) => (
            <div className={phase === step || (phase === "analyzing" && step === "review") ? "flow-step active" : "flow-step"} key={step}>
              <span>{index + 1}</span>
              <strong>{label}</strong>
            </div>
          ))}
        </div>
      </section>

      <section className="status-strip">
        <div className={isLive ? "live-dot active" : "live-dot"} />
        <div>
          <strong>{status}</strong>
          <span>
            {loadedArtifacts}/4 Quellen geladen · {totalContextChars.toLocaleString()} Zeichen · {turns.length} Transcript-Turns
          </span>
        </div>
        {error ? (
          <p className="inline-error">
            <WarningCircle size={18} weight="bold" />
            {error}
          </p>
        ) : null}
      </section>

      {phase === "setup" ? (
        <section className="screen setup-screen">
          <div className="screen-copy">
            <span className="screen-kicker">Schritt 1</span>
            <h2>Alles reinladen. Den Rest macht die App.</h2>
            <p>
              Diese vier Markdown-Blöcke sind später Adapterpunkte für eure richtige App. Für den MVP kannst du Dateien
              droppen oder Text direkt reinkopieren.
            </p>
            <div className="mode-panel">
              <label>Interview-Stil</label>
              <div className="mode-grid">
                {(["realistic_strict", "coaching", "hybrid"] as InterviewMode[]).map((item) => (
                  <button
                    className={mode === item ? "mode-option active" : "mode-option"}
                    key={item}
                    onClick={() => setMode(item)}
                    type="button"
                  >
                    <strong>{modeLabel(item)}</strong>
                    <span>{modeDescription(item)}</span>
                  </button>
                ))}
              </div>
            </div>
            <label className="duration-control">
              Dauer in Minuten
              <input
                type="number"
                min={5}
                max={45}
                value={durationMinutes}
                onChange={(event) => setDurationMinutes(Number(event.target.value))}
              />
            </label>
            <button className="hero-action" disabled={!canStart} onClick={startInterview} type="button">
              {operation === "preparing" || operation === "connecting" ? <LoadingMark /> : <Microphone size={22} weight="bold" />}
              {operation === "preparing"
                ? "Kontext wird vorbereitet"
                : operation === "connecting"
                  ? "Live-Verbindung startet"
                  : "Interview starten"}
              <ArrowRight size={20} weight="bold" />
            </button>
            {!canStart ? <p className="helper">Lade alle vier Markdown-Quellen, dann startet das Interview direkt.</p> : null}
          </div>

          <div className="artifact-stack">
            {artifacts.map((artifact, index) => (
              <article
                className={draggingId === artifact.id ? "source-row dragging" : "source-row"}
                data-testid={`artifact-${artifact.type}`}
                key={artifact.id}
                style={{ "--index": index } as CSSProperties}
                onDragEnter={(event) => {
                  event.preventDefault();
                  setDraggingId(artifact.id);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "copy";
                  setDraggingId(artifact.id);
                }}
                onDragLeave={() => setDraggingId((current) => (current === artifact.id ? null : current))}
                onDrop={async (event) => {
                  event.preventDefault();
                  setDraggingId(null);
                  const file = event.dataTransfer.files?.[0];
                  if (file) {
                    await uploadArtifact(artifact.id, file);
                    return;
                  }
                  const markdown = event.dataTransfer.getData("text/markdown") || event.dataTransfer.getData("text/plain");
                  dropMarkdownText(artifact.id, markdown);
                }}
              >
                <div className="source-meta">
                  <div className="source-icon">
                    <FileText size={22} weight="bold" />
                  </div>
                  <div>
                    <h3>{artifact.title}</h3>
                    <p>{artifact.description}</p>
                  </div>
                </div>
                <div className="source-controls">
                  <label className="file-drop-button">
                    <UploadSimple size={18} weight="bold" />
                    Datei
                    <input
                      type="file"
                      accept=".md,.txt"
                      onChange={(event) => event.target.files?.[0] && uploadArtifact(artifact.id, event.target.files[0])}
                    />
                  </label>
                  <input
                    aria-label={`${artifact.title} filename`}
                    value={artifact.filename}
                    onChange={(event) => updateArtifact(artifact.id, { filename: event.target.value })}
                  />
                </div>
                <textarea
                  aria-label={`${artifact.title} markdown`}
                  value={artifact.markdown}
                  onChange={(event) => updateArtifact(artifact.id, { markdown: event.target.value })}
                />
                <div className="source-footer">
                  <span>{isArtifactReady(artifact) ? "Bereit" : "Fehlt noch"}</span>
                  <span>{artifact.markdown.length.toLocaleString()} Zeichen</span>
                  <span>Drop Markdown here</span>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {phase === "interview" ? (
        <section className="screen interview-screen">
          <div className="call-stage">
            <div className="orb-wrap">
              <div className={isLive ? "voice-orb speaking" : "voice-orb"}>
                {textFallback ? <PencilSimpleLine size={60} weight="bold" /> : <Microphone size={68} weight="bold" />}
              </div>
            </div>
            <span className="screen-kicker">Schritt 2</span>
            <h2>{textFallback ? "Textmodus ist aktiv" : "Du bist live verbunden"}</h2>
            <p>
              {textFallback
                ? "Gemini Voice ist nicht aktiv. Du kannst das Interview trotzdem als Textsimulation durchspielen."
                : "Sprich ganz normal. Die App speichert nur das Transcript, nicht dein Audio."}
            </p>
            <button className="danger-action" disabled={!canFinish || operation !== "idle"} onClick={finishInterview} type="button">
              {operation === "ending" ? <LoadingMark /> : <Stop size={20} weight="bold" />}
              Interview beenden und Feedback bekommen
            </button>
          </div>

          <aside className="transcript-panel">
            <div className="panel-heading">
              <div>
                <span>Live Transcript</span>
                <strong>{turns.length} Turns</strong>
              </div>
              <Pulse size={24} weight="bold" />
            </div>
            <div className="transcript-feed">
              {turns.length === 0 && !hasPendingTranscript ? (
                <div className="empty-state">
                  <Microphone size={32} weight="bold" />
                  <p>Sobald gesprochen wird, erscheinen hier die erkannten Antworten und Fragen.</p>
                </div>
              ) : (
                <>
                  {turns.map((turn, index) => (
                    <div className={`turn ${turn.speaker}`} key={`${turn.timestamp}-${index}`}>
                      <span>{turn.speaker === "user" ? "Du" : "Interviewer"}</span>
                      <p>{turn.text}</p>
                    </div>
                  ))}
                  {liveInputPartial ? (
                    <div className="turn user partial">
                      <span>Wird erkannt</span>
                      <p>{liveInputPartial}</p>
                    </div>
                  ) : null}
                  {liveOutputPartial ? (
                    <div className="turn interviewer partial">
                      <span>Interviewer spricht</span>
                      <p>{liveOutputPartial}</p>
                    </div>
                  ) : null}
                </>
              )}
            </div>
            {textFallback ? (
              <div className="text-fallback-box">
                <textarea
                  placeholder="Antwort eintippen, falls du ohne Mikrofon testest..."
                  value={manualAnswer}
                  onChange={(event) => setManualAnswer(event.target.value)}
                />
                <button disabled={!manualAnswer.trim() || operation !== "idle"} onClick={submitManualAnswer} type="button">
                  {operation === "saving" ? <LoadingMark /> : <PaperPlaneTilt size={20} weight="bold" />}
                  Senden
                </button>
              </div>
            ) : null}
          </aside>
        </section>
      ) : null}

      {phase === "analyzing" ? (
        <section className="screen analysis-screen">
          <div className="analysis-core">
            <div className="analysis-pulse">
              <Sparkle size={54} weight="bold" />
            </div>
            <span className="screen-kicker">Schritt 3</span>
            <h2>Agent2 liest dein Interview.</h2>
            <p>Der Auswerter vergleicht Transcript, Jobanalyse, Knowledge Base und Briefing. Danach bekommst du konkrete Verbesserungen.</p>
            <div className="analysis-list">
              {analysisSteps.map((step, index) => (
                <div className="analysis-step" key={step} style={{ "--index": index } as CSSProperties}>
                  <CheckCircle size={22} weight="bold" />
                  <span>{step}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {phase === "review" ? (
        <section className="screen review-screen">
          <div className="review-main">
            <span className="screen-kicker">Review</span>
            <h2>Das ist dein Feedback.</h2>
            <p>Nutze die konkreten Hinweise fuer die naechste Trainingsrunde. Die Bewertung basiert auf deinem Transcript und dem geladenen Kontext.</p>
            <pre>{reportMarkdown}</pre>
          </div>
          <aside className="review-side">
            <div className="panel-heading">
              <div>
                <span>Transcript</span>
                <strong>{turns.length} Turns gespeichert</strong>
              </div>
              <CheckCircle size={24} weight="bold" />
            </div>
            <div className="compact-transcript">
              {turns.map((turn, index) => (
                <p key={`${turn.timestamp}-${index}`}>
                  <strong>{turn.speaker === "user" ? "Du" : "Interviewer"}:</strong> {turn.text}
                </p>
              ))}
            </div>
            <button className="secondary-action" onClick={resetFlow} type="button">
              <ArrowClockwise size={20} weight="bold" />
              Neue Runde starten
            </button>
          </aside>
        </section>
      ) : null}

      {phase !== "review" && phase !== "setup" ? (
        <button className="quiet-reset" onClick={resetFlow} type="button">
          <Prohibit size={18} weight="bold" />
          Abbrechen
        </button>
      ) : null}
    </main>
  );
}
