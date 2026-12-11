/**
 * The three Sarvam calls a turn makes: hear (Saaras v4 speech-to-text),
 * think (Sarvam 105B, the variant tuned for voice agents) and speak (Bulbul
 * v4 Flash). One key, SARVAM_API_KEY, set in Vercel and never sent to the
 * page. Model and voice can be swapped with GOJO_LLM_MODEL, GOJO_TTS_MODEL
 * and GOJO_VOICE without a code change.
 *
 * Errors carry only the HTTP status and which call failed: never what the
 * caller said.
 */

const BASE = "https://api.sarvam.ai";

/** Words the transcriber should expect, so names come out spelt right. */
const KEYTERMS = ["Samarth", "Saraswat", "Samarth Saraswat", "Gojo", "Tazapay", "Sarvam", "Desi Dictation", "Survive AI"];

/**
 * Words the voice says wrong, respelled the way they sound. Applied only
 * to what is spoken: the transcript and the email keep the real spelling.
 */
const SAY_AS: Record<string, string> = {
  Tazapay: "ताज़ापे", // Taa-zaa-pe
  Desi: "देसी", // they-see, as in Desi Dictation
};
const sayable = (text: string) =>
  Object.entries(SAY_AS).reduce((t, [word, said]) => t.replace(new RegExp(`\\b${word}\\b`, "gi"), said), text);

export class SarvamError extends Error {
  constructor(readonly step: "hear" | "think" | "speak", readonly status: number) {
    super(`sarvam ${step} answered ${status}`);
  }
}

const apiKey = () => process.env.SARVAM_API_KEY ?? "";

/** Gojo is off duty until the key is set. */
export const sarvamReady = () => apiKey().length > 0;

async function call(step: SarvamError["step"], path: string, init: RequestInit): Promise<Record<string, unknown>> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "api-subscription-key": apiKey(), ...init.headers },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) {
    // Sarvam's error text names the bad field (a wrong voice, a bad model), never the caller's words.
    console.error(`gojo: sarvam ${step} ${res.status}`, (await res.text()).slice(0, 300));
    throw new SarvamError(step, res.status);
  }
  return (await res.json()) as Record<string, unknown>;
}

export interface Heard {
  text: string;
  /** BCP-47 code Sarvam detected, e.g. en-IN or hi-IN. */
  language: string;
}

export async function hear(wav: Uint8Array): Promise<Heard> {
  const form = new FormData();
  form.append("file", new Blob([wav as BlobPart], { type: "audio/wav" }), "clip.wav");
  form.append("model", "saaras:v4");
  form.append("mode", "transcribe");
  form.append("language_code", "unknown");
  form.append("keyterms", JSON.stringify(KEYTERMS));
  const out = await call("hear", "/speech-to-text", { method: "POST", body: form });
  return { text: String(out.transcript ?? "").trim(), language: String(out.language_code ?? "en-IN") };
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** Drops any thinking a model leaks into its answer. */
const clean = (text: string) => text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();

export async function think(messages: ChatMessage[], maxTokens: number): Promise<string> {
  const out = await call("think", "/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.GOJO_LLM_MODEL || "sarvam-105b-conversations",
      messages,
      max_tokens: maxTokens,
      temperature: 0.6,
    }),
  });
  const choices = out.choices as { message?: { content?: string } }[] | undefined;
  return clean(choices?.[0]?.message?.content ?? "");
}

/** Hindi in Devanagari is read as Hindi; everything else as Indian English. */
export const voiceLanguage = (text: string) => (/[ऀ-ॿ]/.test(text) ? "hi-IN" : "en-IN");

/** Returns base64 MP3, which is about a fifth the size of WAV over the wire. */
export async function speak(text: string): Promise<string> {
  const voice = process.env.GOJO_VOICE;
  const out = await call("speak", "/text-to-speech", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text: sayable(text),
      language_code: voiceLanguage(text),
      model: process.env.GOJO_TTS_MODEL || "bulbul:v4-flash",
      output_audio_codec: "mp3",
      ...(voice ? { speaker: voice } : {}),
    }),
  });
  const audios = out.audios as string[] | undefined;
  if (!audios?.[0]) throw new SarvamError("speak", 502);
  return audios[0];
}
