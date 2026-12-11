/**
 * Plays Gojo's voice through one reused <audio> element. iOS Safari only
 * lets a page play sound it started inside a tap, so `unlock()` plays a
 * moment of silence inside the Call tap and every later clip reuses the
 * same element.
 *
 * A clip always settles: when it ends, fails, is stopped, or the browser
 * pauses it and won't resume (a headset switching to its mic profile, the
 * mic turning on in Safari, another app taking the audio). Otherwise the
 * call would wait forever for an `ended` that never comes.
 */
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

/** No progress for this long while playing counts as stuck. */
const STUCK_MS = 6000;

export interface Player {
  /** Call inside the tap that starts the call. */
  unlock(): void;
  /** Plays a URL (a file or a data: URL). Resolves when it finished, failed or was stopped. */
  play(src: string, onProgress?: (fraction: number) => void): Promise<void>;
  stop(): void;
}

export function createPlayer(): Player {
  const audio = new Audio();
  audio.preload = "auto";
  let finish: (() => void) | null = null;
  let stopping = false;
  let resumed = false;
  let watchdog: ReturnType<typeof setInterval> | null = null;

  const settle = () => {
    audio.ontimeupdate = null;
    if (watchdog) clearInterval(watchdog);
    watchdog = null;
    finish?.();
    finish = null;
  };
  audio.onended = settle;
  audio.onerror = () => finish && settle();
  audio.onpause = () => {
    if (stopping || audio.ended || !finish) return;
    // Paused by the browser, not by us: try once to carry on, else move on.
    if (resumed) return settle();
    resumed = true;
    audio.play().catch(settle);
  };

  return {
    unlock() {
      audio.src = SILENCE;
      audio.play().catch(() => undefined);
    },
    play(src, onProgress) {
      settle();
      resumed = false;
      return new Promise<void>((resolve) => {
        audio.src = src;
        finish = resolve;
        let last = -1;
        let still = 0;
        audio.ontimeupdate = () => {
          if (audio.duration > 0) onProgress?.(audio.currentTime / audio.duration);
        };
        watchdog = setInterval(() => {
          still = audio.currentTime === last ? still + 1000 : 0;
          last = audio.currentTime;
          if (still >= STUCK_MS) settle();
        }, 1000);
        audio.play().catch(settle);
      });
    },
    stop() {
      stopping = true;
      audio.pause();
      stopping = false;
      settle();
    },
  };
}
