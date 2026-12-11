import { gojoLimits } from "@/data/gojo";
import { concat, downsample, encodeWav } from "./wav";

/**
 * Listens to the microphone and hands over one WAV clip each time the caller
 * stops talking, so there is no button to hold. It is a simple
 * voice-activity detector: loudness against a running noise floor. Speech
 * starts when the level clears the floor, ends after a pause, and a short
 * pre-roll keeps the first syllable.
 *
 * ScriptProcessorNode is deprecated but works in every browser without a
 * separate worklet file; a turn-based call doesn't need more.
 */
const PAUSE_MS = 900;
const MIN_SPEECH_MS = 350;
const PREROLL_CHUNKS = 4;

export interface Listener {
  /** Start listening for the next thing the caller says. */
  resume(): void;
  /** Stop listening (while Gojo thinks or speaks) and drop anything half-heard. */
  pause(): void;
  close(): void;
}

export async function openMic(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
  });
}

export function listen(stream: MediaStream, onClip: (wav: Uint8Array) => void, onVoice?: (speaking: boolean) => void): Listener {
  const ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const node = ctx.createScriptProcessor(4096, 1, 1);
  const chunkMs = (4096 / ctx.sampleRate) * 1000;

  let active = false;
  let floor = 0.01;
  let speaking = false;
  let speechMs = 0;
  let silenceMs = 0;
  let clip: Float32Array[] = [];
  const preroll: Float32Array[] = [];

  const reset = () => {
    if (speaking) onVoice?.(false);
    speaking = false;
    speechMs = 0;
    silenceMs = 0;
    clip = [];
  };

  const finish = () => {
    const enough = speechMs >= MIN_SPEECH_MS;
    const samples = concat(clip);
    reset();
    if (enough) onClip(encodeWav(downsample(samples, ctx.sampleRate)));
  };

  node.onaudioprocess = (event) => {
    if (!active) return;
    const chunk = new Float32Array(event.inputBuffer.getChannelData(0));
    const rms = Math.sqrt(chunk.reduce((sum, s) => sum + s * s, 0) / chunk.length);
    const loud = rms > Math.max(0.012, floor * 2.5);

    if (!speaking) {
      floor = floor * 0.95 + rms * 0.05;
      preroll.push(chunk);
      if (preroll.length > PREROLL_CHUNKS) preroll.shift();
      if (!loud) return;
      speaking = true;
      onVoice?.(true);
      clip = [...preroll];
      return;
    }

    clip.push(chunk);
    if (loud) {
      speechMs += chunkMs;
      silenceMs = 0;
    } else {
      silenceMs += chunkMs;
    }
    const tooLong = clip.length * chunkMs >= gojoLimits.maxClipSeconds * 1000;
    if (silenceMs >= PAUSE_MS || tooLong) finish();
  };

  source.connect(node);
  node.connect(ctx.destination);

  return {
    resume() {
      reset();
      active = true;
      void ctx.resume();
    },
    pause() {
      active = false;
      reset();
    },
    close() {
      active = false;
      node.disconnect();
      source.disconnect();
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close();
    },
  };
}
