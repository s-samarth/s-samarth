/**
 * POST /api/gojo/end: the call is over; email Samarth the summary. Sent on
 * hang-up, at three minutes, and by navigator.sendBeacon if the caller
 * closes the tab mid-call. Only turns Gojo itself signed are summarised, so
 * this can't be used to send Samarth arbitrary text, and each call is
 * summarised once.
 *
 * Body: {ticket, turns: SignedTurn[], email?: string}.
 * Answers: 200 {result: "sent" | "nothing said" | "already sent"};
 * 400/401 bad body or ticket; 502 mail failed.
 */
import { gojoLimits } from "../../src/data/gojo.js";
import { fromOurPage, isEmail, json, readJson } from "../_gojo/http.js";
import { firstSummary } from "../_gojo/limits.js";
import { readTicket, verifyTurns } from "../_gojo/sign.js";
import { sendSummary } from "../_gojo/summary.js";

/** A tab closed mid-call may report late; after an hour the call is forgotten. */
const LATE_MS = 60 * 60 * 1000;

export async function POST(request: Request): Promise<Response> {
  if (!fromOurPage(request)) return json(403, { result: "not our page" });
  const body = await readJson(request, 100_000);
  if (!body) return json(400, { result: "bad request" });
  const ticket = await readTicket(body.ticket);
  const now = Date.now();
  if (!ticket || now > ticket.exp + LATE_MS) return json(401, { result: "bad ticket" });
  const turns = await verifyTurns(ticket.id, body.turns, gojoLimits.maxTurns);
  if (!turns) return json(400, { result: "bad turns" });
  if (!turns.some((t) => t.user)) return json(200, { result: "nothing said" });
  if (!(await firstSummary(ticket.id))) return json(200, { result: "already sent" });

  const sent = await sendSummary({
    turns,
    lengthMs: Math.min(now, ticket.exp) - ticket.start,
    replyTo: isEmail(body.email) ? body.email : undefined,
  });
  return sent ? json(200, { result: "sent" }) : json(502, { result: "mail failed" });
}
