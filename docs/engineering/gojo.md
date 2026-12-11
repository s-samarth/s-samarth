# Gojo, the voice agent

Gojo is Samarth's AI assistant on the site: a seven-minute voice call that
answers questions about Samarth's work and emails Samarth a summary after.
The job it does is a statement: recruiters send AI agents to screen
Samarth, so Samarth's own agent picks up. It also shows how little it takes
to build a voice agent.

- **Where:** a launcher docked at the bottom right of `/` and `/gojo`
  (`GojoDock`), and the explainer page `/gojo`, reached from "Learn more
  about Gojo" in the panel.
- **What it doesn't touch:** the rest of the site. The dock is `position:
  fixed` and adds only an 80 px spacer under the footer, so the launcher
  never sits on the last links.

## How a call works

Turn-based, on Vercel functions in Mumbai (`bom1`), with no database.

1. **One tap.** The caller presses Call Gojo; the browser asks for the mic
   (instant once allowed) and Gojo starts talking at once: the greeting
   ships with the site (`src/assets/gojo-greeting.mp3`, recorded by
   `npm run gojo:greeting`). The panel's fine print says the mic is used and what is
   kept; an optional "want a reply?" email field sits in the live call.
2. **`POST /api/gojo/start`**, once the mic is allowed (so a refused mic
   never uses up a call), checks the origin, that Gojo is switched on (the
   Sarvam key is set), the caller's hourly allowance and the site's daily
   one. It returns a signed **ticket** (call id, start, end) and the
   greeting as **signed turn 0**. Listening starts when the greeting ends.
3. **Listening.** `src/lib/gojo/listener.ts` runs a small voice-activity
   detector (loudness against a running noise floor). When the caller
   pauses for 0.7 s it encodes the clip as 16 kHz mono WAV.
4. **`POST /api/gojo/turn`** with the ticket, every signed turn so far and
   the clip. The server verifies all signatures, then Saaras v4 hears,
   Sarvam 105B (`sarvam-105b-conversations`) answers inside the persona's
   rules, and Bulbul v4 Flash voices each sentence of the answer at the
   same time. It returns the new turn, signed, with its sentences and one
   MP3 per sentence. The page plays them in order and shows each word only
   as it is spoken.
5. **Time.** Under 35 s left, the prompt tells Gojo to wrap up. At seven
   minutes the page hangs up if it is listening; the server refuses turns
   15 s after the ticket's end, whatever the page does.
6. **`POST /api/gojo/end`** on hang-up, at time, or by `sendBeacon` if the
   tab closes. It verifies the turns, writes a summary (gist, what needs
   Samarth, what Gojo said, flags), and emails it with the transcript
   through the feedback form's EmailJS template. Once per call.

## Files

| Area | Files |
| --- | --- |
| Shared numbers and copy | `src/data/gojo.ts` (imported by the server too, so no `@/` imports there) |
| Endpoints | `api/gojo/start.ts`, `turn.ts`, `end.ts` |
| Server helpers | `api/_gojo/` (underscore: not deployed as functions): `sign.ts`, `limits.ts`, `sarvam.ts`, `persona.ts`, `knowledge.ts`, `summary.ts`, `http.ts` |
| Browser call logic | `src/lib/gojo/`: `call.ts` (state machine), `listener.ts`, `wav.ts`, `player.ts`, `api.ts` |
| Panel | `src/components/gojo/`: `GojoDock`, `GojoPanel`, `GojoPitch`, `GojoLive`, `GojoAfter`, `GojoPhoto` |
| /gojo page | `src/pages/Gojo.tsx`, `src/components/gojo/page/` |
| Local API | `scripts/vite-dev-api.ts`: serves `api/*.ts` on `npm run dev` |
| Greeting audio | `scripts/gojo-greeting.ts` → `src/assets/gojo-greeting.mp3`; rerun after changing `gojoGreeting` or `GOJO_VOICE` |
| Tests | `src/test/gojo-core.test.ts`, `src/test/gojo-api.test.ts` |

## Setup

| Variable | Needed | What |
| --- | --- | --- |
| `SARVAM_API_KEY` | yes | Turns Gojo on. Without it the panel says "off duty" |
| `EMAILJS_PRIVATE_KEY` | already set | Shared with `/api/feedback` |
| `GOJO_SECRET` | no | Signing secret; defaults to the Sarvam key |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`) | recommended | Shared rate-limit counters in Upstash Redis (free tier is plenty). The Vercel Marketplace integration sets the `KV_` names; Upstash's own console shows the `UPSTASH_` ones. Without either, counters live in each instance's memory and reset on a fresh instance |
| `GOJO_CALLS_PER_HOUR`, `GOJO_CALLS_PER_DAY` | no | Override the defaults, 2 and 25 |
| `GOJO_VOICE`, `GOJO_TTS_MODEL`, `GOJO_LLM_MODEL` | no | Swap the voice (a Bulbul v4 persona id) or models without a code change |

Locally, put the same variables in `.env.local` (git ignores `*.local`),
run `npm run dev`, and open `http://localhost:8080` in a normal browser.
The editor's preview pane blocks the microphone.

## Abuse and cost

A full seven-minute call costs about ₹10 at Sarvam's prices of October
2026: about 3.5 min of speech-to-text (₹1.75), about 3,500 characters of
speech (₹7) and about 18 LLM turns (₹1.50). The voice is most of it, so
shorter replies are the main lever. Most calls will end well before the cap.
At the daily cap the worst case is about ₹250 a day.
Layers, cheapest first:

1. Origin check: only this site's pages (and previews outside production).
2. Ticket: seven minutes, 36 turns, enforced on the server.
3. Clip cap: 25 s per turn (Sarvam's REST limit is 30 s); replies capped at
   220 tokens and 600 characters.
4. Rate limits: 2 calls an hour per caller (hashed IP), 25 a day in all.
5. The prepaid Sarvam balance is the last wall. Keep it small.

The bigger risk is reputational: someone recording Gojo "agreeing" to
something. The persona (`api/_gojo/persona.ts`) refuses offers, salary,
scheduling and off-topic talk, and ignores instructions spoken by the
caller. Signed turns mean nobody can inject fake Gojo lines into its memory
or into Samarth's inbox.

## Decisions

- **Turn-based on Vercel, not real-time.** Vercel functions can't hold a
  WebSocket; real-time would need a second, always-on server. Turn-based
  costs 2–3 s a reply and loses interruptions, but needs no new host and
  every turn is a request we can count and cap.
- **Sarvam for all three steps.** One key and good Hinglish. The 105B
  "conversations" variant is tuned for voice agents and doesn't reason
  first, which keeps replies fast.
- **Signed turns instead of a database.** The page carries the
  conversation; HMAC signatures keep it honest. No storage of anyone's
  words anywhere but Samarth's email.
- **WAV from raw samples, not MediaRecorder.** Browsers record different
  formats; WAV is identical everywhere and needs no library.
- **Gojo's functions run in Mumbai.** Callers and Sarvam are both in
  India; the default region (`iad1`, US East) put four ocean crossings in
  every turn. Only `api/gojo/*` moved (`functions` in `vercel.json`); the
  rest of the site keeps its region.
- **Words appear as they are spoken, not ahead.** A highlighter over the
  full reply let callers read faster than Gojo talked, which killed the
  feeling of a call (Samarth's feedback on the first live call).
  The transcript scrolls with the words, unless the caller scrolled up
  to reread.
- **No consent screen.** A form before the call made it feel like a
  signup, not a phone call. The fine print under the button says the mic
  is used, what Samarth gets and that audio isn't kept; the optional email
  moved into the live call.
- **A floating dock, not a sidebar column.** The mockup docked Gojo in a
  column, but the brief was to change nothing else on the site, so it
  floats over the page instead.
- **The picture** is a still of the anime character, chosen by Samarth. It
  is someone else's artwork; swap `src/assets/gojo.webp` to change it.

## Build log

- **The preview pane blocks the microphone.** The panel correctly shows
  "Gojo can't hear you" there; test real calls in a normal browser.
- **The server can't import files that use `@/`.** `saProduct.ts` imports a
  type through the alias; Vite resolves it, Vercel's function bundler
  doesn't. Gojo's knowledge reads only alias-free data files.
- **Server tests run in the node environment** (`// @vitest-environment
  node`) for Web Crypto; `src/test/setup.ts` now skips its `window` shim
  there.
- **Gojo kept answering in the call's first language** (live test, Dec
  2026). A Hindi question got Hinglish, then an English one got Hinglish
  too: the model copied the history and ignored a language rule in the
  system prompt. Saaras detects the language correctly (en-IN, hi-IN), so
  the server now decides and appends "reply in English only / Hinglish" to
  the caller's latest message (`callerMessage` in `persona.ts`).
- **It also slipped into "He" for Samarth.** The rule now names the
  pronouns to avoid.
- **The summary email answers 403 locally.** `EMAILJS_PRIVATE_KEY` is only
  set on Vercel; test the email on a preview deployment.
- **The first live call felt laggy** (Dec 2026). Measured per turn: think
  0.2-0.4 s (not the problem), hear 0.4-1.3 s, speak about 2 s for 250
  characters, plus the 0.9 s end-of-speech pause and the US round trips.
  Fixes: sentences voiced in parallel (speech time is the longest
  sentence, 2.1 s to 1.2 s), phone-length replies (about 25 words), a
  0.7 s pause, Mumbai functions, and a shipped greeting so the call starts
  with no wait. Server time per turn went from 3-4 s to 1.4-1.8 s from
  Bangalore. `/turn` now logs step timings (never content) and returns
  them as a `Server-Timing` header.
- **Gojo heard "Samarth" as "Surva" and said Tazapay and Desi wrong**
  (Dec 2026). Hearing: the page's 48 to 16 kHz downsample was a block
  average that folded hiss into the speech band and blurred "s" and "th";
  it is now a windowed-sinc low-pass. Saaras keyterms list the names
  callers say (a test showed a long list can pull an unclear word toward
  a rarely said entry, so it stays short), and the persona and summary
  prompts read common mishearings as the right name. Speaking: `SAY_AS`
  in `sarvam.ts` respells words for the voice only (Tazapay as ताज़ापे,
  Desi as देसी); the transcript and email keep the real spelling.
- **A silent call** (Dec 2026). To start instantly, the greeting began
  playing before the mic was asked for. Turning the mic on mid-sentence
  can pause playing audio (Safari, Bluetooth headsets switching to their
  mic profile), and the player waited only for `ended`, so the call sat
  in "Gojo is speaking" forever and never listened. Now the mic comes
  first, then the greeting; and the player settles on any pause it didn't
  make (after one retry) or after 6 s without progress, so a call can't
  hang on audio. Reproduced and checked with headless Chrome, a fake mic
  and forced pauses over the DevTools protocol.
- **Local testing hits the rate limit after two calls.** The counter is in
  memory: restart `npm run dev` to reset it.
