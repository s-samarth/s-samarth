#!/usr/bin/env python3
"""The Morning Paper: a static, filtered daily newspaper built from RSS feeds.

    pip install feedparser requests
    python paper.py                 # writes today.html (+ today.json) next to this file
    python paper.py --email         # also writes today_email.html, an email-safe digest
    python paper.py --out-dir /tmp  # write somewhere else

No LLM, no rewriting: raw headlines, a first-sentence summary, a link to the source.
"""
from __future__ import annotations

import argparse
import html
import json
import logging
import re
from concurrent.futures import ThreadPoolExecutor
from dataclasses import asdict, dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote_plus, urlparse
from zoneinfo import ZoneInfo

import feedparser
import requests

# ================================ CONFIG ================================
GN = "https://news.google.com/rss/search?hl=en-IN&gl=IN&ceid=IN:en&q="
SECTIONS: dict[str, list[str]] = {
    "Consumer, Tech & Corporate": [
        "https://www.livemint.com/rss/industry",
        "https://www.livemint.com/rss/technology",
        "https://economictimes.indiatimes.com/tech/rssfeeds/13357270.cms",
        "https://economictimes.indiatimes.com/industry/rssfeeds/13352306.cms",
        "https://inc42.com/feed/",
        GN + "%22CEO+says%22+OR+%22founder+says%22",
        GN + "%22platform+fee%22+OR+%22airline+passenger%22",
    ],
    "Weird, Offbeat & Studies": [
        "https://www.hindustantimes.com/feeds/rss/trending/rssfeed.xml",
        "https://www.sciencedaily.com/rss/strange_offbeat.xml",
        "https://www.sciencedaily.com/rss/mind_brain.xml",
        "https://www.reddit.com/r/notthepyaaz/new/.rss",
        "https://www.reddit.com/r/nottheonion/new/.rss",
        GN + "site:apnews.com+oddities",
        GN + "%22study+finds%22",
        GN + "%22Guinness+World+Record%22",
    ],
    "Sports & Pop Culture": [
        "https://www.espncricinfo.com/rss/content/story/feeds/6.xml",
        "https://www.hindustantimes.com/feeds/rss/sports/rssfeed.xml",
        "https://www.hindustantimes.com/feeds/rss/lifestyle/rssfeed.xml",
        "https://www.hindustantimes.com/feeds/rss/entertainment/rssfeed.xml",
    ],
}
PULSE_FEED = "https://trends.google.com/trending/rss?geo=IN"

# Case-insensitive, whole words (a trailing "s" also matches). Checked against headline + summary.
BLOCKLIST: list[str] = [
    # Indian politics
    "BJP", "Congress", "AAP", "TMC", "DMK", "AIADMK", "Shiv Sena", "NCP", "JDU", "RJD", "BRS",
    "Samajwadi", "BSP", "CPI", "CPM", "INDIA bloc", "NDA", "Modi", "Rahul Gandhi", "Priyanka Gandhi",
    "Amit Shah", "Kejriwal", "Mamata", "Yogi Adityanath", "Owaisi", "Nitish Kumar", "Siddaramaiah",
    "Stalin", "chief minister", "CM", "minister", "MLA", "MP", "MPs", "opposition", "politic",
    "political", "politician", "election", "electoral", "poll", "voter", "vote", "ballot", "bypoll",
    "parliament", "Lok Sabha", "Rajya Sabha", "assembly polls",
    # Courts
    "court", "Supreme Court", "High Court", "SC", "HC", "PIL", "judge", "judiciary", "verdict",
    "bail", "petition", "CJI",
    # Religion / communal
    "religion", "religious", "communal", "Hindu", "Muslim", "Christian", "Sikh", "temple", "mosque",
    "church", "masjid", "mandir", "Hindutva", "blasphemy",
    # War / terror
    "war", "warfare", "terror", "terrorist", "terrorism", "militant", "airstrike", "missile",
    "Operation Sindoor", "ceasefire", "insurgent", "Gaza", "Hamas", "Hezbollah",
    # Violent crime / death
    "murder", "murdered", "killed", "killing", "rape", "raped", "suicide", "assault", "assaulted",
    "fatal", "fatal crash", "stabbed", "shot dead", "lynch", "lynching", "dies", "death toll",
]

BLOCKED_SOURCES = {"Bioengineer.org"}  # publishers to drop (exact name as shown on the page)

WINDOW_HOURS = 24        # freshness window
MAX_PER_FEED = 6         # newest N per feed, so one noisy feed can't flood a section
MAX_PER_SECTION = 30     # items per section on the page
EMAIL_PER_SECTION = 10   # items per section in the email digest
PULSE_COUNT = 15         # trending searches shown
SIMILARITY = 0.6         # share of the shorter headline's words that marks the same story
TIMEOUT = 15             # seconds per feed
USER_AGENT = "python:morning-paper:v1.0 (personal RSS reader)"
SOURCE_NAMES = {
    "livemint": "Mint", "economictimes": "ET", "inc42": "Inc42", "hindustantimes": "HT",
    "sciencedaily": "ScienceDaily", "espncricinfo": "ESPNcricinfo", "cricinfo": "ESPNcricinfo",
}
IST = ZoneInfo("Asia/Kolkata")
# ========================================================================

HERE = Path(__file__).resolve().parent
log = logging.getLogger("paper")
BLOCK_RE = re.compile(r"\b(?:" + "|".join(map(re.escape, BLOCKLIST)) + r")s?\b", re.IGNORECASE)
STOPWORDS = frozenset((  # noqa: SIM905 (a word string is easier to edit)
    "the a an of to in on for and or is are was with at by from as its it this that after over into "
    "new says say said will be has have how why what who you your when more watch "
    "study finds find ceo founder guinness world record"  # words the search feeds share by design
).split())


@dataclass
class Item:
    """One headline on the page."""

    section: str
    title: str
    url: str
    source: str
    published: datetime
    summary: str


def fetch(url: str) -> tuple[str, feedparser.FeedParserDict | None, str]:
    """Download and parse one feed. Never raises: returns (url, feed or None, error)."""
    try:
        resp = requests.get(url, headers={"User-Agent": USER_AGENT}, timeout=TIMEOUT)
        resp.raise_for_status()
        feed = feedparser.parse(resp.content)
        if not feed.entries:
            raise ValueError("no entries (blocked, empty or not a feed)")
        return url, feed, ""
    except Exception as exc:  # noqa: BLE001 (one bad feed must not sink the paper)
        log.warning("FAILED %s: %s", url, exc)
        return url, None, str(exc)[:160]


def clean(raw: str) -> str:
    """Strip HTML tags and entities, collapse whitespace."""
    text = html.unescape(re.sub(r"<[^>]+>", " ", raw or ""))
    return re.sub(r"\s+", " ", text).strip()


def first_sentence(text: str, title: str, limit: int = 220) -> str:
    """First sentence of the feed's own summary; empty if it only repeats the headline."""
    if not text or text.lower().startswith(("submitted by", title.lower()[:40])):
        return ""
    match = re.match(r"(.+?[.!?])(?:\s|$)", text)
    sentence = match.group(1) if match else text
    return sentence if len(sentence) <= limit else sentence[:limit].rsplit(" ", 1)[0] + "…"


def source_name(feed_url: str, feed: feedparser.FeedParserDict) -> str:
    """Short publisher name for a feed URL."""
    if "reddit.com/r/" in feed_url:
        return "r/" + feed_url.split("/r/")[1].split("/")[0]
    host = urlparse(feed_url).netloc
    return next((v for k, v in SOURCE_NAMES.items() if k in host), feed.feed.get("title", host))


def published(entry: feedparser.FeedParserDict) -> datetime | None:
    """Entry time in UTC, or None if the feed gives none."""
    stamp = entry.get("published_parsed") or entry.get("updated_parsed")
    return datetime(*stamp[:6], tzinfo=timezone.utc) if stamp else None


def to_items(section: str, url: str, feed: feedparser.FeedParserDict, since: datetime) -> list[Item]:
    """Fresh, unblocked items of one feed."""
    items, default_source = [], source_name(url, feed)
    for entry in feed.entries:
        when, title = published(entry), clean(entry.get("title", ""))
        if not when or when < since or not title:
            continue
        source = (entry.get("source") or {}).get("title") or default_source
        title = title.removesuffix(" - " + source)  # Google News appends the publisher
        summary = first_sentence(clean(entry.get("summary", "")), title)
        if source in BLOCKED_SOURCES or BLOCK_RE.search(f"{title} {summary}"):
            continue
        items.append(Item(section, title, entry.get("link", ""), source, when, summary))
    return sorted(items, key=lambda i: i.published, reverse=True)[:MAX_PER_FEED]


def tokens(title: str) -> set[str]:
    """Normalised content words of a headline, for duplicate detection."""
    words = re.findall(r"[a-z0-9]+", title.lower())
    return {w.rstrip("s") for w in words if w not in STOPWORDS and len(w) > 2}


def same_story(a: set[str], b: set[str]) -> bool:
    """Two headlines share at least 3 words and SIMILARITY of the shorter one's words."""
    shared = len(a & b)
    return shared >= 3 and shared / min(len(a), len(b)) >= SIMILARITY


def dedupe(items: list[Item]) -> list[Item]:
    """Drop headlines too similar to one already kept (first seen wins)."""
    kept: list[tuple[Item, set[str]]] = []
    for item in items:
        toks = tokens(item.title)
        if any(same_story(toks, t) for _, t in kept):
            continue
        kept.append((item, toks))
    return [item for item, _ in kept]


def pulse(since: datetime) -> list[tuple[str, str, str]]:
    """Trending India searches: (query, approx traffic, search link)."""
    _, feed, _ = fetch(PULSE_FEED)
    rows = []
    for entry in feed.entries if feed else []:
        query, when = clean(entry.get("title", "")), published(entry)
        if query and (not when or when >= since) and not BLOCK_RE.search(query):
            rows.append((query, entry.get("ht_approx_traffic", ""), "https://www.google.com/search?q=" + quote_plus(query)))
    return rows[:PULSE_COUNT]


def ago(when: datetime, now: datetime) -> str:
    """'3h ago' style age."""
    hours = int((now - when).total_seconds() // 3600)
    return "just now" if hours < 1 else f"{hours}h ago"


def esc(text: str) -> str:
    """HTML-escape text for both content and attributes."""
    return html.escape(text, quote=True)


def render_page(sections: dict[str, list[Item]], trends: list, errors: list, now: datetime) -> str:
    """Fill template.html with the day's paper."""
    cols = []
    for name, items in sections.items():
        arts = "".join(
            f'<article class="item"><button class="star" type="button" aria-label="Star" '
            f'data-url="{esc(i.url)}" data-title="{esc(i.title)}" data-source="{esc(i.source)}">☆</button>'
            f'<div><h3><a href="{esc(i.url)}" target="_blank" rel="noopener">{esc(i.title)}</a></h3>'
            f'<p class="meta">{esc(i.source)} · {ago(i.published, now)}</p>'
            + (f'<p class="dek">{esc(i.summary)}</p>' if i.summary else "") + "</div></article>"
            for i in items) or '<p class="meta">Nothing fresh made it past the filters.</p>'
        cols.append(f'<section class="col"><h2>{esc(name)} <span>{len(items)}</span></h2>{arts}</section>')
    chips = "".join(f'<a href="{esc(u)}" target="_blank" rel="noopener">{esc(q)}'
                    + (f" <small>{esc(t)}</small>" if t else "") + "</a>" for q, t, u in trends)
    errs = "".join(f"<li>{esc(u)}: {esc(e)}</li>" for u, e in errors)
    return ((HERE / "template.html").read_text(encoding="utf-8")
            .replace("<!--DATE-->", now.astimezone(IST).strftime("%A, %d %B %Y"))
            .replace("<!--BUILT-->", now.astimezone(IST).strftime("%H:%M IST"))
            .replace("<!--PULSE-->", chips or "<span>No trends today.</span>")
            .replace("<!--SECTIONS-->", "".join(cols))
            .replace("<!--ERRORS-->", f"<details><summary>{len(errors)} feed(s) failed</summary><ul>{errs}</ul></details>" if errors else ""))


def render_email(sections: dict[str, list[Item]], trends: list, now: datetime) -> str:
    """Email-safe digest: no scripts, simple markup, capped per section."""
    a = 'style="color:#111;text-decoration:none;font-weight:bold"'
    body = [(f'<div style="font-family:Georgia,serif;max-width:640px;margin:auto;color:#111">'
             f'<h1 style="text-align:center;border-bottom:3px double #111;margin:0 0 4px">The Morning Paper</h1>'
             f'<p style="text-align:center;font-size:13px;color:#555;margin:0 0 16px">{now.astimezone(IST):%A, %d %B %Y}</p>')]
    if trends:
        body.append('<p style="font-size:13px"><b>India Search Pulse:</b> ' + " · ".join(esc(q) for q, _, _ in trends) + "</p>")
    for name, items in sections.items():
        body.append(f'<h2 style="font-size:15px;text-transform:uppercase;border-bottom:1px solid #111;margin-top:22px">{esc(name)}</h2>')
        for i in items[:EMAIL_PER_SECTION]:
            dek = f'<br><span style="color:#333">{esc(i.summary)}</span>' if i.summary else ""
            body.append(f'<p style="font-size:14px;margin:0 0 10px"><a href="{esc(i.url)}" {a}>{esc(i.title)}</a>'
                        f'<br><span style="font-size:12px;color:#777">{esc(i.source)} · {ago(i.published, now)}</span>{dek}</p>')
    body.append('<p style="font-size:12px;color:#777">Full paper with stars and shortlist: today.html (attached).</p></div>')
    return "".join(body)


def build(out_dir: Path, email: bool) -> None:
    """Fetch everything, filter, dedupe, and write the outputs."""
    now = datetime.now(timezone.utc)
    since = now - timedelta(hours=WINDOW_HOURS)
    jobs = [(name, url) for name, urls in SECTIONS.items() for url in urls]
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(lambda job: fetch(job[1]), jobs))
    items, errors = [], []
    for (name, url), (_, feed, err) in zip(jobs, results):
        if feed is None:
            errors.append((url, err))
        else:
            items += to_items(name, url, feed, since)
    items.sort(key=lambda i: i.published, reverse=True)
    items = dedupe(items)
    sections = {name: [i for i in items if i.section == name][:MAX_PER_SECTION] for name in SECTIONS}
    trends = pulse(since)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "today.html").write_text(render_page(sections, trends, errors, now), encoding="utf-8")
    data = {"built": now.isoformat(), "pulse": trends, "errors": errors,
            "sections": {k: [asdict(i) | {"published": i.published.isoformat()} for i in v] for k, v in sections.items()}}
    (out_dir / "today.json").write_text(json.dumps(data, indent=1, ensure_ascii=False), encoding="utf-8")
    if email:
        (out_dir / "today_email.html").write_text(render_email(sections, trends, now), encoding="utf-8")
    counts = ", ".join(f"{k}: {len(v)}" for k, v in sections.items())
    log.info("Wrote %s (%s; pulse %d; %d feed(s) failed)", out_dir / "today.html", counts, len(trends), len(errors))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--out-dir", type=Path, default=HERE, help="where to write the files")
    parser.add_argument("--email", action="store_true", help="also write today_email.html")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    build(args.out_dir, args.email)
