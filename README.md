# Live QR Survey (free stack)

Participants scan a QR → answer Q1 → Submit → "Next Question" → Q2. Admin sees live pie charts.

## Setup (~15 min)
1. Create a free project at supabase.com. SQL Editor → paste `schema.sql` → Run.
2. Project Settings → API: copy **Project URL** and **anon public key** into `config.js`.
3. In `config.js` also set `ADMIN_PASSCODE`, `QUESTIONS` text, `EXPECTED_PARTICIPANTS`.
4. Push this folder to a GitHub repo → Settings → Pages → deploy from `main` (or drag-drop the folder on Netlify / Cloudflare Pages).
5. Open `https://<site>/qr.html` on the projector (shows the QR). Open `https://<site>/admin.html` on your laptop.

Without Supabase keys the app runs in DEMO mode (data stays in the browser), which is good for a dry run.
To test locally: `python3 -m http.server 8000`.

## Event-day checklist / known scenarios
- Supabase free projects pause after ~1 week idle: open the dashboard the day before.
- Venue Wi-Fi may be weak: tell people to use mobile data. Failed submits show a message and can be retried.
- One vote per phone per question (localStorage id + DB unique constraint). Incognito/cleared storage = a second vote; acceptable for a room of 50.
- To re-run with a clean slate, change `SURVEY_ID` in `config.js` (no deletion needed).
- The anon key and passcode are visible in page source; the admin gate is a convenience, not security. Results are readable by anyone with the key. Don't use for sensitive data.
- Admin charts recompute from the DB on every event and every 4s, so a dropped websocket self-heals.
- Always test the QR scan from a real phone on mobile data before the event.
