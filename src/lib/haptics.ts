import type { CelebrateKind } from "@/types/experience";

export type HapticKind = CelebrateKind;

type VisualPulseListener = (kind: HapticKind) => void;

type WebkitAudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

const VIBRATION_PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 18,
  wrong: [45, 35, 45],
  unlock: [40, 30, 80],
  celebrate: [50, 35, 80, 35, 130],
  heartbeat: [70, 60, 110, 140, 70, 60, 110],
  dodge: 25,
};

let audioContext: AudioContext | null = null;
let audioPrimed = false;
const visualListeners = new Set<VisualPulseListener>();

function getAudioContextConstructor(): typeof AudioContext | null {
  if (typeof window === "undefined") {
    return null;
  }
  const audioWin = window as WebkitAudioWindow;
  return window.AudioContext ?? audioWin.webkitAudioContext ?? null;
}

function getOrCreateAudioContext(): AudioContext | null {
  const Ctor = getAudioContextConstructor();
  if (!Ctor) {
    return null;
  }
  if (!audioContext || audioContext.state === "closed") {
    try {
      audioContext = new Ctor();
      audioPrimed = false;
    } catch {
      return null;
    }
  }
  return audioContext;
}

function primeSilentBuffer(ctx: AudioContext): void {
  if (audioPrimed) {
    return;
  }
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    audioPrimed = true;
  } catch {
    // Ignore priming failures on restricted environments.
  }
}

/**
 * Initialize and unlock the singleton Web Audio API AudioContext on a user gesture.
 * Safe to invoke on SSR and in browsers that restrict AudioContext until interaction.
 */
export function unlockAudio(): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) {
    return;
  }

  const state = ctx.state as string;
  if (state === "suspended" || state === "interrupted") {
    void ctx
      .resume()
      .then(() => {
        primeSilentBuffer(ctx);
      })
      .catch(() => {
        // Ignore gesture unlock errors.
      });
  } else if (state === "running") {
    primeSilentBuffer(ctx);
  }
}

/**
 * Subscribe to tactile visual pulse events (for CSS micro-shake / glow animations on iOS Safari
 * where `navigator.vibrate` is unavailable). Returns an unsubscribe cleanup callback.
 */
export function subscribeVisualPulse(listener: VisualPulseListener): () => void {
  visualListeners.add(listener);
  return () => {
    visualListeners.delete(listener);
  };
}

function emitVisualPulse(kind: HapticKind): void {
  visualListeners.forEach((listener) => {
    try {
      listener(kind);
    } catch {
      // Keep other subscribers isolated from listener errors.
    }
  });
}

function triggerDeviceVibration(kind: HapticKind): void {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return;
  }
  if (typeof navigator.vibrate !== "function") {
    return;
  }
  try {
    navigator.vibrate(VIBRATION_PATTERNS[kind]);
  } catch {
    // Some webviews expose vibrate but throw when called without permission.
  }
}

interface ToneSpec {
  type: OscillatorType;
  startFreq: number;
  endFreq?: number;
  delay?: number;
  duration: number;
  gain: number;
  lowpassFreq?: number;
  harmonicMultiplier?: number;
  harmonicGain?: number;
}

function scheduleTone(ctx: AudioContext, baseTime: number, spec: ToneSpec): void {
  const start = baseTime + (spec.delay ?? 0);
  const stop = start + spec.duration + 0.02;

  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = spec.type;
  osc.frequency.setValueAtTime(spec.startFreq, start);
  if (spec.endFreq && spec.endFreq !== spec.startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, spec.endFreq), start + spec.duration);
  }

  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.linearRampToValueAtTime(spec.gain, start + Math.min(0.015, spec.duration * 0.25));
  amp.gain.exponentialRampToValueAtTime(0.0001, start + spec.duration);

  let tailNode: AudioNode = amp;
  if (spec.lowpassFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(spec.lowpassFreq, start);
    amp.connect(filter);
    tailNode = filter;
  }

  osc.connect(amp);
  tailNode.connect(ctx.destination);

  osc.start(start);
  osc.stop(stop);
  osc.onended = () => {
    osc.disconnect();
    amp.disconnect();
    if (tailNode !== amp) {
      tailNode.disconnect();
    }
  };

  if (spec.harmonicMultiplier && spec.harmonicGain) {
    const overtone = ctx.createOscillator();
    const overtoneAmp = ctx.createGain();
    overtone.type = "sine";
    overtone.frequency.setValueAtTime(spec.startFreq * spec.harmonicMultiplier, start);
    overtoneAmp.gain.setValueAtTime(0.0001, start);
    overtoneAmp.gain.linearRampToValueAtTime(spec.harmonicGain, start + 0.012);
    overtoneAmp.gain.exponentialRampToValueAtTime(0.0001, start + spec.duration * 0.85);

    overtone.connect(overtoneAmp);
    overtoneAmp.connect(ctx.destination);
    overtone.start(start);
    overtone.stop(stop);
    overtone.onended = () => {
      overtone.disconnect();
      overtoneAmp.disconnect();
    };
  }
}

function playSoundForKind(ctx: AudioContext, kind: HapticKind): void {
  const now = ctx.currentTime + 0.005;

  switch (kind) {
    case "tap": {
      scheduleTone(ctx, now, {
        type: "sine",
        startFreq: 520,
        endFreq: 660,
        duration: 0.065,
        gain: 0.055,
      });
      break;
    }

    case "dodge": {
      scheduleTone(ctx, now, {
        type: "sine",
        startFreq: 440,
        endFreq: 760,
        duration: 0.085,
        gain: 0.06,
      });
      break;
    }

    case "wrong": {
      // Soft warm low double-thud rather than a harsh buzzer
      scheduleTone(ctx, now, {
        type: "triangle",
        startFreq: 210,
        endFreq: 165,
        duration: 0.12,
        gain: 0.085,
        lowpassFreq: 460,
      });
      scheduleTone(ctx, now, {
        type: "triangle",
        startFreq: 175,
        endFreq: 130,
        delay: 0.095,
        duration: 0.16,
        gain: 0.075,
        lowpassFreq: 420,
      });
      break;
    }

    case "unlock": {
      // Crystalline romantic triad chime (D5 - F#5 - A5 - D6)
      const notes = [587.33, 739.99, 880.0, 1174.66];
      notes.forEach((freq, idx) => {
        scheduleTone(ctx, now, {
          type: "sine",
          startFreq: freq,
          delay: idx * 0.065,
          duration: 0.45 + idx * 0.08,
          gain: 0.065,
          harmonicMultiplier: 2,
          harmonicGain: 0.018,
        });
      });
      break;
    }

    case "celebrate": {
      // Luminous celesta cascade (C5 - E5 - G5 - B5 - D6 - G6)
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
      notes.forEach((freq, idx) => {
        scheduleTone(ctx, now, {
          type: "sine",
          startFreq: freq,
          delay: idx * 0.055,
          duration: 0.55 + idx * 0.09,
          gain: 0.06,
          harmonicMultiplier: 2,
          harmonicGain: 0.02,
        });
      });
      break;
    }

    case "heartbeat": {
      // Two gentle "lub-dub" pulses aligned with the vibration rhythm
      const beats = [
        { delay: 0, startFreq: 84, endFreq: 44, duration: 0.11, gain: 0.13 },
        { delay: 0.13, startFreq: 98, endFreq: 48, duration: 0.13, gain: 0.16 },
        { delay: 0.38, startFreq: 84, endFreq: 44, duration: 0.11, gain: 0.11 },
        { delay: 0.51, startFreq: 98, endFreq: 48, duration: 0.13, gain: 0.14 },
      ];
      beats.forEach((beat) => {
        scheduleTone(ctx, now, {
          type: "sine",
          startFreq: beat.startFreq,
          endFreq: beat.endFreq,
          delay: beat.delay,
          duration: beat.duration,
          gain: beat.gain,
          lowpassFreq: 260,
        });
      });
      break;
    }
  }
}

function triggerWebAudio(kind: HapticKind): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) {
    return;
  }

  const state = ctx.state as string;
  if (state === "running") {
    playSoundForKind(ctx, kind);
    return;
  }

  if (state === "suspended" || state === "interrupted") {
    const requestedAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    void ctx
      .resume()
      .then(() => {
        primeSilentBuffer(ctx);
        const nowMs = typeof performance !== "undefined" ? performance.now() : Date.now();
        // Only play if unlocked promptly by this user gesture so sounds never fire unexpectedly later.
        if (ctx.state === "running" && nowMs - requestedAt < 250) {
          playSoundForKind(ctx, kind);
        }
      })
      .catch(() => {
        // Silently ignore if browser blocks audio before user gesture.
      });
  }
}

/**
 * Trigger multi-sensory tactile feedback:
 * 1. Android / compatible device vibration via `navigator.vibrate`
 * 2. Visual micro-pulse emission for iOS Safari / visual wrappers
 * 3. Optional delicate Web Audio synthesized chime/pulse (enabled by default)
 */
export function triggerHaptic(kind: HapticKind, options?: { soundEnabled?: boolean }): void {
  triggerDeviceVibration(kind);
  emitVisualPulse(kind);

  if (options?.soundEnabled !== false) {
    triggerWebAudio(kind);
  }
}
