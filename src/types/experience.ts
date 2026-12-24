export type ExperienceStage =
  | "flower-gate"
  | "apology"
  | "forgive-trap"
  | "date-planner"
  | "date-pass";

export type FlowerId =
  | "camelia"
  | "dandelion"
  | "rose"
  | "hibiscus"
  | "marigold"
  | "tulip";

export type RoseColorId =
  | "white"
  | "pink"
  | "yellow"
  | "red"
  | "blue"
  | "peach";

export type DateChannel =
  | "voice-call"
  | "video-call"
  | "cozy-chat"
  | "hybrid";

export type DateMood =
  | "soft-romantic"
  | "playful-chaotic"
  | "midnight-soul"
  | "dreamy-shy";

export type DateWeather =
  | "midnight-rain"
  | "starlit-breeze"
  | "golden-sunset"
  | "winter-fireplace";

export type DatePlace =
  | "paris-cafe"
  | "fairy-rooftop"
  | "midnight-beach"
  | "pillow-fort"
  | "mountain-train"
  | "custom";

export type DateDuration = "30-min" | "1-hour" | "until-sleep";

export type PetNameChoice =
  | "Jan"
  | "Sona Pakhi"
  | "Baby"
  | "Babe"
  | "All of them";

export type RoleplayActivity =
  | "20-questions"
  | "watch-party"
  | "virtual-dinner"
  | "playlist-swap"
  | "bedtime-story";

export interface DatePlan {
  channel: DateChannel;
  dayLabel: string;
  timeLabel: string;
  duration: DateDuration;
  mood: DateMood;
  weather: DateWeather;
  place: DatePlace;
  customPlaceNote?: string;
  petName: PetNameChoice;
  activity: RoleplayActivity;
  rojaNote?: string;
}

export type TrackEventType =
  | "page_opened"
  | "stage_viewed"
  | "flower_wrong"
  | "flower_rose_unlocked"
  | "rose_color_wrong"
  | "rose_red_correct"
  | "promise_card_tapped"
  | "apology_continue"
  | "no_button_dodged"
  | "angry_slider_moved"
  | "bribe_chocolate_tapped"
  | "forgiven_accepted"
  | "date_option_selected"
  | "date_plan_finalized"
  | "extra_love_sent"
  | "shower_triggered"
  | "custom_note_updated";

export interface TrackEvent {
  id: string;
  sessionId: string;
  timestamp: string;
  type: TrackEventType;
  stage: ExperienceStage;
  label: string;
  value?: string;
  metadata?: Record<string, string | number | boolean>;
  userAgent?: string;
  deviceSummary?: string;
  datePlanSnapshot?: Partial<DatePlan>;
}

export interface SessionSummary {
  sessionId: string;
  startedAt: string;
  lastActiveAt: string;
  currentStage: ExperienceStage;
  wrongFlowerAttempts: string[];
  wrongRoseAttempts: string[];
  noDodgeCount: number;
  forgiven: boolean;
  forgivenAt?: string;
  extraLoveCount: number;
  datePlan?: Partial<DatePlan>;
  deviceSummary?: string;
  eventCount: number;
}

export interface TrackerBackendStatus {
  mode:
    | "upstash-kv"
    | "supabase"
    | "vercel-blob"
    | "local-file"
    | "memory-ephemeral";
  persistentOnVercel: boolean;
  notifications: {
    ntfy: boolean;
    telegram: boolean;
    webhook: boolean;
  };
}

export interface TrackerSnapshot {
  status: TrackerBackendStatus;
  sessions: SessionSummary[];
  events: TrackEvent[];
}

export type CelebrateKind = "tap" | "wrong" | "unlock" | "celebrate" | "heartbeat" | "dodge";

export interface CelebrateOptions {
  haptic?: CelebrateKind;
  shower?: "gentle" | "burst" | "grand";
  theme?: "roses" | "chocolates" | "love" | "all";
}

export type CelebrateFn = (options?: CelebrateOptions) => void;

export type TrackFn = (params: {
  type: TrackEventType;
  stage?: ExperienceStage;
  label: string;
  value?: string;
  metadata?: Record<string, string | number | boolean>;
  datePlanSnapshot?: Partial<DatePlan>;
}) => void;
