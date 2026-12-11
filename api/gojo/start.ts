/**
 * POST /api/gojo/start: opens a call. The page calls it only after the
 * microphone is allowed, so a refused mic never uses up a call.
 *
 * Checks, in order: our own page, Gojo switched on (the Sarvam key is set),
 * this caller's hourly allowance, the site's daily allowance. Then it
 * issues a signed ticket good for seven minutes and Gojo's greeting as
 * signed turn 0. The page already has the greeting's audio (it ships with
 * the site), so Gojo starts talking the moment the caller presses Call.
 *
 * Answers: 200 {ticket, expiresAt, turn}; 403 not our page;
 * 429 {result: "caller" | "day"}; 503 {result: "off"}.
 */
import { gojoGreeting, gojoLimits } from "../../src/data/gojo.js";
import { clientIp, fromOurPage, json } from "../_gojo/http.js";
import { admitCall } from "../_gojo/limits.js";
import { sarvamReady } from "../_gojo/sarvam.js";
import { issueTicket, signTurn } from "../_gojo/sign.js";

export async function POST(request: Request): Promise<Response> {
  if (!fromOurPage(request)) return json(403, { result: "not our page" });
  if (!sarvamReady()) return json(503, { result: "off" });

  const admission = await admitCall(clientIp(request));
  if (admission !== "ok") return json(429, { result: admission });

  const { token, ticket } = await issueTicket(Date.now(), gojoLimits.callSeconds);
  const turn = await signTurn(ticket.id, 0, { user: "", gojo: gojoGreeting });
  return json(200, { ticket: token, expiresAt: ticket.exp, turn });
}
