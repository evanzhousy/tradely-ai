#!/usr/bin/env python3
"""Fetch YouTube candidates for the Tradely YouTube collector via the YouTube Data API v3.

The API key is never stored in this file. It is read from the YOUTUBE_API_KEY
environment variable, or, when that is unset, added by the cloud environment's
network secret for www.googleapis.com (header X-Goog-Api-Key).

Usage: python3 youtube_api_fetch.py OUT_DIR [--hours 8] [--comments 20]
       [--extra "NVDA stock,MU stock"] [--known FILE [--refresh-known]]
--known FILE lists video IDs or youtube:<id> post IDs already saved, separated by
whitespace or commas. They are left out, or with --refresh-known always read again
and marked "alreadySaved": true.
Writes OUT_DIR/youtube_candidates.json and prints quota used.
Quota: search.list costs 100 units; videos/channels/commentThreads cost 1. Daily cap 10,000.
A run makes at most 13 + 2 searches and 200 comment reads: about 1,720 units, or 6,900 for 4 runs a day.
"""
import json, os, re, sys, time, argparse, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone

API = "https://www.googleapis.com/youtube/v3/"
KEY = os.environ.get("YOUTUBE_API_KEY", "")
quota = 0

def call(ep, cost=1, **params):
    global quota
    quota += cost
    url = API + ep + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"X-Goog-Api-Key": KEY or "injected-by-proxy"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")[:300]
            if e.code in (403, 404) and ("commentsDisabled" in body or "disabled comments" in body):
                return {"items": [], "_comments_disabled": True}
            if e.code >= 500 and attempt < 2:
                time.sleep(2 * (attempt + 1)); continue
            raise SystemExit(f"{ep} HTTP {e.code}: {body}")

# Searches by topic, English and Chinese. "|" means OR, so one search covers several phrases.
# Each search costs 100 units and the collector runs 4 times a day: keep this list at 13 or fewer.
QUERIES = {
    "Fundamentals": ["stock earnings analysis", "stock valuation|stock DCF|stock fair value",
                     "stock guidance|stock capex|index inclusion stock|lockup stock",
                     "美股 财报|美股 估值|美股 基本面"],
    "Technicals": ["stock technical analysis", "breakout stock chart|stock support resistance",
                   "美股 技术分析", "美股 支撑|美股 压力|美股 K线|美股 点位"],
    "Options Flow": ["options flow|unusual options|options trade stock", "0DTE SPX options",
                     "gamma GEX dealer hedging",
                     "covered calls|selling puts|wheel strategy options|implied volatility options", "美股 期权"],
}
MAX_EXTRA = 2        # extra searches allowed per run
MAX_COMMENT_CALLS = 200  # comment reads allowed per run (1 unit each)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out_dir")
    ap.add_argument("--hours", type=float, default=8)
    ap.add_argument("--comments", type=int, default=20)
    ap.add_argument("--extra", default="", help="comma-separated extra searches (e.g. hot tickers), at most 2")
    ap.add_argument("--known", help="file of video or post IDs already saved")
    ap.add_argument("--refresh-known", action="store_true", help="read the known videos again instead of skipping them")
    a = ap.parse_args()
    known = set()
    if a.known:
        known = {t.removeprefix("youtube:") for t in re.split(r"[\s,]+", open(a.known).read()) if t}
    extra = [q.strip() for q in a.extra.split(",") if q.strip()]
    if len(extra) > MAX_EXTRA:
        print(f"only the first {MAX_EXTRA} extra searches are used; dropped: {extra[MAX_EXTRA:]}")
        extra = extra[:MAX_EXTRA]
    after = (datetime.now(timezone.utc) - timedelta(hours=a.hours)).strftime("%Y-%m-%dT%H:%M:%SZ")
    hits = {}
    qs = [(t, q) for t, l in QUERIES.items() for q in l] + [("extra", q) for q in extra]
    for topic, q in qs:
        r = call("search", 100, part="snippet", q=q, type="video", order="date",
                 publishedAfter=after, maxResults=50)
        for it in r.get("items", []):
            vid = it["id"]["videoId"]
            hits.setdefault(vid, set()).add(f"{topic}:{q}")
    if a.refresh_known:
        for vid in known:
            hits.setdefault(vid, set())
    else:
        hits = {vid: m for vid, m in hits.items() if vid not in known}
    ids = list(hits)
    vids = []
    for i in range(0, len(ids), 50):
        r = call("videos", part="snippet,statistics,contentDetails", id=",".join(ids[i:i+50]))
        vids += r.get("items", [])
    chans = {}
    cids = list({v["snippet"]["channelId"] for v in vids})
    for i in range(0, len(cids), 50):
        r = call("channels", part="snippet,statistics", id=",".join(cids[i:i+50]))
        for c in r.get("items", []):
            sn = c["snippet"]
            th = sn.get("thumbnails", {})
            chans[c["id"]] = {
                "customUrl": sn.get("customUrl"),
                "avatar": (th.get("default") or th.get("medium") or {}).get("url"),
                "subscribers": c.get("statistics", {}).get("subscriberCount"),
            }
    out = []
    for v in vids:
        sn, st = v["snippet"], v.get("statistics", {})
        ch = chans.get(sn["channelId"], {})
        cu = ch.get("customUrl") or ""
        handle = cu.lstrip("@").lower() if cu.startswith("@") else sn["channelId"]
        row = {
            "videoId": v["id"], "title": sn["title"], "description": sn.get("description", ""),
            "channelTitle": sn["channelTitle"], "channelId": sn["channelId"], "authorHandle": handle,
            "avatar": ch.get("avatar"), "subscribers": ch.get("subscribers"),
            "publishedAt": sn["publishedAt"], "duration": v.get("contentDetails", {}).get("duration"),
            "liveBroadcastContent": sn.get("liveBroadcastContent"),
            "defaultAudioLanguage": sn.get("defaultAudioLanguage"),
            "views": int(st["viewCount"]) if "viewCount" in st else None,
            "likes": int(st["likeCount"]) if "likeCount" in st else None,
            "comments": int(st["commentCount"]) if "commentCount" in st else None,
            "matchedQueries": sorted(hits[v["id"]]),
            "alreadySaved": v["id"] in known,
        }
        out.append(row)
    # comments (1 unit each): saved videos first, then the most discussed
    out.sort(key=lambda r: (not r["alreadySaved"], -(r["comments"] or 0)))
    comment_calls = 0
    for row in out:
        if a.comments <= 0 or row["comments"] in (None, 0):
            row["topComments"] = []; continue
        if comment_calls >= MAX_COMMENT_CALLS:
            row["topComments"] = []; row["commentsNotRead"] = True; continue
        comment_calls += 1
        r = call("commentThreads", part="snippet", videoId=row["videoId"], order="relevance",
                 maxResults=a.comments, textFormat="plainText")
        row["commentsDisabled"] = bool(r.get("_comments_disabled"))
        row["topComments"] = [
            {"text": c["snippet"]["topLevelComment"]["snippet"]["textDisplay"][:500],
             "likes": c["snippet"]["topLevelComment"]["snippet"].get("likeCount", 0),
             "replies": c["snippet"].get("totalReplyCount", 0)}
            for c in r.get("items", [])]
    captured = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    os.makedirs(a.out_dir, exist_ok=True)
    path = os.path.join(a.out_dir, "youtube_candidates.json")
    json.dump({"metricsCapturedAt": captured, "publishedAfter": after, "quotaUsed": quota,
               "videos": out}, open(path, "w"), ensure_ascii=False, indent=1)
    print(f"{len(out)} videos -> {path}; quota used ~{quota} units")

if __name__ == "__main__":
    main()
