/**
 * Signed call tickets and signed turns, so the server needs no database.
 *
 * A ticket says which call this is and when it ends; every turn Gojo
 * answers comes back with a signature over what was said. The page holds
 * them and sends them back, and the server checks each signature, so a
 * caller can neither stretch a call past three minutes nor slip invented
 * lines into Gojo's memory or into the summary email.
 *
 * The secret is GOJO_SECRET, or the Sarvam key itself when that is unset:
 * both stay on the server, and it saves one more variable to set up.
 */

export interface Ticket {
  /** Random call id. */
  id: string;
  /** Epoch ms when the call started and when it must end. */
  start: number;
  exp: number;
}

export interface Turn {
  /** What the caller said; empty for Gojo's greeting. */
  user: string;
  gojo: string;
}

export interface SignedTurn extends Turn {
  sig: string;
}

const enc = new TextEncoder();
let cached: { secret: string; key: Promise<CryptoKey> } | null = null;

const secret = () => process.env.GOJO_SECRET || process.env.SARVAM_API_KEY || "";

function key(): Promise<CryptoKey> {
  const s = secret();
  if (!s) throw new Error("gojo: no signing secret");
  if (cached?.secret !== s) {
    const key = crypto.subtle.importKey("raw", enc.encode(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
    cached = { secret: s, key };
  }
  return cached.key;
}

const b64 = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(bytes as ArrayBuffer).toString("base64url");

export async function sign(text: string): Promise<string> {
  return b64(await crypto.subtle.sign("HMAC", await key(), enc.encode(text)));
}

/** Constant-time check, through Web Crypto. */
export async function verify(text: string, sig: unknown): Promise<boolean> {
  if (typeof sig !== "string" || sig.length > 100) return false;
  return crypto.subtle.verify("HMAC", await key(), Buffer.from(sig, "base64url"), enc.encode(text));
}

export async function issueTicket(now: number, seconds: number): Promise<{ token: string; ticket: Ticket }> {
  const ticket: Ticket = { id: crypto.randomUUID(), start: now, exp: now + seconds * 1000 };
  const body = b64(enc.encode(JSON.stringify(ticket)));
  return { token: `${body}.${await sign(body)}`, ticket };
}

export async function readTicket(token: unknown): Promise<Ticket | null> {
  if (typeof token !== "string" || token.length > 400) return null;
  const [body, sig] = token.split(".");
  if (!body || !(await verify(body, sig))) return null;
  try {
    const t = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Ticket;
    return typeof t.id === "string" && Number.isFinite(t.exp) && Number.isFinite(t.start) ? t : null;
  } catch {
    return null;
  }
}

const turnText = (callId: string, index: number, t: Turn) => `${callId}|${index}|${t.user}|${t.gojo}`;

export async function signTurn(callId: string, index: number, turn: Turn): Promise<SignedTurn> {
  return { ...turn, sig: await sign(turnText(callId, index, turn)) };
}

/** The turns as sent back by the page, if every one is Gojo's own, in order. */
export async function verifyTurns(callId: string, raw: unknown, maxTurns: number): Promise<SignedTurn[] | null> {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > maxTurns) return null;
  const turns: SignedTurn[] = [];
  for (const [i, t] of raw.entries()) {
    if (typeof t?.user !== "string" || typeof t?.gojo !== "string") return null;
    if (t.user.length > 2000 || t.gojo.length > 2000) return null;
    const turn = { user: t.user, gojo: t.gojo, sig: t.sig };
    if (!(await verify(turnText(callId, i, turn), turn.sig))) return null;
    turns.push(turn);
  }
  return turns;
}
