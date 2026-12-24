"use client";

import type { CSSProperties } from "react";
import type { DateWeather, ExperienceStage } from "@/types/experience";

interface DeterministicSeed {
  x: number;
  y: number;
  size: number;
  delay: number;
  duration: number;
  opacity: number;
  sway: number;
}

function createSeeds(count: number, salt: number): DeterministicSeed[] {
  const seeds: DeterministicSeed[] = [];
  for (let i = 0; i < count; i += 1) {
    // Pure deterministic pseudo-random generator so SSR and hydration always match.
    const a = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
    const b = Math.sin((i + 1) * 39.3468 + salt * 11.135) * 24634.6345;
    const c = Math.sin((i + 1) * 73.1561 + salt * 53.719) * 19283.4712;
    const r1 = a - Math.floor(a);
    const r2 = b - Math.floor(b);
    const r3 = c - Math.floor(c);

    seeds.push({
      x: Number((4 + r1 * 92).toFixed(2)),
      y: Number((4 + r2 * 90).toFixed(2)),
      size: Number((0.65 + r3 * 0.85).toFixed(2)),
      delay: Number((r2 * 5.2).toFixed(2)),
      duration: Number((3.4 + r3 * 4.6).toFixed(2)),
      opacity: Number((0.35 + r1 * 0.55).toFixed(2)),
      sway: Math.round((r3 - 0.5) * 42),
    });
  }
  return seeds;
}

const DEFAULT_MOTES = createSeeds(14, 1);
const RAIN_STREAKS = createSeeds(26, 2);
const STAR_POINTS = createSeeds(30, 3);
const SUNSET_MOTES = createSeeds(18, 4);
const SNOW_FLAKES = createSeeds(22, 5);
const HEARTH_EMBERS = createSeeds(10, 6);

const STAGE_GLOW_INTENSITY: Record<ExperienceStage, string> = {
  "flower-gate": "opacity-80 scale-100",
  apology: "opacity-90 scale-105",
  "forgive-trap": "opacity-95 scale-105",
  "date-planner": "opacity-90 scale-100",
  "date-pass": "opacity-100 scale-110",
};

export function WeatherBackdrop({
  weather,
  stage,
}: {
  weather?: DateWeather;
  stage: ExperienceStage;
}) {
  const stageGlowClass = STAGE_GLOW_INTENSITY[stage];

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 pointer-events-none overflow-hidden bg-[#080205]"
    >
      <style>{`
        @keyframes roja-layer-fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes roja-ambient-float {
          0%, 100% {
            transform: translate3d(0, 0, 0) scale(1);
            opacity: 0.28;
          }
          50% {
            transform: translate3d(var(--w-sway, 14px), -22px, 0) scale(1.25);
            opacity: 0.72;
          }
        }

        @keyframes roja-rain-fall {
          0% {
            opacity: 0;
            transform: translate3d(12vw, -16vh, 0) rotate(-14deg);
          }
          12% {
            opacity: var(--w-op, 0.55);
          }
          88% {
            opacity: var(--w-op, 0.55);
          }
          100% {
            opacity: 0;
            transform: translate3d(-14vw, 114vh, 0) rotate(-14deg);
          }
        }

        @keyframes roja-mist-drift {
          0%, 100% {
            transform: translate3d(-4%, 0, 0) scale(1);
          }
          50% {
            transform: translate3d(4%, -8px, 0) scale(1.06);
          }
        }

        @keyframes roja-star-twinkle {
          0%, 100% {
            opacity: 0.22;
            transform: scale(0.82);
          }
          50% {
            opacity: var(--w-op, 0.92);
            transform: scale(1.22);
          }
        }

        @keyframes roja-breeze-glide {
          0% {
            opacity: 0;
            transform: translate3d(-25%, 0, 0);
          }
          25% {
            opacity: 0.35;
          }
          75% {
            opacity: 0.32;
          }
          100% {
            opacity: 0;
            transform: translate3d(115%, -14px, 0);
          }
        }

        @keyframes roja-sunset-breathe {
          0%, 100% {
            transform: translate3d(-50%, 0, 0) scale(1);
            opacity: 0.72;
          }
          50% {
            transform: translate3d(-50%, -8px, 0) scale(1.07);
            opacity: 0.92;
          }
        }

        @keyframes roja-sunset-mote {
          0% {
            opacity: 0;
            transform: translate3d(0, 12px, 0) scale(0.75);
          }
          30% {
            opacity: var(--w-op, 0.6);
          }
          80% {
            opacity: var(--w-op, 0.45);
          }
          100% {
            opacity: 0;
            transform: translate3d(var(--w-sway, 16px), -68px, 0) scale(1.1);
          }
        }

        @keyframes roja-snow-fall {
          0% {
            opacity: 0;
            transform: translate3d(0, -10vh, 0);
          }
          15% {
            opacity: var(--w-op, 0.75);
          }
          50% {
            transform: translate3d(var(--w-sway, 18px), 52vh, 0);
          }
          88% {
            opacity: var(--w-op, 0.65);
          }
          100% {
            opacity: 0;
            transform: translate3d(calc(var(--w-sway, 18px) * -0.5), 110vh, 0);
          }
        }

        @keyframes roja-hearth-flicker {
          0%, 100% {
            opacity: 0.56;
            transform: translate3d(-50%, 0, 0) scale(1);
          }
          35% {
            opacity: 0.78;
            transform: translate3d(-49%, -6px, 0) scale(1.05);
          }
          70% {
            opacity: 0.62;
            transform: translate3d(-51%, -2px, 0) scale(0.98);
          }
        }

        @keyframes roja-ember-rise {
          0% {
            opacity: 0;
            transform: translate3d(0, 0, 0) scale(0.8);
          }
          25% {
            opacity: 0.85;
          }
          100% {
            opacity: 0;
            transform: translate3d(var(--w-sway, 14px), -42vh, 0) scale(0.35);
          }
        }

        .roja-weather-fade {
          animation: roja-layer-fade-in 850ms ease-out forwards;
        }

        @media (prefers-reduced-motion: reduce) {
          .roja-weather-anim {
            animation: none !important;
          }
        }
      `}</style>

      {/* Base Velvety Crimson-Rose Atmospheric Glows */}
      <div
        className={`absolute inset-0 transition-all duration-1000 ease-out ${stageGlowClass}`}
      >
        <div
          className="absolute -left-[18%] -top-[14%] h-[62vh] w-[82vw] rounded-full blur-[95px]"
          style={{
            background:
              "radial-gradient(circle, rgba(190,18,60,0.34) 0%, rgba(136,19,55,0.14) 55%, transparent 78%)",
          }}
        />
        <div
          className="absolute -right-[16%] top-[22%] h-[54vh] w-[76vw] rounded-full blur-[105px]"
          style={{
            background:
              "radial-gradient(circle, rgba(225,29,72,0.22) 0%, rgba(159,18,57,0.1) 55%, transparent 78%)",
          }}
        />
        <div
          className="absolute -bottom-[18%] left-1/2 h-[48vh] w-[96vw] -translate-x-1/2 rounded-full blur-[90px]"
          style={{
            background:
              "radial-gradient(circle, rgba(136,19,55,0.36) 0%, rgba(76,5,25,0.16) 60%, transparent 80%)",
          }}
        />
      </div>

      {/* Weather Gradient Crossfade Overlays */}
      <div
        className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
          weather === "midnight-rain" ? "opacity-100" : "opacity-0"
        }`}
        style={{
          background:
            "linear-gradient(180deg, rgba(10,16,38,0.88) 0%, rgba(36,11,28,0.72) 55%, rgba(15,23,42,0.92) 100%)",
        }}
      />
      <div
        className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
          weather === "starlit-breeze" ? "opacity-100" : "opacity-0"
        }`}
        style={{
          background:
            "linear-gradient(180deg, rgba(14,12,42,0.88) 0%, rgba(52,13,56,0.74) 55%, rgba(34,7,26,0.86) 100%)",
        }}
      />
      <div
        className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
          weather === "golden-sunset" ? "opacity-100" : "opacity-0"
        }`}
        style={{
          background:
            "linear-gradient(180deg, rgba(59,10,32,0.78) 0%, rgba(120,53,15,0.46) 52%, rgba(74,10,45,0.85) 100%)",
        }}
      />
      <div
        className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
          weather === "winter-fireplace" ? "opacity-100" : "opacity-0"
        }`}
        style={{
          background:
            "linear-gradient(180deg, rgba(15,23,42,0.84) 0%, rgba(45,14,25,0.68) 62%, rgba(69,26,11,0.82) 100%)",
        }}
      />

      {/* Default Velvety Rose Shimmer Motes (when no weather preset is selected) */}
      {!weather && (
        <div className="roja-weather-fade absolute inset-0">
          {DEFAULT_MOTES.map((mote, index) => {
            const style = {
              left: `${mote.x}%`,
              top: `${mote.y}%`,
              width: `${4 + mote.size * 5}px`,
              height: `${4 + mote.size * 5}px`,
              "--w-sway": `${mote.sway}px`,
              animation: `roja-ambient-float ${4.8 + mote.duration}s ease-in-out ${mote.delay}s infinite`,
            } as CSSProperties;
            return (
              <span
                key={`default-mote-${index}`}
                style={style}
                className="roja-weather-anim absolute rounded-full bg-rose-300/35 blur-[1px]"
              />
            );
          })}
        </div>
      )}

      {/* Midnight Rain: Slanted Luminous Rain Streaks + Mist */}
      {weather === "midnight-rain" && (
        <div className="roja-weather-fade absolute inset-0">
          {RAIN_STREAKS.map((drop, index) => {
            const style = {
              left: `${drop.x}%`,
              top: "-14%",
              height: `${42 + Math.round(drop.size * 34)}px`,
              width: drop.size > 1.15 ? "1.5px" : "1px",
              "--w-op": String(drop.opacity * 0.65),
              background:
                "linear-gradient(180deg, rgba(251,113,133,0) 0%, rgba(226,232,240,0.65) 65%, rgba(253,164,175,0.85) 100%)",
              animation: `roja-rain-fall ${0.95 + drop.size * 0.55}s linear ${drop.delay * 0.4}s infinite`,
              willChange: "transform, opacity",
            } as CSSProperties;
            return (
              <span
                key={`rain-${index}`}
                style={style}
                className="roja-weather-anim absolute rounded-full"
              />
            );
          })}
          <div
            className="roja-weather-anim absolute -bottom-16 left-[-10%] h-48 w-[120%] rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(148,163,184,0.16) 0%, rgba(225,29,72,0.12) 48%, transparent 78%)",
              animation: "roja-mist-drift 9s ease-in-out infinite",
            }}
          />
        </div>
      )}

      {/* Starlit Breeze: Twinkling Starfield + Moonlight Breeze Wisps */}
      {weather === "starlit-breeze" && (
        <div className="roja-weather-fade absolute inset-0">
          {STAR_POINTS.map((star, index) => {
            const isSparkle = index % 7 === 0;
            const px = isSparkle ? 4 : 1.5 + star.size * 1.4;
            const style = {
              left: `${star.x}%`,
              top: `${Math.min(78, star.y * 0.85)}%`,
              width: `${px}px`,
              height: `${px}px`,
              "--w-op": String(Math.min(0.98, star.opacity + 0.2)),
              animation: `roja-star-twinkle ${2.4 + star.duration * 0.5}s ease-in-out ${star.delay}s infinite`,
              boxShadow: isSparkle ? "0 0 10px 2px rgba(253, 224, 247, 0.55)" : undefined,
            } as CSSProperties;
            return (
              <span
                key={`star-${index}`}
                style={style}
                className="roja-weather-anim absolute rounded-full bg-rose-50/90"
              />
            );
          })}

          {[0, 1, 2].map((wispIdx) => (
            <svg
              key={`wisp-${wispIdx}`}
              viewBox="0 0 320 48"
              className="roja-weather-anim absolute h-12 w-72 opacity-0"
              style={{
                top: `${18 + wispIdx * 23}%`,
                left: 0,
                animation: `roja-breeze-glide ${11 + wispIdx * 3}s linear ${wispIdx * 2.6}s infinite`,
                willChange: "transform, opacity",
              }}
            >
              <path
                d="M4 28 C 72 8, 148 44, 224 20 C 260 9, 290 16, 316 24"
                fill="none"
                stroke="rgba(253, 242, 248, 0.22)"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          ))}
        </div>
      )}

      {/* Golden Sunset: Warm Amber-Rose Halo + Floating Golden Dust */}
      {weather === "golden-sunset" && (
        <div className="roja-weather-fade absolute inset-0">
          <div
            className="roja-weather-anim absolute bottom-[-16vh] left-1/2 h-[66vh] w-[115vw] max-w-[680px] rounded-full blur-[65px]"
            style={{
              background:
                "radial-gradient(circle at 50% 62%, rgba(251,191,36,0.42) 0%, rgba(244,63,94,0.34) 42%, rgba(192,38,211,0.12) 72%, transparent 86%)",
              animation: "roja-sunset-breathe 7.5s ease-in-out infinite",
            }}
          />
          <div
            className="absolute bottom-[18vh] left-1/2 h-32 w-[85vw] max-w-[440px] -translate-x-1/2 rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(circle, rgba(253,224,71,0.28) 0%, rgba(251,113,133,0.18) 55%, transparent 80%)",
            }}
          />
          {SUNSET_MOTES.map((mote, index) => {
            const style = {
              left: `${mote.x}%`,
              top: `${32 + mote.y * 0.62}%`,
              width: `${3 + mote.size * 4}px`,
              height: `${3 + mote.size * 4}px`,
              "--w-op": String(mote.opacity * 0.72),
              "--w-sway": `${mote.sway}px`,
              animation: `roja-sunset-mote ${5 + mote.duration}s ease-in-out ${mote.delay}s infinite`,
            } as CSSProperties;
            return (
              <span
                key={`sunset-mote-${index}`}
                style={style}
                className="roja-weather-anim absolute rounded-full bg-amber-200/70 blur-[0.5px]"
              />
            );
          })}
        </div>
      )}

      {/* Winter Fireplace: Gentle Falling Snowflakes + Warm Hearth Flicker */}
      {weather === "winter-fireplace" && (
        <div className="roja-weather-fade absolute inset-0">
          {SNOW_FLAKES.map((flake, index) => {
            const px = 2.5 + flake.size * 2.4;
            const style = {
              left: `${flake.x}%`,
              top: "-8%",
              width: `${px}px`,
              height: `${px}px`,
              "--w-op": String(flake.opacity * 0.8),
              "--w-sway": `${flake.sway}px`,
              animation: `roja-snow-fall ${5.8 + flake.duration * 0.9}s linear ${flake.delay}s infinite`,
              willChange: "transform, opacity",
            } as CSSProperties;
            return (
              <span
                key={`snow-${index}`}
                style={style}
                className="roja-weather-anim absolute rounded-full bg-white/85 shadow-[0_0_6px_rgba(255,255,255,0.45)]"
              />
            );
          })}

          {/* Warm Hearth Glow Flicker */}
          <div
            className="roja-weather-anim absolute -bottom-[14vh] left-1/2 h-[42vh] w-[110vw] max-w-[640px] rounded-full blur-[65px]"
            style={{
              background:
                "radial-gradient(circle at 50% 75%, rgba(251,146,60,0.45) 0%, rgba(225,29,72,0.28) 46%, transparent 78%)",
              animation: "roja-hearth-flicker 3.6s ease-in-out infinite",
            }}
          />

          {HEARTH_EMBERS.map((ember, index) => {
            const style = {
              left: `${18 + ember.x * 0.64}%`,
              bottom: "2%",
              width: `${2.5 + ember.size * 1.8}px`,
              height: `${2.5 + ember.size * 1.8}px`,
              "--w-sway": `${ember.sway}px`,
              animation: `roja-ember-rise ${3.6 + ember.duration * 0.55}s ease-out ${ember.delay}s infinite`,
            } as CSSProperties;
            return (
              <span
                key={`ember-${index}`}
                style={style}
                className="roja-weather-anim absolute rounded-full bg-amber-300/80 shadow-[0_0_8px_rgba(251,146,60,0.7)]"
              />
            );
          })}
        </div>
      )}

      {/* Subtle Vignette for Text Legibility */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, transparent 45%, rgba(6,2,4,0.52) 100%)",
        }}
      />
    </div>
  );
}
