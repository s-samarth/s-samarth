# The Morning Paper

One Python script that turns 19 RSS feeds into a single static `today.html`: last 24 hours only, politics, courts, religion, war and violent crime filtered out, duplicates merged, raw headlines with no rewriting. It has nothing to do with the website in this repo; it just lives here.

## Run it

```bash
pip install feedparser requests
python morning-paper/paper.py            # writes morning-paper/today.html and today.json
python morning-paper/paper.py --email    # also writes today_email.html (email-safe digest)
```

Open `today.html` in a browser. Star (☆) headlines to shortlist them (saved in the browser's `localStorage`), then **Copy Shortlist** copies them as plain text: `Title (Source)` plus the link on the next line.

## Change what you see

Everything editable is in the `CONFIG` block at the top of `paper.py`:

| Setting | What it does |
| --- | --- |
| `SECTIONS`, `PULSE_FEED` | The feeds, grouped by section. Add a URL to a list to add a feed. |
| `BLOCKLIST` | Words that drop a headline (whole word, case-insensitive, plural "s" also matches). Checked against the headline and its summary. |
| `BLOCKED_SOURCES` | Publishers to drop entirely (Bioengineer.org floods the "study finds" search). |
| `MAX_PER_FEED`, `MAX_PER_SECTION`, `EMAIL_PER_SECTION` | How much you see, so one noisy feed can't take over a section. |
| `SIMILARITY` | Dedupe strictness: share of the shorter headline's words two headlines must share (and at least 3) to count as one story. Lower merges more. |

## How it works

1. Fetches every feed in parallel with a custom `User-Agent`, 15 s timeout. A failing feed is logged and listed in the page footer; the rest of the paper still builds.
2. Keeps entries published in the last 24 hours, strips the `- Publisher` suffix Google News adds, and takes the first sentence of the feed's own summary (dropped when it only repeats the headline).
3. Drops blocklisted headlines and sources, keeps the newest `MAX_PER_FEED` per feed.
4. Sorts newest first and drops near-duplicate headlines across all feeds (first seen wins).
5. Fills `template.html` (CSS and the star/shortlist/theme JS live there) and writes `today.json` for anything else that wants the data.

## Schedule it (8:15 AM IST, on your Mac)

1. `pip3 install feedparser requests`
2. Run `crontab -e`, add `15 8 * * * cd ~/path/to/s-samarth/morning-paper && /usr/bin/python3 paper.py >> paper.log 2>&1`, and save.
3. Grant `cron` Full Disk Access (System Settings › Privacy & Security) if the repo sits in Documents or Desktop.
4. Keep the Mac awake at that time: `sudo pmset repeat wake MTWRFSU 08:10:00`.
5. Bookmark `file:///…/morning-paper/today.html` as your new-tab page.

## The emailed edition

A Claude scheduled task runs this script every morning around 8:22 IST, so the mail lands at about 8:30. It sends `today_email.html` as the body (top 10 per section, no scripts, since email clients strip them) and attaches the full `today.html`. Manage or stop it from the scheduled tasks list in Claude.

## Known limits (build log)

- **Reddit returns an empty 404 feed to cloud/datacenter IPs** (seen 2026-12-13 from the scheduled task's environment) whatever the User-Agent. From a home connection it usually works. When it fails, the page footer says so; nothing else breaks.
- **Dedupe is word overlap, not meaning.** Two outlets that describe the same story with different words (e.g. "Pixar Up house" written two ways) both get through. Raising coverage further means embeddings, which this script avoids on purpose.
- **The blocklist is blunt.** "war" also drops "Star Wars", "court" drops "food court". Edit the list if a word costs you more than it saves.
- **ESPNcricinfo's feed redirects to cricinfo.com**; `requests` follows it, so no action needed.
