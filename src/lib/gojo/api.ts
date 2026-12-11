/**
 * The page's side of /api/gojo/*. Every answer is folded into a small
 * result type so the call controller never handles raw HTTP.
 */
export interface SignedTurn {
  user: string;
  gojo: string;
  sig: string;
}

/** Why a call could not start or go on. */
export type Refusal = "caller" | "day" | "off" | "over" | "network";

export type StartResult =
  | { ok: true; ticket: string; expiresAt: number; turn: SignedTurn }
  | { ok: false; reason: Refusal };

export type TurnResult =
  | { ok: true; heard: false }
  | { ok: true; heard: true; turn: SignedTurn; parts: string[]; audio: string[] }
  | { ok: false; reason: Refusal };

async function post(path: string, body: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

const refusal = (status: number, data: Record<string, unknown>): Refusal => {
  if (status === 429 && (data.result === "caller" || data.result === "day")) return data.result;
  if (status === 503) return "off";
  if (status === 410 || status === 401) return "over";
  return "network";
};

export async function startCall(): Promise<StartResult> {
  try {
    const { status, data } = await post("/api/gojo/start", {});
    if (status !== 200) return { ok: false, reason: refusal(status, data) };
    return { ok: true, ...(data as Omit<Extract<StartResult, { ok: true }>, "ok">) };
  } catch {
    return { ok: false, reason: "network" };
  }
}

export async function sendTurn(ticket: string, turns: SignedTurn[], audio: string): Promise<TurnResult> {
  try {
    const { status, data } = await post("/api/gojo/turn", { ticket, turns, audio });
    if (status !== 200) return { ok: false, reason: refusal(status, data) };
    if (!data.heard) return { ok: true, heard: false };
    const voices = Array.isArray(data.audio) ? data.audio.map(String) : [];
    const parts = Array.isArray(data.parts) ? data.parts.map(String) : [];
    return { ok: true, heard: true, turn: data.turn as SignedTurn, parts, audio: voices };
  } catch {
    return { ok: false, reason: "network" };
  }
}

/** Asks for the summary email. `beacon` survives the tab closing. */
export function endCall(ticket: string, turns: SignedTurn[], email: string, beacon = false): void {
  const body = JSON.stringify({ ticket, turns, email: email || undefined });
  if (beacon && navigator.sendBeacon?.("/api/gojo/end", new Blob([body], { type: "application/json" }))) return;
  void fetch("/api/gojo/end", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(
    () => undefined,
  );
}
