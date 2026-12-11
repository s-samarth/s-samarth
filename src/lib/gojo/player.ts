/**
 * Plays Gojo's replies through one reused <audio> element. iOS Safari only
 * lets a page play sound it started inside a tap, so `unlock()` is called
 * from the Start button and every later reply reuses the same element.
 */
const SILENCE =
  "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=";

export interface Player {
  unlock(): void;
  /** Resolves when the reply has finished, failed or been stopped. */
  play(base64Mp3: string, onProgress?: (fraction: number) => void): Promise<void>;
  stop(): void;
}

export function createPlayer(): Player {
  const audio = new Audio();
  audio.preload = "auto";
  let finish: (() => void) | null = null;

  const settle = () => {
    audio.ontimeupdate = null;
    finish?.();
    finish = null;
  };
  audio.onended = settle;
  audio.onerror = settle;

  return {
    unlock() {
      audio.src = SILENCE;
      audio.play().catch(() => undefined);
    },
    play(base64Mp3, onProgress) {
      settle();
      return new Promise<void>((resolve) => {
        finish = resolve;
        audio.src = `data:audio/mpeg;base64,${base64Mp3}`;
        audio.ontimeupdate = () => {
          if (audio.duration > 0) onProgress?.(audio.currentTime / audio.duration);
        };
        audio.play().catch(settle);
      });
    },
    stop() {
      audio.pause();
      settle();
    },
  };
}
