"""Refresh public YouTube view totals for the portfolio. No third-party dependencies."""
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

GROUPS = {
    "hello-kitty": ["UtyX3vJS2Jg", "IZCFqFUEEs4", "lQkqCbD5xjA", "yhB7mqeHj2M", "3Zl6nbD3-Cg"],
    "bloodborne": ["vsmWQz2lhzA", "EMAHHL9kIEw", "F6NJa_GhUqs", "a63UAhVW6BE", "Wik8COe7CK4", "i34IQMzCZWA", "NBR6UOKmEdg", "BlGtw3RIerQ", "NNrgATsy2PQ", "xjkpJIuGYzo"],
}
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "youtube-views.json"


def build_snapshot(items, date):
    ids = {video for group in GROUPS.values() for video in group}
    counts = {}
    for item in items:
        video_id = item["id"]
        if video_id not in ids or video_id in counts:
            raise ValueError("Unexpected or duplicate video ID")
        count = item["statistics"]["viewCount"]
        if not isinstance(count, str) or not count.isdecimal():
            raise ValueError("Invalid view count")
        counts[video_id] = int(count)
    if set(counts) != ids:
        raise ValueError("Missing public view statistics; retaining previous snapshot")
    return {
        "updated_at": date,
        "projects": {
            name: {"views": sum(counts[video] for video in group), "video_count": len(group)}
            for name, group in GROUPS.items()
        },
        "videos": counts,
    }


def main():
    key = os.environ.get("YOUTUBE_API_KEY", "").strip()
    if not key:
        print("::warning::Add the YOUTUBE_API_KEY repository secret to activate automatic updates.")
        return
    ids = sorted({video for group in GROUPS.values() for video in group})
    params = urlencode({"part": "statistics", "id": ",".join(ids), "fields": "items(id,statistics(viewCount))"})
    request = Request("https://www.googleapis.com/youtube/v3/videos?" + params,
                      headers={"X-Goog-Api-Key": key, "Accept": "application/json"})
    try:
        with urlopen(request, timeout=30) as response:
            payload = json.load(response)
    except HTTPError as exc:
        raise SystemExit(f"YouTube API returned HTTP {exc.code}; previous snapshot retained.") from None
    except (URLError, TimeoutError):
        raise SystemExit("YouTube API unavailable; previous snapshot retained.") from None
    snapshot = build_snapshot(payload["items"], datetime.now(timezone.utc).isoformat(timespec="seconds"))
    # Keep commits small: publish on change, or at least once per UTC day.
    if OUTPUT.exists():
        previous = json.loads(OUTPUT.read_text(encoding="utf-8"))
        if previous.get("videos") == snapshot["videos"] and previous.get("updated_at", "")[:10] == snapshot["updated_at"][:10]:
            print("Counts unchanged today.")
            return
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    temp = OUTPUT.with_suffix(".tmp")
    temp.write_text(json.dumps(snapshot, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    temp.replace(OUTPUT)
    print("Updated public view totals:", snapshot["projects"])


if __name__ == "__main__":
    main()
