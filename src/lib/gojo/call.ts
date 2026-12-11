import greetingUrl from "@/assets/gojo-greeting.mp3";
import { gojoGreeting } from "@/data/gojo";
import { endCall, sendTurn, startCall, type Refusal, type SignedTurn } from "./api";
import { listen, openMic, type Listener } from "./listener";
import { createPlayer, type Player } from "./player";
import { toBase64 } from "./wav";

/**
 * One call with Gojo, as a small state machine the panel subscribes to:
 * idle → connecting (the mic) → speaking (the greeting) → (listening → thinking → speaking)… → ended.
 * "blocked" is any call that couldn't start (mic refused, limits, Gojo off).
 * Kept out of React so the panel stays a plain view of `CallView`.
 */
export type Phase = "idle" | "connecting" | "listening" | "thinking" | "speaking" | "ended" | "blocked";
export type Blocked = Refusal | "mic";

/** One stretch of Gojo's voice and the words it says. */
interface Piece {
  src: string;
  text: string;
}

export interface Line {
  who: "you" | "gojo";
  text: string;
}

export interface CallView {
  phase: Phase;
  blocked: Blocked | null;
  lines: Line[];
  /** Epoch ms the call ends, once it has started. */
  endsAt: number | null;
  /** How much of Gojo's current line has been spoken, 0 to 1. */
  spoken: number;
  /** True while the caller's voice is above the noise floor. */
  hearing: boolean;
  /** Call length in ms once ended. */
  lasted: number;
  /** A one-off note, e.g. when a turn was lost. */
  note: string | null;
}

const fresh = (): CallView => ({
  phase: "idle", blocked: null, lines: [], endsAt: null, spoken: 0, hearing: false, lasted: 0, note: null,
});

export class GojoCall {
  view: CallView = fresh();
  private subscribers = new Set<() => void>();
  private ticket = "";
  private turns: SignedTurn[] = [];
  private email = "";
  private startedAt = 0;
  private listener: Listener | null = null;
  private player: Player | null = null;
  private clock: ReturnType<typeof setInterval> | null = null;

  subscribe = (fn: () => void) => {
    this.subscribers.add(fn);
    return () => this.subscribers.delete(fn);
  };
  getView = () => this.view;

  private set(patch: Partial<CallView>) {
    this.view = { ...this.view, ...patch };
    this.subscribers.forEach((fn) => fn());
  }

  get live() {
    return ["connecting", "listening", "thinking", "speaking"].includes(this.view.phase);
  }

  reset = () => this.set(fresh());
  /** Optional, any time during the call: where Samarth can reply. */
  setEmail = (email: string) => (this.email = email.trim());

  /**
   * Must run inside the Call tap: iOS only plays sound a tap started. The
   * mic comes first (instant once allowed), then the greeting, which ships
   * with the site, plays while the call is opened. Mic first because
   * turning it on mid-sentence pauses audio in Safari and on Bluetooth
   * headsets: a greeting started before the mic was silenced.
   */
  start = async () => {
    this.email = "";
    this.ticket = "";
    this.turns = [];
    this.startedAt = 0;
    this.player = createPlayer();
    this.player.unlock();
    this.set({ ...fresh(), phase: "connecting" });
    const stop = (blocked: Blocked | null, stream?: MediaStream) => {
      stream?.getTracks().forEach((t) => t.stop());
      if (blocked && this.live) this.set({ phase: "blocked", blocked });
      this.player?.stop();
    };
    let stream: MediaStream;
    try {
      stream = await openMic();
    } catch {
      return stop("mic");
    }
    // Hung up while the mic was being asked for.
    if (!this.live) return stop(null, stream);
    this.set({ lines: [{ who: "gojo", text: gojoGreeting }] });
    const greeting = this.say([{ src: greetingUrl, text: gojoGreeting }]);
    const res = await startCall();
    if (!res.ok || !this.live) return stop("reason" in res ? res.reason : null, stream);
    this.ticket = res.ticket;
    this.turns = [res.turn];
    this.startedAt = Date.now();
    this.listener = listen(stream, (wav) => void this.onClip(wav), (hearing) => this.set({ hearing }));
    this.clock = setInterval(() => this.tick(), 500);
    window.addEventListener("pagehide", this.onLeave);
    this.set({ endsAt: res.expiresAt });
    await greeting;
    this.next();
  };

  hangUp = () => this.finish();

  /** Plays Gojo's pieces in order; `spoken` tracks the share of the words said so far. */
  private async say(pieces: Piece[]) {
    if (!pieces.length || !this.live) return;
    const total = pieces.reduce((n, p) => n + p.text.length, 0) || 1;
    let before = 0;
    this.set({ phase: "speaking", spoken: 0 });
    for (const piece of pieces) {
      if (!this.live) return;
      await this.player?.play(piece.src, (f) => this.set({ spoken: (before + f * piece.text.length) / total }));
      before += piece.text.length;
    }
    if (this.live) this.set({ spoken: 1 });
  }

  /** Listen again, or end the call if time ran out while Gojo was talking. */
  private next() {
    if (!this.live) return;
    if (Date.now() >= (this.view.endsAt ?? 0)) return this.finish();
    this.set({ phase: "listening", note: null });
    this.listener?.resume();
  }

  private async onClip(wav: Uint8Array) {
    this.listener?.pause();
    this.set({ phase: "thinking", hearing: false });
    const res = await sendTurn(this.ticket, this.turns, toBase64(wav));
    if (!this.live) return;
    if ("reason" in res) {
      if (res.reason === "over") return this.finish();
      this.set({ note: "That one got lost on the way. Say it again?" });
      return this.next();
    }
    if (!("turn" in res)) return this.next();
    this.turns = [...this.turns, res.turn];
    this.set({ lines: [...this.view.lines, { who: "you", text: res.turn.user }, { who: "gojo", text: res.turn.gojo }] });
    await this.say(res.audio.map((a, i) => ({ src: `data:audio/mpeg;base64,${a}`, text: res.parts[i] ?? "" })));
    this.next();
  }

  private tick() {
    // Mid-sentence, Gojo finishes; mid-thought, the answer still plays. Only a listening line is cut.
    if (this.view.phase === "listening" && Date.now() >= (this.view.endsAt ?? 0)) this.finish();
  }

  private finish(beacon = false) {
    if (!this.live) return;
    this.listener?.close();
    this.player?.stop();
    if (this.clock) clearInterval(this.clock);
    window.removeEventListener("pagehide", this.onLeave);
    this.listener = null;
    this.clock = null;
    if (this.ticket) endCall(this.ticket, this.turns, this.email, beacon);
    this.set({ phase: "ended", hearing: false, lasted: this.startedAt ? Date.now() - this.startedAt : 0 });
  }

  private onLeave = () => this.finish(true);
}

/** One call per page. */
export const gojoCall = new GojoCall();
