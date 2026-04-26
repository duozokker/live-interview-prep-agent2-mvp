import type { Speaker, TranscriptTurnInput } from "@/lib/types";

export type LiveTranscriptSpeaker = Extract<Speaker, "user" | "interviewer">;

const punctuationThatSticks = /^[,.;:!?)]/;

function joinTranscriptChunk(current: string, chunk: string) {
  const next = chunk.replace(/\s+/g, " ");
  if (!next.trim()) return current;
  if (!current) return next.trimStart();
  if (/\s$/.test(current) || /^\s/.test(next) || punctuationThatSticks.test(next)) {
    return `${current}${next}`;
  }
  return `${current} ${next}`;
}

export class LiveTranscriptAggregator {
  private buffers: Record<LiveTranscriptSpeaker, string> = {
    user: "",
    interviewer: ""
  };

  pushPartial(speaker: LiveTranscriptSpeaker, text: string) {
    this.buffers[speaker] = joinTranscriptChunk(this.buffers[speaker], text);
    return this.buffers[speaker].trim();
  }

  getPartial(speaker: LiveTranscriptSpeaker) {
    return this.buffers[speaker].trim();
  }

  consume(speaker: LiveTranscriptSpeaker, source: string): TranscriptTurnInput | null {
    const text = this.getPartial(speaker);
    this.buffers[speaker] = "";
    if (!text) return null;
    return {
      speaker,
      text,
      timestamp: new Date().toISOString(),
      source
    };
  }

  clear(speaker?: LiveTranscriptSpeaker) {
    if (speaker) {
      this.buffers[speaker] = "";
      return;
    }
    this.buffers.user = "";
    this.buffers.interviewer = "";
  }
}
