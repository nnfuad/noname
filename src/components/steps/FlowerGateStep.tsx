"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Flower2, Heart, Lock, Sparkles, Unlock } from "lucide-react";
import {
  FLOWER_OPTIONS,
  HER_FULL_NAME,
  HER_SHORT_NAME,
  ROSE_COLOR_OPTIONS,
} from "@/lib/constants";
import type {
  CelebrateFn,
  FlowerId,
  RoseColorId,
  TrackFn,
} from "@/types/experience";

export interface FlowerGateStepProps {
  onTrack: TrackFn;
  onCelebrate: CelebrateFn;
  onComplete: () => void;
}

type GatePhase = "pick-flower" | "pick-rose-color" | "unlocked";

export default function FlowerGateStep({
  onTrack,
  onCelebrate,
  onComplete,
}: FlowerGateStepProps) {
  const [phase, setPhase] = useState<GatePhase>("pick-flower");
  const [triedFlowers, setTriedFlowers] = useState<FlowerId[]>([]);
  const [triedRoseColors, setTriedRoseColors] = useState<RoseColorId[]>([]);
  const [flowerHint, setFlowerHint] = useState<string>("");
  const [roseHint, setRoseHint] = useState<string>("");
  const [shakingFlower, setShakingFlower] = useState<{
    id: FlowerId;
    tick: number;
  } | null>(null);
  const [shakingRose, setShakingRose] = useState<{
    id: RoseColorId;
    tick: number;
  } | null>(null);

  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roseSectionRef = useRef<HTMLDivElement | null>(null);
  const revealSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) {
        clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  const triggerShakeTimer = (clearFn: () => void) => {
    if (shakeTimerRef.current) {
      clearTimeout(shakeTimerRef.current);
    }
    shakeTimerRef.current = setTimeout(clearFn, 520);
  };

  const handleFlowerSelect = (option: (typeof FLOWER_OPTIONS)[number]) => {
    if (phase !== "pick-flower") return;

    if (option.id === "rose") {
      setFlowerHint("");
      setShakingFlower(null);
      setPhase("pick-rose-color");

      onCelebrate({ haptic: "unlock", shower: "burst", theme: "roses" });
      onTrack({
        type: "flower_rose_unlocked",
        stage: "flower-gate",
        label: "Selected Rose (unlocked nested question)",
        value: "rose",
      });

      setTimeout(() => {
        roseSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 120);
      return;
    }

    setTriedFlowers((prev) =>
      prev.includes(option.id) ? prev : [...prev, option.id]
    );
    setFlowerHint(option.wrongHint);
    setShakingFlower((prev) => ({
      id: option.id,
      tick: (prev?.tick ?? 0) + 1,
    }));
    triggerShakeTimer(() => setShakingFlower(null));

    onCelebrate({ haptic: "wrong", shower: "gentle", theme: "love" });
    onTrack({
      type: "flower_wrong",
      stage: "flower-gate",
      label: `Tried flower: ${option.name}`,
      value: option.id,
    });
  };

  const handleRoseColorSelect = (
    option: (typeof ROSE_COLOR_OPTIONS)[number]
  ) => {
    if (phase !== "pick-rose-color") return;

    if (option.id === "red") {
      setRoseHint("");
      setShakingRose(null);
      setPhase("unlocked");

      onCelebrate({ haptic: "celebrate", shower: "grand", theme: "all" });
      onTrack({
        type: "rose_red_correct",
        stage: "flower-gate",
        label: "Picked Red Rose (Correct!)",
        value: "red",
      });

      setTimeout(() => {
        revealSectionRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 140);
      return;
    }

    setTriedRoseColors((prev) =>
      prev.includes(option.id) ? prev : [...prev, option.id]
    );
    setRoseHint(option.wrongHint);
    setShakingRose((prev) => ({
      id: option.id,
      tick: (prev?.tick ?? 0) + 1,
    }));
    triggerShakeTimer(() => setShakingRose(null));

    onCelebrate({ haptic: "wrong" });
    onTrack({
      type: "rose_color_wrong",
      stage: "flower-gate",
      label: `Tried rose color: ${option.name}`,
      value: option.id,
    });
  };

  const handleContinue = () => {
    onCelebrate({ haptic: "tap", shower: "gentle", theme: "roses" });
    onComplete();
  };

  return (
    <section className="relative w-full overflow-x-hidden">
      <style>{`
        @keyframes flowerGateShake {
          0%, 100% { transform: translateX(0); }
          18% { transform: translateX(-7px) rotate(-1.5deg); }
          36% { transform: translateX(7px) rotate(1.5deg); }
          54% { transform: translateX(-5px) rotate(-1deg); }
          72% { transform: translateX(5px) rotate(1deg); }
          90% { transform: translateX(-2px); }
        }
        @keyframes flowerGateReveal {
          0% { opacity: 0; transform: translateY(14px) scale(0.97); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .flower-shake {
          animation: flowerGateShake 0.48s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
        }
        .flower-reveal {
          animation: flowerGateReveal 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      <div className="relative overflow-hidden rounded-3xl border border-rose-300/20 bg-gradient-to-b from-[#2b0d1b]/95 via-[#1b0711]/95 to-[#12040b]/95 p-5 shadow-[0_20px_60px_rgba(225,29,72,0.22)] backdrop-blur-xl sm:p-7">
        {/* Soft ambient velvet glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 right-0 h-48 w-48 rounded-full bg-rose-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -left-10 h-44 w-44 rounded-full bg-pink-500/15 blur-3xl"
        />

        {/* Greeting Header */}
        <div className="relative z-10 text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-rose-300/25 bg-rose-500/15 px-3.5 py-1.5 text-xs font-medium tracking-wide text-rose-100">
            {phase === "unlocked" ? (
              <Unlock className="h-3.5 w-3.5 text-emerald-300" />
            ) : (
              <Lock className="h-3.5 w-3.5 text-rose-300" />
            )}
            <span>For {HER_FULL_NAME}</span>
          </div>

          <h1 className="text-xl font-semibold leading-snug tracking-tight text-rose-50 sm:text-2xl">
            Before anything else, a little secret lock just for you,{" "}
            <span className="bg-gradient-to-r from-rose-300 via-pink-200 to-amber-200 bg-clip-text text-transparent">
              {HER_SHORT_NAME}
            </span>
            ...
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-rose-200/85">
            Only the real {HER_SHORT_NAME} knows the exact petals that unlock
            this heart.
          </p>
        </div>

        {/* Phase 1: Favourite Flower MCQ */}
        <div className="relative z-10 mt-6 rounded-2xl border border-rose-200/15 bg-black/25 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-300">
              <Flower2 className="h-3.5 w-3.5" />
              Lock 1 of 2
            </span>
            {phase !== "pick-flower" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
                <Check className="h-3 w-3" />
                Rose Unlocked
              </span>
            )}
          </div>

          <h2 className="mt-2 text-lg font-semibold text-white">
            What is your favourite flower?
          </h2>

          <div className="mt-4 grid grid-cols-2 gap-3">
            {FLOWER_OPTIONS.map((option) => {
              const isRoseSelected =
                phase !== "pick-flower" && option.id === "rose";
              const isTriedWrong = triedFlowers.includes(option.id);
              const isShaking = shakingFlower?.id === option.id;

              return (
                <button
                  key={
                    isShaking
                      ? `${option.id}-shake-${shakingFlower?.tick}`
                      : option.id
                  }
                  type="button"
                  disabled={phase !== "pick-flower"}
                  onClick={() => handleFlowerSelect(option)}
                  className={[
                    "group relative flex min-h-[60px] w-full min-w-0 items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300",
                    isShaking ? "flower-shake" : "",
                    isRoseSelected
                      ? "border-rose-300/70 bg-gradient-to-br from-rose-500/35 to-pink-500/25 text-white shadow-[0_0_24px_rgba(244,63,94,0.35)]"
                      : isTriedWrong
                        ? "border-rose-400/25 bg-rose-950/50 text-rose-200/75"
                        : phase === "pick-flower"
                          ? "border-rose-200/20 bg-white/[0.06] text-rose-50 hover:border-rose-300/45 hover:bg-rose-500/15 active:scale-[0.98]"
                          : "border-white/10 bg-white/[0.03] text-rose-200/50 opacity-65",
                  ].join(" ")}
                >
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/30 text-xl"
                  >
                    {option.emoji}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-medium sm:text-base">
                    {option.name}
                  </span>
                  {isRoseSelected && (
                    <Check className="h-4 w-4 shrink-0 text-rose-200" />
                  )}
                </button>
              );
            })}
          </div>

          {flowerHint && phase === "pick-flower" && (
            <div
              role="status"
              className="flower-reveal mt-3.5 rounded-xl border border-amber-300/25 bg-amber-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-amber-100 sm:text-sm"
            >
              💭 {flowerHint}
            </div>
          )}
        </div>

        {/* Phase 2: Nested Inside Rose Color MCQ */}
        {phase !== "pick-flower" && (
          <div
            ref={roseSectionRef}
            className="flower-reveal relative z-10 mt-4 rounded-2xl border border-rose-300/30 bg-gradient-to-b from-rose-950/60 to-black/35 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-pink-300">
                <Sparkles className="h-3.5 w-3.5" />
                Secret Lock Inside
              </span>
              {phase === "unlocked" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/25 px-2.5 py-0.5 text-xs font-medium text-rose-100">
                  <Heart className="h-3 w-3 fill-rose-300 text-rose-300" />
                  Red Rose
                </span>
              )}
            </div>

            <h2 className="mt-2 text-lg font-semibold leading-snug text-white">
              Aha, a Rose... wait — which rose is truly yours?
            </h2>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {ROSE_COLOR_OPTIONS.map((option) => {
                const isRedSelected =
                  phase === "unlocked" && option.id === "red";
                const isTriedWrong = triedRoseColors.includes(option.id);
                const isShaking = shakingRose?.id === option.id;

                return (
                  <button
                    key={
                      isShaking
                        ? `${option.id}-shake-${shakingRose?.tick}`
                        : option.id
                    }
                    type="button"
                    disabled={phase !== "pick-rose-color"}
                    onClick={() => handleRoseColorSelect(option)}
                    className={[
                      "relative flex min-h-[60px] w-full min-w-0 items-center gap-2.5 rounded-2xl border px-3 py-3 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300",
                      isShaking ? "flower-shake" : "",
                      isRedSelected
                        ? "border-rose-300 bg-gradient-to-br from-rose-600/45 to-red-700/35 text-white shadow-[0_0_28px_rgba(225,29,72,0.45)]"
                        : isTriedWrong
                          ? "border-rose-400/25 bg-rose-950/55 text-rose-200/75"
                          : phase === "pick-rose-color"
                            ? "border-rose-200/20 bg-white/[0.06] text-rose-50 hover:border-rose-300/45 hover:bg-rose-500/15 active:scale-[0.98]"
                            : "border-white/10 bg-white/[0.03] text-rose-200/50 opacity-60",
                    ].join(" ")}
                  >
                    <span className="relative flex h-8 w-8 shrink-0 items-center justify-center">
                      <span
                        aria-hidden="true"
                        className="h-7 w-7 rounded-full border border-white/40 shadow-inner"
                        style={{ backgroundColor: option.swatch }}
                      />
                      <span
                        aria-hidden="true"
                        className="absolute -bottom-1 -right-1 text-xs leading-none"
                      >
                        {option.emoji}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {option.name}
                    </span>
                    {isRedSelected && (
                      <Check className="h-4 w-4 shrink-0 text-rose-100" />
                    )}
                  </button>
                );
              })}
            </div>

            {roseHint && phase === "pick-rose-color" && (
              <div
                role="status"
                className="flower-reveal mt-3.5 rounded-xl border border-rose-300/25 bg-rose-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-rose-100 sm:text-sm"
              >
                🌹 {roseHint}
              </div>
            )}
          </div>
        )}

        {/* Phase 3: Romantic Red Rose Reveal */}
        {phase === "unlocked" && (
          <div
            ref={revealSectionRef}
            className="flower-reveal relative z-10 mt-5 overflow-hidden rounded-2xl border border-rose-300/40 bg-gradient-to-br from-rose-600/30 via-red-900/40 to-amber-900/25 p-5 text-center shadow-[0_12px_36px_rgba(225,29,72,0.3)]"
          >
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-200/30 bg-rose-500/25 text-2xl shadow-inner">
              🌹
            </div>

            <p className="text-base font-semibold leading-relaxed text-rose-50 sm:text-lg">
              Red Rose — timeless, deep, and unmistakably you, {HER_SHORT_NAME}{" "}
              🌹🍫❤️
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-rose-200/85 sm:text-sm">
              Lock opened with a bouquet of red roses & dark chocolates. Now
              please read what my heart needed to tell you...
            </p>

            <button
              type="button"
              onClick={handleContinue}
              className="mt-4 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 via-red-500 to-pink-500 px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(244,63,94,0.45)] transition-all duration-200 hover:brightness-110 active:scale-[0.98] sm:text-base"
            >
              <span>Open My Heart&apos;s Letter</span>
              <Heart className="h-4 w-4 fill-white" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
