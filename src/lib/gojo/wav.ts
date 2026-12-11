/**
 * Turns the microphone's float samples into the 16 kHz, 16-bit mono WAV
 * Sarvam's speech-to-text prefers. WAV rather than the browser's own
 * MediaRecorder output because Safari and Chrome record different formats;
 * WAV is the same everywhere and needs no library.
 */
export const TARGET_RATE = 16_000;

/** Filter half-width in input samples: 32 a side is plenty for speech. */
const TAPS = 32;

/**
 * Resamples to `to` Hz through a windowed-sinc low-pass at 90% of the new
 * Nyquist. A plain block average let 8-24 kHz hiss fold back into the
 * speech band, which blurs exactly the consonants ("s", "th") that tell
 * names apart: a real call heard "Samarth" as "Surva".
 */
export function downsample(input: Float32Array, from: number, to = TARGET_RATE): Float32Array {
  if (from <= to) return input;
  const ratio = from / to;
  const cutoff = (0.9 * to) / (2 * from); // cycles per input sample
  const out = new Float32Array(Math.floor(input.length / ratio));
  for (let i = 0; i < out.length; i++) {
    const centre = i * ratio;
    const first = Math.max(0, Math.floor(centre) - TAPS + 1);
    const last = Math.min(input.length - 1, Math.floor(centre) + TAPS);
    let sum = 0;
    let weight = 0;
    for (let k = first; k <= last; k++) {
      const x = k - centre;
      const sinc = x === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * x) / (Math.PI * x);
      const h = sinc * (0.5 + 0.5 * Math.cos((Math.PI * x) / TAPS));
      sum += input[k] * h;
      weight += h;
    }
    out[i] = weight ? sum / weight : 0;
  }
  return out;
}

export function encodeWav(samples: Float32Array, rate = TARGET_RATE): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true); // fmt chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true); // bytes per second
  view.setUint16(32, 2, true); // block align
  view.setUint16(34, 16, true); // bits per sample
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => {
    const clamped = Math.max(-1, Math.min(1, s));
    view.setInt16(44 + i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  });
  return bytes;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** Joins the recorded chunks into one buffer. */
export function concat(chunks: Float32Array[]): Float32Array {
  const out = new Float32Array(chunks.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}
