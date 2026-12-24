"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Flame,
  Gift,
  Heart,
  ShieldCheck,
  Smile,
  Sparkles,
} from "lucide-react";
import { HER_SHORT_NAME, PET_NAMES } from "@/lib/constants";
import type { CelebrateFn, TrackFn } from "@/types/experience";

export interface ForgiveTrapStepProps {
  onTrack: TrackFn;
  onCelebrate: CelebrateFn;
  onForgiven: (stats: { noDodgeCount: number }) => void;
}

interface ArenaPosition {
  xPct: number;
  yPct: number;
}

const NO_STAGE_LABELS: Record<number, string> = {
  0: "No, still mad 😤",
  1: "Wait Roja, even with chocolates? 🍫🥺",
  2: "Are you sure, Sona Pakhi? My heart just panicked 💓",
  3: "Red roses are literally crying right now 🌹😢",
  4: "Please don't revoke 'Jan'... look how tiny this button is getting",
};

const PUPPY_PLEAS = [
  "Look into these virtual puppy eyes, Roja... 🥺",
  "Okay wait — what if I send unlimited chocolates right now? 🍫",
  "My heart literally skipped 3 beats watching your finger go near 'No' 💓",
  "Even the red roses are begging on my behalf now 🌹🥺",
  "Warning: 'No' button experiencing catastrophic shrinkage from sadness!",
  "Plot twist: there is no 'No' left in this universe, Jan 🥹❤️",
];

function pickNextArenaPosition(prev: ArenaPosition): ArenaPosition {
  let best: ArenaPosition = { xPct: prev.xPct < 0.5 ? 0.85 : 0.15, yPct: 0.5 };
  let bestDist = 0;

  for (let i = 0; i < 12; i += 1) {
    const candidateX = Math.random();
    const candidateY = Math.random();
    const dist = Math.hypot(candidateX - prev.xPct, candidateY - prev.yPct);

    if (dist > bestDist) {
      bestDist = dist;
      best = { xPct: candidateX, yPct: candidateY };
    }
    if (dist >= 0.55) {
      return { xPct: candidateX, yPct: candidateY };
    }
  }

  return best;
}

export default function ForgiveTrapStep({
  onTrack,
  onCelebrate,
  onForgiven,
}: ForgiveTrapStepProps) {
  const [noAttempts, setNoAttempts] = useState<number>(0);
  const [noPos, setNoPos] = useState<ArenaPosition>({ xPct: 0.5, yPct: 0.5 });
  const [angerLevel, setAngerLevel] = useState<number>(0);
  const [angerSnapNote, setAngerSnapNote] = useState<string>(
    "0% — Actually smiling a little 🤭"
  );
  const [bribeCount, setBribeCount] = useState<number>(0);
  const [isForgiven, setIsForgiven] = useState<boolean>(false);

  const lastDodgeAtRef = useRef<number>(0);
  const morphedAtRef = useRef<number>(0);
  const peakAngerRef = useRef<number>(0);
  const angerSnapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const forgiveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completedRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      if (angerSnapTimerRef.current) clearTimeout(angerSnapTimerRef.current);
      if (forgiveTimerRef.current) clearTimeout(forgiveTimerRef.current);
    };
  }, []);

  const isMorphed = noAttempts >= 5;
  const forgivenessBoost = Math.min(100, 68 + noAttempts * 5 + bribeCount * 10);

  const triggerNoDodge = () => {
    if (isForgiven || noAttempts >= 5) return;

    const now = performance.now();
    // Deduplicate rapid touchstart + pointerdown + mouseenter from the same tap
    if (now - lastDodgeAtRef.current < 150) {
      return;
    }
    lastDodgeAtRef.current = now;

    const nextCount = noAttempts + 1;
    setNoAttempts(nextCount);

    if (nextCount >= 5) {
      morphedAtRef.current = now;
      setNoPos({ xPct: 0.5, yPct: 0.5 });
    } else {
      setNoPos((prev) => pickNextArenaPosition(prev));
    }

    onCelebrate({ haptic: "dodge", shower: "gentle", theme: "love" });
    onTrack({
      type: "no_button_dodged",
      stage: "forgive-trap",
      label: `Tried to tap "No" (#${nextCount})`,
      value: String(nextCount),
      metadata: {
        attempt: nextCount,
        morphed: nextCount >= 5,
      },
    });
  };

  const snapAngerBack = () => {
    if (angerSnapTimerRef.current) {
      clearTimeout(angerSnapTimerRef.current);
      angerSnapTimerRef.current = null;
    }

    const peak = peakAngerRef.current;
    if (peak <= 0 && angerLevel <= 0) return;

    const attempted = Math.max(peak, angerLevel);
    peakAngerRef.current = 0;
    setAngerLevel(0);
    setAngerSnapNote(
      `Tried ${attempted}% → snapped right back to 0% (Actually smiling a little 🤭)`
    );

    onCelebrate({ haptic: "unlock", shower: "burst", theme: "chocolates" });
    onTrack({
      type: "angry_slider_moved",
      stage: "forgive-trap",
      label: `Moved anger meter to ${attempted}% (snapped back to 0%)`,
      value: String(attempted),
      metadata: {
        attemptedAnger: attempted,
        snappedTo: 0,
      },
    });
  };

  const handleAngerChange = (nextValue: number) => {
    if (isForgiven) return;
    setAngerLevel(nextValue);

    if (nextValue > peakAngerRef.current) {
      peakAngerRef.current = nextValue;
    }

    if (nextValue > 0) {
      setAngerSnapNote(
        nextValue >= 70
          ? `${nextValue}%?! Emergency chocolate shield activating! 🍫🚨`
          : `${nextValue}% — Wait wait, remember the red roses 🥺🌹`
      );
    }

    if (angerSnapTimerRef.current) {
      clearTimeout(angerSnapTimerRef.current);
    }
    angerSnapTimerRef.current = setTimeout(() => {
      snapAngerBack();
    }, 650);
  };

  const handleChocolateBribe = () => {
    if (isForgiven) return;

    const nextBribe = bribeCount + 1;
    setBribeCount(nextBribe);

    onCelebrate({ haptic: "celebrate", shower: "grand", theme: "chocolates" });
    onTrack({
      type: "bribe_chocolate_tapped",
      stage: "forgive-trap",
      label: `Requested chocolate bribe first 🍫 (#${nextBribe})`,
      value: String(nextBribe),
      metadata: {
        bribeCount: nextBribe,
      },
    });
  };

  const finishForgiven = (dodgeSnapshot: number) => {
    if (completedRef.current) return;
    completedRef.current = true;
    if (forgiveTimerRef.current) {
      clearTimeout(forgiveTimerRef.current);
    }
    onForgiven({ noDodgeCount: dodgeSnapshot });
  };

  const acceptForgiveness = (path: "yes-button" | "morphed-no") => {
    if (isForgiven) return;

    // Prevent synthetic click-lift from immediately firing on the newly morphed #5 button
    if (path === "morphed-no" && performance.now() - morphedAtRef.current < 600) {
      return;
    }

    const finalDodgeCount = noAttempts;
    setIsForgiven(true);

    onCelebrate({ haptic: "celebrate", shower: "grand", theme: "all" });
    onTrack({
      type: "forgiven_accepted",
      stage: "forgive-trap",
      label:
        path === "morphed-no"
          ? `Forgave via morphed hugs button after ${finalDodgeCount} dodges`
          : `Forgave via Yes button (${finalDodgeCount} dodges)`,
      value: path,
      metadata: {
        noDodgeCount: finalDodgeCount,
        bribeCount,
        path,
      },
    });

    forgiveTimerRef.current = setTimeout(() => {
      finishForgiven(finalDodgeCount);
    }, 1850);
  };

  const handleNoButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!isMorphed) {
      const now = performance.now();
      // Keyboard Enter/Space (detail === 0) or click without a recent pointerdown/touchstart still dodges
      if (e.detail === 0 || now - lastDodgeAtRef.current >= 800) {
        triggerNoDodge();
      }
      return;
    }
    acceptForgiveness("morphed-no");
  };

  const noButtonLabel = isMorphed
    ? "Fine! Give me hugs & forgive you 🥹❤️"
    : NO_STAGE_LABELS[noAttempts] ?? NO_STAGE_LABELS[4];

  const noButtonSizeClass = isMorphed
    ? "min-h-[52px] px-5 py-3 text-sm font-semibold border-pink-300/60 bg-gradient-to-r from-pink-500/40 via-rose-500/40 to-amber-500/30 text-white shadow-[0_0_26px_rgba(244,114,182,0.45)]"
    : noAttempts === 0
      ? "min-h-[48px] px-5 py-2.5 text-sm font-medium border-rose-200/25 bg-white/10 text-rose-100"
      : noAttempts === 1
        ? "min-h-[44px] px-4 py-2 text-xs font-medium border-rose-200/25 bg-white/10 text-rose-100 sm:text-sm"
        : noAttempts === 2
          ? "min-h-[40px] px-3.5 py-2 text-xs font-medium border-rose-200/20 bg-white/[0.08] text-rose-100"
          : noAttempts === 3
            ? "min-h-[38px] px-3 py-1.5 text-[11px] font-medium border-rose-200/20 bg-white/[0.07] text-rose-100"
            : "min-h-[34px] px-2.5 py-1.5 text-[11px] font-medium border-rose-200/20 bg-white/[0.06] text-rose-200/90 opacity-90";

  const yesButtonGrowthClass =
    noAttempts + bribeCount >= 4
      ? "min-h-[62px] py-4 text-base sm:text-lg shadow-[0_0_38px_rgba(244,63,94,0.65)]"
      : noAttempts + bribeCount >= 2
        ? "min-h-[58px] py-3.5 text-base shadow-[0_0_30px_rgba(244,63,94,0.52)]"
        : "min-h-[54px] py-3.5 text-sm sm:text-base shadow-[0_12px_28px_rgba(244,63,94,0.4)]";

  const pleaIndex = Math.min(noAttempts, PUPPY_PLEAS.length - 1);

  return (
    <section className="relative w-full overflow-x-hidden">
      <style>{`
        @keyframes forgiveCelebrationPop {
          0% { opacity: 0; transform: scale(0.92) translateY(10px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes forgiveHeartbeat {
          0%, 100% { transform: scale(1); }
          15% { transform: scale(1.03); }
          30% { transform: scale(1); }
          45% { transform: scale(1.02); }
        }
        .forgive-pop {
          animation: forgiveCelebrationPop 0.45s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .forgive-heartbeat {
          animation: forgiveHeartbeat 2.2s ease-in-out infinite;
        }
      `}</style>

      <div className="relative overflow-hidden rounded-3xl border border-rose-300/25 bg-gradient-to-b from-[#2d0c1d]/95 via-[#1a0611]/95 to-[#11040a]/95 p-5 shadow-[0_22px_65px_rgba(225,29,72,0.24)] backdrop-blur-xl sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-16 h-48 w-48 rounded-full bg-rose-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -left-12 h-44 w-44 rounded-full bg-pink-500/15 blur-3xl"
        />

        {isForgiven ? (
          /* Instant Glowing Pet-Name License Renewed Celebration */
          <div className="forgive-pop relative z-10 py-3 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-300/40 bg-emerald-500/20 text-3xl shadow-[0_0_32px_rgba(16,185,129,0.35)]">
              🥹
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/35 bg-emerald-500/15 px-3.5 py-1 text-xs font-semibold text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Official Heart Verdict</span>
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-white">
              Pet-Name License Renewed! 🎉🌹
            </h1>

            <p className="mt-2 text-sm leading-relaxed text-rose-100/90">
              Thank you for melting my heart and forgiving me, {HER_SHORT_NAME}.
              Promise I&apos;ll treasure every single smile!
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {PET_NAMES.map((pet) => (
                <div
                  key={pet.id}
                  className="flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-300/30 bg-emerald-500/15 px-3 py-3 text-sm font-semibold text-emerald-100 shadow-inner"
                >
                  <span>{pet.label}</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => finishForgiven(noAttempts)}
              className="mt-6 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 px-5 py-3.5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(244,63,94,0.45)] transition-transform active:scale-[0.98] sm:text-base"
            >
              <Sparkles className="h-4 w-4" />
              <span>Let&apos;s Plan Our Date Now</span>
            </button>
          </div>
        ) : (
          <div className="relative z-10">
            {/* Header & Puppy-Eye Plea */}
            <div className="text-center">
              <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-rose-300/25 bg-rose-500/15 px-3.5 py-1.5 text-xs font-medium text-rose-100">
                <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-300" />
                <span>Final Plea for {HER_SHORT_NAME}</span>
              </div>

              <h1 className="mt-3 text-xl font-semibold leading-snug text-white sm:text-2xl">
                So... will you forgive me and keep letting me call you{" "}
                <span className="bg-gradient-to-r from-rose-300 via-pink-200 to-amber-200 bg-clip-text text-transparent">
                  Jan
                </span>
                ? 🥺🌹
              </h1>

              <p className="mt-2 min-h-[40px] text-xs leading-relaxed text-rose-200/90 sm:text-sm">
                {PUPPY_PLEAS[pleaIndex]}
              </p>
            </div>

            {/* Sweetness / Forgiveness Progress Meter */}
            <div className="mt-4 rounded-2xl border border-rose-200/15 bg-black/25 p-3.5">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="inline-flex items-center gap-1.5 text-rose-200">
                  <Flame className="h-3.5 w-3.5 text-rose-400" />
                  <span>Roja&apos;s Soft-Heart Meter</span>
                </span>
                <span className="text-amber-200">{forgivenessBoost}% Sweet</span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-400 to-amber-300 transition-all duration-500"
                  style={{ width: `${forgivenessBoost}%` }}
                />
              </div>
            </div>

            {/* Growing Glowing Primary Forgive Button */}
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => acceptForgiveness("yes-button")}
                className={[
                  "forgive-heartbeat flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 via-red-500 to-pink-500 px-5 font-semibold text-white transition-all duration-300 hover:brightness-110 active:scale-[0.98]",
                  yesButtonGrowthClass,
                ].join(" ")}
              >
                <span>Yes, I forgive you, Jan ❤️</span>
              </button>
            </div>

            {/* Chocolate Bribe Mini-Button */}
            <div className="mt-3 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={handleChocolateBribe}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-amber-300/30 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-100 transition-all hover:bg-amber-500/25 active:scale-[0.98] sm:text-sm"
              >
                <Gift className="h-4 w-4 shrink-0 text-amber-300" />
                <span>I need a chocolate bribe first 🍫</span>
                {bribeCount > 0 && (
                  <span className="rounded-full bg-amber-400/25 px-2 py-0.5 text-[11px] text-amber-100">
                    x{bribeCount}
                  </span>
                )}
              </button>

              {bribeCount > 0 && (
                <p className="text-center text-xs text-amber-200/90">
                  🍫 Dark chocolates &amp; red roses showered! Sweetness meter
                  boosted!
                </p>
              )}
            </div>

            {/* Bounded Mobile-Safe Runaway "No" Arena */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between px-1 text-[11px] text-rose-200/75">
                <span>
                  {isMorphed
                    ? "✨ Emergency hugs upgrade unlocked"
                    : "Tap target zone:"}
                </span>
                {noAttempts > 0 && (
                  <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-rose-200">
                    {isMorphed
                      ? "No button surrendered 🥹"
                      : `Dodged ${noAttempts}x`}
                  </span>
                )}
              </div>

              <div className="relative h-[184px] w-full overflow-hidden rounded-2xl border border-rose-200/15 bg-black/30 shadow-inner sm:h-[192px]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center text-center text-xs text-rose-200/20"
                >
                  {isMorphed ? "Only love lives here now ❤️" : ""}
                </div>

                <button
                  type="button"
                  onPointerDown={!isMorphed ? triggerNoDodge : undefined}
                  onTouchStart={!isMorphed ? triggerNoDodge : undefined}
                  onMouseEnter={!isMorphed ? triggerNoDodge : undefined}
                  onClick={handleNoButtonClick}
                  style={{
                    left: `${8 + noPos.xPct * 84}%`,
                    top: `${12 + noPos.yPct * 76}%`,
                    transform: `translate(-${noPos.xPct * 100}%, -${noPos.yPct * 100}%)`,
                    touchAction: isMorphed ? "manipulation" : "none",
                  }}
                  className={[
                    "absolute max-w-[84%] rounded-2xl border text-center leading-tight transition-all duration-200 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300",
                    noButtonSizeClass,
                  ].join(" ")}
                >
                  {noButtonLabel}
                </button>
              </div>
            </div>

            {/* Magnetic Anger Meter */}
            <div className="mt-5 rounded-2xl border border-rose-200/15 bg-black/25 p-4">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="roja-anger-slider"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-100 sm:text-sm"
                >
                  <Smile className="h-4 w-4 text-rose-300" />
                  <span>How mad are you right now?</span>
                </label>
                <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 text-xs font-semibold text-rose-100">
                  {angerLevel}%
                </span>
              </div>

              <div className="relative mt-3 flex items-center py-2">
                <input
                  id="roja-anger-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={angerLevel}
                  onChange={(e) => handleAngerChange(Number(e.target.value))}
                  onPointerUp={snapAngerBack}
                  onTouchEnd={snapAngerBack}
                  onMouseUp={snapAngerBack}
                  className="h-3 w-full cursor-pointer appearance-none rounded-full bg-rose-950/90 accent-rose-400"
                />
              </div>

              <p className="mt-1 text-center text-xs font-medium text-rose-200/90">
                {angerSnapNote}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
