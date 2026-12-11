/**
 * POST /api/gojo/start: opens a call. The page calls it only after the
 * microphone is allowed, so a refused mic never uses up a call.
 *
 * Checks, in order: our own page, Gojo switched on (the Sarvam key is set),
 * this caller's hourly allowance, the site's daily allowance. Then it
 * issues a signed ticket good for three minutes and Gojo's greeting, with
 * its audio cached per instance because the greeting never changes.
 *
 * Answers: 200 {ticket, expiresAt, turn, audio}; 403 not our page;
 * 429 {result: "caller" | "day"}; 503 {result: "off"}.
 */
import { gojoGreeting, gojoLimits } from "../../src/data/gojo.js";
import { clientIp, fromOurPage, json } from "../_gojo/http.js";
import { admitCall } from "../_gojo/limits.js";
import { sarvamReady, speak } from "../_gojo/sarvam.js";
import { issueTicket, signTurn } from "../_gojo/sign.js";

let greetingAudio: Promise<string | null> | null = null;

/** Spoken once per warm instance; a failure is retried on the next call. */
function greeting(): Promise<string | null> {
  greetingAudio ??= speak(gojoGreeting).catch((err) => {
    console.error("gojo: greeting audio failed", String(err));
    greetingAudio = null;
    return null;
  });
  return greetingAudio;
}

export async function POST(request: Request): Promise<Response> {
  if (!fromOurPage(request)) return json(403, { result: "not our page" });
  if (!sarvamReady()) return json(503, { result: "off" });

  const admission = await admitCall(clientIp(request));
  if (admission !== "ok") return json(429, { result: admission });

  const { token, ticket } = await issueTicket(Date.now(), gojoLimits.callSeconds);
  const turn = await signTurn(ticket.id, 0, { user: "", gojo: gojoGreeting });
  return json(200, { ticket: token, expiresAt: ticket.exp, turn, audio: await greeting() });
}
