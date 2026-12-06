"""youtube_upload.py - free, unattended YouTube Shorts upload for channel A / channel B.

Uses the YouTube Data API v3 over plain HTTPS (standard library only: no extra package,
no paid service, no Pickle credits). One video upload costs 1,600 quota units of the free
10,000/day allowance, so this tool refuses to exceed 6 uploads per channel per day and
the workflows run it 2x a day (09:00 / 18:00 KST).

Secrets (GitHub repository secrets, set once):
    YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN_A, YT_REFRESH_TOKEN_B

    python3 tools/youtube_upload.py --channel a --check          # ready / skip (never fails)
    python3 tools/youtube_upload.py --channel a --next           # print next episode number
    python3 tools/youtube_upload.py --channel a --ep 12 --dry-run
    python3 tools/youtube_upload.py --channel a --ep 12 --privacy public

State: state/upload_{channel}.json  (uploaded episode -> videoId, quota per day)
"""
import argparse
import datetime as dt
import json
import os
import sys
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)
os.chdir(ROOT)

import series as SER

TOKEN_URL = "https://oauth2.googleapis.com/token"
API = "https://www.googleapis.com/youtube/v3"
UPLOAD = "https://www.googleapis.com/upload/youtube/v3/videos"
QUOTA_DAY = 10000
COST_UPLOAD = 1600
COST_PLAYLIST_ITEM = 50
MAX_UPLOADS_PER_DAY = 6
KST = dt.timezone(dt.timedelta(hours=9))


def state_path(channel):
    return os.path.join(ROOT, "state", f"upload_{channel}.json")


def load_state(channel):
    p = state_path(channel)
    if os.path.exists(p):
        return json.load(open(p, encoding="utf-8"))
    return dict(channel=channel, uploaded={}, quota=dict(day="", used=0))


def save_state(channel, st):
    p = state_path(channel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(st, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return p


def secrets_for(channel):
    cid = os.environ.get("YT_CLIENT_ID", "").strip()
    sec = os.environ.get("YT_CLIENT_SECRET", "").strip()
    tok = os.environ.get("YT_REFRESH_TOKEN_" + channel.upper(), "").strip()
    return cid, sec, tok


def today():
    return dt.datetime.now(KST).strftime("%Y-%m-%d")


def quota_left(st):
    if st["quota"].get("day") != today():
        st["quota"] = dict(day=today(), used=0)
    return QUOTA_DAY - int(st["quota"].get("used", 0))


def next_episode(channel, st):
    up = st.get("uploaded") or {}
    for n in range(1, 1001):
        if str(n) not in up:
            return n
    return None


def access_token(cid, sec, refresh):
    body = urllib.parse.urlencode(dict(client_id=cid, client_secret=sec,
                                       refresh_token=refresh, grant_type="refresh_token")).encode()
    req = urllib.request.Request(TOKEN_URL, data=body,
                                 headers={"Content-Type": "application/x-www-form-urlencoded"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())["access_token"]


def api(url, token, payload=None, method=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(url, data=data, method=method,
                                 headers={"Authorization": "Bearer " + token,
                                          "Content-Type": "application/json; charset=UTF-8"})
    with urllib.request.urlopen(req, timeout=120) as r:
        raw = r.read().decode()
    return json.loads(raw) if raw.strip() else {}


def upload_video(token, meta, video_path, privacy="public", publish_at=None):
    """resumable upload of one mp4 with the metadata written by generate_episode.py"""
    lang = meta.get("lang", "en")
    snippet = dict(
        title=meta["title_en"] if lang == "en" else meta["title_kr"],
        description=meta["description_en"] if lang == "en" else meta["description_kr"],
        tags=meta.get("tags", [])[:30],
        categoryId=str(meta.get("category_id", "20")),
        defaultLanguage="en" if lang == "en" else "ko",
    )
    status = dict(privacyStatus=privacy, selfDeclaredMadeForKids=False)
    if publish_at:
        status = dict(privacyStatus="private", publishAt=publish_at,
                      selfDeclaredMadeForKids=False)
    size = os.path.getsize(video_path)
    start = urllib.request.Request(
        UPLOAD + "?uploadType=resumable&part=snippet,status",
        data=json.dumps(dict(snippet=snippet, status=status)).encode(),
        headers={"Authorization": "Bearer " + token,
                 "Content-Type": "application/json; charset=UTF-8",
                 "X-Upload-Content-Length": str(size),
                 "X-Upload-Content-Type": "video/mp4"})
    with urllib.request.urlopen(start, timeout=60) as r:
        session = r.headers["Location"]
    with open(video_path, "rb") as f:
        payload = f.read()
    req = urllib.request.Request(session, data=payload, method="PUT",
                                 headers={"Content-Type": "video/mp4",
                                          "Content-Length": str(size)})
    with urllib.request.urlopen(req, timeout=600) as r:
        return json.loads(r.read().decode())


def ensure_playlist(token, title):
    res = api(API + "/playlists?part=id,snippet&mine=true&maxResults=50", token)
    for it in res.get("items", []):
        if it["snippet"]["title"].strip() == title.strip():
            return it["id"], False
    res = api(API + "/playlists?part=snippet,status", token,
              dict(snippet=dict(title=title, description=title),
                   status=dict(privacyStatus="public")), method="POST")
    return res["id"], True


def add_to_playlist(token, playlist_id, video_id):
    return api(API + "/playlistItems?part=snippet", token,
               dict(snippet=dict(playlistId=playlist_id,
                                 resourceId=dict(kind="youtube#video", videoId=video_id))),
               method="POST")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--channel", required=True, choices=["a", "b"])
    ap.add_argument("--ep", type=int)
    ap.add_argument("--lang", default="en", choices=["en", "kr"])
    ap.add_argument("--video")
    ap.add_argument("--meta")
    ap.add_argument("--privacy", default="public", choices=["public", "private", "unlisted"])
    ap.add_argument("--publish-at", default=None, help="ISO time; uploads private and opens then")
    ap.add_argument("--check", action="store_true", help="print ready/skip; never fails")
    ap.add_argument("--next", action="store_true", help="print the next un-uploaded episode")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    st = load_state(a.channel)
    cid, sec, tok = secrets_for(a.channel)
    configured = bool(cid and sec and tok)

    if a.check:
        msg = ("ready" if configured else
               f"skip: YouTube secrets for channel {a.channel.upper()} are not set yet "
               f"(YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN_{a.channel.upper()}). "
               "See shorts-studio/README.md → 자동 업로드 연결.")
        print(msg)
        gh = os.environ.get("GITHUB_OUTPUT")
        if gh:
            with open(gh, "a", encoding="utf-8") as f:
                f.write(f"ready={'true' if configured else 'false'}\n")
        return 0

    if a.next:
        n = next_episode(a.channel, st)
        print(n if n else "done")
        gh = os.environ.get("GITHUB_OUTPUT")
        if gh:
            with open(gh, "a", encoding="utf-8") as f:
                f.write(f"ep={n or 0}\n")
        return 0

    if not a.ep:
        print("--ep is required (or --check / --next)")
        return 2

    meta_path = a.meta or os.path.join(ROOT, "out", a.channel, f"ep{a.ep:03d}", f"ep{a.ep:03d}_meta.json")
    video = a.video or os.path.join(ROOT, "out", a.channel, f"ep{a.ep:03d}", f"ep{a.ep:03d}_{a.lang}.mp4")
    if os.path.exists(meta_path):
        meta = json.load(open(meta_path, encoding="utf-8"))
    else:                                   # dry-run before the render exists
        meta = SER.meta(a.channel, a.ep)
    meta["lang"] = a.lang
    plan = dict(channel=a.channel, ep=a.ep, lang=a.lang, privacy=a.privacy,
                publish_at=a.publish_at, title=(meta["title_en"] if a.lang == "en" else meta["title_kr"]),
                playlist=meta["playlist_en"] if a.lang == "en" else meta["playlist_kr"],
                video=video, quota_used_today=st["quota"].get("used", 0),
                uploads_today=st["quota"].get("uploads", 0))
    if a.dry_run or not configured:
        print(json.dumps(dict(plan=plan, configured=configured,
                              note="dry-run" if a.dry_run else "secrets missing: nothing was uploaded"),
                         ensure_ascii=False, indent=1))
        return 0

    if quota_left(st) < COST_UPLOAD + COST_PLAYLIST_ITEM:
        print(f"skip: daily quota would be exceeded (used {st['quota']['used']}/{QUOTA_DAY})")
        return 0
    if int(st["quota"].get("uploads", 0)) >= MAX_UPLOADS_PER_DAY:
        print(f"skip: already uploaded {MAX_UPLOADS_PER_DAY} videos today on channel {a.channel}")
        return 0
    if not os.path.exists(video):
        print(f"missing video: {video}")
        return 2

    token = access_token(cid, sec, tok)
    res = upload_video(token, meta, video, a.privacy, a.publish_at)
    vid = res.get("id", "")
    st["quota"]["used"] = int(st["quota"].get("used", 0)) + COST_UPLOAD
    st["quota"]["uploads"] = int(st["quota"].get("uploads", 0)) + 1
    pid = None
    try:
        pid, created = ensure_playlist(token, plan["playlist"])
        add_to_playlist(token, pid, vid)
        st["quota"]["used"] += COST_PLAYLIST_ITEM
    except Exception as e:                        # playlist is nice-to-have, never fatal
        print("playlist warning:", e)
    st["uploaded"][str(a.ep)] = dict(video_id=vid, at=dt.datetime.now(KST).isoformat(timespec="seconds"),
                                     title=plan["title"], playlist=pid, lang=a.lang,
                                     privacy=a.privacy)
    p = save_state(a.channel, st)
    print(json.dumps(dict(uploaded=vid, url=f"https://youtube.com/shorts/{vid}",
                          state=p, quota_used=st["quota"]["used"]), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
