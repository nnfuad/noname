"use client";

import type {
  DatePlan,
  ExperienceStage,
  TrackEventType,
} from "@/types/experience";

const SESSION_STORAGE_KEY = "roja_session_id";
let memoryFallbackSessionId: string | null = null;

export interface ClientTrackPayload {
  type: TrackEventType;
  stage: ExperienceStage;
  label: string;
  value?: string;
  metadata?: Record<string, string | number | boolean>;
  datePlanSnapshot?: Partial<DatePlan>;
}

function generateSessionId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `roja-${crypto.randomUUID()}`;
    }
  } catch {
    // Fall back to timestamp + random string below.
  }
  return `roja-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Returns a persistent session ID stored in localStorage under "roja_session_id",
 * falling back cleanly to an in-memory ID if storage is blocked or unavailable.
 */
export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") {
    return "roja-ssr";
  }

  try {
    const existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && existing.trim().length > 0) {
      memoryFallbackSessionId = existing;
      return existing;
    }

    const created = memoryFallbackSessionId || generateSessionId();
    memoryFallbackSessionId = created;
    window.localStorage.setItem(SESSION_STORAGE_KEY, created);
    return created;
  } catch {
    if (!memoryFallbackSessionId) {
      memoryFallbackSessionId = generateSessionId();
    }
    return memoryFallbackSessionId;
  }
}

/**
 * Builds a compact client device & viewport summary, e.g. "iPhone • 390×844".
 */
export function getDeviceSummary(): string {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return "Unknown";
  }

  try {
    const ua = navigator.userAgent || "";
    let platform = "Desktop";

    if (/iPhone/i.test(ua)) {
      platform = "iPhone";
    } else if (/iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) {
      platform = "iPad";
    } else if (/Android/i.test(ua)) {
      platform = "Android";
    } else if (/Macintosh|Mac OS X/i.test(ua)) {
      platform = "Mac";
    } else if (/Windows/i.test(ua)) {
      platform = "Windows";
    } else if (/Linux/i.test(ua)) {
      platform = "Linux";
    }

    const width = Math.round(window.innerWidth || 0);
    const height = Math.round(window.innerHeight || 0);
    return width > 0 && height > 0 ? `${platform} • ${width}×${height}` : platform;
  } catch {
    return "Unknown";
  }
}

function trySendBeacon(body: string): boolean {
  try {
    if (
      typeof navigator !== "undefined" &&
      typeof navigator.sendBeacon === "function"
    ) {
      const blob = new Blob([body], { type: "application/json" });
      return navigator.sendBeacon("/api/track", blob);
    }
  } catch {
    // Ignore beacon errors.
  }
  return false;
}

/**
 * Non-blocking telemetry emitter. Uses fetch with keepalive + sendBeacon fallback
 * on page hide/network failure, and never throws unhandled rejections to the UI.
 */
export function sendTrackEvent(payload: ClientTrackPayload): void {
  if (typeof window === "undefined") return;

  try {
    const body = JSON.stringify({
      sessionId: getOrCreateSessionId(),
      timestamp: new Date().toISOString(),
      deviceSummary: getDeviceSummary(),
      ...payload,
    });

    const isUnloading =
      typeof document !== "undefined" && document.visibilityState === "hidden";

    if (isUnloading && trySendBeacon(body)) {
      return;
    }

    if (typeof fetch === "function") {
      void fetch("/api/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
      })
        .then((res) => {
          if (!res.ok) {
            // Do not rethrow; response errors should stay silent for Roja's UI.
          }
        })
        .catch(() => {
          trySendBeacon(body);
        });
      return;
    }

    trySendBeacon(body);
  } catch {
    // Telemetry must never interrupt Roja's interactive experience.
  }
}
