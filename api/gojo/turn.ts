/**
 * POST /api/gojo/turn: one back-and-forth. The page sends what the caller
 * just said (a WAV clip, base64) with the ticket and the signed turns so
 * far; Gojo hears it, answers in text, speaks the answer sentence by sentence, and returns the
 * new turn signed so it can be sent back next time.
 *
 * Body: {ticket, turns: SignedTurn[], audio: base64 WAV}.
 * Answers: 200 {heard: false} when the clip held no words;
 * 200 {heard: true, turn, parts, audio}, the reply cut into sentences with one
 * base64 MP3 each, voiced at the same time; 400 bad body or forged turns;
 * 401 bad ticket; 410 {result: "over"} past time or turns;
 * 502 {result: "sarvam"}; 503 {result: "off"}.
 */
import { gojoLimits } from "../../src/data/gojo.js";
import { fromOurPage, json, readJson } from "../_gojo/http.js";
import { callerMessage, fallbackReply, history, sentences, speakable, systemPrompt } from "../_gojo/persona.js";
import { SarvamError, hear, sarvamReady, speak, think } from "../_gojo/sarvam.js";
import { readTicket, signTurn, verifyTurns } from "../_gojo/sign.js";

/** 25 s of 16 kHz 16-bit mono WAV is 800 KB; base64 adds a third. */
const MAX_AUDIO_BYTES = gojoLimits.maxClipSeconds * 16_000 * 2 + 44;
/** Plus the signed turns so far: up to 36 of them. */
const MAX_BODY = Math.ceil(MAX_AUDIO_BYTES * 1.4) + 200_000;
/** A clip that started before the bell still gets its answer. */
const GRACE_MS = 15_000;

export async function POST(request: Request): Promise<Response> {
  if (!fromOurPage(request)) return json(403, { result: "not our page" });
  if (!sarvamReady()) return json(503, { result: "off" });

  const body = await readJson(request, MAX_BODY);
  if (!body || typeof body.audio !== "string") return json(400, { result: "bad request" });
  const ticket = await readTicket(body.ticket);
  if (!ticket) return json(401, { result: "bad ticket" });
  const now = Date.now();
  if (now > ticket.exp + GRACE_MS) return json(410, { result: "over" });
  const turns = await verifyTurns(ticket.id, body.turns, gojoLimits.maxTurns);
  if (!turns) return json(400, { result: "bad turns" });
  if (turns.length >= gojoLimits.maxTurns) return json(410, { result: "over" });

  const wav = Buffer.from(body.audio, "base64");
  if (wav.length < 44 || wav.length > MAX_AUDIO_BYTES) return json(413, { result: "clip too long" });

  const clock = Date.now();
  const lap: Record<string, number> = {};
  const mark = (step: string) => (lap[step] = Date.now() - clock - Object.values(lap).reduce((a, b) => a + b, 0));
  try {
    const heard = await hear(wav);
    mark("hear");
    if (!heard.text) return json(200, { heard: false });
    const secondsLeft = (ticket.exp - now) / 1000;
    const reply = await think(
      [{ role: "system", content: systemPrompt(secondsLeft) }, ...history(turns), { role: "user", content: callerMessage(heard.text, heard.language) }],
      220,
    );
    mark("think");
    const gojo = speakable(reply) || fallbackReply;
    const turn = await signTurn(ticket.id, turns.length, { user: heard.text.slice(0, 2000), gojo });
    const parts = sentences(gojo);
    const audio = await Promise.all(parts.map(speak));
    mark("speak");
    // Timings only, never content: they show where a slow turn spent its time.
    console.log("gojo turn ms", JSON.stringify(lap));
    const res = json(200, { heard: true, turn, parts, audio });
    res.headers.set("server-timing", Object.entries(lap).map(([k, v]) => `${k};dur=${v}`).join(", "));
    return res;
  } catch (err) {
    if (err instanceof SarvamError) return json(502, { result: "sarvam", step: err.step });
    throw err;
  }
}
