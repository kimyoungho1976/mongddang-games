"""validate_audio_sample.py - real edge-tts + cut-fit check for one episode per season.

The offline validator (validate_series.py) checks every one of the 50,000 lines by
length model. This tool proves the model on real voices: it synthesises an episode
from each season, fits it into the 2-second cut grid and reports the measured speech
length. Free (edge-tts), no keys.

    python3 tools/validate_audio_sample.py --channel a --seasons 1-10
    python3 tools/validate_audio_sample.py --channel b --seasons 11-20 --lang kr
"""
import argparse
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, ROOT)

import audio_ep as A
import render_ep as R

LIMIT = 1.86


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--channel", default="a", choices=["a", "b"])
    ap.add_argument("--seasons", default="1-20")
    ap.add_argument("--offset", type=int, default=0, help="0 = first episode of the season, 25 = mid-season")
    ap.add_argument("--lang", default="en")
    ap.add_argument("--keep", action="store_true")
    a = ap.parse_args()
    s1, s2 = [int(x) for x in a.seasons.split("-")]
    out = []
    bad = 0
    for s in range(s1, s2 + 1):
        ep = (s - 1) * 50 + 1 + a.offset
        S = R.load(ROOT, ep, a.channel)
        adir = os.path.join(S["outdir"], f"audio_{a.lang}")
        srt = os.path.join(S["outdir"], f"ep{ep:03d}.srt")
        A.synth_lines(S["ep"], a.lang, adir)
        rows, problems = A.fit(S["ep"], a.lang, adir, srt)
        longest = max(r["speech"] for r in rows)
        over = [r["i"] for r in rows if r["speech"] > LIMIT]
        bad += len(over)
        out.append(dict(channel=a.channel, season=s, ep=ep, lang=a.lang,
                        longest=round(longest, 3), overruns=over,
                        srt_last=rows[-1]["srt_end"]))
        print(f"[{a.channel.upper()} S{s:02d} EP{ep:03d}] longest {longest:.2f}s "
              f"(limit {LIMIT}) overruns {over or 'none'} srt_end {rows[-1]['srt_end']:.2f}", flush=True)
        if not a.keep:
            for f in os.listdir(adir):
                if f.endswith((".mp3", ".wav")):
                    os.remove(os.path.join(adir, f))
            shutil.rmtree(os.path.join(S["outdir"], "frames"), ignore_errors=True)
    p = os.path.join(ROOT, "out", f"audio_sample_{a.channel}_{a.lang}.json")
    old = []
    if os.path.exists(p):
        old = [x for x in json.load(open(p, encoding="utf-8")) if x["season"] not in {r["season"] for r in out}]
    json.dump(sorted(old + out, key=lambda x: x["season"]), open(p, "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print(f"\n{a.channel.upper()} {a.lang}: {len(out)} seasons, overruns {bad}, file {p}")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
