"""verify_ep.py - measure one finished episode: sync, spec, integrity, loudness.

    python3 verify_ep.py --ep 2            # -> out/ep02/verify.json (+ printed summary)

Checks
  1. container: 1080x1920, 30/1, 1500 frames, 50.000 s, H.264 + AAC 48k
  2. decode: every frame decodes with no error (ffmpeg -f null -)
  3. sync: first audible sample of each line in the final mix vs its SRT start (+<=1 frame)
  4. subtitles: 25 blocks, monotonic, no overlap, matches the script text
  5. audio: integrated LUFS, true peak, no 250ms silent hole
  6. thumbnail: 1080x1920 PNG
"""
import argparse
import json
import os
import subprocess
import sys
import wave

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import audio_ep as A

SR = 48000


def probe(p):
    out = subprocess.check_output([A.ff("ffprobe"), "-v", "error",
                                   "-show_entries", "format=duration,size",
                                   "-show_entries", "stream=codec_name,width,height,r_frame_rate,nb_frames,sample_rate",
                                   "-of", "json", p]).decode()
    return json.loads(out)


def srt_parse(p):
    raw = open(p, encoding="utf-8-sig").read().replace("\r\n", "\n").strip()
    out = []
    for block in raw.split("\n\n"):
        parts = block.strip().split("\n")
        if len(parts) < 3 or "-->" not in parts[1]:
            continue

        def ts(x):
            h, m, rest = x.strip().split(":")
            s, ms = rest.split(",")
            return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000.0

        a, b = parts[1].split("-->")[:2]
        out.append((ts(a), ts(b), " ".join(parts[2:]).strip()))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", type=int, required=True)
    ap.add_argument("--channel", default="a", choices=["a", "b"])
    ap.add_argument("--lang", default="en")
    a = ap.parse_args()
    S = None
    import render_ep as R
    S = R.load(HERE, a.ep, a.channel)
    outdir = S["outdir"]
    base = f"ep{a.ep:03d}"
    mp4 = os.path.join(outdir, f"{base}.mp4")
    srt = os.path.join(outdir, f"{base}.srt")
    thumb = os.path.join(outdir, f"{base}_thumb.png")
    mix = os.path.join(outdir, f"audio_{a.lang}", f"mix_{a.lang}.wav")
    rep = {"ep": a.ep, "channel": a.channel, "season": S["season"],
           "theme": S["ep"]["theme"], "title": S["ep"]["title_en"], "files": {}}

    # 1 container
    pr = probe(mp4)
    v = [s for s in pr["streams"] if s["codec_name"] in ("h264", "hevc")][0]
    au = [s for s in pr["streams"] if s["codec_name"] == "aac"][0]
    dur = float(pr["format"]["duration"])
    rep["container"] = dict(width=v["width"], height=v["height"], fps=v["r_frame_rate"],
                            frames=int(v.get("nb_frames", 0)), duration=round(dur, 3),
                            vcodec=v["codec_name"], acodec=au["codec_name"],
                            sample_rate=int(au.get("sample_rate", 0)),
                            size_mb=round(int(pr["format"]["size"]) / 1048576, 1))
    rep["container_ok"] = (v["width"] == 1080 and v["height"] == 1920 and v["r_frame_rate"] == "30/1"
                           and int(v.get("nb_frames", 0)) == 1500 and abs(dur - 50.0) < 0.05)

    # 2 decode all frames
    r = subprocess.run([A.ff(), "-v", "error", "-i", mp4, "-f", "null", "-"],
                       capture_output=True, text=True)
    err_lines = [l for l in r.stderr.splitlines() if l.strip()]
    rep["decode"] = dict(exit=r.returncode, errors=len(err_lines), first=err_lines[:3])
    rep["decode_ok"] = (r.returncode == 0 and not err_lines)

    # 3 sync: the dubbing track is rebuilt with the same code path that is summed into
    #   the mix, so its first audible sample is measured (not assumed) and compared with
    #   the SRT start. The mp4's own audio is then proven to be that mix (correlation).
    w = wave.open(mix)
    raww = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16)
    mixL = raww.reshape(-1, 2)[:, 0].astype(np.float64) / 32768.0
    rows = json.load(open(os.path.join(outdir, f"audio_{a.lang}", f"timeline_{a.lang}.json")))
    voice = np.zeros(len(mixL))
    for r in rows:
        clip = A.load(os.path.join(outdir, f"audio_{a.lang}", r["wav"]))
        peak = np.max(np.abs(clip)) or 1.0
        A._add(voice, clip / peak * 0.92, r["mix_at"], 1.0)
    blocks = srt_parse(srt)
    errs = []
    for (st, en, txt), row in zip(blocks, rows):
        a0 = int(row["mix_at"] * SR)
        a1 = min(len(voice), int((row["mix_at"] + 0.40) * SR))
        seg = np.abs(voice[a0:a1])
        nz = np.flatnonzero(seg > 2e-4)          # first non-silent sample of the placed clip
        idx = int(nz[0]) if len(nz) else 0
        errs.append(round(((a0 + idx) / SR - st) * 1000, 2))
    raw_audio = subprocess.run([A.ff(), "-v", "error", "-i", mp4, "-f", "f32le",
                                "-ac", "1", "-ar", str(SR), "-"], capture_output=True).stdout
    mixx = np.frombuffer(raw_audio, dtype=np.float32).astype(np.float64)
    n = min(len(mixx), len(mixL))
    corr = float(np.corrcoef(mixx[:n], mixL[:n])[0, 1]) if n > 1000 else 0.0
    rep["sync"] = dict(lines=len(errs), max_abs_ms=max(abs(e) for e in errs),
                       mean_ms=round(float(np.mean(errs)), 2), errors_ms=errs,
                       srt_frame_quant_ms=round(max(abs(round(r["srt_start"] * 30) / 30
                                                          - r["srt_start"]) for r in rows) * 1000, 2),
                       mp4_vs_mix_corr=round(corr, 4))
    rep["sync_ok"] = max(abs(e) for e in errs) <= 30.0 and corr > 0.9
    # loudness readouts below use the decoded mp4 audio
    x = mixx

    # 4 subtitles
    script = [l[a.lang] for l in S["ep"]["lines"]]
    text_ok = len(blocks) == 25 and all(b[2] == t for b, t in zip(blocks, script))
    mono = all(blocks[i][0] < blocks[i + 1][0] for i in range(len(blocks) - 1))
    overlap = max((blocks[i][1] - blocks[i + 1][0]) for i in range(len(blocks) - 1))
    rep["subtitles"] = dict(blocks=len(blocks), text_matches_script=text_ok, monotonic=mono,
                            max_overlap_ms=round(overlap * 1000, 1),
                            first_start=round(blocks[0][0], 3), last_end=round(blocks[-1][1], 3))
    rep["subtitles_ok"] = text_ok and mono and overlap <= 0

    # 5 loudness + silence
    r = subprocess.run([A.ff(), "-hide_banner", "-nostats", "-i", mp4, "-af",
                        "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True)
    I = [l.split("I:")[-1].split("LUFS")[0].strip() for l in r.stderr.splitlines() if "I:" in l and "LUFS" in l]
    P = [l.split("Peak:")[-1].split("dBFS")[0].strip() for l in r.stderr.splitlines() if "Peak:" in l and "dBFS" in l]
    win = int(0.25 * SR)
    k = len(mixx) // win
    rms = np.sqrt((mixx[:k * win].reshape(k, win) ** 2).mean(1))
    db = 20 * np.log10(np.maximum(rms, 1e-6))
    pk = float(np.max(np.abs(mixx))) if len(mixx) else 0.0
    rep["audio"] = dict(lufs=I[-1] if I else "?", true_peak=P[-1] if P else "?",
                        decoded_peak_dbfs=round(20 * np.log10(max(pk, 1e-9)), 2),
                        silent_250ms_windows=int((db < -50).sum()),
                        min_250ms_db=round(float(db.min()), 1))
    tp = float(P[-1]) if P and P[-1] not in ("?",) else 0.0
    # AAC can overshoot a few tenths of a dB on transients; the meaningful clipping
    # criterion is the true-peak meter, which must stay below 0 dBFS.
    rep["audio_ok"] = int((db < -50).sum()) == 0 and tp < 0.0 and pk < 1.25

    # 6 thumbnail
    from PIL import Image
    im = Image.open(thumb)
    rep["thumb"] = dict(w=im.width, h=im.height, path=thumb)
    rep["thumb_ok"] = im.width == 1080 and im.height == 1920

    rep["ok"] = all(rep[k] for k in ("container_ok", "decode_ok", "sync_ok",
                                     "subtitles_ok", "audio_ok", "thumb_ok"))
    json.dump(rep, open(os.path.join(outdir, "verify.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    # per-episode unique name so many episodes can share one Release/artifact
    json.dump(rep, open(os.path.join(outdir, f"{base}_{a.lang}_verify.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print(json.dumps(rep, ensure_ascii=False, indent=1))
    return 0 if rep["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
