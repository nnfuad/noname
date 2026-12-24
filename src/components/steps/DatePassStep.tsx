"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Crown,
  Heart,
  Pencil,
  Send,
  Sparkles,
} from "lucide-react";
import {
  DATE_CHANNEL_OPTIONS,
  DATE_DURATION_OPTIONS,
  DATE_MOOD_OPTIONS,
  DATE_PLACE_OPTIONS,
  DATE_WEATHER_OPTIONS,
  HER_FULL_NAME,
  ROLEPLAY_ACTIVITY_OPTIONS,
} from "@/lib/constants";
import type {
  CelebrateFn,
  CelebrateOptions,
  DatePlan,
  TrackFn,
} from "@/types/experience";

export interface DatePassStepProps {
  datePlan: DatePlan;
  forgivenStats: { noDodgeCount: number };
  extraLoveCount: number;
  onSendExtraLove: (kind: "rose" | "chocolate" | "kiss") => void;
  onEditPlan: () => void;
  onTrack: TrackFn;
  onCelebrate: CelebrateFn;
}

type LoveKind = "rose" | "chocolate" | "kiss";

interface LoveActionConfig {
  kind: LoveKind;
  label: string;
  emoji: string;
  echoText: string;
  buttonGradient: string;
  celebration: CelebrateOptions;
}

const LOVE_ACTIONS: LoveActionConfig[] = [
  {
    kind: "rose",
    label: "Send a Red Rose 🌹",
    emoji: "🌹",
    echoText: "A fresh Red Rose just landed in his hands 🌹",
    buttonGradient:
      "border-rose-300/40 bg-gradient-to-r from-rose-500/25 via-pink-500/20 to-rose-600/20 hover:from-rose-500/35 hover:to-rose-600/30",
    celebration: { haptic: "heartbeat", shower: "burst", theme: "roses" },
  },
  {
    kind: "chocolate",
    label: "Send Chocolates 🍫",
    emoji: "🍫",
    echoText: "Sweet melted chocolates delivered with love 🍫",
    buttonGradient:
      "border-amber-300/35 bg-gradient-to-r from-amber-500/20 via-orange-900/30 to-rose-500/15 hover:from-amber-500/30 hover:to-rose-500/25",
    celebration: { haptic: "heartbeat", shower: "burst", theme: "chocolates" },
  },
  {
    kind: "kiss",
    label: "Send a Kiss / Hug 💋",
    emoji: "💋",
    echoText: "Warmest hug & kiss felt right through the screen 💋",
    buttonGradient:
      "border-pink-300/45 bg-gradient-to-r from-pink-500/30 via-rose-500/25 to-fuchsia-500/20 hover:from-pink-500/40 hover:to-fuchsia-500/30",
    celebration: { haptic: "celebrate", shower: "burst", theme: "love" },
  },
];

const BARCODE_BAR_WIDTHS = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1];

function findById<T extends { id: string }>(items: readonly T[], id: string): T {
  return items.find((item) => item.id === id) ?? items[0];
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below handles insecure contexts or mobile permission quirks
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function DatePassStep({
  datePlan,
  forgivenStats,
  extraLoveCount,
  onSendExtraLove,
  onEditPlan,
  onTrack,
  onCelebrate,
}: DatePassStepProps) {
  const [loveEcho, setLoveEcho] = useState<string | null>(null);
  const [pulseBurst, setPulseBurst] = useState<boolean>(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");

  const echoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (echoTimerRef.current) clearTimeout(echoTimerRef.current);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const channel = findById(DATE_CHANNEL_OPTIONS, datePlan.channel);
  const duration = findById(DATE_DURATION_OPTIONS, datePlan.duration);
  const mood = findById(DATE_MOOD_OPTIONS, datePlan.mood);
  const weather = findById(DATE_WEATHER_OPTIONS, datePlan.weather);
  const place = findById(DATE_PLACE_OPTIONS, datePlan.place);
  const activity = findById(ROLEPLAY_ACTIVITY_OPTIONS, datePlan.activity);

  const customPlaceNote = datePlan.customPlaceNote?.trim();
  const rojaNote = datePlan.rojaNote?.trim();

  const handleLoveTap = (action: LoveActionConfig) => {
    onSendExtraLove(action.kind);
    onCelebrate(action.celebration);
    onTrack({
      type: "extra_love_sent",
      stage: "date-pass",
      label: action.label,
      value: action.kind,
      metadata: {
        kind: action.kind,
        nextTotal: extraLoveCount + 1,
      },
      datePlanSnapshot: datePlan,
    });

    setLoveEcho(action.echoText);
    setPulseBurst(true);

    if (echoTimerRef.current) clearTimeout(echoTimerRef.current);
    echoTimerRef.current = setTimeout(() => setLoveEcho(null), 2600);

    if (pulseTimerRef.current) clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = setTimeout(() => setPulseBurst(false), 380);
  };

  const buildShareSummary = (): string => {
    const lines = [
      `🌹 VIP ONLINE ROLEPLAY DATE PASS — ${HER_FULL_NAME}`,
      `• Meeting via: ${channel.emoji} ${channel.title}`,
      `• When: ${datePlan.dayLabel} at ${datePlan.timeLabel} (${duration.label})`,
      `• Mood: ${mood.emoji} ${mood.title}`,
      `• Weather: ${weather.emoji} ${weather.title}`,
      `• Place: ${place.emoji} ${place.title}${customPlaceNote ? ` (${customPlaceNote})` : ""}`,
      `• Activity: ${activity.emoji} ${activity.title}`,
      `• Calling you: ${datePlan.petName}`,
    ];
    if (rojaNote) {
      lines.push(`• Secret Note: "${rojaNote}"`);
    }
    lines.push(`• Extra Love Taps Sent: ${extraLoveCount} 💗`);
    return lines.join("\n");
  };

  const handleCopySummary = async () => {
    const summaryText = buildShareSummary();
    const ok = await copyTextWithFallback(summaryText);

    setCopyStatus(ok ? "copied" : "failed");
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopyStatus("idle"), 2600);

    onCelebrate({
      haptic: ok ? "tap" : "wrong",
      shower: ok ? "gentle" : undefined,
      theme: "all",
    });

    onTrack({
      type: "date_option_selected",
      stage: "date-pass",
      label: ok ? "Copied Date Pass Summary" : "Copy Date Summary Attempted",
      value: ok ? "copied" : "failed",
      metadata: {
        action: "copy_date_summary",
        success: ok,
      },
      datePlanSnapshot: datePlan,
    });
  };

  const handleEditPlan = () => {
    onCelebrate({
      haptic: "tap",
      shower: "gentle",
      theme: "roses",
    });
    onTrack({
      type: "date_option_selected",
      stage: "date-pass",
      label: "Edit My Date Choices Tapped",
      value: "edit-plan",
      metadata: {
        action: "edit_plan",
      },
      datePlanSnapshot: datePlan,
    });
    onEditPlan();
  };

  return (
    <section aria-label="Roleplay Date Boarding Pass" className="w-full max-w-md mx-auto text-rose-50 space-y-4">
      {/* Top Celebration Title */}
      <header className="text-center space-y-2 px-1">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-gradient-to-r from-rose-500/20 to-amber-500/15 px-3.5 py-1 text-[11px] font-semibold tracking-wider text-amber-200">
          <Crown className="h-3.5 w-3.5 text-amber-300 shrink-0" />
          <span>FIRST CLASS • VIP DATE PASS</span>
        </div>

        <h1 className="font-serif text-2xl sm:text-[28px] font-semibold leading-tight text-white">
          Sealed for {HER_FULL_NAME} 🌹
        </h1>

        <p className="text-xs sm:text-sm text-rose-100/75 leading-relaxed">
          Your dream roleplay world is officially locked in,{" "}
          <span className="font-semibold text-rose-200">{datePlan.petName}</span>.
        </p>
      </header>

      {/* Verification, Sync & Playful Badges */}
      <div className="flex flex-wrap items-center justify-center gap-2 px-1">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-medium text-emerald-100">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          <span>Sync Status: Sent straight to me 💌</span>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/30 bg-rose-500/15 px-3 py-1.5 text-[11px] font-medium text-rose-100 text-center">
          <span>
            Red Rose Verified 🌹 • Pet Name License: Restored ({datePlan.petName})
          </span>
        </div>

        {forgivenStats.noDodgeCount > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-500/15 px-3 py-1.5 text-[11px] font-medium text-amber-100">
            <span>
              Tried resisting {forgivenStats.noDodgeCount}x before smiling 🤭
            </span>
          </div>
        )}
      </div>

      {/* Main Luxury Boarding / Roleplay Date Pass Ticket */}
      <article className="relative overflow-hidden rounded-3xl border border-rose-300/25 bg-gradient-to-b from-[#250917]/82 via-[#15060e]/85 to-[#0e0309]/88 backdrop-blur-xl shadow-[0_24px_80px_-14px_rgba(225,29,72,0.45)]">
        <div className="h-1 w-full bg-gradient-to-r from-rose-500 via-amber-300 to-pink-500" />

        {/* Ticket Top Strip */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.18em] text-rose-300/75">
                Passenger
              </div>
              <div className="text-sm sm:text-base font-serif font-semibold text-white truncate">
                {HER_FULL_NAME}
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="text-[10px] uppercase tracking-[0.18em] text-rose-300/75">
                Seat
              </div>
              <div className="text-xs sm:text-sm font-semibold text-amber-200">
                Right Beside Me ✨
              </div>
            </div>
          </div>

          {/* Live Animated Mini-Scene Preview */}
          <div
            className={`relative overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br ${weather.ambience} p-4 space-y-3`}
          >
            {/* Subtle animated ambience glow orbs */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-8 -right-8 h-28 w-28 rounded-full bg-rose-400/25 blur-2xl animate-pulse"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-8 -left-6 h-24 w-24 rounded-full bg-amber-300/20 blur-2xl animate-pulse"
            />

            <div className="relative flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 border border-white/15 px-2.5 py-1 text-[11px] font-medium text-rose-100">
                <Sparkles className="h-3 w-3 text-amber-300 animate-spin" style={{ animationDuration: "8s" }} />
                <span>Live Roleplay Scene</span>
              </span>
              <span className="text-lg leading-none select-none" aria-hidden="true">
                <span className="inline-block animate-bounce" style={{ animationDuration: "2.8s" }}>
                  {weather.emoji}
                </span>{" "}
                <span>{place.emoji}</span>
              </span>
            </div>

            <p className="relative text-xs sm:text-[13px] leading-relaxed text-rose-50/95">
              Under{" "}
              <span className="font-semibold text-amber-200">{weather.title}</span>, we meet
              via{" "}
              <span className="font-semibold text-white">
                {channel.emoji} {channel.title}
              </span>{" "}
              <span className="font-semibold text-rose-200">
                {datePlan.dayLabel} at {datePlan.timeLabel}
              </span>{" "}
              for <span className="font-semibold text-white">{duration.label}</span> at{" "}
              <span className="font-semibold text-amber-200">{place.title}</span>
              {customPlaceNote ? (
                <span>
                  {" "}
                  — <span className="italic text-rose-100">&ldquo;{customPlaceNote}&rdquo;</span>
                </span>
              ) : null}
              . The mood is{" "}
              <span className="font-semibold text-rose-200">
                {mood.emoji} {mood.title}
              </span>{" "}
              while we share{" "}
              <span className="font-semibold text-white">
                {activity.emoji} {activity.title}
              </span>
              , and I get to call you{" "}
              <span className="font-semibold text-amber-200">{datePlan.petName}</span> all night.
            </p>

            {rojaNote && (
              <div className="relative rounded-xl border border-rose-200/20 bg-black/35 px-3 py-2 text-xs text-rose-100">
                <div className="text-[10px] uppercase tracking-wider text-rose-300/80 mb-0.5">
                  Roja&apos;s Secret Note 💌
                </div>
                <p className="italic break-words">&ldquo;{rojaNote}&rdquo;</p>
              </div>
            )}
          </div>
        </div>

        {/* Perforated Ticket Divider */}
        <div className="relative flex items-center py-1" aria-hidden="true">
          <div className="h-5 w-2.5 rounded-r-full bg-slate-950/90 border-y border-r border-rose-200/20" />
          <div className="flex-1 border-t border-dashed border-rose-200/25 mx-1.5" />
          <div className="h-5 w-2.5 rounded-l-full bg-slate-950/90 border-y border-l border-rose-200/20" />
        </div>

        {/* Structured Pass Details Grid */}
        <div className="p-4 sm:p-5 space-y-4">
          <dl className="grid grid-cols-2 gap-3 text-left">
            <div className="min-w-0 rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-rose-200/65">
                How We Meet
              </dt>
              <dd className="mt-0.5 text-xs font-semibold text-white break-words">
                {channel.emoji} {channel.title}
              </dd>
            </div>

            <div className="min-w-0 rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-rose-200/65">
                When
              </dt>
              <dd className="mt-0.5 text-xs font-semibold text-white break-words">
                {datePlan.dayLabel} • {datePlan.timeLabel}
              </dd>
            </div>

            <div className="min-w-0 rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-rose-200/65">
                Duration
              </dt>
              <dd className="mt-0.5 text-xs font-semibold text-white break-words">
                {duration.label}
              </dd>
            </div>

            <div className="min-w-0 rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-rose-200/65">
                Mood
              </dt>
              <dd className="mt-0.5 text-xs font-semibold text-white break-words">
                {mood.emoji} {mood.title}
              </dd>
            </div>

            <div className="min-w-0 rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-rose-200/65">
                Weather
              </dt>
              <dd className="mt-0.5 text-xs font-semibold text-white break-words">
                {weather.emoji} {weather.title}
              </dd>
            </div>

            <div className="min-w-0 rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-rose-200/65">
                Pet Name
              </dt>
              <dd className="mt-0.5 text-xs font-semibold text-amber-200 break-words">
                💗 {datePlan.petName}
              </dd>
            </div>

            <div className="col-span-2 min-w-0 rounded-xl bg-white/[0.04] border border-white/10 p-2.5">
              <dt className="text-[10px] uppercase tracking-wider text-rose-200/65">
                Place &amp; Activity
              </dt>
              <dd className="mt-0.5 text-xs font-semibold text-white break-words">
                {place.emoji} {place.title} • {activity.emoji} {activity.title}
              </dd>
            </div>
          </dl>

          {/* Decorative Ticket Barcode Footer */}
          <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
            <div className="flex items-end gap-[2px] h-6 opacity-70" aria-hidden="true">
              {BARCODE_BAR_WIDTHS.map((barWidth, idx) => (
                <span
                  key={idx}
                  className="bg-rose-200/80 rounded-t-[1px]"
                  style={{
                    width: `${barWidth * 2}px`,
                    height: `${idx % 3 === 0 ? 22 : idx % 2 === 0 ? 16 : 12}px`,
                  }}
                />
              ))}
            </div>
            <div className="text-right text-[10px] font-mono tracking-widest text-rose-200/70">
              ROJA-ROSE-VIP-01
            </div>
          </div>
        </div>
      </article>

      {/* Interactive Live Love Buttons Card */}
      <div className="rounded-3xl border border-rose-300/20 bg-gradient-to-b from-[#250917]/80 via-[#15060e]/82 to-[#0e0309]/85 backdrop-blur-xl p-4 sm:p-5 space-y-3.5 shadow-[0_16px_50px_-14px_rgba(244,63,94,0.3)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-base sm:text-lg font-semibold text-white">
              Tap anytime — I feel every tap!
            </h2>
            <p className="text-[11px] text-rose-100/70">
              Send extra roses, chocolates &amp; kisses straight to my phone.
            </p>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-full border border-rose-300/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-100 transition-transform duration-300 ${
              pulseBurst ? "scale-110 bg-rose-500/35" : "scale-100"
            }`}
          >
            <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-300" />
            <span>{extraLoveCount} sent</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {LOVE_ACTIONS.map((action) => (
            <button
              key={action.kind}
              type="button"
              onClick={() => handleLoveTap(action)}
              className={`min-h-[48px] w-full rounded-2xl border px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all active:scale-[0.97] flex items-center justify-between gap-3 ${action.buttonGradient}`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Heart className="h-4 w-4 text-rose-200/85 shrink-0" aria-hidden="true" />
                <span className="truncate">{action.label}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium text-rose-100 shrink-0">
                <Send className="h-3 w-3" />
                <span>+1</span>
              </span>
            </button>
          ))}
        </div>

        {loveEcho && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-xl border border-rose-300/30 bg-rose-500/15 px-3 py-2 text-center text-xs font-medium text-rose-100 animate-pulse"
          >
            {loveEcho}
          </div>
        )}
      </div>

      {/* Bottom Utility Actions: Copy Summary + Edit Plan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleCopySummary}
          className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-rose-300/30 bg-rose-500/15 px-4 py-2.5 text-xs sm:text-sm font-semibold text-rose-100 hover:bg-rose-500/25 active:scale-[0.98] transition-all"
        >
          {copyStatus === "copied" ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
              <span>Copied Date Summary 💌</span>
            </>
          ) : copyStatus === "failed" ? (
            <>
              <Copy className="h-4 w-4 text-amber-300 shrink-0" />
              <span>Tap &amp; Hold to Screenshot</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 shrink-0" />
              <span>Copy Date Summary</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleEditPlan}
          className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs sm:text-sm font-medium text-rose-100/90 hover:bg-white/[0.1] active:scale-[0.98] transition-all"
        >
          <Pencil className="h-4 w-4 shrink-0" />
          <span>Edit My Date Choices</span>
        </button>
      </div>
    </section>
  );
}
export default DatePassStep;
