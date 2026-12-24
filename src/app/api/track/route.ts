import crypto from "node:crypto";
import { after, type NextRequest, NextResponse } from "next/server";
import {
  DATE_CHANNEL_OPTIONS,
  DATE_DURATION_OPTIONS,
  DATE_MOOD_OPTIONS,
  DATE_PLACE_OPTIONS,
  DATE_WEATHER_OPTIONS,
  PET_NAME_ROLEPLAY_OPTIONS,
  ROLEPLAY_ACTIVITY_OPTIONS,
} from "@/lib/constants";
import {
  clearTrackerData,
  getTrackerSnapshot,
  recordTrackEvent,
} from "@/lib/tracker-store";
import type {
  DateChannel,
  DateDuration,
  DateMood,
  DatePlace,
  DatePlan,
  DateWeather,
  ExperienceStage,
  PetNameChoice,
  RoleplayActivity,
  TrackEvent,
  TrackEventType,
} from "@/types/experience";

export const dynamic = "force-dynamic";

const VALID_STAGES = new Set<ExperienceStage>([
  "flower-gate",
  "apology",
  "forgive-trap",
  "date-planner",
  "date-pass",
]);

const VALID_EVENT_TYPES = new Set<TrackEventType>([
  "page_opened",
  "stage_viewed",
  "flower_wrong",
  "flower_rose_unlocked",
  "rose_color_wrong",
  "rose_red_correct",
  "promise_card_tapped",
  "apology_continue",
  "no_button_dodged",
  "angry_slider_moved",
  "bribe_chocolate_tapped",
  "forgiven_accepted",
  "date_option_selected",
  "date_plan_finalized",
  "extra_love_sent",
  "shower_triggered",
  "custom_note_updated",
]);

const VALID_CHANNELS = new Set<DateChannel>(
  DATE_CHANNEL_OPTIONS.map((o) => o.id)
);
const VALID_DURATIONS = new Set<DateDuration>(
  DATE_DURATION_OPTIONS.map((o) => o.id)
);
const VALID_MOODS = new Set<DateMood>(DATE_MOOD_OPTIONS.map((o) => o.id));
const VALID_WEATHERS = new Set<DateWeather>(
  DATE_WEATHER_OPTIONS.map((o) => o.id)
);
const VALID_PLACES = new Set<DatePlace>(DATE_PLACE_OPTIONS.map((o) => o.id));
const VALID_PET_NAMES = new Set<PetNameChoice>(PET_NAME_ROLEPLAY_OPTIONS);
const VALID_ACTIVITIES = new Set<RoleplayActivity>(
  ROLEPLAY_ACTIVITY_OPTIONS.map((o) => o.id)
);

function clampString(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== "string") return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function sanitizeMetadata(
  raw: unknown
): Record<string, string | number | boolean> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;

  const out: Record<string, string | number | boolean> = {};
  let count = 0;

  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 20) break;
    const key = k.trim().slice(0, 60);
    if (!key) continue;

    if (typeof v === "string") {
      out[key] = v.slice(0, 300);
      count += 1;
    } else if (typeof v === "number" && Number.isFinite(v)) {
      out[key] = v;
      count += 1;
    } else if (typeof v === "boolean") {
      out[key] = v;
      count += 1;
    }
  }

  return count > 0 ? out : undefined;
}

function sanitizeDatePlanSnapshot(raw: unknown): Partial<DatePlan> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;

  const input = raw as Record<string, unknown>;
  const snap: Partial<DatePlan> = {};

  if (typeof input.channel === "string" && VALID_CHANNELS.has(input.channel as DateChannel)) {
    snap.channel = input.channel as DateChannel;
  }
  const dayLabel = clampString(input.dayLabel, 100);
  if (dayLabel) snap.dayLabel = dayLabel;

  const timeLabel = clampString(input.timeLabel, 100);
  if (timeLabel) snap.timeLabel = timeLabel;

  if (
    typeof input.duration === "string" &&
    VALID_DURATIONS.has(input.duration as DateDuration)
  ) {
    snap.duration = input.duration as DateDuration;
  }
  if (typeof input.mood === "string" && VALID_MOODS.has(input.mood as DateMood)) {
    snap.mood = input.mood as DateMood;
  }
  if (
    typeof input.weather === "string" &&
    VALID_WEATHERS.has(input.weather as DateWeather)
  ) {
    snap.weather = input.weather as DateWeather;
  }
  if (typeof input.place === "string" && VALID_PLACES.has(input.place as DatePlace)) {
    snap.place = input.place as DatePlace;
  }
  if (typeof input.customPlaceNote === "string") {
    snap.customPlaceNote = input.customPlaceNote.trim().slice(0, 1000);
  }
  if (
    typeof input.petName === "string" &&
    VALID_PET_NAMES.has(input.petName as PetNameChoice)
  ) {
    snap.petName = input.petName as PetNameChoice;
  }
  if (
    typeof input.activity === "string" &&
    VALID_ACTIVITIES.has(input.activity as RoleplayActivity)
  ) {
    snap.activity = input.activity as RoleplayActivity;
  }
  if (typeof input.rojaNote === "string") {
    snap.rojaNote = input.rojaNote.trim().slice(0, 1000);
  }

  return Object.keys(snap).length > 0 ? snap : undefined;
}

function resolveTimestamp(raw: unknown): string {
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    if (
      !Number.isNaN(parsed) &&
      Math.abs(parsed - Date.now()) < 1000 * 60 * 60 * 24
    ) {
      return new Date(parsed).toISOString();
    }
  }
  return new Date().toISOString();
}

function isTrackerAuthorized(request: NextRequest): boolean {
  const secret = (process.env.TRACKER_SECRET || "").trim();
  if (!secret) return true;

  const provided = (
    request.headers.get("x-tracker-key") ||
    request.nextUrl.searchParams.get("key") ||
    ""
  ).trim();

  if (!provided) return false;

  const secretBuf = Buffer.from(secret, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");

  if (secretBuf.length !== providedBuf.length) return false;
  return crypto.timingSafeEqual(secretBuf, providedBuf);
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "Expected JSON object" }, { status: 400 });
  }

  const raw = body as Record<string, unknown>;

  if (
    typeof raw.type !== "string" ||
    !VALID_EVENT_TYPES.has(raw.type as TrackEventType)
  ) {
    return NextResponse.json({ error: "Invalid event type" }, { status: 400 });
  }

  if (
    typeof raw.stage !== "string" ||
    !VALID_STAGES.has(raw.stage as ExperienceStage)
  ) {
    return NextResponse.json({ error: "Invalid stage" }, { status: 400 });
  }

  const label = clampString(raw.label, 200);
  if (!label) {
    return NextResponse.json({ error: "Label is required" }, { status: 400 });
  }

  const sessionId =
    clampString(raw.sessionId, 120) ?? `roja-${crypto.randomUUID()}`;
  const value = clampString(raw.value, 500);
  const deviceSummary = clampString(raw.deviceSummary, 120);
  const userAgent = clampString(request.headers.get("user-agent"), 300);

  const event: TrackEvent = {
    id: crypto.randomUUID(),
    sessionId,
    timestamp: resolveTimestamp(raw.timestamp),
    type: raw.type as TrackEventType,
    stage: raw.stage as ExperienceStage,
    label,
    ...(value !== undefined ? { value } : {}),
    ...(deviceSummary !== undefined ? { deviceSummary } : {}),
    ...(userAgent !== undefined ? { userAgent } : {}),
    ...(sanitizeMetadata(raw.metadata)
      ? { metadata: sanitizeMetadata(raw.metadata) }
      : {}),
    ...(sanitizeDatePlanSnapshot(raw.datePlanSnapshot)
      ? { datePlanSnapshot: sanitizeDatePlanSnapshot(raw.datePlanSnapshot) }
      : {}),
  };

  const result = await recordTrackEvent(event, { deferNotifications: true });

  try {
    after(async () => {
      await result.notify();
    });
  } catch {
    await result.notify();
  }

  return NextResponse.json(
    {
      ok: true,
      id: event.id,
      status: result.status,
    },
    { status: 200 }
  );
}

export async function GET(request: NextRequest) {
  if (!isTrackerAuthorized(request)) {
    return NextResponse.json(
      { error: "Tracker key required" },
      { status: 401 }
    );
  }

  const snapshot = await getTrackerSnapshot();
  return NextResponse.json(snapshot, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function DELETE(request: NextRequest) {
  if (!isTrackerAuthorized(request)) {
    return NextResponse.json(
      { error: "Tracker key required" },
      { status: 401 }
    );
  }

  await clearTrackerData();
  return NextResponse.json({ ok: true }, { status: 200 });
}
