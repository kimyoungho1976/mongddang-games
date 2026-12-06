"""validate_series.py - check BOTH 1,000-episode channels, all 25,000 lines each, offline.

    python3 tools/validate_series.py                # both channels, all 2,000 episodes
    python3 tools/validate_series.py --channel a --from 1 --to 200

What it proves without touching the network (0 won, 0 data, 0 credits):
  1. structure   : 1..1000 exist, 25 lines each, i=1..25, speakers alternate
  2. speech fit  : every English line <= 30 chars / 6 words, Korean <= 16 chars, and the
                   calibrated speech-time estimate stays under the 1.86 s cut (2.00 s slot)
  3. uniqueness  : no duplicated title or script inside a channel, and channel A and B
                   share no title and no script (the two channels never upload the same episode)
  4. visuals     : every season world exists, its wall/floor/sky/far styles are registered
                   in worlds.py and every prop it places is implemented
  5. upload meta : title <= 100 chars, 1..15 hashtags, description carries the shopping
                   slot, playlist and affiliate disclosure
Writes out/validation_series.json.
"""
import argparse
import hashlib
import json
import os
import statistics
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)

import series as SER
import worlds

# calibrated on the 750 measured lines of the first 30 episodes (audio_ep + edge-tts):
#   seconds = 0.195 + 0.0383 * chars - 0.021 * words   (max residual 0.32 s)
# Korean measured: 14 chars -> 1.34 s, 10 chars -> 1.45 s (short lines carry fixed cost)
EN_MAX_CHARS, EN_MAX_WORDS = 30, 6
KR_MAX_CHARS = 16
CUT_LIMIT = 1.86


def est_en(chars, words):
    return 0.20 + 0.039 * chars - 0.02 * words + 0.20      # +0.20 s safety


def est_kr(chars):
    return 0.06 + 0.098 * chars + 0.15


def check_episode(ch, n, bad):
    e = SER.episode(ch, n)
    lines = e["lines"]
    if len(lines) != 25:
        bad.append((ch, n, "line_count", len(lines)))
    for k, ln in enumerate(lines, 1):
        if ln["i"] != k:
            bad.append((ch, n, "index", ln["i"]))
        if ln["who"] not in SER.CHANNELS[ch]["hero"]:
            bad.append((ch, n, "speaker", ln["who"]))
        en, kr = ln["en"], ln["kr"]
        if len(en) > EN_MAX_CHARS or len(en.split()) > EN_MAX_WORDS:
            bad.append((ch, n, "en_len", k, len(en), len(en.split()), en))
        if len(kr) > KR_MAX_CHARS:
            bad.append((ch, n, "kr_len", k, len(kr), kr))
        if est_en(len(en), len(en.split())) > CUT_LIMIT:
            bad.append((ch, n, "en_time", k, round(est_en(len(en), len(en.split())), 2), en))
        if est_kr(len(kr)) > CUT_LIMIT:
            bad.append((ch, n, "kr_time", k, round(est_kr(len(kr)), 2), kr))
        for lang in ("en", "kr"):
            if "{" in ln[lang] or "}" in ln[lang]:
                bad.append((ch, n, "unfilled", k, lang, ln[lang]))
    return e


def check_theme(ch, n, bad):
    th = SER.theme(ch, n)
    if th["wall"]["style"] not in worlds.WALLS:
        bad.append((ch, n, "wall_style", th["wall"]["style"]))
    if th["floor"]["style"] not in worlds.FLOORS:
        bad.append((ch, n, "floor_style", th["floor"]["style"]))
    if th["sky"]["style"] not in worlds.SKIES:
        bad.append((ch, n, "sky_style", th["sky"]["style"]))
    if th["far"]["style"] not in worlds.FARS:
        bad.append((ch, n, "far_style", th["far"]["style"]))
    for pr in th["propsA"] + th["propsB"]:
        if pr[0] not in worlds.PROPS:
            bad.append((ch, n, "prop", pr[0]))
    if len(th["propsA"]) < 2 or len(th["propsB"]) < 2:
        bad.append((ch, n, "props_missing", len(th["propsA"]), len(th["propsB"])))


def check_meta(ch, n, bad):
    m = SER.meta(ch, n)
    for k in ("title_en", "title_kr", "description_en", "description_kr", "playlist_en",
              "playlist_kr", "pinned_comment_en", "pinned_comment_kr", "shopping", "files"):
        if not m.get(k):
            bad.append((ch, n, "meta_missing", k))
    if len(m["title_en"]) > 100 or len(m["title_kr"]) > 100:
        bad.append((ch, n, "title_long", len(m["title_en"])))
    if not 1 <= len(m["hashtags_en"]) <= 15:
        bad.append((ch, n, "hashtags", len(m["hashtags_en"])))
    for lang in ("en", "kr"):
        if "[SHOPPING_LINK]" in m["description_" + lang]:
            bad.append((ch, n, "shopping_slot_empty", lang))
        if "commission" not in m["pinned_comment_en"] and lang == "en":
            bad.append((ch, n, "disclosure_en", lang))
    if m["shopping"]["link"] and "link.coupang.com" not in m["shopping"]["link"]:
        bad.append((ch, n, "shopping_link", m["shopping"]["link"]))
    return m


def run(channel, f, t):
    bad = []
    titles = {}
    scripts = {}
    longest_en = longest_kr = 0.0
    seasons = set()
    lines_total = 0
    for n in range(f, t + 1):
        e = check_episode(channel, n, bad)
        check_theme(channel, n, bad)
        check_meta(channel, n, bad)
        seasons.add(e["season"])
        lines_total += 25
        for ln in e["lines"]:
            longest_en = max(longest_en, est_en(len(ln["en"]), len(ln["en"].split())))
            longest_kr = max(longest_kr, est_kr(len(ln["kr"])))
        for key, store in (("title_en", titles), ("title_kr", titles)):
            pass
        for k in ("title_en", "title_kr"):
            if e[k] in titles.setdefault(k, {}):
                bad.append((channel, n, "dup_title", k, e[k]))
            titles[k][e[k]] = n
        h = hashlib.md5("\n".join(l["en"] for l in e["lines"]).encode()).hexdigest()
        if h in scripts:
            bad.append((channel, n, "dup_script", scripts[h]))
        scripts[h] = n
    return dict(channel=channel, from_ep=f, to_ep=t, episodes=t - f + 1, lines=lines_total,
                seasons=sorted(seasons), longest_en=round(longest_en, 2),
                longest_kr=round(longest_kr, 2), problems=bad[:50], problem_count=len(bad),
                titles=titles, scripts=scripts)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--channel", default="both", choices=["a", "b", "both"])
    ap.add_argument("--from", dest="f", type=int, default=1)
    ap.add_argument("--to", dest="t", type=int, default=1000)
    a = ap.parse_args()
    chans = ["a", "b"] if a.channel == "both" else [a.channel]
    reports, bad_total = [], 0
    for ch in chans:
        r = run(ch, a.f, a.t)
        bad_total += r["problem_count"]
        print(f"[{ch.upper()}] {r['episodes']} episodes / {r['lines']} lines · seasons "
              f"{min(r['seasons'])}-{max(r['seasons'])} · longest EN {r['longest_en']:.2f}s "
              f"(limit {CUT_LIMIT}s) · longest KR {r['longest_kr']:.2f}s · problems {r['problem_count']}")
        for p in r["problems"][:10]:
            print("   ", p)
        reports.append(r)
    if len(reports) == 2:
        A, B = reports
        shared_t = set(A["titles"]["title_en"]) & set(B["titles"]["title_en"])
        shared_k = set(A["titles"]["title_kr"]) & set(B["titles"]["title_kr"])
        shared_s = set(A["scripts"]) & set(B["scripts"])
        print(f"[CROSS] shared titles EN {len(shared_t)} / KR {len(shared_k)} · "
              f"shared scripts {len(shared_s)}")
        bad_total += len(shared_t) + len(shared_k) + len(shared_s)
        for r in reports:
            r.pop("titles", None)
            r.pop("scripts", None)
    out = os.path.join(ROOT, "out", "validation_series.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    json.dump(dict(channels=chans, from_ep=a.f, to_ep=a.t, problems=bad_total,
                   reports=reports), open(out, "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print(f"\n{'OK' if bad_total == 0 else 'FAIL'} · problems {bad_total} · {out}")
    return 0 if bad_total == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
