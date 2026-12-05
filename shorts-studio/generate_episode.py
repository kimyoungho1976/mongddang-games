"""generate_episode.py - build one episode (1..30) end to end, no paid API, no credits.

    python3 generate_episode.py --ep 2                 # full: tts -> srt -> mix -> frames -> mp4
    python3 generate_episode.py --ep 2 --reuse-tts     # keep the already synthesised voices
    python3 generate_episode.py --ep 2 --frames 0 60   # render only a slice of frames (preview)

Outputs, all under out/epNN/:
    epNN.mp4          1080x1920, 30fps, 50.0s, H.264 + AAC
    epNN.srt          the cut-locked English subtitles (25 blocks)
    epNN_thumb.png    the vertical thumbnail
    timeline_en.json  per-line placement (mix_at / srt_start / speech length)
    mix_en.wav        152 BPM BGM + SFX + dubbing
"""
import argparse
import json
import os
import subprocess
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import audio_ep as A
import render_ep as R


def sh(cmd, **kw):
    return subprocess.run(cmd, check=True, capture_output=True, text=True, **kw)


def encode(frames_dir, mix, out_mp4, crf=20, preset="medium"):
    cmd = [A.ff(), "-y", "-hide_banner", "-loglevel", "error",
           "-framerate", "30", "-i", os.path.join(frames_dir, "%05d.jpg"),
           "-i", mix,
           "-c:v", "libx264", "-preset", preset, "-crf", str(crf),
           "-pix_fmt", "yuv420p", "-r", "30",
           "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-aac_pns", "0", "-aac_is", "0",
           "-t", "50", "-movflags", "+faststart", out_mp4]
    sh(cmd)
    return out_mp4


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", type=int, required=True, help="1..30")
    ap.add_argument("--lang", default="en", choices=["en", "kr"])
    ap.add_argument("--workers", type=int, default=min(4, os.cpu_count() or 2))
    ap.add_argument("--reuse-tts", action="store_true")
    ap.add_argument("--frames", nargs=2, type=int, default=None, help="frame range for a partial render")
    ap.add_argument("--no-encode", action="store_true")
    ap.add_argument("--crf", type=int, default=20)
    ap.add_argument("--preset", default="veryfast")
    a = ap.parse_args()

    t0 = time.time()
    S = R.load(HERE, a.ep)
    ep = S["ep"]
    outdir = S["outdir"]
    lang = a.lang
    print(f"[ep{a.ep:02d}] theme={ep['theme']} title={ep['title_en']!r} out={outdir}", flush=True)

    adir = os.path.join(outdir, f"audio_{lang}")
    srt_path = os.path.join(outdir, f"ep{a.ep:02d}.srt")
    tlin = os.path.join(outdir, f"timeline_{lang}.json")

    reuse = a.reuse_tts and os.path.exists(os.path.join(adir, "tts.json"))
    if not reuse:
        print(f"[ep{a.ep:02d}] tts: 25 lines, voice pair {A.VOICE[lang]}", flush=True)
        A.synth_lines(ep, lang, adir)
    else:
        print(f"[ep{a.ep:02d}] tts: reusing {adir}/tts.json", flush=True)
    print(f"[ep{a.ep:02d}] tts done {time.time() - t0:.1f}s", flush=True)

    rows, problems = A.fit(ep, lang, adir, srt_path)
    S["srt"] = R._parse_srt(srt_path)          # frames must use the SRT just written
    if lang != "en":
        # keep the active-language subtitle next to the video, plus an explicit copy
        import shutil as _sh
        _sh.copy(srt_path, os.path.join(outdir, f"ep{a.ep:02d}_{lang}.srt"))
    over = [p for p in problems]
    print(f"[ep{a.ep:02d}] srt: {len(rows)} lines, longest speech {max(r['speech'] for r in rows):.2f}s, "
          f"max frame error {max(abs(r['frame_err_ms']) for r in rows):.1f}ms, overruns {len(over)}",
          flush=True)
    if over:
        print("  WARNING lines that do not fit their cut:", over, flush=True)

    mix, stats = A.build_mix(a.ep, lang, adir, rows)
    print(f"[ep{a.ep:02d}] mix {os.path.getsize(mix) // 1024}KB {stats}", flush=True)

    # thumbnail first (cheap) so a failure later still leaves something to look at
    from thumb_ep import build_thumb
    thumb = os.path.join(outdir, f"ep{a.ep:02d}_thumb.png")
    build_thumb(S, thumb, lang)
    dr = os.path.join(outdir, f"ep{a.ep:02d}_thumb_1080.jpg")
    sh([A.ff(), "-y", "-hide_banner", "-loglevel", "error", "-i", thumb,
        "-q:v", "2", dr])
    print(f"[ep{a.ep:02d}] thumb {thumb}", flush=True)

    if a.frames:
        R.render_frames(S, lang, a.workers, a.frames[0], a.frames[1])
    else:
        R.render_frames(S, lang, a.workers, 0, R.TOTAL)
        if not a.no_encode:
            mp4 = os.path.join(outdir, f"ep{a.ep:02d}.mp4")
            encode(os.path.join(outdir, "frames"), mix, mp4, a.crf, a.preset)
            print(f"[ep{a.ep:02d}] mp4 {mp4} {os.path.getsize(mp4) // 1024}KB "
                  f"{time.time() - t0:.0f}s", flush=True)

    man = dict(ep=a.ep, theme=ep["theme"], title_kr=ep["title_kr"], title_en=ep["title_en"],
               lang=lang, srt=srt_path, rows=rows, audio=stats,
               seconds=round(time.time() - t0, 1))
    json.dump(man, open(os.path.join(outdir, "manifest.json"), "w"), ensure_ascii=False, indent=1)
    print(f"[ep{a.ep:02d}] done in {time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    main()
