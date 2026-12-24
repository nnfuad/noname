# For Enaya Islam Roja 🌹

A mobile-first, velvety crimson interactive apology & online roleplay date planner crafted for **Enaya Islam Roja** — complete with synthesized Web Audio chimes, iOS/Android tactile feedback, rose/chocolate confetti showers, dynamic roleplay skies, and a real-time click & date-blueprint tracker.

---

## Experience Stages (`/`)

1. **Secret Flower Lock (`FlowerGateStep`)** — Two-stage petal lock: guess her favourite flower (**Rose**), then unlock the nested lock inside (**Red Rose**). Wrong picks shake with sweet custom hints.
2. **Heartfelt Apology (`ApologyStep`)** — Sincere note honoring the past 2 days together, a Pet-Name License status board (`Jan`, `Sona Pakhi`, `Baby`, `Babe`), and 3 interactive promise cards to unlock.
3. **Playful Forgiveness Trap (`ForgiveTrapStep`)** — Growing glowing `"Yes, I forgive you, Jan ❤️"` button, a `"chocolate bribe"` booster, a bounded runaway `"No"` button that dodges 5 times before morphing into `"Fine! Give me hugs & forgive you 🥹❤️"`, and a magnetic anger meter that snaps back to `0%`.
4. **Online Roleplay Date Studio (`DatePlannerStep`)** — 6-step director's seat wizard where Roja picks the channel (Voice/Video/Chat), day/time/duration, mood, **live animated weather backdrop** (`Soft Midnight Rain`, `Starlit Night Breeze`, `Golden Hour Glow`, `Snow & Fireplace`), roleplay spot + custom world note, pet name, activity, and her secret note.
5. **VIP Date Boarding Pass (`DatePassStep`)** — Animated luxury ticket displaying her entire date scene, one-tap copyable summary, and live extra love buttons (`🌹`, `🍫`, `💋`) that ping your phone anytime.

### Mobile HUD & Persistence

- Top HUD shows 5-step progress petals, a sound chime mute/unmute toggle, and a quick `🌹🍫` shower button.
- Progress is automatically saved in `localStorage` (`roja_experience_state_v1`) so accidental mobile refreshes preserve her stage and date blueprint, with a subtle `"Replay from start"` control at the bottom.

---

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Interactive mobile experience for Roja |
| `/tracker` | Creator live dashboard (3-second auto-polling click stream, wrong attempts, No-dodge count, and her live Roleplay Date Blueprint) |
| `/api/track` | Telemetry ingestion (`POST`), snapshot fetch (`GET`), and clear (`DELETE`) |

---

## Local Development

```bash
npm install
npm run dev
```

Open:
- Experience: [http://localhost:3000](http://localhost:3000)
- Live Tracker: [http://localhost:3000/tracker](http://localhost:3000/tracker)

Locally (without external DB env vars), telemetry persists automatically to `.data/roja-tracker.json`.

### Quality Checks

```bash
npm run typecheck
npm run lint
npm run build
```

---

## Vercel Deployment & Instant Live Tracking Setup

Deploy to Vercel (`vercel` or Git integration). Because Vercel serverless functions have an ephemeral filesystem, configure at least **one push channel** and/or **persistent database** in **Vercel → Project Settings → Environment Variables**.

### Option 1: Fastest 30-Second Phone Push Alerts (No Database Required)

1. Install the free **ntfy** app on iOS or Android.
2. Subscribe to a secret hard-to-guess topic name (for example: `enaya-roja-rose-2026`).
3. Add in Vercel Environment Variables:
   ```env
   NTFY_TOPIC=enaya-roja-rose-2026
   NTFY_SERVER=https://ntfy.sh
   ```
4. Redeploy — every tap (wrong flowers, `"No"` dodges, forgiveness, date choices, extra love taps) pushes straight to your phone in real time.

### Option 2: Persistent `/tracker` History via Private Vercel Blob (Built-In)

Create a Private Vercel Blob store and attach it to the project — Vercel automatically injects `BLOB_READ_WRITE_TOKEN`, and every click event persists durably across serverless cold starts.

### Option 3: Persistent `/tracker` History via Upstash Redis / Vercel KV

Connect Upstash Redis / Vercel KV in the Vercel Marketplace (or create a free Redis database at [upstash.com](https://upstash.com)) and set:

```env
KV_REST_API_URL=https://...
KV_REST_API_TOKEN=...
```

*(Alternatively, `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are also automatically detected.)*

### Option 3: Persistent `/tracker` History via Supabase

Create a table named `roja_events` in the Supabase SQL Editor:

```sql
create table if not exists public.roja_events (
  id text primary key,
  session_id text not null,
  "timestamp" timestamptz not null,
  type text not null,
  stage text not null,
  label text not null,
  value text,
  payload jsonb not null
);

create index if not exists roja_events_session_ts_idx
  on public.roja_events (session_id, "timestamp" asc);

create index if not exists roja_events_ts_desc_idx
  on public.roja_events ("timestamp" desc);
```

Then set in Vercel Environment Variables:

```env
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

### Option 4: Telegram or Discord/Slack Alerts

- **Telegram**: Create a bot via `@BotFather`, get your chat ID, and set `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`.
- **Discord / Webhook**: Set `WEBHOOK_URL` to any Discord webhook URL or custom JSON endpoint.

### Optional: Lock `/tracker` with a Passphrase

Set `TRACKER_SECRET=your-secret-passphrase` in Vercel. `/tracker` will prompt for your key (or open directly via `/tracker?key=your-secret-passphrase`), while `/` remains completely open for Roja.
