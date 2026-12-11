import { endCall, sendTurn, startCall, type Refusal, type SignedTurn } from "./api";
import { listen, openMic, type Listener } from "./listener";
import { createPlayer, type Player } from "./player";
import { toBase64 } from "./wav";

/**
 * One call with Gojo, as a small state machine the panel subscribes to:
 * idle → consent → connecting → (speaking ⇄ listening → thinking)… → ended.
 * "blocked" is any call that couldn't start (mic refused, limits, Gojo off).
 * Kept out of React so the panel stays a plain view of `CallView`.
 */
export type Phase = "idle" | "consent" | "connecting" | "listening" | "thinking" | "speaking" | "ended" | "blocked";
export type Blocked = Refusal | "mic";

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

  askConsent = () => this.set({ ...fresh(), phase: "consent" });
  reset = () => this.set(fresh());

  /** Must run inside the Start tap: it unlocks audio on iOS. */
  start = async (email: string) => {
    this.email = email.trim();
    this.player = createPlayer();
    this.player.unlock();
    this.set({ ...fresh(), phase: "connecting" });
    let stream: MediaStream;
    try {
      stream = await openMic();
    } catch {
      return this.set({ phase: "blocked", blocked: "mic" });
    }
    const res = this.view.phase === "connecting" ? await startCall() : null;
    if (!res?.ok || this.view.phase !== "connecting") {
      // Refused, or the caller hung up while we were dialling.
      stream.getTracks().forEach((t) => t.stop());
      if (res && "reason" in res && this.view.phase === "connecting") this.set({ phase: "blocked", blocked: res.reason });
      return;
    }
    this.ticket = res.ticket;
    this.turns = [res.turn];
    this.startedAt = Date.now();
    this.listener = listen(stream, (wav) => void this.onClip(wav), (hearing) => this.set({ hearing }));
    this.clock = setInterval(() => this.tick(), 500);
    window.addEventListener("pagehide", this.onLeave);
    this.set({ endsAt: res.expiresAt, lines: [{ who: "gojo", text: res.turn.gojo }] });
    await this.say(res.audio);
    this.next();
  };

  hangUp = () => this.finish();

  private async say(audio: string | null) {
    if (!audio || !this.live) return;
    this.set({ phase: "speaking", spoken: 0 });
    await this.player?.play(audio, (spoken) => this.set({ spoken }));
    this.set({ spoken: 1 });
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
    await this.say(res.audio);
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
