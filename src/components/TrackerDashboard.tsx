"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  BellOff,
  Calendar,
  CheckCircle2,
  Clock,
  Cloud,
  Database,
  Eye,
  Flower2,
  Heart,
  KeyRound,
  Lock,
  MessageSquareHeart,
  Pause,
  Play,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  DATE_CHANNEL_OPTIONS,
  DATE_DURATION_OPTIONS,
  DATE_MOOD_OPTIONS,
  DATE_PLACE_OPTIONS,
  DATE_WEATHER_OPTIONS,
  HER_FULL_NAME,
  HER_SHORT_NAME,
  ROLEPLAY_ACTIVITY_OPTIONS,
} from "@/lib/constants";
import type {
  DatePlan,
  ExperienceStage,
  SessionSummary,
  TrackEvent,
  TrackEventType,
  TrackerBackendStatus,
  TrackerSnapshot,
} from "@/types/experience";

interface TrackerDashboardProps {
  initialKey?: string;
}

const KEY_STORAGE = "roja_tracker_key";
const POLL_INTERVAL_MS = 3000;

const STAGE_META: Record<
  ExperienceStage,
  { label: string; emoji: string; badgeClass: string }
> = {
  "flower-gate": {
    label: "Flower Gate",
    emoji: "🌷",
    badgeClass: "bg-amber-500/15 text-amber-200 border-amber-400/30",
  },
  apology: {
    label: "Apology",
    emoji: "💌",
    badgeClass: "bg-rose-500/15 text-rose-200 border-rose-400/30",
  },
  "forgive-trap": {
    label: "Forgive Trap",
    emoji: "🥺",
    badgeClass: "bg-fuchsia-500/15 text-fuchsia-200 border-fuchsia-400/30",
  },
  "date-planner": {
    label: "Date Planner",
    emoji: "📅",
    badgeClass: "bg-violet-500/15 text-violet-200 border-violet-400/30",
  },
  "date-pass": {
    label: "Date Pass",
    emoji: "🌹",
    badgeClass: "bg-emerald-500/15 text-emerald-200 border-emerald-400/30",
  },
};

function getEventAccent(type: TrackEventType): string {
  switch (type) {
    case "forgiven_accepted":
    case "date_plan_finalized":
    case "flower_rose_unlocked":
    case "rose_red_correct":
      return "border-emerald-400/40 bg-emerald-500/10 text-emerald-200";
    case "flower_wrong":
    case "rose_color_wrong":
      return "border-amber-400/40 bg-amber-500/10 text-amber-200";
    case "no_button_dodged":
      return "border-fuchsia-400/40 bg-fuchsia-500/10 text-fuchsia-200";
    case "extra_love_sent":
    case "bribe_chocolate_tapped":
    case "shower_triggered":
      return "border-rose-400/40 bg-rose-500/10 text-rose-200";
    default:
      return "border-white/15 bg-white/5 text-zinc-200";
  }
}

function summarizeAttempts(attempts: string[]): Array<{ name: string; count: number }> {
  const counts = new Map<string, number>();
  for (const item of attempts) {
    counts.set(item, (counts.get(item) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
}

function formatTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatRelative(iso: string, nowMs: number): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 5) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function resolveDatePlanDetails(plan?: Partial<DatePlan>) {
  const channelOpt = DATE_CHANNEL_OPTIONS.find((c) => c.id === plan?.channel);
  const durationOpt = DATE_DURATION_OPTIONS.find((d) => d.id === plan?.duration);
  const moodOpt = DATE_MOOD_OPTIONS.find((m) => m.id === plan?.mood);
  const weatherOpt = DATE_WEATHER_OPTIONS.find((w) => w.id === plan?.weather);
  const placeOpt = DATE_PLACE_OPTIONS.find((p) => p.id === plan?.place);
  const activityOpt = ROLEPLAY_ACTIVITY_OPTIONS.find((a) => a.id === plan?.activity);

  const whenParts = [plan?.dayLabel, plan?.timeLabel].filter(Boolean);

  return {
    channel: channelOpt ? `${channelOpt.emoji} ${channelOpt.title}` : plan?.channel,
    when: whenParts.length > 0 ? whenParts.join(" • ") : undefined,
    duration: durationOpt ? `${durationOpt.label} (${durationOpt.detail})` : plan?.duration,
    mood: moodOpt ? `${moodOpt.emoji} ${moodOpt.title}` : plan?.mood,
    weather: weatherOpt ? `${weatherOpt.emoji} ${weatherOpt.title}` : plan?.weather,
    place: placeOpt ? `${placeOpt.emoji} ${placeOpt.title}` : plan?.place,
    customPlaceNote: plan?.customPlaceNote,
    petName: plan?.petName,
    activity: activityOpt ? `${activityOpt.emoji} ${activityOpt.title}` : plan?.activity,
    rojaNote: plan?.rojaNote,
  };
}

function getBackendModeBadge(status: TrackerBackendStatus) {
  switch (status.mode) {
    case "upstash-kv":
      return {
        label: "Upstash KV ✅",
        description: "Persistent serverless Redis storage active across Vercel cold starts.",
        tone: "border-emerald-400/30 bg-emerald-500/10 text-emerald-100",
        icon: "cloud" as const,
      };
    case "supabase":
      return {
        label: "Supabase ✅",
        description: "Persistent PostgreSQL REST storage active across Vercel cold starts.",
        tone: "border-emerald-400/30 bg-emerald-500/10 text-emerald-100",
        icon: "database" as const,
      };
    case "vercel-blob":
      return {
        label: "Vercel Blob ✅",
        description: "Persistent Private Vercel Blob storage active across Vercel cold starts.",
        tone: "border-emerald-400/30 bg-emerald-500/10 text-emerald-100",
        icon: "cloud" as const,
      };
    case "local-file":
      return {
        label: "Local File (Dev)",
        description: "Persisting locally to .data/roja-tracker.json for development.",
        tone: "border-sky-400/30 bg-sky-500/10 text-sky-100",
        icon: "database" as const,
      };
    case "memory-ephemeral":
      return {
        label:
          "⚠️ Ephemeral Vercel Mode — Add NTFY_TOPIC or KV env vars in Vercel so clicks survive cold starts!",
        description:
          "Vercel serverless /tmp and memory reset when idle. Configure Upstash KV, Supabase, or instant ntfy/Telegram alerts.",
        tone: "border-amber-400/40 bg-amber-500/15 text-amber-100",
        icon: "warn" as const,
      };
  }
}

export default function TrackerDashboard({ initialKey = "" }: TrackerDashboardProps) {
  const [trackerKey, setTrackerKey] = useState<string>(initialKey);
  const [keyInput, setKeyInput] = useState<string>(initialKey);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>("");

  const [snapshot, setSnapshot] = useState<TrackerSnapshot | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string>("");

  const [isPolling, setIsPolling] = useState<boolean>(true);
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [showAllSessionEvents, setShowAllSessionEvents] = useState<boolean>(false);
  const [showSetupTips, setShowSetupTips] = useState<boolean>(false);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>("");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Persist initialKey to sessionStorage if provided via ?key= query param
  useEffect(() => {
    if (!initialKey) return;
    try {
      window.sessionStorage.setItem(KEY_STORAGE, initialKey);
    } catch {
      // Ignore storage errors
    }
  }, [initialKey]);

  // Keep relative timestamps fresh
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);

  const loadSnapshot = useCallback(
    async (keyOverride?: string) => {
      let activeKey = (keyOverride !== undefined ? keyOverride : trackerKey).trim();
      if (!activeKey) {
        try {
          activeKey = (window.sessionStorage.getItem(KEY_STORAGE) || "").trim();
        } catch {
          activeKey = "";
        }
      }

      try {
        const headers: Record<string, string> = {};
        if (activeKey) {
          headers["x-tracker-key"] = activeKey;
        }

        const res = await fetch("/api/track", {
          method: "GET",
          headers,
          cache: "no-store",
        });

        if (!mountedRef.current) return;

        if (res.status === 401) {
          setIsLocked(true);
          setIsLoading(false);
          setIsRefreshing(false);
          setAuthError(
            activeKey
              ? "That tracker key did not match. Please try again."
              : ""
          );
          return;
        }

        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }

        const data = (await res.json()) as TrackerSnapshot;
        if (!mountedRef.current) return;

        if (activeKey && activeKey !== trackerKey) {
          setTrackerKey(activeKey);
          setKeyInput(activeKey);
        }
        setIsLocked(false);
        setAuthError("");
        setFetchError("");
        setSnapshot(data);
        setLastSyncedAt(new Date().toISOString());
        setIsLoading(false);
      } catch (err) {
        if (!mountedRef.current) return;
        setFetchError(
          err instanceof Error ? err.message : "Failed to load tracker feed"
        );
        setIsLoading(false);
      } finally {
        if (mountedRef.current) setIsRefreshing(false);
      }
    },
    [trackerKey]
  );

  const handleManualRefresh = useCallback(
    async (keyOverride?: string) => {
      setIsRefreshing(true);
      await loadSnapshot(keyOverride);
    },
    [loadSnapshot]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadSnapshot();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadSnapshot]);

  useEffect(() => {
    if (!isPolling || isLocked) return;
    const id = window.setInterval(() => {
      void loadSnapshot();
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [isPolling, isLocked, loadSnapshot]);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = keyInput.trim();
    setTrackerKey(cleaned);
    try {
      if (cleaned) {
        window.sessionStorage.setItem(KEY_STORAGE, cleaned);
      }
    } catch {
      // Ignore storage errors
    }
    await handleManualRefresh(cleaned);
  };

  const handleClearData = async () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 4000);
      return;
    }

    setConfirmClear(false);
    setIsRefreshing(true);
    try {
      const headers: Record<string, string> = {};
      if (trackerKey.trim()) {
        headers["x-tracker-key"] = trackerKey.trim();
      }
      const res = await fetch("/api/track", {
        method: "DELETE",
        headers,
      });
      if (res.status === 401) {
        setIsLocked(true);
        return;
      }
      setSelectedSessionId("");
      await handleManualRefresh();
    } catch {
      setFetchError("Could not clear tracker data.");
    } finally {
      setIsRefreshing(false);
    }
  };

  const sessions = useMemo(() => snapshot?.sessions ?? [], [snapshot?.sessions]);
  const activeSession: SessionSummary | undefined = useMemo(() => {
    if (sessions.length === 0) return undefined;
    return sessions.find((s) => s.sessionId === selectedSessionId) ?? sessions[0];
  }, [sessions, selectedSessionId]);

  const visibleEvents: TrackEvent[] = useMemo(() => {
    const all = snapshot?.events ?? [];
    if (showAllSessionEvents || !activeSession) return all;
    return all.filter((ev) => ev.sessionId === activeSession.sessionId);
  }, [snapshot?.events, showAllSessionEvents, activeSession]);

  const wrongFlowers = useMemo(
    () => summarizeAttempts(activeSession?.wrongFlowerAttempts ?? []),
    [activeSession?.wrongFlowerAttempts]
  );

  const wrongRoses = useMemo(
    () => summarizeAttempts(activeSession?.wrongRoseAttempts ?? []),
    [activeSession?.wrongRoseAttempts]
  );

  const datePlanView = useMemo(
    () => resolveDatePlanDetails(activeSession?.datePlan),
    [activeSession?.datePlan]
  );

  // --- Locked View ---
  if (isLocked) {
    return (
      <main className="min-h-screen bg-[#0c060a] text-rose-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl border border-rose-300/20 bg-zinc-950/90 p-6 shadow-2xl shadow-rose-950/40 backdrop-blur-xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-400/30 bg-rose-500/15 text-rose-300">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-center text-xl font-semibold tracking-tight text-white">
            Creator Tracker Locked
          </h1>
          <p className="mt-2 text-center text-sm text-rose-200/70">
            Enter <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">TRACKER_SECRET</code>{" "}
            to watch {HER_SHORT_NAME}&apos;s live activity.
          </p>

          <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-3">
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-rose-300/60" />
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Enter secret key..."
                autoFocus
                className="w-full rounded-2xl border border-white/15 bg-black/50 py-3 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-rose-400 focus:outline-none"
              />
            </div>

            {authError && (
              <p className="flex items-center gap-1.5 text-xs text-amber-300">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                {authError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-900/40 transition active:scale-[0.98]"
            >
              Unlock Live Tracker
            </button>
          </form>
        </div>
      </main>
    );
  }

  const status = snapshot?.status;
  const backendMeta = status ? getBackendModeBadge(status) : null;
  const hasAnyPush = Boolean(
    status?.notifications.ntfy ||
      status?.notifications.telegram ||
      status?.notifications.webhook
  );

  return (
    <main className="min-h-screen bg-[#0a0508] text-zinc-100 pb-16">
      {/* Subtle Ambient Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-rose-600/15 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-64 w-64 rounded-full bg-fuchsia-700/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-4xl px-4 pt-5 sm:px-6 space-y-4">
        {/* Top Bar */}
        <header className="rounded-3xl border border-white/10 bg-zinc-950/80 p-4 backdrop-blur-xl shadow-xl">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${
                    isPolling
                      ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                      : "border-zinc-500/30 bg-zinc-800/70 text-zinc-300"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isPolling ? "bg-emerald-400 animate-pulse" : "bg-zinc-400"
                    }`}
                  />
                  {isPolling ? "Live • 3s" : "Paused"}
                </span>
                {lastSyncedAt && (
                  <span className="text-xs text-zinc-400">
                    Synced {formatTime(lastSyncedAt)}
                  </span>
                )}
              </div>
              <h1 className="mt-1.5 text-lg font-bold tracking-tight text-white sm:text-xl">
                🌹 {HER_FULL_NAME} — Live Tracker
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPolling((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10 active:scale-95"
              >
                {isPolling ? (
                  <>
                    <Pause className="h-3.5 w-3.5" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" /> Resume
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleManualRefresh()}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10 active:scale-95 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
                />
                Refresh
              </button>

              <button
                type="button"
                onClick={() => void handleClearData()}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition active:scale-95 ${
                  confirmClear
                    ? "border-red-400/60 bg-red-500/20 text-red-200"
                    : "border-white/10 bg-white/5 text-zinc-300 hover:bg-red-500/10 hover:text-red-200"
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {confirmClear ? "Confirm Clear?" : "Clear"}
              </button>

              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-500/25"
              >
                App <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {fetchError && (
            <p className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              Connection warning: {fetchError}
            </p>
          )}
        </header>

        {/* Backend Persistence & Push Notifications Status Banner */}
        {status && backendMeta && (
          <section className={`rounded-3xl border p-4 backdrop-blur-xl ${backendMeta.tone}`}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 shrink-0">
                  {backendMeta.icon === "warn" ? (
                    <AlertTriangle className="h-5 w-5 text-amber-300" />
                  ) : backendMeta.icon === "cloud" ? (
                    <Cloud className="h-5 w-5 text-emerald-300" />
                  ) : (
                    <Database className="h-5 w-5 text-sky-300" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold">{backendMeta.label}</p>
                  <p className="mt-0.5 text-xs opacity-80">{backendMeta.description}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowSetupTips((v) => !v)}
                className="self-start rounded-xl border border-current/25 bg-black/25 px-3 py-1.5 text-xs font-medium transition hover:bg-black/40"
              >
                {showSetupTips ? "Hide Env Tips" : "Env Setup Tips"}
              </button>
            </div>

            {/* Active Notification Channel Pills */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium uppercase tracking-wider opacity-75">
                Push Alerts:
              </span>
              {(
                [
                  ["ntfy", status.notifications.ntfy],
                  ["Telegram", status.notifications.telegram],
                  ["Webhook", status.notifications.webhook],
                ] as const
              ).map(([name, enabled]) => (
                <span
                  key={name}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                    enabled
                      ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-100"
                      : "border-white/15 bg-black/25 text-zinc-300/75"
                  }`}
                >
                  {enabled ? (
                    <Bell className="h-3 w-3 text-emerald-300" />
                  ) : (
                    <BellOff className="h-3 w-3 opacity-60" />
                  )}
                  {name}: {enabled ? "On" : "Off"}
                </span>
              ))}
            </div>

            {(showSetupTips || (!status.persistentOnVercel && !hasAnyPush)) && (
              <div className="mt-3 rounded-2xl border border-white/10 bg-black/40 p-3.5 text-xs text-zinc-200 space-y-2">
                <p className="font-semibold text-white">
                  Quick Vercel Env Setup (Zero-Friction Alerts &amp; DB):
                </p>
                <ul className="space-y-1.5 text-zinc-300 leading-relaxed">
                  <li>
                    <strong className="text-rose-200">1. Zero-DB Phone Push (ntfy.sh):</strong>{" "}
                    Set <code className="rounded bg-white/10 px-1">NTFY_TOPIC=roja-secret-topic</code>{" "}
                    in Vercel and subscribe in the ntfy iOS/Android app for instant pings even without a database.
                  </li>
                  <li>
                    <strong className="text-rose-200">2. Telegram / Discord Webhook:</strong>{" "}
                    Set <code className="rounded bg-white/10 px-1">TELEGRAM_BOT_TOKEN</code> +{" "}
                    <code className="rounded bg-white/10 px-1">TELEGRAM_CHAT_ID</code>, or{" "}
                    <code className="rounded bg-white/10 px-1">WEBHOOK_URL</code>.
                  </li>
                  <li>
                    <strong className="text-rose-200">3. Persistent Storage on Vercel:</strong>{" "}
                    Connect Vercel Blob (<code className="rounded bg-white/10 px-1">BLOB_READ_WRITE_TOKEN</code>), Upstash Redis (<code className="rounded bg-white/10 px-1">KV_REST_API_URL</code> +{" "}
                    <code className="rounded bg-white/10 px-1">KV_REST_API_TOKEN</code>), or Supabase (
                    <code className="rounded bg-white/10 px-1">SUPABASE_URL</code> +{" "}
                    <code className="rounded bg-white/10 px-1">SUPABASE_SERVICE_ROLE_KEY</code> with table{" "}
                    <code className="rounded bg-white/10 px-1">roja_events</code>).
                  </li>
                  <li>
                    <strong className="text-rose-200">4. Optional Privacy Lock:</strong>{" "}
                    Set <code className="rounded bg-white/10 px-1">TRACKER_SECRET</code> so only you can view <code className="rounded bg-white/10 px-1">/tracker</code>.
                  </li>
                </ul>
              </div>
            )}
          </section>
        )}

        {/* Session Switcher if multiple sessions exist */}
        {sessions.length > 1 && (
          <section className="flex items-center gap-2 overflow-x-auto pb-1">
            {sessions.map((sess, idx) => {
              const isSelected = activeSession?.sessionId === sess.sessionId;
              return (
                <button
                  key={sess.sessionId}
                  type="button"
                  onClick={() => setSelectedSessionId(sess.sessionId)}
                  className={`shrink-0 rounded-2xl border px-3 py-2 text-left text-xs transition ${
                    isSelected
                      ? "border-rose-400/50 bg-rose-500/20 text-white"
                      : "border-white/10 bg-zinc-950/70 text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <div className="font-semibold">
                    Session #{sessions.length - idx}{" "}
                    {sess.forgiven ? "❤️" : ""}
                  </div>
                  <div className="mt-0.5 text-[11px] opacity-80">
                    {sess.deviceSummary || "Unknown"} • {sess.eventCount} taps
                  </div>
                </button>
              );
            })}
          </section>
        )}

        {/* Loading State */}
        {isLoading ? (
          <div className="rounded-3xl border border-white/10 bg-zinc-950/80 p-8 text-center text-sm text-zinc-400">
            Loading {HER_SHORT_NAME}&apos;s live telemetry...
          </div>
        ) : !activeSession ? (
          /* Empty State */
          <section className="rounded-3xl border border-white/10 bg-zinc-950/80 p-8 text-center backdrop-blur-xl">
            <Sparkles className="mx-auto h-8 w-8 text-rose-300/70" />
            <h2 className="mt-3 text-base font-semibold text-white">
              Waiting for {HER_SHORT_NAME} to open her surprise...
            </h2>
            <p className="mt-1.5 text-xs text-zinc-400 max-w-md mx-auto">
              The moment she taps a flower, reads your apology, dodges the &ldquo;No&rdquo;
              button, or picks her dream roleplay date, every tap will appear here automatically.
            </p>
          </section>
        ) : (
          <>
            {/* Session Header Summary Card */}
            <section className="rounded-3xl border border-white/10 bg-zinc-950/85 p-4 sm:p-5 backdrop-blur-xl shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                      STAGE_META[activeSession.currentStage].badgeClass
                    }`}
                  >
                    <span>{STAGE_META[activeSession.currentStage].emoji}</span>
                    Stage: {STAGE_META[activeSession.currentStage].label}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                      activeSession.forgiven
                        ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                        : "border-rose-400/30 bg-rose-500/10 text-rose-200"
                    }`}
                  >
                    {activeSession.forgiven ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                        Forgiven ❤️
                        {activeSession.forgivenAt
                          ? ` (${formatTime(activeSession.forgivenAt)})`
                          : ""}
                      </>
                    ) : (
                      <>
                        <Heart className="h-3.5 w-3.5 text-rose-300" />
                        Still deciding 🥺
                      </>
                    )}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                  {activeSession.deviceSummary && (
                    <span className="inline-flex items-center gap-1">
                      <Smartphone className="h-3.5 w-3.5 text-rose-300/70" />
                      {activeSession.deviceSummary}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-rose-300/70" />
                    Active {formatRelative(activeSession.lastActiveAt, nowMs)}
                  </span>
                </div>
              </div>

              {/* 4 Key Telemetry Metric Cards */}
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {/* Wrong Flowers */}
                <div className="rounded-2xl border border-white/10 bg-black/40 p-3.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Wrong Flowers</span>
                    <Flower2 className="h-4 w-4 text-amber-300" />
                  </div>
                  <div className="mt-1.5 text-2xl font-bold text-white">
                    {activeSession.wrongFlowerAttempts.length}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {wrongFlowers.length > 0 ? (
                      wrongFlowers.map((item) => (
                        <span
                          key={item.name}
                          className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-1.5 py-0.5 text-[11px] text-amber-200"
                        >
                          {item.name}
                          {item.count > 1 ? ` ×${item.count}` : ""}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-zinc-500">None yet</span>
                    )}
                  </div>
                </div>

                {/* Wrong Rose Colors */}
                <div className="rounded-2xl border border-white/10 bg-black/40 p-3.5">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Wrong Roses</span>
                    <Eye className="h-4 w-4 text-pink-300" />
                  </div>
                  <div className="mt-1.5 text-2xl font-bold text-white">
                    {activeSession.wrongRoseAttempts.length}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {wrongRoses.length > 0 ? (
                      wrongRoses.map((item) => (
                        <span
                          key={item.name}
                          className="rounded-lg border border-pink-400/25 bg-pink-500/10 px-1.5 py-0.5 text-[11px] text-pink-200"
                        >
                          {item.name}
                          {item.count > 1 ? ` ×${item.count}` : ""}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-zinc-500">None yet</span>
                    )}
                  </div>
                </div>

                {/* "No" Button Dodge Count */}
                <div className="rounded-2xl border border-fuchsia-400/20 bg-fuchsia-950/20 p-3.5">
                  <div className="flex items-center justify-between text-xs text-fuchsia-200/80">
                    <span>&ldquo;No&rdquo; Taps Dodged</span>
                    <Activity className="h-4 w-4 text-fuchsia-300" />
                  </div>
                  <div className="mt-1.5 text-2xl font-bold text-fuchsia-100">
                    {activeSession.noDodgeCount}
                  </div>
                  <p className="mt-2 text-[11px] text-fuchsia-200/70">
                    {activeSession.noDodgeCount === 0
                      ? "Hasn't tried tapping No"
                      : activeSession.noDodgeCount === 1
                        ? "Tried tapping No once!"
                        : `Tried tapping No ${activeSession.noDodgeCount} times!`}
                  </p>
                </div>

                {/* Extra Love Taps */}
                <div className="rounded-2xl border border-rose-400/20 bg-rose-950/20 p-3.5">
                  <div className="flex items-center justify-between text-xs text-rose-200/80">
                    <span>Extra Love Taps</span>
                    <Heart className="h-4 w-4 text-rose-300" />
                  </div>
                  <div className="mt-1.5 text-2xl font-bold text-rose-100">
                    {activeSession.extraLoveCount}
                  </div>
                  <p className="mt-2 text-[11px] text-rose-200/70">
                    Kisses, roses &amp; chocolates ({activeSession.eventCount} total events)
                  </p>
                </div>
              </div>
            </section>

            {/* Her Full Roleplay Date Blueprint Card */}
            <section className="rounded-3xl border border-rose-300/20 bg-gradient-to-br from-zinc-950/95 via-rose-950/25 to-zinc-950/95 p-4 sm:p-5 backdrop-blur-xl shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-rose-300" />
                  <h2 className="text-base font-semibold text-white">
                    {HER_SHORT_NAME}&apos;s Roleplay Date Blueprint
                  </h2>
                </div>
                {activeSession.datePlan ? (
                  <span className="rounded-full border border-rose-400/30 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-200">
                    Live Choices
                  </span>
                ) : (
                  <span className="text-xs text-zinc-500">Not started yet</span>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {(
                  [
                    ["Channel", datePlanView.channel],
                    ["Day & Time", datePlanView.when],
                    ["Duration", datePlanView.duration],
                    ["Mood", datePlanView.mood],
                    ["Weather", datePlanView.weather],
                    [
                      "Place",
                      datePlanView.place
                        ? datePlanView.customPlaceNote
                          ? `${datePlanView.place} — "${datePlanView.customPlaceNote}"`
                          : datePlanView.place
                        : undefined,
                    ],
                    ["Preferred Pet Name", datePlanView.petName],
                    ["Activity", datePlanView.activity],
                  ] as const
                ).map(([fieldLabel, fieldValue]) => (
                  <div
                    key={fieldLabel}
                    className="rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2.5"
                  >
                    <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                      {fieldLabel}
                    </div>
                    <div
                      className={`mt-0.5 text-sm font-medium ${
                        fieldValue ? "text-rose-50" : "text-zinc-500 italic"
                      }`}
                    >
                      {fieldValue || "Waiting for Roja..."}
                    </div>
                  </div>
                ))}
              </div>

              {/* Roja's Custom Note */}
              <div className="mt-3 rounded-2xl border border-rose-300/20 bg-black/45 p-3.5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-rose-300/80">
                  <MessageSquareHeart className="h-3.5 w-3.5" />
                  {HER_SHORT_NAME}&apos;s Note
                </div>
                <p
                  className={`mt-1 text-sm leading-relaxed ${
                    datePlanView.rojaNote ? "text-white" : "text-zinc-500 italic"
                  }`}
                >
                  {datePlanView.rojaNote
                    ? `“${datePlanView.rojaNote}”`
                    : "No personal note written yet..."}
                </p>
              </div>
            </section>

            {/* Real-Time Click Stream */}
            <section className="rounded-3xl border border-white/10 bg-zinc-950/85 p-4 sm:p-5 backdrop-blur-xl shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    Real-Time Click Stream
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Showing {visibleEvents.length} recent interaction
                    {visibleEvents.length === 1 ? "" : "s"}
                  </p>
                </div>

                {sessions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowAllSessionEvents((v) => !v)}
                    className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/10"
                  >
                    {showAllSessionEvents ? "Selected Session Only" : "Show All Sessions"}
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-2.5">
                {visibleEvents.map((ev) => {
                  const stageMeta = STAGE_META[ev.stage];
                  const metadataEntries = ev.metadata
                    ? Object.entries(ev.metadata)
                    : [];

                  return (
                    <div
                      key={ev.id}
                      className={`rounded-2xl border p-3 transition ${getEventAccent(ev.type)}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${stageMeta.badgeClass}`}
                            >
                              {stageMeta.emoji} {stageMeta.label}
                            </span>
                            <span className="rounded-full border border-white/10 bg-black/30 px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                              {ev.type}
                            </span>
                          </div>

                          <p className="text-sm font-medium text-white break-words">
                            {ev.label}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-xs font-medium text-zinc-200">
                            {formatTime(ev.timestamp)}
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            {formatRelative(ev.timestamp, nowMs)}
                          </div>
                        </div>
                      </div>

                      {(ev.value || metadataEntries.length > 0 || ev.deviceSummary) && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {ev.value && (
                            <span className="rounded-lg border border-white/15 bg-black/35 px-2 py-0.5 text-[11px] text-white">
                              Value: {ev.value}
                            </span>
                          )}
                          {metadataEntries.map(([k, v]) => (
                            <span
                              key={k}
                              className="rounded-lg border border-white/10 bg-black/25 px-2 py-0.5 text-[11px] text-zinc-300"
                            >
                              {k}: {String(v)}
                            </span>
                          ))}
                          {ev.deviceSummary && (
                            <span className="rounded-lg border border-white/10 bg-black/25 px-2 py-0.5 text-[11px] text-zinc-400">
                              {ev.deviceSummary}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
