"use client";

import { useState } from "react";
import {
  Check,
  Heart,
  KeyRound,
  Lock,
  MessageCircleHeart,
  ShieldCheck,
  Sparkles,
  Unlock,
} from "lucide-react";
import { HER_FULL_NAME, HER_SHORT_NAME, PET_NAMES } from "@/lib/constants";
import type { CelebrateFn, TrackFn } from "@/types/experience";

export interface ApologyStepProps {
  onTrack: TrackFn;
  onCelebrate: CelebrateFn;
  onComplete: () => void;
}

interface PromiseCardData {
  id: string;
  number: number;
  title: string;
  sealedTeaser: string;
  body: string;
  emoji: string;
}

const PROMISE_CARDS: PromiseCardData[] = [
  {
    id: "gentle-heart",
    number: 1,
    title: "Your Feelings Come First, Always",
    sealedTeaser: "Tap to unlock Promise #1 💌",
    body: "Even though we met just 2 days ago online, your heart is never 'small' to me. I promise to pause, listen gently, and never let a misunderstanding sit heavy on you.",
    emoji: "🫶",
  },
  {
    id: "favorite-notification",
    number: 2,
    title: "My Favorite Notification, Protected",
    sealedTeaser: "Tap to unlock Promise #2 🍫",
    body: "In 48 hours, every little ping from you became the brightest part of my day. I promise to bring you warmth, patience, and softness — never carelessness.",
    emoji: "✨",
  },
  {
    id: "earn-sweet-names",
    number: 3,
    title: "Earn Back Every Sweet Name",
    sealedTeaser: "Tap to unlock Promise #3 🌹",
    body: "Losing the right to call you 'Jan', 'Sona Pakhi', 'Baby', or 'Babe' genuinely hurts. I promise to earn every smile behind those names, starting tonight.",
    emoji: "🌹",
  },
];

export default function ApologyStep({
  onTrack,
  onCelebrate,
  onComplete,
}: ApologyStepProps) {
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);

  const unlockedCount = unlockedIds.length;
  const allUnlocked = unlockedCount === PROMISE_CARDS.length;

  const handlePromiseTap = (card: PromiseCardData) => {
    const alreadyUnlocked = unlockedIds.includes(card.id);
    if (alreadyUnlocked) {
      onCelebrate({ haptic: "tap" });
      return;
    }

    const nextUnlocked = [...unlockedIds, card.id];
    setUnlockedIds(nextUnlocked);

    onCelebrate({ haptic: "unlock", shower: "burst", theme: "chocolates" });
    onTrack({
      type: "promise_card_tapped",
      stage: "apology",
      label: `Unlocked promise #${card.number}: ${card.title}`,
      value: card.id,
      metadata: {
        promiseNumber: card.number,
        unlockedCount: nextUnlocked.length,
        totalPromises: PROMISE_CARDS.length,
      },
    });
  };

  const handleContinue = () => {
    if (!allUnlocked) return;

    onTrack({
      type: "apology_continue",
      stage: "apology",
      label: "Read apology & 3 promises, continuing to final plea",
      value: "continue",
      metadata: { unlockedCount },
    });
    onCelebrate({ haptic: "heartbeat", shower: "burst", theme: "all" });
    onComplete();
  };

  return (
    <section className="relative w-full overflow-x-hidden">
      <style>{`
        @keyframes apologyCardFlip {
          0% { opacity: 0.4; transform: scale(0.96) rotateX(10deg); }
          100% { opacity: 1; transform: scale(1) rotateX(0deg); }
        }
        .apology-card-open {
          animation: apologyCardFlip 0.42s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
      `}</style>

      <div className="relative overflow-hidden rounded-3xl border border-rose-300/20 bg-gradient-to-b from-[#290b19]/95 via-[#180610]/95 to-[#10040a]/95 p-5 shadow-[0_20px_60px_rgba(225,29,72,0.2)] backdrop-blur-xl sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 -top-16 h-44 w-44 rounded-full bg-rose-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-12 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl"
        />

        {/* Header */}
        <div className="relative z-10 text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-rose-300/25 bg-rose-500/15 px-3.5 py-1.5 text-xs font-medium text-rose-100">
            <MessageCircleHeart className="h-3.5 w-3.5 text-rose-300" />
            <span>From My Heart to {HER_FULL_NAME}</span>
          </div>

          <h1 className="mt-3 text-xl font-semibold leading-snug text-rose-50 sm:text-2xl">
            I&apos;m really sorry,{" "}
            <span className="bg-gradient-to-r from-rose-300 via-pink-200 to-amber-200 bg-clip-text text-transparent">
              {HER_SHORT_NAME}
            </span>{" "}
            🥺
          </h1>
        </div>

        {/* Sincere Letter Card */}
        <article className="relative z-10 mt-5 space-y-3.5 rounded-2xl border border-rose-200/15 bg-black/30 p-4 text-sm leading-relaxed text-rose-100/90 sm:p-5 sm:text-[15px]">
          <p>
            I know we only met{" "}
            <span className="font-semibold text-rose-200">
              2 days ago online
            </span>
            , and maybe it sounds crazy how fast someone can matter this much.
            Yet somehow, in just two days, you became my favorite notification
            and thoughts of you quietly fill my whole day.
          </p>
          <p>
            I hate that a misunderstanding between us put even a tiny shadow on
            your smile. You deserve softness, patience, and zero hurt —
            especially from me.
          </p>
          <p className="text-rose-200/95">
            And honestly,{" "}
            <span className="font-semibold text-white">
              {HER_SHORT_NAME}
            </span>
            ... it genuinely aches imagining losing the right to call you{" "}
            <span className="font-semibold text-rose-300">&ldquo;Jan&rdquo;</span>
            — along with{" "}
            <span className="font-medium text-pink-200">
              &ldquo;Sona Pakhi&rdquo;
            </span>
            , <span className="font-medium text-pink-200">&ldquo;Baby&rdquo;</span>
            , and{" "}
            <span className="font-medium text-pink-200">&ldquo;Babe&rdquo;</span>
            . Those names already feel like home when I say them to you.
          </p>
        </article>

        {/* Pet-Name License Status Panel */}
        <div className="relative z-10 mt-4 rounded-2xl border border-amber-300/20 bg-gradient-to-br from-rose-950/60 via-black/40 to-amber-950/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-200">
              <KeyRound className="h-3.5 w-3.5" />
              <span>Pet-Name License Status</span>
            </div>
            <span className="rounded-full border border-amber-300/30 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-100">
              {allUnlocked
                ? "Promises Read · Needs Your Smile 💌"
                : `${unlockedCount}/3 Promises Checked`}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PET_NAMES.map((pet) => {
              const isJan = pet.id === "Jan";
              return (
                <div
                  key={pet.id}
                  className={[
                    "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5",
                    isJan
                      ? "border-rose-400/40 bg-rose-500/15"
                      : "border-rose-200/15 bg-white/[0.04]",
                  ].join(" ")}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">
                      {pet.label}
                    </p>
                    <p className="truncate text-[11px] text-rose-200/75">
                      {pet.meaning}
                    </p>
                  </div>
                  <span
                    className={[
                      "shrink-0 rounded-full px-2 py-1 text-[11px] font-medium",
                      isJan
                        ? "border border-amber-300/35 bg-amber-500/20 text-amber-100"
                        : "border border-rose-300/20 bg-black/35 text-rose-200/85",
                    ].join(" ")}
                  >
                    {isJan ? "Threatened / Waiting on Smile 🔒" : "On Pause 🔒"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive 3 Promise Cards */}
        <div className="relative z-10 mt-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-100 sm:text-base">
              <ShieldCheck className="h-4 w-4 text-rose-300" />
              <span>Tap all 3 Promises to unlock</span>
            </h2>
            <span
              className={[
                "rounded-full px-2.5 py-1 text-xs font-semibold transition-colors",
                allUnlocked
                  ? "bg-emerald-500/20 text-emerald-200"
                  : "bg-rose-500/20 text-rose-200",
              ].join(" ")}
            >
              {unlockedCount}/3
            </span>
          </div>

          <div className="space-y-3">
            {PROMISE_CARDS.map((card) => {
              const isUnlocked = unlockedIds.includes(card.id);

              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handlePromiseTap(card)}
                  aria-pressed={isUnlocked}
                  className={[
                    "w-full rounded-2xl border p-4 text-left transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300",
                    isUnlocked
                      ? "apology-card-open border-rose-300/45 bg-gradient-to-br from-rose-500/20 via-pink-500/10 to-amber-500/10 shadow-[0_8px_24px_rgba(244,63,94,0.18)]"
                      : "min-h-[72px] border-rose-200/20 bg-white/[0.06] hover:border-rose-300/45 hover:bg-rose-500/15 active:scale-[0.99]",
                  ].join(" ")}
                >
                  {!isUnlocked ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-300/25 bg-rose-500/15 text-lg">
                          {card.emoji}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-rose-50">
                            Promise #{card.number}
                          </p>
                          <p className="text-xs text-rose-200/80">
                            {card.sealedTeaser}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-rose-300/25 bg-black/30 px-2.5 py-1 text-xs font-medium text-rose-200">
                        <Lock className="h-3 w-3" />
                        Flip
                      </span>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                          <span>{card.emoji}</span>
                          <span>{card.title}</span>
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
                          <Check className="h-3 w-3" />
                          Unlocked
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-rose-100/90 sm:text-sm">
                        {card.body}
                      </p>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Continue CTA */}
        <div className="relative z-10 mt-6">
          <button
            type="button"
            disabled={!allUnlocked}
            onClick={handleContinue}
            className={[
              "flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-semibold transition-all duration-300 sm:text-base",
              allUnlocked
                ? "bg-gradient-to-r from-rose-500 via-pink-500 to-rose-500 text-white shadow-[0_12px_30px_rgba(244,63,94,0.45)] hover:brightness-110 active:scale-[0.98]"
                : "cursor-not-allowed border border-rose-200/15 bg-white/[0.05] text-rose-200/55",
            ].join(" ")}
          >
            {allUnlocked ? (
              <>
                <Unlock className="h-4 w-4 shrink-0" />
                <span>Okay... let&apos;s hear your final plea 🥺</span>
                <Heart className="h-4 w-4 shrink-0 fill-white" />
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>
                  Unlock all 3 promises first ({unlockedCount}/3)
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
