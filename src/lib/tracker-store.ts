import { promises as fs } from "node:fs";
import path from "node:path";
import { del, get, list, put } from "@vercel/blob";
import {
  DATE_CHANNEL_OPTIONS,
  DATE_DURATION_OPTIONS,
  DATE_MOOD_OPTIONS,
  DATE_PLACE_OPTIONS,
  DATE_WEATHER_OPTIONS,
  FLOWER_OPTIONS,
  ROLEPLAY_ACTIVITY_OPTIONS,
  ROSE_COLOR_OPTIONS,
} from "@/lib/constants";
import type {
  DatePlan,
  ExperienceStage,
  SessionSummary,
  TrackEvent,
  TrackerBackendStatus,
  TrackerSnapshot,
} from "@/types/experience";

interface LocalStoreData {
  events: TrackEvent[];
  sessions: Record<string, SessionSummary>;
}

interface RecordOptions {
  deferNotifications?: boolean;
}

export interface RecordTrackResult {
  event: TrackEvent;
  summary: SessionSummary;
  status: TrackerBackendStatus;
  notify: () => Promise<void>;
}

declare global {
  var __rojaTrackerMemory: LocalStoreData | undefined;
  var __rojaTrackerWriteChain: Promise<void> | undefined;
  var __rojaBlobEvents: Map<string, TrackEvent> | undefined;
}

const MAX_STORED_EVENTS = 500;
const MAX_READ_EVENTS = 200;
const KV_EVENTS_KEY = "roja:events";
const KV_SESSIONS_KEY = "roja:sessions";
const BLOB_EVENTS_PREFIX = "roja/events/";
const BLOB_FETCH_BATCH_SIZE = 12;
const PUSH_TIMEOUT_MS = 4000;
const REST_TIMEOUT_MS = 5000;

const DATE_PLAN_KEYS: ReadonlySet<keyof DatePlan> = new Set([
  "channel",
  "dayLabel",
  "timeLabel",
  "duration",
  "mood",
  "weather",
  "place",
  "customPlaceNote",
  "petName",
  "activity",
  "rojaNote",
]);

const FLOWER_NAME_BY_ID = new Map(FLOWER_OPTIONS.map((f) => [f.id.toLowerCase(), f.name]));
const ROSE_NAME_BY_ID = new Map(ROSE_COLOR_OPTIONS.map((r) => [r.id.toLowerCase(), r.name]));

function getKvConfig(): { url: string; token: string } | null {
  const url = (
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    ""
  ).trim();
  const token = (
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    ""
  ).trim();

  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

function getSupabaseConfig(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !key) return null;
  return { url: url.replace(/\/+$/, ""), key };
}

function hasBlobConfig(): boolean {
  return Boolean(
    (process.env.BLOB_READ_WRITE_TOKEN || "").trim() ||
      (process.env.BLOB_STORE_ID || "").trim()
  );
}

function getBlobCache(): Map<string, TrackEvent> {
  if (!globalThis.__rojaBlobEvents) {
    globalThis.__rojaBlobEvents = new Map<string, TrackEvent>();
  }
  return globalThis.__rojaBlobEvents;
}

function getLocalFilePath(): string {
  if (!process.env.VERCEL) {
    return path.join(process.cwd(), ".data", "roja-tracker.json");
  }
  return path.join("/tmp", "roja-tracker.json");
}

function getMemoryStore(): LocalStoreData {
  if (!globalThis.__rojaTrackerMemory) {
    globalThis.__rojaTrackerMemory = { events: [], sessions: {} };
  }
  return globalThis.__rojaTrackerMemory;
}

function safeJsonParse<T>(raw: unknown): T | null {
  if (typeof raw !== "string") {
    if (raw && typeof raw === "object") {
      return raw as T;
    }
    return null;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function normalizeFlowerAttempt(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "Unknown Flower";
  return FLOWER_NAME_BY_ID.get(trimmed.toLowerCase()) ?? trimmed;
}

function normalizeRoseAttempt(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "Unknown Rose";
  return ROSE_NAME_BY_ID.get(trimmed.toLowerCase()) ?? trimmed;
}

/**
 * Aggregates chronological TrackEvents onto an optional existing SessionSummary.
 */
export function aggregateSessionSummary(
  events: TrackEvent[],
  existing?: SessionSummary
): SessionSummary {
  const sorted = [...events].sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  if (sorted.length === 0) {
    if (existing) return existing;
    const now = new Date().toISOString();
    return {
      sessionId: "unknown",
      startedAt: now,
      lastActiveAt: now,
      currentStage: "flower-gate",
      wrongFlowerAttempts: [],
      wrongRoseAttempts: [],
      noDodgeCount: 0,
      forgiven: false,
      extraLoveCount: 0,
      eventCount: 0,
    };
  }

  const first = sorted[0];
  const summary: SessionSummary = existing
    ? {
        ...existing,
        wrongFlowerAttempts: [...existing.wrongFlowerAttempts],
        wrongRoseAttempts: [...existing.wrongRoseAttempts],
        datePlan: existing.datePlan ? { ...existing.datePlan } : undefined,
      }
    : {
        sessionId: first.sessionId,
        startedAt: first.timestamp,
        lastActiveAt: first.timestamp,
        currentStage: first.stage,
        wrongFlowerAttempts: [],
        wrongRoseAttempts: [],
        noDodgeCount: 0,
        forgiven: false,
        extraLoveCount: 0,
        deviceSummary: first.deviceSummary,
        eventCount: 0,
      };

  for (const event of sorted) {
    if (event.timestamp < summary.startedAt) {
      summary.startedAt = event.timestamp;
    }
    if (event.timestamp >= summary.lastActiveAt) {
      summary.lastActiveAt = event.timestamp;
      summary.currentStage = event.stage;
    }
    if (event.deviceSummary) {
      summary.deviceSummary = event.deviceSummary;
    }

    summary.eventCount += 1;

    switch (event.type) {
      case "flower_wrong": {
        summary.wrongFlowerAttempts.push(
          normalizeFlowerAttempt(event.value || event.label)
        );
        break;
      }
      case "rose_color_wrong": {
        summary.wrongRoseAttempts.push(
          normalizeRoseAttempt(event.value || event.label)
        );
        break;
      }
      case "no_button_dodged": {
        summary.noDodgeCount += 1;
        break;
      }
      case "forgiven_accepted": {
        summary.forgiven = true;
        if (!summary.forgivenAt || event.timestamp < summary.forgivenAt) {
          summary.forgivenAt = event.timestamp;
        }
        break;
      }
      case "extra_love_sent": {
        summary.extraLoveCount += 1;
        break;
      }
      default:
        break;
    }

    if (event.datePlanSnapshot && typeof event.datePlanSnapshot === "object") {
      summary.datePlan = {
        ...(summary.datePlan ?? {}),
        ...event.datePlanSnapshot,
      };
    } else if (
      (event.type === "date_option_selected" || event.type === "custom_note_updated") &&
      event.metadata?.field &&
      typeof event.metadata.field === "string" &&
      DATE_PLAN_KEYS.has(event.metadata.field as keyof DatePlan) &&
      event.value !== undefined
    ) {
      const field = event.metadata.field as keyof DatePlan;
      summary.datePlan = {
        ...(summary.datePlan ?? {}),
        [field]: event.value,
      };
    }
  }

  return summary;
}

/**
 * Returns accurate backend persistence & push notification status.
 */
export function getBackendStatus(): TrackerBackendStatus {
  const hasKv = Boolean(getKvConfig());
  const hasSupabase = Boolean(getSupabaseConfig());
  const hasBlob = hasBlobConfig();

  let mode: TrackerBackendStatus["mode"];
  let persistentOnVercel = false;

  if (hasKv) {
    mode = "upstash-kv";
    persistentOnVercel = true;
  } else if (hasSupabase) {
    mode = "supabase";
    persistentOnVercel = true;
  } else if (hasBlob) {
    mode = "vercel-blob";
    persistentOnVercel = true;
  } else if (!process.env.VERCEL) {
    mode = "local-file";
    persistentOnVercel = false;
  } else {
    mode = "memory-ephemeral";
    persistentOnVercel = false;
  }

  return {
    mode,
    persistentOnVercel,
    notifications: {
      ntfy: Boolean((process.env.NTFY_TOPIC || "").trim()),
      telegram: Boolean(
        (process.env.TELEGRAM_BOT_TOKEN || "").trim() &&
          (process.env.TELEGRAM_CHAT_ID || "").trim()
      ),
      webhook: Boolean((process.env.WEBHOOK_URL || "").trim()),
    },
  };
}

// --- Upstash / Vercel KV REST helpers ---

async function kvPipeline(commands: Array<Array<string | number>>): Promise<unknown[]> {
  const kv = getKvConfig();
  if (!kv) throw new Error("KV not configured");

  const response = await fetch(`${kv.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${kv.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    cache: "no-store",
    signal: AbortSignal.timeout(REST_TIMEOUT_MS),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`KV pipeline failed (${response.status}): ${text}`);
  }

  const data = (await response.json()) as Array<{ result?: unknown; error?: string }>;
  return data.map((item) => {
    if (item.error) throw new Error(`KV command error: ${item.error}`);
    return item.result;
  });
}

function parseKvSessionsHash(raw: unknown): Record<string, SessionSummary> {
  const sessions: Record<string, SessionSummary> = {};
  if (!raw) return sessions;

  if (Array.isArray(raw)) {
    for (let i = 0; i + 1 < raw.length; i += 2) {
      const key = String(raw[i]);
      const parsed = safeJsonParse<SessionSummary>(raw[i + 1]);
      if (parsed && key) sessions[key] = parsed;
    }
    return sessions;
  }

  if (typeof raw === "object") {
    for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
      const parsed = safeJsonParse<SessionSummary>(val);
      if (parsed && key) sessions[key] = parsed;
    }
  }

  return sessions;
}

async function recordEventKv(event: TrackEvent): Promise<SessionSummary> {
  const [existingRaw] = await kvPipeline([["HGET", KV_SESSIONS_KEY, event.sessionId]]);
  const existing = safeJsonParse<SessionSummary>(existingRaw) ?? undefined;
  const summary = aggregateSessionSummary([event], existing);

  await kvPipeline([
    ["LPUSH", KV_EVENTS_KEY, JSON.stringify(event)],
    ["LTRIM", KV_EVENTS_KEY, 0, MAX_STORED_EVENTS - 1],
    ["HSET", KV_SESSIONS_KEY, event.sessionId, JSON.stringify(summary)],
  ]);

  return summary;
}

async function getSnapshotKv(): Promise<{
  events: TrackEvent[];
  sessions: SessionSummary[];
}> {
  const [eventsRaw, sessionsRaw] = await kvPipeline([
    ["LRANGE", KV_EVENTS_KEY, 0, MAX_READ_EVENTS - 1],
    ["HGETALL", KV_SESSIONS_KEY],
  ]);

  const events: TrackEvent[] = Array.isArray(eventsRaw)
    ? eventsRaw
        .map((item) => safeJsonParse<TrackEvent>(item))
        .filter((ev): ev is TrackEvent => Boolean(ev))
    : [];

  events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const sessionMap = parseKvSessionsHash(sessionsRaw);
  const sessions = Object.values(sessionMap).sort((a, b) =>
    b.lastActiveAt.localeCompare(a.lastActiveAt)
  );

  return { events, sessions };
}

async function clearKv(): Promise<void> {
  await kvPipeline([["DEL", KV_EVENTS_KEY, KV_SESSIONS_KEY]]);
}

// --- Supabase REST helpers ---

function getSupabaseHeaders(extra?: Record<string, string>): Record<string, string> {
  const sb = getSupabaseConfig();
  if (!sb) throw new Error("Supabase not configured");
  return {
    apikey: sb.key,
    Authorization: `Bearer ${sb.key}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function recordEventSupabase(event: TrackEvent): Promise<SessionSummary> {
  const sb = getSupabaseConfig();
  if (!sb) throw new Error("Supabase not configured");

  const insertRes = await fetch(`${sb.url}/rest/v1/roja_events`, {
    method: "POST",
    headers: getSupabaseHeaders({ Prefer: "return=minimal" }),
    body: JSON.stringify({
      id: event.id,
      session_id: event.sessionId,
      timestamp: event.timestamp,
      type: event.type,
      stage: event.stage,
      label: event.label,
      value: event.value ?? null,
      payload: event,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(REST_TIMEOUT_MS),
  });

  if (!insertRes.ok) {
    const text = await insertRes.text().catch(() => "");
    throw new Error(`Supabase insert failed (${insertRes.status}): ${text}`);
  }

  try {
    const queryUrl = `${sb.url}/rest/v1/roja_events?select=payload&session_id=eq.${encodeURIComponent(
      event.sessionId
    )}&order=timestamp.asc&limit=250`;
    const sessionRes = await fetch(queryUrl, {
      method: "GET",
      headers: getSupabaseHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(REST_TIMEOUT_MS),
    });

    if (sessionRes.ok) {
      const rows = (await sessionRes.json()) as Array<{ payload?: TrackEvent }>;
      const sessionEvents = rows
        .map((row) => row.payload)
        .filter((ev): ev is TrackEvent => Boolean(ev));
      if (sessionEvents.length > 0) {
        return aggregateSessionSummary(sessionEvents);
      }
    }
  } catch (err) {
    console.error("Supabase session aggregation read failed:", err);
  }

  return aggregateSessionSummary([event]);
}

async function getSnapshotSupabase(): Promise<{
  events: TrackEvent[];
  sessions: SessionSummary[];
}> {
  const sb = getSupabaseConfig();
  if (!sb) throw new Error("Supabase not configured");

  const res = await fetch(
    `${sb.url}/rest/v1/roja_events?select=payload&order=timestamp.desc&limit=250`,
    {
      method: "GET",
      headers: getSupabaseHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(REST_TIMEOUT_MS),
    }
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase select failed (${res.status}): ${text}`);
  }

  const rows = (await res.json()) as Array<{ payload?: TrackEvent }>;
  const events = rows
    .map((row) => row.payload)
    .filter((ev): ev is TrackEvent => Boolean(ev))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  const bySession = new Map<string, TrackEvent[]>();
  for (const ev of events) {
    const list = bySession.get(ev.sessionId) ?? [];
    list.push(ev);
    bySession.set(ev.sessionId, list);
  }

  const sessions = Array.from(bySession.values())
    .map((group) => aggregateSessionSummary(group))
    .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));

  return { events, sessions };
}

async function clearSupabase(): Promise<void> {
  const sb = getSupabaseConfig();
  if (!sb) throw new Error("Supabase not configured");

  const res = await fetch(
    `${sb.url}/rest/v1/roja_events?timestamp=gte.1970-01-01T00:00:00Z`,
    {
      method: "DELETE",
      headers: getSupabaseHeaders(),
      cache: "no-store",
      signal: AbortSignal.timeout(REST_TIMEOUT_MS),
    }
  );

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase delete failed (${res.status}): ${text}`);
  }
}

// --- Vercel Blob (Private Storage) helpers ---

function buildBlobEventPathname(event: TrackEvent): string {
  const safeTs = event.timestamp.replace(/[^0-9A-Za-z_-]/g, "-");
  const safeId = event.id.replace(/[^0-9A-Za-z_-]/g, "") || "evt";
  return `${BLOB_EVENTS_PREFIX}${safeTs}_${safeId}.json`;
}

async function listAllEventBlobs() {
  const allBlobs: Array<{ url: string; pathname: string }> = [];
  let cursor: string | undefined;

  do {
    const page = await list({
      prefix: BLOB_EVENTS_PREFIX,
      limit: 500,
      cursor,
    });
    for (const blob of page.blobs) {
      allBlobs.push({ url: blob.url, pathname: blob.pathname });
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor && allBlobs.length < MAX_STORED_EVENTS * 2);

  return allBlobs;
}

async function readBlobEvents(maxEvents: number): Promise<TrackEvent[]> {
  const blobs = await listAllEventBlobs();
  const sortedNewest = blobs
    .sort((a, b) => b.pathname.localeCompare(a.pathname))
    .slice(0, maxEvents);

  const cache = getBlobCache();
  const missing = sortedNewest.filter((b) => !cache.has(b.pathname));

  for (let i = 0; i < missing.length; i += BLOB_FETCH_BATCH_SIZE) {
    const chunk = missing.slice(i, i + BLOB_FETCH_BATCH_SIZE);
    await Promise.all(
      chunk.map(async (blob) => {
        try {
          const result = await get(blob.pathname, {
            access: "private",
            useCache: true,
          });
          if (!result || result.statusCode !== 200 || !result.stream) return;
          const text = await new Response(result.stream).text();
          const parsed = safeJsonParse<TrackEvent>(text);
          if (parsed && parsed.id && parsed.sessionId) {
            cache.set(blob.pathname, parsed);
          }
        } catch (err) {
          console.error(`Failed reading blob event ${blob.pathname}:`, err);
        }
      })
    );
  }

  if (cache.size > MAX_STORED_EVENTS + 100) {
    const keepSet = new Set(sortedNewest.map((b) => b.pathname));
    for (const key of cache.keys()) {
      if (!keepSet.has(key)) cache.delete(key);
    }
  }

  const events: TrackEvent[] = [];
  for (const blob of sortedNewest) {
    const ev = cache.get(blob.pathname);
    if (ev) events.push(ev);
  }
  return events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

async function recordEventBlob(event: TrackEvent): Promise<SessionSummary> {
  const pathname = buildBlobEventPathname(event);
  await put(pathname, JSON.stringify(event), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
  });

  const cache = getBlobCache();
  cache.set(pathname, event);

  const hasPush =
    Boolean((process.env.NTFY_TOPIC || "").trim()) ||
    Boolean(
      (process.env.TELEGRAM_BOT_TOKEN || "").trim() &&
        (process.env.TELEGRAM_CHAT_ID || "").trim()
    ) ||
    Boolean((process.env.WEBHOOK_URL || "").trim());

  let sessionEvents = Array.from(cache.values()).filter(
    (ev) => ev.sessionId === event.sessionId
  );

  if (hasPush && sessionEvents.length <= 1) {
    try {
      const all = await readBlobEvents(MAX_READ_EVENTS);
      const fromStore = all.filter((ev) => ev.sessionId === event.sessionId);
      if (fromStore.length > 0) {
        sessionEvents = fromStore;
      }
    } catch {
      // Fallback to current event summary if listing fails
    }
  }

  return aggregateSessionSummary(sessionEvents);
}

async function getSnapshotBlob(): Promise<{
  events: TrackEvent[];
  sessions: SessionSummary[];
}> {
  const events = await readBlobEvents(MAX_STORED_EVENTS);
  const bySession = new Map<string, TrackEvent[]>();

  for (const ev of events) {
    const list = bySession.get(ev.sessionId) ?? [];
    list.push(ev);
    bySession.set(ev.sessionId, list);
  }

  const sessions = Array.from(bySession.values())
    .map((group) => aggregateSessionSummary(group))
    .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));

  return { events: events.slice(0, MAX_READ_EVENTS), sessions };
}

async function clearBlob(): Promise<void> {
  const blobs = await listAllEventBlobs();
  if (blobs.length > 0) {
    await del(blobs.map((b) => b.url));
  }
  getBlobCache().clear();
}

// --- Local JSON / Ephemeral /tmp fallback helpers ---

async function readLocalStore(): Promise<LocalStoreData> {
  const memory = getMemoryStore();
  const filePath = getLocalFilePath();

  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = safeJsonParse<LocalStoreData>(raw);
    if (parsed && Array.isArray(parsed.events) && parsed.sessions) {
      memory.events = parsed.events;
      memory.sessions = parsed.sessions;
      return parsed;
    }
  } catch {
    // File does not exist yet or /tmp is cold; fall through to in-memory store.
  }

  return memory;
}

async function writeLocalStore(data: LocalStoreData): Promise<void> {
  const memory = getMemoryStore();
  memory.events = data.events;
  memory.sessions = data.sessions;

  const filePath = getLocalFilePath();
  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
  } catch (err) {
    console.error("Local tracker write failed:", err);
  }
}

function enqueueLocalWrite<T>(task: () => Promise<T>): Promise<T> {
  const prev = globalThis.__rojaTrackerWriteChain ?? Promise.resolve();
  const run = prev.then(task, task);
  globalThis.__rojaTrackerWriteChain = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function recordEventLocal(event: TrackEvent): Promise<SessionSummary> {
  return enqueueLocalWrite(async () => {
    const store = await readLocalStore();
    const existing = store.sessions[event.sessionId];
    const summary = aggregateSessionSummary([event], existing);

    const events = [event, ...store.events].slice(0, MAX_STORED_EVENTS);
    const sessions = {
      ...store.sessions,
      [event.sessionId]: summary,
    };

    await writeLocalStore({ events, sessions });
    return summary;
  });
}

async function getSnapshotLocal(): Promise<{
  events: TrackEvent[];
  sessions: SessionSummary[];
}> {
  const store = await readLocalStore();
  const events = [...store.events]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, MAX_READ_EVENTS);
  const sessions = Object.values(store.sessions).sort((a, b) =>
    b.lastActiveAt.localeCompare(a.lastActiveAt)
  );
  return { events, sessions };
}

async function clearLocal(): Promise<void> {
  await enqueueLocalWrite(async () => {
    const empty: LocalStoreData = { events: [], sessions: {} };
    const memory = getMemoryStore();
    memory.events = [];
    memory.sessions = {};
    await writeLocalStore(empty);
  });
}

// --- Push Notification Formatting & Delivery ---

function formatDatePlanSummary(plan?: Partial<DatePlan>): string {
  if (!plan) return "";

  const channelTitle =
    DATE_CHANNEL_OPTIONS.find((c) => c.id === plan.channel)?.title ?? plan.channel;
  const durationTitle =
    DATE_DURATION_OPTIONS.find((d) => d.id === plan.duration)?.label ?? plan.duration;
  const moodTitle =
    DATE_MOOD_OPTIONS.find((m) => m.id === plan.mood)?.title ?? plan.mood;
  const weatherTitle =
    DATE_WEATHER_OPTIONS.find((w) => w.id === plan.weather)?.title ?? plan.weather;
  const placeTitle =
    DATE_PLACE_OPTIONS.find((p) => p.id === plan.place)?.title ?? plan.place;
  const activityTitle =
    ROLEPLAY_ACTIVITY_OPTIONS.find((a) => a.id === plan.activity)?.title ??
    plan.activity;

  const lines: string[] = [];
  if (channelTitle) lines.push(`• Channel: ${channelTitle}`);
  if (plan.dayLabel || plan.timeLabel) {
    lines.push(
      `• When: ${[plan.dayLabel, plan.timeLabel].filter(Boolean).join(" @ ")}`
    );
  }
  if (durationTitle) lines.push(`• Duration: ${durationTitle}`);
  if (moodTitle) lines.push(`• Mood: ${moodTitle}`);
  if (weatherTitle) lines.push(`• Weather: ${weatherTitle}`);
  if (placeTitle) {
    const customNote = plan.customPlaceNote ? ` (${plan.customPlaceNote})` : "";
    lines.push(`• Place: ${placeTitle}${customNote}`);
  }
  if (plan.petName) lines.push(`• Call her: ${plan.petName}`);
  if (activityTitle) lines.push(`• Activity: ${activityTitle}`);
  if (plan.rojaNote) lines.push(`• Roja's Note: "${plan.rojaNote}"`);

  return lines.join("\n");
}

function formatStageName(stage: ExperienceStage): string {
  switch (stage) {
    case "flower-gate":
      return "Flower Gate";
    case "apology":
      return "Apology";
    case "forgive-trap":
      return "Forgive Trap";
    case "date-planner":
      return "Date Planner";
    case "date-pass":
      return "Date Pass";
  }
}

function buildNotificationMessage(
  event: TrackEvent,
  summary: SessionSummary
): string {
  const lines: string[] = [
    `🌹 Roja: ${event.label}`,
    `Stage: ${formatStageName(event.stage)}${
      event.value ? ` • Choice: ${event.value}` : ""
    }`,
    `Stats: No-dodges ${summary.noDodgeCount} • Forgiven: ${
      summary.forgiven ? "YES ❤️" : "Deciding"
    } • Taps: ${summary.eventCount}`,
  ];

  if (summary.deviceSummary) {
    lines.push(`Device: ${summary.deviceSummary}`);
  }

  const shouldIncludeDatePlan =
    event.type === "date_plan_finalized" ||
    event.type === "forgiven_accepted" ||
    event.type === "custom_note_updated";

  if (shouldIncludeDatePlan && summary.datePlan) {
    const planText = formatDatePlanSummary(summary.datePlan);
    if (planText) {
      lines.push("", "📅 Date Blueprint:", planText);
    }
  }

  const full = lines.join("\n");
  return full.length > 1900 ? `${full.slice(0, 1897)}...` : full;
}

/**
 * Node fetch rejects non-ISO-8859-1 characters (like emojis) in HTTP headers.
 */
function toAsciiHeaderValue(value: string, fallback: string): string {
  const cleaned = value
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || fallback).slice(0, 180);
}

async function sendNtfyNotification(
  event: TrackEvent,
  summary: SessionSummary,
  message: string
): Promise<void> {
  const topic = (process.env.NTFY_TOPIC || "").trim();
  if (!topic) return;

  const server = (process.env.NTFY_SERVER || "https://ntfy.sh")
    .trim()
    .replace(/\/+$/, "");
  const cleanTopic = topic.replace(/^\/+/, "");
  const url = `${server}/${encodeURIComponent(cleanTopic)}`;

  const isMilestone =
    event.type === "forgiven_accepted" || event.type === "date_plan_finalized";
  const tags =
    event.type === "forgiven_accepted"
      ? "rose,heart"
      : event.type === "date_plan_finalized"
        ? "rose,sparkles"
        : event.type === "no_button_dodged"
          ? "rose,laughing"
          : "rose";

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      Title: toAsciiHeaderValue(`Roja: ${event.label}`, "Roja Activity"),
      Priority: isMilestone ? "4" : "3",
      Tags: tags,
    },
    body: message,
    signal: AbortSignal.timeout(PUSH_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`ntfy returned ${res.status}`);
  }
}

async function sendTelegramNotification(message: string): Promise<void> {
  const token = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID || "").trim();
  if (!token || !chatId) return;

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: message,
      disable_web_page_preview: true,
    }),
    signal: AbortSignal.timeout(PUSH_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Telegram returned ${res.status}`);
  }
}

async function sendWebhookNotification(
  event: TrackEvent,
  summary: SessionSummary,
  message: string
): Promise<void> {
  const webhookUrl = (process.env.WEBHOOK_URL || "").trim();
  if (!webhookUrl) return;

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: message,
      event,
      sessionSummary: summary,
    }),
    signal: AbortSignal.timeout(PUSH_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`Webhook returned ${res.status}`);
  }
}

async function dispatchPushNotifications(
  event: TrackEvent,
  summary: SessionSummary
): Promise<void> {
  const status = getBackendStatus();
  const { ntfy, telegram, webhook } = status.notifications;
  if (!ntfy && !telegram && !webhook) return;

  const message = buildNotificationMessage(event, summary);
  const tasks: Promise<void>[] = [];

  if (ntfy) tasks.push(sendNtfyNotification(event, summary, message));
  if (telegram) tasks.push(sendTelegramNotification(message));
  if (webhook) tasks.push(sendWebhookNotification(event, summary, message));

  const results = await Promise.allSettled(tasks);
  for (const res of results) {
    if (res.status === "rejected") {
      console.error("Push notification channel failed:", res.reason);
    }
  }
}

// --- Public Store API ---

export async function recordTrackEvent(
  event: TrackEvent,
  options?: RecordOptions
): Promise<RecordTrackResult> {
  const status = getBackendStatus();
  let summary: SessionSummary;

  try {
    if (status.mode === "upstash-kv") {
      summary = await recordEventKv(event);
    } else if (status.mode === "supabase") {
      summary = await recordEventSupabase(event);
    } else if (status.mode === "vercel-blob") {
      summary = await recordEventBlob(event);
    } else {
      summary = await recordEventLocal(event);
    }
  } catch (err) {
    console.error(`Primary tracker persistence (${status.mode}) failed:`, err);
    summary = await recordEventLocal(event);
  }

  const notify = () => dispatchPushNotifications(event, summary);
  if (!options?.deferNotifications) {
    await notify();
  }

  return { event, summary, status, notify };
}

export async function getTrackerSnapshot(): Promise<TrackerSnapshot> {
  const status = getBackendStatus();

  try {
    if (status.mode === "upstash-kv") {
      const { events, sessions } = await getSnapshotKv();
      return { status, sessions, events };
    }
    if (status.mode === "supabase") {
      const { events, sessions } = await getSnapshotSupabase();
      return { status, sessions, events };
    }
    if (status.mode === "vercel-blob") {
      const { events, sessions } = await getSnapshotBlob();
      return { status, sessions, events };
    }
  } catch (err) {
    console.error(`Snapshot read (${status.mode}) failed:`, err);
  }

  const { events, sessions } = await getSnapshotLocal();
  return { status, sessions, events };
}

export async function clearTrackerData(): Promise<void> {
  const status = getBackendStatus();

  if (status.mode === "upstash-kv") {
    await clearKv();
    return;
  }
  if (status.mode === "supabase") {
    await clearSupabase();
    return;
  }
  if (status.mode === "vercel-blob") {
    await clearBlob();
    return;
  }

  await clearLocal();
}
