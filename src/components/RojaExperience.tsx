"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Sparkles, Volume2, VolumeX } from "lucide-react";
import {
  CelebrationShower,
  type ShowerTrigger,
} from "@/components/CelebrationShower";
import { WeatherBackdrop } from "@/components/WeatherBackdrop";
import ApologyStep from "@/components/steps/ApologyStep";
import DatePassStep from "@/components/steps/DatePassStep";
import DatePlannerStep from "@/components/steps/DatePlannerStep";
import FlowerGateStep from "@/components/steps/FlowerGateStep";
import ForgiveTrapStep from "@/components/steps/ForgiveTrapStep";
import { sendTrackEvent } from "@/lib/client-tracker";
import {
  DATE_CHANNEL_OPTIONS,
  DATE_DURATION_OPTIONS,
  DATE_MOOD_OPTIONS,
  DATE_PLACE_OPTIONS,
  DATE_WEATHER_OPTIONS,
  HER_SHORT_NAME,
  PET_NAME_ROLEPLAY_OPTIONS,
  ROLEPLAY_ACTIVITY_OPTIONS,
} from "@/lib/constants";
import {
  subscribeVisualPulse,
  triggerHaptic,
  unlockAudio,
  type HapticKind,
} from "@/lib/haptics";
import type {
  CelebrateFn,
  CelebrateOptions,
  DatePlan,
  ExperienceStage,
  TrackFn,
} from "@/types/experience";

const EXPERIENCE_STORAGE_KEY = "roja_experience_state_v1";

const STAGE_ORDER: readonly ExperienceStage[] = [
  "flower-gate",
  "apology",
  "forgive-trap",
  "date-planner",
  "date-pass",
];

const STAGE_LABELS: Record<ExperienceStage, string> = {
  "flower-gate": "Secret Lock",
  apology: "Heart Letter",
  "forgive-trap": "Final Plea",
  "date-planner": "Date Studio",
  "date-pass": "VIP Pass",
};

const DEFAULT_DATE_PLAN: DatePlan = {
  channel: "voice-call",
  dayLabel: "Tonight",
  timeLabel: "10:30 PM",
  duration: "1-hour",
  mood: "soft-romantic",
  weather: "midnight-rain",
  place: "paris-cafe",
  customPlaceNote: "",
  petName: "Jan",
  activity: "20-questions",
  rojaNote: "",
};

interface PersistedExperienceState {
  stage: ExperienceStage;
  datePlan: DatePlan;
  forgivenStats: { noDodgeCount: number };
  extraLoveCount: number;
  soundEnabled?: boolean;
}

const VALID_STAGES = new Set<ExperienceStage>(STAGE_ORDER);
const VALID_CHANNELS = new Set(DATE_CHANNEL_OPTIONS.map((o) => o.id));
const VALID_DURATIONS = new Set(DATE_DURATION_OPTIONS.map((o) => o.id));
const VALID_MOODS = new Set(DATE_MOOD_OPTIONS.map((o) => o.id));
const VALID_WEATHERS = new Set(DATE_WEATHER_OPTIONS.map((o) => o.id));
const VALID_PLACES = new Set(DATE_PLACE_OPTIONS.map((o) => o.id));
const VALID_PET_NAMES = new Set(PET_NAME_ROLEPLAY_OPTIONS);
const VALID_ACTIVITIES = new Set(ROLEPLAY_ACTIVITY_OPTIONS.map((o) => o.id));

let pageOpenedTrackedThisLoad = false;

function sanitizePersistedDatePlan(raw: unknown): DatePlan {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_DATE_PLAN };
  }
  const input = raw as Partial<DatePlan>;
  return {
    channel:
      input.channel && VALID_CHANNELS.has(input.channel)
        ? input.channel
        : DEFAULT_DATE_PLAN.channel,
    dayLabel:
      typeof input.dayLabel === "string" && input.dayLabel.trim()
        ? input.dayLabel.trim().slice(0, 100)
        : DEFAULT_DATE_PLAN.dayLabel,
    timeLabel:
      typeof input.timeLabel === "string" && input.timeLabel.trim()
        ? input.timeLabel.trim().slice(0, 100)
        : DEFAULT_DATE_PLAN.timeLabel,
    duration:
      input.duration && VALID_DURATIONS.has(input.duration)
        ? input.duration
        : DEFAULT_DATE_PLAN.duration,
    mood:
      input.mood && VALID_MOODS.has(input.mood)
        ? input.mood
        : DEFAULT_DATE_PLAN.mood,
    weather:
      input.weather && VALID_WEATHERS.has(input.weather)
        ? input.weather
        : DEFAULT_DATE_PLAN.weather,
    place:
      input.place && VALID_PLACES.has(input.place)
        ? input.place
        : DEFAULT_DATE_PLAN.place,
    customPlaceNote:
      typeof input.customPlaceNote === "string"
        ? input.customPlaceNote.slice(0, 300)
        : "",
    petName:
      input.petName && VALID_PET_NAMES.has(input.petName)
        ? input.petName
        : DEFAULT_DATE_PLAN.petName,
    activity:
      input.activity && VALID_ACTIVITIES.has(input.activity)
        ? input.activity
        : DEFAULT_DATE_PLAN.activity,
    rojaNote:
      typeof input.rojaNote === "string" ? input.rojaNote.slice(0, 500) : "",
  };
}

function readPersistedState(): PersistedExperienceState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(EXPERIENCE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedExperienceState>;
    if (!parsed || typeof parsed !== "object") return null;

    const stage =
      parsed.stage && VALID_STAGES.has(parsed.stage)
        ? parsed.stage
        : "flower-gate";

    const noDodgeCount =
      typeof parsed.forgivenStats?.noDodgeCount === "number" &&
      Number.isFinite(parsed.forgivenStats.noDodgeCount) &&
      parsed.forgivenStats.noDodgeCount >= 0
        ? Math.floor(parsed.forgivenStats.noDodgeCount)
        : 0;

    const extraLoveCount =
      typeof parsed.extraLoveCount === "number" &&
      Number.isFinite(parsed.extraLoveCount) &&
      parsed.extraLoveCount >= 0
        ? Math.floor(parsed.extraLoveCount)
        : 0;

    return {
      stage,
      datePlan: sanitizePersistedDatePlan(parsed.datePlan),
      forgivenStats: { noDodgeCount },
      extraLoveCount,
      soundEnabled:
        typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : true,
    };
  } catch {
    return null;
  }
}

function writePersistedState(state: PersistedExperienceState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EXPERIENCE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}

export default function RojaExperience() {
  const [stage, setStage] = useState<ExperienceStage>("flower-gate");
  const [datePlan, setDatePlan] = useState<DatePlan>(() => ({
    ...DEFAULT_DATE_PLAN,
  }));
  const [forgivenStats, setForgivenStats] = useState<{ noDodgeCount: number }>({
    noDodgeCount: 0,
  });
  const [extraLoveCount, setExtraLoveCount] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [hasHydrated, setHasHydrated] = useState<boolean>(false);
  const [replayNonce, setReplayNonce] = useState<number>(0);

  const [showerTrigger, setShowerTrigger] = useState<ShowerTrigger | null>(null);
  const [pulseKind, setPulseKind] = useState<HapticKind | null>(null);
  const [hudToast, setHudToast] = useState<string | null>(null);

  const showerIdRef = useRef<number>(0);
  const pulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore saved progress from localStorage after mount & emit page_opened once per page load
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const restored = readPersistedState();
      if (restored) {
        setStage(restored.stage);
        setDatePlan(restored.datePlan);
        setForgivenStats(restored.forgivenStats);
        setExtraLoveCount(restored.extraLoveCount);
        if (typeof restored.soundEnabled === "boolean") {
          setSoundEnabled(restored.soundEnabled);
        }
      }
      setHasHydrated(true);

      if (!pageOpenedTrackedThisLoad) {
        pageOpenedTrackedThisLoad = true;
        const entryStage = restored?.stage ?? "flower-gate";
        sendTrackEvent({
          type: "page_opened",
          stage: entryStage,
          label: restored
            ? `Opened surprise (resumed at ${STAGE_LABELS[entryStage]})`
            : "Opened Enaya Islam Roja surprise",
          value: entryStage,
          metadata: {
            resumed: Boolean(restored),
          },
          ...(restored &&
          (entryStage === "date-planner" || entryStage === "date-pass")
            ? { datePlanSnapshot: restored.datePlan }
            : {}),
        });
      }
    });

    return () => {
      active = false;
    };
  }, []);

  // Persist progress whenever state updates after hydration
  useEffect(() => {
    if (!hasHydrated) return;
    writePersistedState({
      stage,
      datePlan,
      forgivenStats,
      extraLoveCount,
      soundEnabled,
    });
  }, [hasHydrated, stage, datePlan, forgivenStats, extraLoveCount, soundEnabled]);

  // Unlock iOS/Android Web Audio on first user gesture anywhere in the app
  useEffect(() => {
    const handleFirstGesture = () => {
      unlockAudio();
    };

    window.addEventListener("pointerdown", handleFirstGesture, {
      passive: true,
      once: true,
    });
    window.addEventListener("touchstart", handleFirstGesture, {
      passive: true,
      once: true,
    });
    window.addEventListener("keydown", handleFirstGesture, {
      passive: true,
      once: true,
    });

    return () => {
      window.removeEventListener("pointerdown", handleFirstGesture);
      window.removeEventListener("touchstart", handleFirstGesture);
      window.removeEventListener("keydown", handleFirstGesture);
    };
  }, []);

  // Subscribe to tactile visual pulses for iOS Safari / visual feedback
  useEffect(() => {
    let rafId = 0;

    const unsubscribe = subscribeVisualPulse((kind) => {
      if (pulseTimerRef.current) {
        clearTimeout(pulseTimerRef.current);
      }
      cancelAnimationFrame(rafId);
      setPulseKind(null);

      rafId = requestAnimationFrame(() => {
        setPulseKind(kind);
        const duration =
          kind === "heartbeat" || kind === "celebrate" ? 760 : 460;
        pulseTimerRef.current = setTimeout(() => {
          setPulseKind(null);
        }, duration);
      });
    });

    return () => {
      unsubscribe();
      cancelAnimationFrame(rafId);
      if (pulseTimerRef.current) {
        clearTimeout(pulseTimerRef.current);
      }
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleCelebrate: CelebrateFn = useCallback(
    (options?: CelebrateOptions) => {
      if (soundEnabled) {
        unlockAudio();
      }
      if (options?.haptic) {
        triggerHaptic(options.haptic, { soundEnabled });
      }
      if (options?.shower) {
        showerIdRef.current += 1;
        setShowerTrigger({
          id: showerIdRef.current,
          intensity: options.shower,
          theme: options.theme ?? "all",
        });
      }
    },
    [soundEnabled]
  );

  const handleTrack: TrackFn = useCallback(
    (params) => {
      sendTrackEvent({
        ...params,
        stage: params.stage ?? stage,
      });
    },
    [stage]
  );

  const transitionToStage = useCallback(
    (
      nextStage: ExperienceStage,
      options?: {
        label?: string;
        value?: string;
        metadata?: Record<string, string | number | boolean>;
        datePlanSnapshot?: Partial<DatePlan>;
      }
    ) => {
      setStage(nextStage);
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      sendTrackEvent({
        type: "stage_viewed",
        stage: nextStage,
        label: options?.label ?? `Entered ${STAGE_LABELS[nextStage]} stage`,
        value: options?.value ?? nextStage,
        ...(options?.metadata ? { metadata: options.metadata } : {}),
        ...(options?.datePlanSnapshot
          ? { datePlanSnapshot: options.datePlanSnapshot }
          : {}),
      });
    },
    []
  );

  const handleToggleSound = () => {
    const nextEnabled = !soundEnabled;
    setSoundEnabled(nextEnabled);
    if (nextEnabled) {
      unlockAudio();
      triggerHaptic("tap", { soundEnabled: true });
    } else {
      triggerHaptic("tap", { soundEnabled: false });
    }
    setHudToast(nextEnabled ? "Soft chimes on 🔔" : "Sound muted 🔕");
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setHudToast(null), 1600);
  };

  const handleQuickShower = () => {
    handleCelebrate({
      haptic: "celebrate",
      shower: "grand",
      theme: "all",
    });
    handleTrack({
      type: "shower_triggered",
      stage,
      label: `Tapped quick 🌹🍫 shower on ${STAGE_LABELS[stage]}`,
      value: "hud-quick-shower",
    });
    setHudToast(`Roses & chocolates for ${HER_SHORT_NAME} 🌹🍫`);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setHudToast(null), 2000);
  };

  const handleReplayFromStart = () => {
    const freshPlan: DatePlan = { ...DEFAULT_DATE_PLAN };
    setDatePlan(freshPlan);
    setForgivenStats({ noDodgeCount: 0 });
    setExtraLoveCount(0);
    setReplayNonce((n) => n + 1);

    handleCelebrate({
      haptic: "tap",
      shower: "gentle",
      theme: "roses",
    });

    transitionToStage("flower-gate", {
      label: "Replayed experience from start",
      value: "replay",
      metadata: { replay: true },
    });
  };

  // DatePassStep calls onCelebrate & onTrack internally on love taps,
  // so this callback only increments extraLoveCount cleanly.
  const handleSendExtraLove = useCallback(() => {
    setExtraLoveCount((prev) => prev + 1);
  }, []);

  const currentStepIndex = STAGE_ORDER.indexOf(stage);

  const shellPulseClass =
    pulseKind === "wrong"
      ? "animate-tactile-shake"
      : pulseKind === "heartbeat" ||
          pulseKind === "celebrate" ||
          pulseKind === "unlock"
        ? "animate-tactile-heartbeat"
        : pulseKind === "dodge"
          ? "animate-tactile-dodge"
          : "";

  const activeWeather =
    stage === "date-planner" || stage === "date-pass"
      ? datePlan.weather
      : undefined;

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden">
      <WeatherBackdrop stage={stage} weather={activeWeather} />
      <CelebrationShower trigger={showerTrigger} />

      <main className="safe-shell relative z-10 mx-auto flex min-h-dvh w-full max-w-[460px] flex-col justify-between">
        {/* Top Compact Mobile HUD Bar */}
        <header className="sticky top-2 z-30 mb-3">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-rose-200/20 bg-[#1a0711]/80 px-3 py-2 shadow-[0_10px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl">
            {/* 5-Step Progress Petals / Dots */}
            <div
              className="flex min-w-0 items-center gap-2"
              aria-label={`Step ${currentStepIndex + 1} of ${STAGE_ORDER.length}: ${STAGE_LABELS[stage]}`}
            >
              <div className="flex items-center gap-1.5">
                {STAGE_ORDER.map((stepId, idx) => {
                  const isActive = idx === currentStepIndex;
                  const isDone = idx < currentStepIndex;
                  return (
                    <span
                      key={stepId}
                      title={STAGE_LABELS[stepId]}
                      className={`h-2 rounded-full transition-all duration-300 ${
                        isActive
                          ? "w-6 bg-gradient-to-r from-rose-400 via-pink-300 to-amber-200 shadow-[0_0_10px_rgba(251,113,133,0.75)]"
                          : isDone
                            ? "w-2.5 bg-rose-400/80"
                            : "w-2 bg-white/20"
                      }`}
                    />
                  );
                })}
              </div>
              <span className="truncate text-[11px] font-medium tracking-wide text-rose-100/80">
                {currentStepIndex + 1}/{STAGE_ORDER.length}
              </span>
            </div>

            {/* Sound Mute/Unmute + Quick Roses & Chocolates Shower */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleSound}
                aria-label={soundEnabled ? "Mute chimes" : "Enable chimes"}
                aria-pressed={soundEnabled}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-2.5 text-rose-100 transition hover:bg-white/[0.12] active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4 text-rose-200" />
                ) : (
                  <VolumeX className="h-4 w-4 text-rose-300/60" />
                )}
              </button>

              <button
                type="button"
                onClick={handleQuickShower}
                aria-label="Shower red roses and chocolates"
                className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl border border-rose-300/35 bg-gradient-to-r from-rose-500/25 via-pink-500/20 to-amber-500/20 px-3 text-sm font-medium text-white shadow-[0_0_18px_rgba(244,63,94,0.28)] transition hover:brightness-110 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
              >
                <span aria-hidden="true">🌹🍫</span>
                <Sparkles className="h-3 w-3 text-amber-200" />
              </button>
            </div>
          </div>

          {hudToast && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none mx-auto mt-2 w-fit rounded-full border border-rose-300/30 bg-[#1f0915]/90 px-3 py-1 text-[11px] font-medium text-rose-100 shadow-lg backdrop-blur-md"
            >
              {hudToast}
            </div>
          )}
        </header>

        {/* Active Stage Shell with Tactile Visual Pulse Feedback */}
        <div
          className={`my-auto w-full rounded-3xl transition-shadow duration-300 ${shellPulseClass}`}
        >
          <div key={`${stage}-${replayNonce}`} className="animate-card-enter">
            {stage === "flower-gate" && (
              <FlowerGateStep
                onTrack={handleTrack}
                onCelebrate={handleCelebrate}
                onComplete={() =>
                  transitionToStage("apology", {
                    label: "Unlocked secret Red Rose lock → reading apology",
                    value: "apology",
                  })
                }
              />
            )}

            {stage === "apology" && (
              <ApologyStep
                onTrack={handleTrack}
                onCelebrate={handleCelebrate}
                onComplete={() =>
                  transitionToStage("forgive-trap", {
                    label: "Finished apology & 3 promises → final plea",
                    value: "forgive-trap",
                  })
                }
              />
            )}

            {stage === "forgive-trap" && (
              <ForgiveTrapStep
                onTrack={handleTrack}
                onCelebrate={handleCelebrate}
                onForgiven={(stats) => {
                  setForgivenStats(stats);
                  transitionToStage("date-planner", {
                    label: "Forgave & unlocked Date Planner Studio",
                    value: "date-planner",
                    metadata: { noDodgeCount: stats.noDodgeCount },
                  });
                }}
              />
            )}

            {stage === "date-planner" && (
              <DatePlannerStep
                initialPlan={datePlan}
                onUpdatePlan={setDatePlan}
                onTrack={handleTrack}
                onCelebrate={handleCelebrate}
                onFinalize={(finalPlan) => {
                  setDatePlan(finalPlan);
                  transitionToStage("date-pass", {
                    label: "Sealed VIP Online Roleplay Date Pass",
                    value: "date-pass",
                    datePlanSnapshot: finalPlan,
                  });
                }}
              />
            )}

            {stage === "date-pass" && (
              <DatePassStep
                datePlan={datePlan}
                forgivenStats={forgivenStats}
                extraLoveCount={extraLoveCount}
                onSendExtraLove={handleSendExtraLove}
                onEditPlan={() =>
                  transitionToStage("date-planner", {
                    label: "Returned from Date Pass to edit date choices",
                    value: "date-planner",
                    datePlanSnapshot: datePlan,
                  })
                }
                onTrack={handleTrack}
                onCelebrate={handleCelebrate}
              />
            )}
          </div>
        </div>

        {/* Quiet Bottom Footer & Replay Control */}
        <footer className="mt-5 flex flex-col items-center gap-2 pb-1 text-center">
          <button
            type="button"
            onClick={handleReplayFromStart}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2 text-[11px] font-medium text-rose-200/55 transition hover:border-rose-300/25 hover:bg-white/[0.07] hover:text-rose-100 active:scale-95"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Replay from start</span>
          </button>
          <p className="text-[10px] tracking-wide text-rose-200/35">
            Made softly with red roses &amp; chocolates for {HER_SHORT_NAME} 🌹
          </p>
        </footer>
      </main>
    </div>
  );
}
