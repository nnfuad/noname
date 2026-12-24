import type {
  DateChannel,
  DateDuration,
  DateMood,
  DatePlace,
  DateWeather,
  FlowerId,
  PetNameChoice,
  RoleplayActivity,
  RoseColorId,
} from "@/types/experience";

export const HER_FULL_NAME = "Enaya Islam Roja";
export const HER_SHORT_NAME = "Roja";

export const PET_NAMES = [
  { id: "Jan", label: "Jan", meaning: "My favorite name for you (please don't take it away)" },
  { id: "Sona Pakhi", label: "Sona Pakhi", meaning: "My golden little bird" },
  { id: "Baby", label: "Baby", meaning: "Always soft, always cherished" },
  { id: "Babe", label: "Babe", meaning: "Sweet, close, and all mine" },
] as const;

export const FLOWER_OPTIONS: Array<{
  id: FlowerId;
  name: string;
  emoji: string;
  wrongHint: string;
}> = [
  {
    id: "camelia",
    name: "Camelia",
    emoji: "🌺",
    wrongHint: "Camelia is delicate, Roja... but that's not the flower that steals your heart.",
  },
  {
    id: "dandelion",
    name: "Dandelion",
    emoji: "🌼",
    wrongHint: "Wishes float on dandelions, yet I know a far more royal bloom is yours!",
  },
  {
    id: "rose",
    name: "Rose",
    emoji: "🌹",
    wrongHint: "",
  },
  {
    id: "hibiscus",
    name: "Hibiscus",
    emoji: "🌸",
    wrongHint: "Pretty petals, wrong guess! Try the queen of every love story.",
  },
  {
    id: "marigold",
    name: "Marigold",
    emoji: "🏵️",
    wrongHint: "Golden and bright like your smile, but still not your #1 favourite!",
  },
  {
    id: "tulip",
    name: "Tulip",
    emoji: "🌷",
    wrongHint: "Close in romance, Roja — pick the timeless flower with thorns and velvet.",
  },
];

export const ROSE_COLOR_OPTIONS: Array<{
  id: RoseColorId;
  name: string;
  swatch: string;
  emoji: string;
  wrongHint: string;
}> = [
  {
    id: "white",
    name: "White Rose",
    swatch: "#F8FAFC",
    emoji: "🤍",
    wrongHint: "Pure and gentle, yes — yet your heart belongs to a deeper color.",
  },
  {
    id: "pink",
    name: "Pink Rose",
    swatch: "#F472B6",
    emoji: "🩷",
    wrongHint: "Sweet like you, Sona Pakhi, but think bolder and more passionate!",
  },
  {
    id: "yellow",
    name: "Yellow Rose",
    swatch: "#FACC15",
    emoji: "💛",
    wrongHint: "Yellow means friendship... and we are definitely way beyond just friends!",
  },
  {
    id: "red",
    name: "Red Rose",
    swatch: "#E11D48",
    emoji: "🌹",
    wrongHint: "",
  },
  {
    id: "blue",
    name: "Blue Rose",
    swatch: "#3B82F6",
    emoji: "💙",
    wrongHint: "Rare and mysterious, yet nothing beats the classic shade of love.",
  },
  {
    id: "peach",
    name: "Peach Rose",
    swatch: "#FB923C",
    emoji: "🧡",
    wrongHint: "Warm and soft, almost there... go for the deepest shade of romance!",
  },
];

export const DATE_CHANNEL_OPTIONS: Array<{
  id: DateChannel;
  title: string;
  subtitle: string;
  emoji: string;
}> = [
  {
    id: "voice-call",
    title: "Voice Call",
    subtitle: "Just your voice in my ears late at night",
    emoji: "📞",
  },
  {
    id: "video-call",
    title: "Video Call",
    subtitle: "So I can watch you smile & blush live",
    emoji: "📹",
  },
  {
    id: "cozy-chat",
    title: "Chat & Voice Notes",
    subtitle: "Poetic texts, sweet reels & soft voice notes",
    emoji: "💬",
  },
  {
    id: "hybrid",
    title: "Text First, Then Call",
    subtitle: "Ease in with texts, switch to call when ready",
    emoji: "✨",
  },
];

export const DATE_DAY_OPTIONS = [
  "Right After This",
  "Tonight",
  "Tomorrow Night",
  "This Weekend",
];

export const DATE_TIME_OPTIONS = [
  "8:30 PM",
  "9:30 PM",
  "10:30 PM",
  "11:30 PM",
  "12:00 AM",
];

export const DATE_DURATION_OPTIONS: Array<{
  id: DateDuration;
  label: string;
  detail: string;
}> = [
  { id: "30-min", label: "Sweet 30 Mins", detail: "Short & cute" },
  { id: "1-hour", label: "1+ Cozy Hour", detail: "Unrushed talk" },
  { id: "until-sleep", label: "Until We Fall Asleep", detail: "No clock limit" },
];

export const DATE_MOOD_OPTIONS: Array<{
  id: DateMood;
  title: string;
  subtitle: string;
  emoji: string;
}> = [
  {
    id: "soft-romantic",
    title: "Soft & Romantic",
    subtitle: "Warm compliments, gentle teasing & love",
    emoji: "🕯️",
  },
  {
    id: "playful-chaotic",
    title: "Playful & Flirty",
    subtitle: "Giggles, playful dares & inside jokes",
    emoji: "😏",
  },
  {
    id: "midnight-soul",
    title: "Deep Midnight Talk",
    subtitle: "Honest hearts, dreams & quiet closeness",
    emoji: "🌙",
  },
  {
    id: "dreamy-shy",
    title: "Shy & Dreamy",
    subtitle: "Slow whispers, blushing & butterflied pauses",
    emoji: "🦋",
  },
];

export const DATE_WEATHER_OPTIONS: Array<{
  id: DateWeather;
  title: string;
  subtitle: string;
  emoji: string;
  ambience: string;
}> = [
  {
    id: "midnight-rain",
    title: "Soft Midnight Rain",
    subtitle: "Raindrops tapping glass while we stay warm",
    emoji: "🌧️",
    ambience: "from-slate-950 via-rose-950/60 to-indigo-950",
  },
  {
    id: "starlit-breeze",
    title: "Starlit Night Breeze",
    subtitle: "A million stars above & cool midnight wind",
    emoji: "✨",
    ambience: "from-indigo-950 via-purple-950/70 to-rose-950",
  },
  {
    id: "golden-sunset",
    title: "Golden Hour Glow",
    subtitle: "Amber skies melting into rose pink clouds",
    emoji: "🌅",
    ambience: "from-rose-950 via-amber-950/60 to-fuchsia-950",
  },
  {
    id: "winter-fireplace",
    title: "Snow & Fireplace",
    subtitle: "Soft snow outside, warm cocoa inside",
    emoji: "❄️",
    ambience: "from-stone-950 via-rose-950/70 to-slate-900",
  },
];

export const DATE_PLACE_OPTIONS: Array<{
  id: DatePlace;
  title: string;
  subtitle: string;
  emoji: string;
  scenePrompt: string;
}> = [
  {
    id: "paris-cafe",
    title: "Rainy Corner Café",
    subtitle: "Two warm lattes, red roses & corner booth whispers",
    emoji: "☕",
    scenePrompt: "Candlelit window table for two with fresh red roses and warm pastries",
  },
  {
    id: "fairy-rooftop",
    title: "Fairy-Light Rooftop",
    subtitle: "City lights sparkling under string lights",
    emoji: "🌃",
    scenePrompt: "Private terrace draped in warm fairy lights overlooking the city skyline",
  },
  {
    id: "midnight-beach",
    title: "Moonlit Beach Walk",
    subtitle: "Barefoot on cool sand listening to soft waves",
    emoji: "🌊",
    scenePrompt: "Quiet shoreline glowing under silver moonlight with gentle ocean waves",
  },
  {
    id: "pillow-fort",
    title: "Cozy Blanket Fort",
    subtitle: "Fairy lights, dark chocolates & shared headphones",
    emoji: "🍿",
    scenePrompt: "Soft cushions, warm blankets, chocolates & cinema glow just for two",
  },
  {
    id: "mountain-train",
    title: "Midnight Train Cabin",
    subtitle: "Misty mountains passing outside our private window",
    emoji: "🚆",
    scenePrompt: "Vintage private sleeper cabin rolling smoothly beneath starry peaks",
  },
  {
    id: "custom",
    title: "Roja's Custom World",
    subtitle: "Tell me any dream spot you imagine",
    emoji: "💫",
    scenePrompt: "A custom dream world designed entirely by Enaya Islam Roja",
  },
];

export const PET_NAME_ROLEPLAY_OPTIONS: PetNameChoice[] = [
  "Jan",
  "Sona Pakhi",
  "Baby",
  "Babe",
  "All of them",
];

export const ROLEPLAY_ACTIVITY_OPTIONS: Array<{
  id: RoleplayActivity;
  title: string;
  subtitle: string;
  emoji: string;
}> = [
  {
    id: "20-questions",
    title: "Deep & Cute 20 Questions",
    subtitle: "Learn every little secret about each other",
    emoji: "💭",
  },
  {
    id: "virtual-dinner",
    title: "Virtual Rose & Chocolate Date",
    subtitle: "Roleplay ordering dessert & feeding bites",
    emoji: "🍫",
  },
  {
    id: "watch-party",
    title: "Cozy Watch Party",
    subtitle: "Press play together & react live",
    emoji: "🎬",
  },
  {
    id: "playlist-swap",
    title: "Midnight Song Swap",
    subtitle: "Trade songs that remind us of each other",
    emoji: "🎧",
  },
  {
    id: "bedtime-story",
    title: "Soft Voice Bedtime Story",
    subtitle: "I talk softly until your eyes get sleepy",
    emoji: "🌙",
  },
];
