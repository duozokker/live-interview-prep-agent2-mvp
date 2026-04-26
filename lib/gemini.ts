import { GoogleGenAI, MediaResolution, Modality } from "@google/genai";

export const LIVE_MODEL = "gemini-3.1-flash-live-preview";

export async function createGeminiLiveToken(input: { systemInstruction?: string } = {}) {
  if (!process.env.GEMINI_API_KEY) {
    return {
      token: "mock-ephemeral-token",
      model: LIVE_MODEL,
      expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      mock: true
    };
  }

  const client = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: { apiVersion: "v1alpha" }
  });
  const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const token = await client.authTokens.create({
    config: {
      uses: 1,
      expireTime,
      newSessionExpireTime: new Date(Date.now() + 60 * 1000).toISOString(),
      liveConnectConstraints: {
        model: LIVE_MODEL,
        config: {
          sessionResumption: {},
          contextWindowCompression: {
            triggerTokens: "104857",
            slidingWindow: { targetTokens: "52428" }
          },
          mediaResolution: MediaResolution.MEDIA_RESOLUTION_MEDIUM,
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: "Zephyr"
              }
            }
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          temperature: 0.72,
          responseModalities: [Modality.AUDIO],
          ...(input.systemInstruction ? { systemInstruction: input.systemInstruction } : {})
        }
      },
      httpOptions: { apiVersion: "v1alpha" }
    }
  });

  return {
    token: token.name,
    model: LIVE_MODEL,
    expiresAt: expireTime,
    mock: false
  };
}
