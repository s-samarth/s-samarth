/**
 * Plays Gojo's replies through one reused <audio> element. iOS Safari only
 * lets a page play sound it started inside a tap, so the greeting starts
 * inside the Call tap and every later reply reuses the same element.
 */
export interface Player {
  /** Plays a URL (a file or a data: URL). Resolves when it finished, failed or was stopped. */
  play(src: string, onProgress?: (fraction: number) => void): Promise<void>;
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
    play(src, onProgress) {
      settle();
      return new Promise<void>((resolve) => {
        finish = resolve;
        audio.src = src;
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
