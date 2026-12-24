"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  CloudRain,
  Crown,
  Heart,
  MapPin,
  MessageCircle,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  DATE_CHANNEL_OPTIONS,
  DATE_DAY_OPTIONS,
  DATE_DURATION_OPTIONS,
  DATE_MOOD_OPTIONS,
  DATE_PLACE_OPTIONS,
  DATE_TIME_OPTIONS,
  DATE_WEATHER_OPTIONS,
  HER_FULL_NAME,
  PET_NAME_ROLEPLAY_OPTIONS,
  ROLEPLAY_ACTIVITY_OPTIONS,
} from "@/lib/constants";
import type {
  CelebrateFn,
  CelebrateOptions,
  DatePlan,
  TrackFn,
} from "@/types/experience";

export interface DatePlannerStepProps {
  initialPlan: DatePlan;
  onUpdatePlan: (plan: DatePlan) => void;
  onTrack: TrackFn;
  onCelebrate: CelebrateFn;
  onFinalize: (plan: DatePlan) => void;
}

interface PlannerSubstepMeta {
  id: number;
  shortLabel: string;
  title: string;
  subtitle: string;
}

const PLANNER_STEPS: PlannerSubstepMeta[] = [
  {
    id: 1,
    shortLabel: "Meet",
    title: "How We Meet (Your Call!)",
    subtitle: "Pick whichever feels warmest, safest, and closest to you tonight.",
  },
  {
    id: 2,
    shortLabel: "When",
    title: "When & How Long",
    subtitle: "Choose the day, exact time, and how long I get to keep you smiling.",
  },
  {
    id: 3,
    shortLabel: "Mood",
    title: "Set Our Mood",
    subtitle: "You hold the remote to our whole atmosphere tonight, Roja.",
  },
  {
    id: 4,
    shortLabel: "Sky",
    title: "Roleplay Weather",
    subtitle: "Tap any sky and watch the backdrop behind this card transform live!",
  },
  {
    id: 5,
    shortLabel: "Place",
    title: "Our Roleplay Place",
    subtitle: "Pick our secret setting — or dream up your own custom world.",
  },
  {
    id: 6,
    shortLabel: "Finale",
    title: "Pet Name, Activity & Note",
    subtitle: "Last sweet touches before sealing your official Date Pass.",
  },
];

function formatTimeTo12Hour(hhmm: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return hhmm;
  const rawHours = Number(match[1]);
  const minutes = match[2];
  if (Number.isNaN(rawHours) || rawHours < 0 || rawHours > 23) return hhmm;
  const period = rawHours >= 12 ? "PM" : "AM";
  const hours12 = rawHours % 12 === 0 ? 12 : rawHours % 12;
  return `${hours12}:${minutes} ${period}`;
}

function parse12HourTo24Hour(timeLabel: string): string {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(timeLabel.trim());
  if (!match) return "22:30";
  let hours = Number(match[1]);
  const minutes = match[2];
  const period = match[3].toUpperCase();
  if (period === "AM") {
    if (hours === 12) hours = 0;
  } else if (hours !== 12) {
    hours += 12;
  }
  return `${String(hours).padStart(2, "0")}:${minutes}`;
}

function findOptionById<T extends { id: string }>(options: readonly T[], id: string): T {
  return options.find((opt) => opt.id === id) ?? options[0];
}

interface OptionSelectCardProps {
  emoji: string;
  title: string;
  subtitle: string;
  selected: boolean;
  onSelect: () => void;
  iconBgClass?: string;
  selectedNote?: string;
}

function OptionSelectCard({
  emoji,
  title,
  subtitle,
  selected,
  onSelect,
  iconBgClass = "bg-white/10",
  selectedNote,
}: OptionSelectCardProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`min-h-[60px] w-full text-left rounded-2xl border p-3.5 transition-all active:scale-[0.98] flex items-start gap-3 ${
        selected
          ? "border-rose-300/80 bg-gradient-to-r from-rose-500/25 via-pink-500/15 to-transparent shadow-[0_0_24px_-6px_rgba(244,63,94,0.55)]"
          : "border-white/10 bg-white/[0.04] hover:border-rose-200/30 hover:bg-white/[0.07]"
      }`}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-xl ${iconBgClass}`}
        aria-hidden="true"
      >
        {emoji}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-white">{title}</div>
        <div className="text-xs text-rose-100/70 leading-snug mt-0.5">{subtitle}</div>
        {selected && selectedNote && (
          <p className="mt-2 rounded-lg bg-white/[0.06] px-2.5 py-1.5 text-[11px] italic text-rose-200/90">
            &ldquo;{selectedNote}&rdquo;
          </p>
        )}
      </div>
      <span
        className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors ${
          selected
            ? "border-rose-300 bg-rose-500 text-white"
            : "border-white/20 bg-transparent text-transparent"
        }`}
      >
        <Check className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}

export function DatePlannerStep({
  initialPlan,
  onUpdatePlan,
  onTrack,
  onCelebrate,
  onFinalize,
}: DatePlannerStepProps) {
  const [plan, setPlan] = useState<DatePlan>(initialPlan);
  const [step, setStep] = useState<number>(1);
  const [savedNoticeField, setSavedNoticeField] = useState<"customPlaceNote" | "rojaNote" | null>(
    null
  );

  const cardTopRef = useRef<HTMLDivElement | null>(null);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTrackedNotesRef = useRef<{ customPlaceNote: string; rojaNote: string }>({
    customPlaceNote: (initialPlan.customPlaceNote ?? "").trim(),
    rojaNote: (initialPlan.rojaNote ?? "").trim(),
  });

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) {
        clearTimeout(savedTimerRef.current);
      }
    };
  }, []);

  const currentStepMeta = PLANNER_STEPS[step - 1] ?? PLANNER_STEPS[0];
  const selectedChannel = findOptionById(DATE_CHANNEL_OPTIONS, plan.channel);
  const selectedDuration = findOptionById(DATE_DURATION_OPTIONS, plan.duration);
  const selectedMood = findOptionById(DATE_MOOD_OPTIONS, plan.mood);
  const selectedWeather = findOptionById(DATE_WEATHER_OPTIONS, plan.weather);
  const selectedPlace = findOptionById(DATE_PLACE_OPTIONS, plan.place);
  const selectedActivity = findOptionById(ROLEPLAY_ACTIVITY_OPTIONS, plan.activity);

  const applyOptionSelection = <K extends keyof DatePlan>(
    field: K,
    value: DatePlan[K],
    options: {
      label: string;
      trackValue: string;
      category: string;
      extraMetadata?: Record<string, string | number | boolean>;
      celebration?: CelebrateOptions;
    }
  ) => {
    const nextPlan: DatePlan = {
      ...plan,
      [field]: value,
    };
    setPlan(nextPlan);
    onUpdatePlan(nextPlan);
    onCelebrate(
      options.celebration ?? {
        haptic: "tap",
        shower: "gentle",
        theme: "all",
      }
    );
    onTrack({
      type: "date_option_selected",
      stage: "date-planner",
      label: options.label,
      value: options.trackValue,
      metadata: {
        category: options.category,
        ...options.extraMetadata,
      },
      datePlanSnapshot: nextPlan,
    });
  };

  const handleNoteChange = (field: "customPlaceNote" | "rojaNote", value: string) => {
    const nextPlan: DatePlan = {
      ...plan,
      [field]: value,
    };
    setPlan(nextPlan);
    onUpdatePlan(nextPlan);
  };

  const commitNoteTracking = (
    field: "customPlaceNote" | "rojaNote",
    planSnapshot: DatePlan,
    explicitSave = false
  ) => {
    const trimmed = (planSnapshot[field] ?? "").trim();
    const hasChanged = trimmed !== lastTrackedNotesRef.current[field];

    if (!hasChanged && !explicitSave) {
      return;
    }

    lastTrackedNotesRef.current[field] = trimmed;

    onTrack({
      type: "custom_note_updated",
      stage: "date-planner",
      label: field === "customPlaceNote" ? "Custom Place Detail" : "Roja's Secret Note",
      value: trimmed || "(cleared)",
      metadata: {
        field,
        place: planSnapshot.place,
        length: trimmed.length,
      },
      datePlanSnapshot: planSnapshot,
    });

    if (explicitSave) {
      onCelebrate({
        haptic: "tap",
        shower: "gentle",
        theme: "roses",
      });
      setSavedNoticeField(field);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => {
        setSavedNoticeField(null);
      }, 2000);
    }
  };

  const goToStep = (targetStep: number, source: "next" | "back" | "dot") => {
    const clamped = Math.max(1, Math.min(PLANNER_STEPS.length, targetStep));
    if (clamped === step) return;

    if (step === 5) commitNoteTracking("customPlaceNote", plan, false);
    if (step === 6) commitNoteTracking("rojaNote", plan, false);

    setStep(clamped);
    onCelebrate({
      haptic: source === "next" ? "unlock" : "tap",
      shower: source === "next" ? "burst" : "gentle",
      theme: "all",
    });

    cardTopRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const handleTimeInputChange = (rawTime: string) => {
    if (!rawTime) return;
    const formatted = formatTimeTo12Hour(rawTime);
    applyOptionSelection("timeLabel", formatted, {
      label: `Custom Time (${formatted})`,
      trackValue: formatted,
      category: "time",
      extraMetadata: { customTime: true, raw24h: rawTime },
      celebration: { haptic: "tap", shower: "gentle", theme: "all" },
    });
  };

  const handleFinalize = () => {
    commitNoteTracking("customPlaceNote", plan, false);
    commitNoteTracking("rojaNote", plan, false);

    onCelebrate({
      haptic: "celebrate",
      shower: "grand",
      theme: "all",
    });

    onTrack({
      type: "date_plan_finalized",
      stage: "date-planner",
      label: "Online Roleplay Date Locked In",
      value: `${plan.dayLabel} at ${plan.timeLabel}`,
      metadata: {
        channel: plan.channel,
        dayLabel: plan.dayLabel,
        timeLabel: plan.timeLabel,
        duration: plan.duration,
        mood: plan.mood,
        weather: plan.weather,
        place: plan.place,
        petName: plan.petName,
        activity: plan.activity,
        hasCustomPlaceNote: Boolean(plan.customPlaceNote?.trim()),
        hasRojaNote: Boolean(plan.rojaNote?.trim()),
      },
      datePlanSnapshot: plan,
    });

    onFinalize(plan);
  };

  const progressPercent = Math.round((step / PLANNER_STEPS.length) * 100);
  const timeInputValue = parse12HourTo24Hour(plan.timeLabel);
  const isCustomTimeSelected = !DATE_TIME_OPTIONS.includes(plan.timeLabel);

  return (
    <section
      ref={cardTopRef}
      aria-label="Roleplay Date Planner"
      className="w-full max-w-md mx-auto text-rose-50"
    >
      <div className="relative overflow-hidden rounded-3xl border border-rose-300/20 bg-gradient-to-b from-[#250917]/80 via-[#15060e]/82 to-[#0e0309]/85 backdrop-blur-xl shadow-[0_24px_80px_-16px_rgba(225,29,72,0.38)]">
        <div className="h-px w-full bg-gradient-to-r from-transparent via-rose-300/70 to-transparent" />

        <div className="p-4 sm:p-6 space-y-5">
          {/* Congratulations Header */}
          <header className="space-y-2.5 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/25 bg-rose-500/15 px-3 py-1 text-[11px] font-medium tracking-wide text-rose-200">
              <Crown className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              <span>DIRECTOR&apos;S SEAT • {HER_FULL_NAME.toUpperCase()}</span>
            </div>

            <h1 className="font-serif text-2xl sm:text-[26px] font-semibold leading-tight text-white">
              She smiled! Now you&apos;re the director, Roja 🌹
            </h1>

            <p className="text-xs sm:text-sm text-rose-100/75 leading-relaxed">
              Design every piece of our first{" "}
              <span className="text-rose-200 font-medium">Online Roleplay Date</span>.
              Every choice triggers a little celebration &amp; reaches me live.
            </p>
          </header>

          {/* Live Date Summary Preview Strip */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] text-rose-200/80">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <span className="h-2 w-2 rounded-full bg-rose-400 animate-pulse" />
                Live Date Preview
              </span>
              <span className="text-rose-300/75">
                Step {step} of {PLANNER_STEPS.length}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-300/20 px-2.5 py-1 text-rose-100">
                <span>{selectedChannel.emoji}</span>
                <span className="truncate max-w-[130px]">{selectedChannel.title}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] border border-white/10 px-2.5 py-1 text-rose-100">
                <span>🗓️</span>
                <span>
                  {plan.dayLabel} • {plan.timeLabel}
                </span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] border border-white/10 px-2.5 py-1 text-rose-100">
                <span>{selectedWeather.emoji}</span>
                <span>{selectedWeather.title}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.06] border border-white/10 px-2.5 py-1 text-rose-100">
                <span>{selectedPlace.emoji}</span>
                <span className="truncate max-w-[140px]">{selectedPlace.title}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-300/25 px-2.5 py-1 text-amber-100">
                <span>💗</span>
                <span>{plan.petName}</span>
              </span>
            </div>
          </div>

          {/* 6-Step Progress Bar & Quick Step Dots */}
          <div className="space-y-2.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-pink-400 to-amber-300 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            <nav aria-label="Date planner steps" className="grid grid-cols-6 gap-1">
              {PLANNER_STEPS.map((item) => {
                const isActive = item.id === step;
                const isCompleted = item.id < step;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goToStep(item.id, "dot")}
                    aria-current={isActive ? "step" : undefined}
                    aria-label={`Step ${item.id}: ${item.title}`}
                    className={`min-h-[44px] flex flex-col items-center justify-center rounded-xl border px-1 py-1 text-center transition-all active:scale-95 ${
                      isActive
                        ? "border-rose-300/70 bg-gradient-to-b from-rose-500/35 to-rose-600/20 text-white shadow-[0_0_20px_-4px_rgba(244,63,94,0.6)]"
                        : isCompleted
                        ? "border-rose-300/30 bg-rose-500/10 text-rose-100 hover:bg-rose-500/20"
                        : "border-white/10 bg-white/[0.03] text-rose-200/60 hover:bg-white/[0.08]"
                    }`}
                  >
                    <span className="text-[11px] font-semibold leading-none">
                      {isCompleted ? "✓" : item.id}
                    </span>
                    <span className="mt-1 text-[10px] leading-none truncate w-full">
                      {item.shortLabel}
                    </span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Active Substep Header */}
          <div className="space-y-1 border-t border-white/10 pt-4">
            <h2 className="font-serif text-lg sm:text-xl font-semibold text-white">
              {currentStepMeta.id}. {currentStepMeta.title}
            </h2>
            <p className="text-xs sm:text-[13px] text-rose-100/75 leading-relaxed">
              {currentStepMeta.subtitle}
            </p>
          </div>

          {/* Substep Body */}
          <div className="space-y-4">
            {/* SUBSTEP 1: CHANNEL */}
            {step === 1 && (
              <div className="grid grid-cols-1 gap-2.5">
                {DATE_CHANNEL_OPTIONS.map((opt) => (
                  <OptionSelectCard
                    key={opt.id}
                    emoji={opt.emoji}
                    title={opt.title}
                    subtitle={opt.subtitle}
                    selected={plan.channel === opt.id}
                    onSelect={() =>
                      applyOptionSelection("channel", opt.id, {
                        label: opt.title,
                        trackValue: opt.id,
                        category: "channel",
                        celebration: { haptic: "tap", shower: "gentle", theme: "all" },
                      })
                    }
                  />
                ))}
              </div>
            )}

            {/* SUBSTEP 2: WHEN & HOW LONG */}
            {step === 2 && (
              <div className="space-y-5">
                {/* Day */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-rose-200">
                    <Calendar className="h-3.5 w-3.5 text-rose-300" />
                    <span>Which Day?</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {DATE_DAY_OPTIONS.map((day) => {
                      const isSelected = plan.dayLabel === day;
                      return (
                        <button
                          key={day}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            applyOptionSelection("dayLabel", day, {
                              label: day,
                              trackValue: day,
                              category: "day",
                            })
                          }
                          className={`min-h-[48px] rounded-xl border px-3 py-2 text-xs sm:text-[13px] font-medium transition-all active:scale-[0.98] ${
                            isSelected
                              ? "border-rose-300/80 bg-rose-500/25 text-white shadow-[0_0_18px_-4px_rgba(244,63,94,0.5)]"
                              : "border-white/10 bg-white/[0.04] text-rose-100/85 hover:bg-white/[0.08]"
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time Presets + Native Mobile Time Input */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-rose-200">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-rose-300" />
                      <span>Pick a Time</span>
                    </span>
                    <span className="text-[11px] text-rose-300 font-semibold">
                      Selected: {plan.timeLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {DATE_TIME_OPTIONS.map((timeOpt) => {
                      const isSelected = plan.timeLabel === timeOpt;
                      return (
                        <button
                          key={timeOpt}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            applyOptionSelection("timeLabel", timeOpt, {
                              label: timeOpt,
                              trackValue: timeOpt,
                              category: "time",
                              extraMetadata: { customTime: false },
                            })
                          }
                          className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs font-medium transition-all active:scale-95 ${
                            isSelected
                              ? "border-rose-300/80 bg-rose-500/25 text-white shadow-[0_0_16px_-4px_rgba(244,63,94,0.5)]"
                              : "border-white/10 bg-white/[0.04] text-rose-100/85 hover:bg-white/[0.08]"
                          }`}
                        >
                          {timeOpt}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className={`rounded-2xl border p-3 transition-colors ${
                      isCustomTimeSelected
                        ? "border-rose-300/60 bg-rose-500/15"
                        : "border-white/10 bg-white/[0.03]"
                    }`}
                  >
                    <label
                      htmlFor="custom-date-time"
                      className="block text-[11px] font-medium text-rose-200/85 mb-2"
                    >
                      Or pick your exact minute on the clock:
                    </label>
                    <div className="flex items-center gap-2.5">
                      <input
                        id="custom-date-time"
                        type="time"
                        value={timeInputValue}
                        onChange={(e) => handleTimeInputChange(e.target.value)}
                        className="min-h-[44px] flex-1 min-w-0 rounded-xl border border-white/15 bg-slate-900/80 px-3 text-sm text-white [color-scheme:dark] focus:border-rose-300 focus:outline-none"
                      />
                      <span className="shrink-0 rounded-xl bg-white/10 px-3 py-2.5 text-xs font-semibold text-rose-100">
                        {plan.timeLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Duration */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-rose-200">
                    <Heart className="h-3.5 w-3.5 text-rose-300" />
                    <span>How Long Should We Stay?</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {DATE_DURATION_OPTIONS.map((dur) => {
                      const isSelected = plan.duration === dur.id;
                      return (
                        <button
                          key={dur.id}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            applyOptionSelection("duration", dur.id, {
                              label: dur.label,
                              trackValue: dur.id,
                              category: "duration",
                            })
                          }
                          className={`min-h-[50px] w-full rounded-xl border px-3.5 py-2.5 text-left transition-all active:scale-[0.98] flex items-center justify-between gap-3 ${
                            isSelected
                              ? "border-rose-300/80 bg-rose-500/25 text-white shadow-[0_0_18px_-4px_rgba(244,63,94,0.45)]"
                              : "border-white/10 bg-white/[0.04] text-rose-100/85 hover:bg-white/[0.08]"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-semibold text-white">
                              {dur.label}
                            </div>
                            <div className="text-[11px] text-rose-100/65">{dur.detail}</div>
                          </div>
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${
                              isSelected
                                ? "border-rose-300 bg-rose-500 text-white"
                                : "border-white/20 text-transparent"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SUBSTEP 3: MOOD */}
            {step === 3 && (
              <div className="grid grid-cols-1 gap-2.5">
                {DATE_MOOD_OPTIONS.map((mood) => (
                  <OptionSelectCard
                    key={mood.id}
                    emoji={mood.emoji}
                    title={mood.title}
                    subtitle={mood.subtitle}
                    selected={plan.mood === mood.id}
                    onSelect={() =>
                      applyOptionSelection("mood", mood.id, {
                        label: mood.title,
                        trackValue: mood.id,
                        category: "mood",
                        celebration: { haptic: "unlock", shower: "burst", theme: "love" },
                      })
                    }
                  />
                ))}
              </div>
            )}

            {/* SUBSTEP 4: WEATHER (LIVE BACKDROP SYNC) */}
            {step === 4 && (
              <div className="space-y-3">
                <div
                  className={`rounded-2xl border border-white/15 bg-gradient-to-br ${selectedWeather.ambience} p-3.5 transition-all duration-500`}
                >
                  <div className="flex items-center gap-2 text-xs font-medium text-rose-100">
                    <CloudRain className="h-4 w-4 text-rose-300 shrink-0" />
                    <span>
                      Live Sky Active: <strong>{selectedWeather.title}</strong> {selectedWeather.emoji}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-rose-100/80">
                    Peek behind this card — the whole sky just shifted to match your choice.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5">
                  {DATE_WEATHER_OPTIONS.map((weather) => (
                    <OptionSelectCard
                      key={weather.id}
                      emoji={weather.emoji}
                      title={weather.title}
                      subtitle={weather.subtitle}
                      selected={plan.weather === weather.id}
                      iconBgClass={`bg-gradient-to-br ${weather.ambience} border border-white/15`}
                      onSelect={() =>
                        applyOptionSelection("weather", weather.id, {
                          label: weather.title,
                          trackValue: weather.id,
                          category: "weather",
                          celebration: { haptic: "unlock", shower: "burst", theme: "all" },
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {/* SUBSTEP 5: ROLEPLAY PLACE & CUSTOM WORLD */}
            {step === 5 && (
              <div className="space-y-3.5">
                <div className="grid grid-cols-1 gap-2.5">
                  {DATE_PLACE_OPTIONS.map((place) => (
                    <OptionSelectCard
                      key={place.id}
                      emoji={place.emoji}
                      title={place.title}
                      subtitle={place.subtitle}
                      selected={plan.place === place.id}
                      selectedNote={place.scenePrompt}
                      onSelect={() =>
                        applyOptionSelection("place", place.id, {
                          label: place.title,
                          trackValue: place.id,
                          category: "place",
                          celebration: { haptic: "tap", shower: "gentle", theme: "roses" },
                        })
                      }
                    />
                  ))}
                </div>

                {/* Custom World / Scene Detail Input */}
                <div
                  className={`rounded-2xl border p-3.5 space-y-2.5 transition-colors ${
                    plan.place === "custom"
                      ? "border-rose-300/65 bg-rose-500/15"
                      : "border-white/10 bg-white/[0.04]"
                  }`}
                >
                  <label
                    htmlFor="custom-place-note"
                    className="flex items-center gap-1.5 text-xs font-medium text-rose-100"
                  >
                    <MapPin className="h-3.5 w-3.5 text-rose-300 shrink-0" />
                    <span>
                      {plan.place === "custom"
                        ? "Describe Roja's Custom Dream World 💫"
                        : "Add an optional scene detail to this place ✨"}
                    </span>
                  </label>

                  <input
                    id="custom-place-note"
                    type="text"
                    maxLength={180}
                    value={plan.customPlaceNote ?? ""}
                    onChange={(e) => handleNoteChange("customPlaceNote", e.target.value)}
                    onBlur={() => commitNoteTracking("customPlaceNote", plan, false)}
                    placeholder={
                      plan.place === "custom"
                        ? "e.g., A private glass cabin in the rain with red roses..."
                        : "e.g., Corner booth by the window, holding hands & hot chocolate..."
                    }
                    className="min-h-[44px] w-full rounded-xl border border-white/15 bg-slate-900/80 px-3 py-2 text-sm text-white placeholder:text-rose-200/40 focus:border-rose-300 focus:outline-none"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-rose-200/65">
                      {(plan.customPlaceNote ?? "").length}/180
                    </span>
                    <button
                      type="button"
                      onClick={() => commitNoteTracking("customPlaceNote", plan, true)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-rose-300/35 bg-rose-500/20 px-3.5 py-2 text-xs font-medium text-rose-100 hover:bg-rose-500/30 active:scale-95 transition-all"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>
                        {savedNoticeField === "customPlaceNote"
                          ? "Scene Saved 💌"
                          : "Save Scene Detail"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* SUBSTEP 6: PET NAME, ROLEPLAY ACTIVITY & SECRET NOTE */}
            {step === 6 && (
              <div className="space-y-5">
                {/* Pet Name Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-200">
                      <Heart className="h-3.5 w-3.5 text-rose-300" />
                      <span>What should I call you tonight?</span>
                    </span>
                    <span className="text-[11px] text-amber-200/90 font-medium">
                      Permission restored 👑
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PET_NAME_ROLEPLAY_OPTIONS.map((petName) => {
                      const isSelected = plan.petName === petName;
                      return (
                        <button
                          key={petName}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() =>
                            applyOptionSelection("petName", petName, {
                              label: `Pet Name: ${petName}`,
                              trackValue: petName,
                              category: "pet-name",
                              celebration: { haptic: "unlock", shower: "burst", theme: "love" },
                            })
                          }
                          className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-xs sm:text-[13px] font-semibold transition-all active:scale-95 ${
                            isSelected
                              ? "border-amber-300/80 bg-gradient-to-r from-rose-500/35 to-amber-500/25 text-white shadow-[0_0_18px_-4px_rgba(251,191,36,0.45)]"
                              : "border-white/10 bg-white/[0.04] text-rose-100/85 hover:bg-white/[0.08]"
                          }`}
                        >
                          {petName} {isSelected ? "💗" : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Roleplay Activity Picker */}
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-rose-200">
                    <Sparkles className="h-3.5 w-3.5 text-rose-300" />
                    <span>Pick Our Roleplay Activity</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {ROLEPLAY_ACTIVITY_OPTIONS.map((activity) => (
                      <OptionSelectCard
                        key={activity.id}
                        emoji={activity.emoji}
                        title={activity.title}
                        subtitle={activity.subtitle}
                        selected={plan.activity === activity.id}
                        onSelect={() =>
                          applyOptionSelection("activity", activity.id, {
                            label: activity.title,
                            trackValue: activity.id,
                            category: "activity",
                            celebration: { haptic: "tap", shower: "gentle", theme: "all" },
                          })
                        }
                      />
                    ))}
                  </div>
                </div>

                {/* Secret Note from Roja */}
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2.5">
                  <label
                    htmlFor="roja-secret-note"
                    className="flex items-start gap-2 text-xs font-medium text-rose-100 leading-relaxed"
                  >
                    <MessageCircle className="h-4 w-4 text-rose-300 shrink-0 mt-0.5" />
                    <span>
                      Anything special you want me to whisper, wear, or bring into our roleplay?
                    </span>
                  </label>

                  <textarea
                    id="roja-secret-note"
                    rows={3}
                    maxLength={400}
                    value={plan.rojaNote ?? ""}
                    onChange={(e) => handleNoteChange("rojaNote", e.target.value)}
                    onBlur={() => commitNoteTracking("rojaNote", plan, false)}
                    placeholder="Write anything your heart wants, Jan... (optional)"
                    className="min-h-[92px] w-full rounded-xl border border-white/15 bg-slate-900/80 px-3 py-2.5 text-sm text-white placeholder:text-rose-200/40 focus:border-rose-300 focus:outline-none"
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-rose-200/65">
                      {(plan.rojaNote ?? "").length}/400
                    </span>
                    <button
                      type="button"
                      onClick={() => commitNoteTracking("rojaNote", plan, true)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-rose-300/35 bg-rose-500/20 px-3.5 py-2 text-xs font-medium text-rose-100 hover:bg-rose-500/30 active:scale-95 transition-all"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>
                        {savedNoticeField === "rojaNote" ? "Whisper Saved 💌" : "Save Whisper"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Final Ticket Preview Box */}
                <div className="rounded-2xl border border-rose-300/25 bg-gradient-to-br from-rose-500/15 via-slate-900/70 to-amber-500/10 p-3.5 text-xs space-y-1.5">
                  <div className="font-semibold text-rose-100">
                    Ready to seal your dream date, {plan.petName}:
                  </div>
                  <p className="text-rose-100/80 leading-relaxed">
                    {selectedChannel.emoji} {selectedChannel.title} • {plan.dayLabel} at{" "}
                    {plan.timeLabel} ({selectedDuration.label}) • {selectedMood.emoji}{" "}
                    {selectedMood.title} • {selectedWeather.emoji} {selectedWeather.title} •{" "}
                    {selectedPlace.emoji} {selectedPlace.title} • {selectedActivity.emoji}{" "}
                    {selectedActivity.title}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Wizard Navigation Footer */}
          <footer className="border-t border-white/10 pt-4 space-y-2.5">
            {step < PLANNER_STEPS.length ? (
              <div className="flex items-center gap-2.5">
                {step > 1 && (
                  <button
                    type="button"
                    onClick={() => goToStep(step - 1, "back")}
                    className="min-h-[48px] inline-flex items-center justify-center gap-1 rounded-2xl border border-white/15 bg-white/[0.05] px-4 text-xs sm:text-sm font-medium text-rose-100 hover:bg-white/[0.1] active:scale-[0.98] transition-all"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Back</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => goToStep(step + 1, "next")}
                  className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 px-4 text-sm font-semibold text-white shadow-[0_12px_30px_-8px_rgba(244,63,94,0.7)] hover:brightness-110 active:scale-[0.98] transition-all"
                >
                  <span>Next: {PLANNER_STEPS[step].shortLabel}</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleFinalize}
                  className="min-h-[54px] w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-amber-500 px-5 py-3 text-sm sm:text-base font-semibold text-white shadow-[0_16px_40px_-8px_rgba(244,63,94,0.8)] hover:brightness-110 active:scale-[0.98] transition-all"
                >
                  <span>Lock In Our Date, Jan 🌹✨</span>
                </button>

                <button
                  type="button"
                  onClick={() => goToStep(step - 1, "back")}
                  className="min-h-[44px] w-full inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.04] px-4 text-xs font-medium text-rose-100/85 hover:bg-white/[0.08] active:scale-[0.98] transition-all"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Back to Place &amp; Earlier Steps</span>
                </button>
              </div>
            )}
          </footer>
        </div>
      </div>
    </section>
  );
}
export default DatePlannerStep;
