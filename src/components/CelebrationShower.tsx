"use client";

import { useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";

export type ShowerIntensity = "gentle" | "burst" | "grand";

export interface ShowerTrigger {
  id: number;
  intensity: ShowerIntensity;
  theme?: "roses" | "chocolates" | "love" | "all";
}

type ShowerTheme = NonNullable<ShowerTrigger["theme"]>;

interface FloatingParticle {
  uid: number;
  emoji: string;
  xPercent: number;
  driftPx: number;
  rotateDeg: number;
  scale: number;
  durationMs: number;
  delayMs: number;
  motion: "fall" | "float";
}

const MAX_DOM_PARTICLES = 34;

const THEME_EMOJIS: Record<ShowerTheme, readonly string[]> = {
  roses: ["🌹", "🥀", "❤️", "✨"],
  chocolates: ["🍫", "🍬", "🌹", "✨"],
  love: ["❤️", "💖", "🌹", "✨"],
  all: ["🌹", "🥀", "❤️", "💖", "🍫", "🍬", "✨"],
};

const THEME_COLORS: Record<ShowerTheme, string[]> = {
  roses: ["#E11D48", "#FB7185", "#9F1239", "#FDA4AF", "#FBBF24"],
  chocolates: ["#78350F", "#92400E", "#D97706", "#E11D48", "#FDE68A"],
  love: ["#E11D48", "#F43F5E", "#EC4899", "#FDA4AF", "#FDE047"],
  all: ["#E11D48", "#FB7185", "#BE123C", "#78350F", "#F59E0B", "#FDF2F8"],
};

const INTENSITY_CONFIG: Record<
  ShowerIntensity,
  {
    domCount: number;
    confettiCount: number;
    emojiCount: number;
  }
> = {
  gentle: {
    domCount: 10,
    confettiCount: 20,
    emojiCount: 10,
  },
  burst: {
    domCount: 18,
    confettiCount: 36,
    emojiCount: 16,
  },
  grand: {
    domCount: 26,
    confettiCount: 54,
    emojiCount: 24,
  },
};

const emojiShapeCache = new Map<string, confetti.Shape>();

function getEmojiShapes(emojis: readonly string[]): confetti.Shape[] {
  if (typeof window === "undefined" || typeof confetti.shapeFromText !== "function") {
    return [];
  }

  const shapes: confetti.Shape[] = [];
  for (const emoji of emojis) {
    const cached = emojiShapeCache.get(emoji);
    if (cached) {
      shapes.push(cached);
      continue;
    }
    try {
      const shape = confetti.shapeFromText({ text: emoji, scalar: 1.55 });
      emojiShapeCache.set(emoji, shape);
      shapes.push(shape);
    } catch {
      // Fallback gracefully to geometric confetti when shapeFromText is unsupported.
    }
  }
  return shapes;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function CelebrationShower({ trigger }: { trigger: ShowerTrigger | null }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const instanceRef = useRef<confetti.CreateTypes | null>(null);
  const timersRef = useRef<Set<number>>(new Set());
  const uidCounterRef = useRef(0);
  const lastTriggerIdRef = useRef<number | null>(null);
  const [particles, setParticles] = useState<FloatingParticle[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const instance = confetti.create(canvas, {
      resize: true,
      useWorker: false,
    });
    instanceRef.current = instance;
    const timers = timersRef.current;

    return () => {
      timers.forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      timers.clear();
      lastTriggerIdRef.current = null;
      instance.reset();
      instanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!trigger || trigger.id === lastTriggerIdRef.current) {
      return;
    }
    lastTriggerIdRef.current = trigger.id;

    const reducedMotion = prefersReducedMotion();
    const theme: ShowerTheme = trigger.theme ?? "all";
    const emojis = THEME_EMOJIS[theme];
    const colors = THEME_COLORS[theme];
    const config = INTENSITY_CONFIG[trigger.intensity];

    const scheduleTimer = (fn: () => void, delayMs: number) => {
      const timerId = window.setTimeout(() => {
        timersRef.current.delete(timerId);
        fn();
      }, delayMs);
      timersRef.current.add(timerId);
    };

    const fireConfetti = (opts: confetti.Options) => {
      const runner = instanceRef.current;
      if (!runner) {
        return;
      }
      try {
        void runner({
          disableForReducedMotion: true,
          ...opts,
        });
      } catch {
        // Ignore transient canvas sizing errors on rapid transitions.
      }
    };

    if (!reducedMotion) {
      const emojiShapes = getEmojiShapes(emojis);
      const baseShapes: confetti.Shape[] = ["circle", "square", "star"];

      if (trigger.intensity === "gentle") {
        fireConfetti({
          particleCount: config.confettiCount,
          spread: 65,
          startVelocity: 26,
          gravity: 0.78,
          decay: 0.92,
          ticks: 180,
          origin: { x: 0.5, y: 0.28 },
          colors,
          shapes: baseShapes,
          scalar: 0.9,
        });
        if (emojiShapes.length > 0) {
          fireConfetti({
            particleCount: config.emojiCount,
            spread: 75,
            startVelocity: 22,
            gravity: 0.65,
            ticks: 170,
            flat: true,
            origin: { x: 0.5, y: 0.22 },
            shapes: emojiShapes,
            scalar: 1.45,
          });
        }
      } else if (trigger.intensity === "burst") {
        fireConfetti({
          particleCount: Math.round(config.confettiCount * 0.55),
          angle: 64,
          spread: 58,
          startVelocity: 40,
          gravity: 0.85,
          ticks: 210,
          origin: { x: 0.14, y: 0.72 },
          colors,
          shapes: baseShapes,
        });
        fireConfetti({
          particleCount: Math.round(config.confettiCount * 0.55),
          angle: 116,
          spread: 58,
          startVelocity: 40,
          gravity: 0.85,
          ticks: 210,
          origin: { x: 0.86, y: 0.72 },
          colors,
          shapes: baseShapes,
        });
        if (emojiShapes.length > 0) {
          scheduleTimer(() => {
            fireConfetti({
              particleCount: config.emojiCount,
              spread: 90,
              startVelocity: 30,
              gravity: 0.72,
              ticks: 200,
              flat: true,
              origin: { x: 0.5, y: 0.45 },
              shapes: emojiShapes,
              scalar: 1.55,
            });
          }, 110);
        }
      } else {
        // Grand multi-wave celebration for Roja
        fireConfetti({
          particleCount: config.confettiCount,
          spread: 96,
          startVelocity: 44,
          gravity: 0.84,
          ticks: 240,
          origin: { x: 0.5, y: 0.62 },
          colors,
          shapes: baseShapes,
        });
        if (emojiShapes.length > 0) {
          fireConfetti({
            particleCount: Math.round(config.emojiCount * 0.7),
            spread: 100,
            startVelocity: 36,
            gravity: 0.72,
            ticks: 220,
            flat: true,
            origin: { x: 0.5, y: 0.52 },
            shapes: emojiShapes,
            scalar: 1.65,
          });
        }

        scheduleTimer(() => {
          fireConfetti({
            particleCount: Math.round(config.confettiCount * 0.5),
            angle: 60,
            spread: 62,
            startVelocity: 42,
            gravity: 0.82,
            origin: { x: 0.08, y: 0.68 },
            colors,
            shapes: baseShapes,
          });
          fireConfetti({
            particleCount: Math.round(config.confettiCount * 0.5),
            angle: 120,
            spread: 62,
            startVelocity: 42,
            gravity: 0.82,
            origin: { x: 0.92, y: 0.68 },
            colors,
            shapes: baseShapes,
          });
        }, 230);

        scheduleTimer(() => {
          if (emojiShapes.length > 0) {
            fireConfetti({
              particleCount: Math.round(config.emojiCount * 0.75),
              angle: 270,
              spread: 120,
              startVelocity: 14,
              gravity: 0.55,
              ticks: 230,
              flat: true,
              origin: { x: 0.5, y: -0.04 },
              shapes: emojiShapes,
              scalar: 1.5,
            });
          }
        }, 500);
      }
    }

    const domParticleCount = reducedMotion
      ? Math.min(6, config.domCount)
      : config.domCount;

    const batch: FloatingParticle[] = Array.from({ length: domParticleCount }, (_, index) => {
      uidCounterRef.current += 1;
      const isFloat = index % 4 === 3;
      const durationMs = reducedMotion
        ? 1800
        : 2400 + Math.round(Math.random() * 1300);
      const delayMs = reducedMotion
        ? index * 70
        : Math.round((index / domParticleCount) * (trigger.intensity === "grand" ? 650 : 320));

      return {
        uid: uidCounterRef.current,
        emoji: emojis[index % emojis.length],
        xPercent: 6 + Math.random() * 88,
        driftPx: Math.round((Math.random() - 0.5) * 90),
        rotateDeg: Math.round((Math.random() - 0.5) * 260),
        scale: Number((0.88 + Math.random() * 0.52).toFixed(2)),
        durationMs,
        delayMs,
        motion: isFloat ? "float" : "fall",
      };
    });

    const batchIds = new Set(batch.map((item) => item.uid));
    const maxBatchLifetime = Math.max(
      ...batch.map((item) => item.durationMs + item.delayMs),
    );

    scheduleTimer(() => {
      setParticles((prev) => {
        const merged = [...prev, ...batch];
        return merged.length > MAX_DOM_PARTICLES
          ? merged.slice(merged.length - MAX_DOM_PARTICLES)
          : merged;
      });
    }, 0);

    scheduleTimer(() => {
      setParticles((prev) => prev.filter((item) => !batchIds.has(item.uid)));
    }, maxBatchLifetime + 120);
  }, [trigger]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
    >
      <style>{`
        @keyframes roja-shower-fall {
          0% {
            opacity: 0;
            transform: translate3d(0, -10vh, 0) rotate(0deg) scale(var(--p-scale, 1));
          }
          12% {
            opacity: 0.96;
          }
          82% {
            opacity: 0.9;
          }
          100% {
            opacity: 0;
            transform: translate3d(var(--p-drift, 0px), 108vh, 0) rotate(var(--p-rot, 120deg)) scale(var(--p-scale, 1));
          }
        }

        @keyframes roja-shower-float {
          0% {
            opacity: 0;
            transform: translate3d(0, 102vh, 0) rotate(0deg) scale(calc(var(--p-scale, 1) * 0.85));
          }
          18% {
            opacity: 0.92;
          }
          80% {
            opacity: 0.82;
          }
          100% {
            opacity: 0;
            transform: translate3d(var(--p-drift, 0px), -12vh, 0) rotate(var(--p-rot, -90deg)) scale(calc(var(--p-scale, 1) * 1.12));
          }
        }

        .roja-particle-fall {
          animation: roja-shower-fall var(--p-dur, 2800ms) cubic-bezier(0.22, 0.61, 0.36, 1) var(--p-delay, 0ms) forwards;
          will-change: transform, opacity;
        }

        .roja-particle-float {
          animation: roja-shower-float var(--p-dur, 3000ms) cubic-bezier(0.25, 0.46, 0.45, 0.94) var(--p-delay, 0ms) forwards;
          will-change: transform, opacity;
        }

        @media (prefers-reduced-motion: reduce) {
          .roja-particle-fall,
          .roja-particle-float {
            animation-duration: 1400ms !important;
          }
        }
      `}</style>

      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {particles.map((particle) => {
        const styleVars = {
          left: `${particle.xPercent}%`,
          top: 0,
          "--p-drift": `${particle.driftPx}px`,
          "--p-rot": `${particle.rotateDeg}deg`,
          "--p-scale": String(particle.scale),
          "--p-dur": `${particle.durationMs}ms`,
          "--p-delay": `${particle.delayMs}ms`,
        } as React.CSSProperties;

        return (
          <span
            key={particle.uid}
            style={styleVars}
            className={`pointer-events-none absolute select-none text-2xl sm:text-3xl opacity-0 drop-shadow-[0_2px_10px_rgba(225,29,72,0.38)] ${
              particle.motion === "float" ? "roja-particle-float" : "roja-particle-fall"
            }`}
          >
            {particle.emoji}
          </span>
        );
      })}
    </div>
  );
}
