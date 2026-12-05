"""validate_all.py - synth + fit every episode (no rendering) to prove all 30 scripts
fit the 2-second cut grid and produce a valid 25-block SRT.

    python3 tools/validate_all.py --from 1 --to 10
Writes out/validation_epNN.json per episode and appends to out/validation_all.json.

Only the dubbing clips and the fitted SRT are produced; the heavy audio is deleted
after measuring so 30 episodes stay small.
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


def run(ep_no, lang="en"):
    S = R.load(ROOT, ep_no)
    ep = S["ep"]
    adir = os.path.join(S["outdir"], f"audio_{lang}")
    srt = os.path.join(S["outdir"], f"ep{ep_no:02d}.srt")
    rows, problems = A.fit(ep, lang, adir, srt) if os.path.exists(os.path.join(adir, "tts.json")) else (None, None)
    if rows is None:
        A.synth_lines(ep, lang, adir)
        rows, problems = A.fit(ep, lang, adir, srt)
    rep = dict(ep=ep_no, theme=ep["theme"], lines=len(rows),
               longest_speech=round(max(r["speech"] for r in rows), 3),
               min_speech=round(min(r["speech"] for r in rows), 3),
               overruns=[list(map(float, p)) for p in problems],
               max_frame_err_ms=max(abs(r["frame_err_ms"]) for r in rows),
               srt_last_end=rows[-1]["srt_end"],
               words=sum(len(l[lang].split()) for l in ep["lines"]))
    json.dump(rep, open(os.path.join(S["outdir"], f"validation_{lang}.json"), "w"),
              ensure_ascii=False, indent=1)
    return rep, adir


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--from", dest="f", type=int, default=1)
    ap.add_argument("--to", dest="t", type=int, default=30)
    ap.add_argument("--lang", default="en")
    ap.add_argument("--keep-audio", action="store_true")
    a = ap.parse_args()
    out = []
    for n in range(a.f, a.t + 1):
        rep, adir = run(n, a.lang)
        out.append(rep)
        flag = "OK " if not rep["overruns"] and rep["longest_speech"] <= 1.8 else "!! "
        print(f"{flag}EP{rep['ep']:02d} {rep['theme']:<10} lines={rep['lines']} "
              f"longest={rep['longest_speech']:.2f}s words={rep['words']} "
              f"overruns={len(rep['overruns'])} srt_end={rep['srt_last_end']:.2f}", flush=True)
        if not a.keep_audio:
            for f in os.listdir(adir):
                if f.endswith((".mp3", ".wav")):
                    os.remove(os.path.join(adir, f))
    path = os.path.join(ROOT, "out", f"validation_all_{a.lang}.json")
    old = []
    if os.path.exists(path):
        old = [x for x in json.load(open(path)) if x["ep"] not in {r["ep"] for r in out}]
    json.dump(sorted(old + out, key=lambda x: x["ep"]), open(path, "w"),
              ensure_ascii=False, indent=1)
    bad = [r["ep"] for r in out if r["overruns"] or r["longest_speech"] > 1.8]
    print(f"\n{len(out)} episodes checked, problem episodes: {bad or 'none'}")


if __name__ == "__main__":
    main()
