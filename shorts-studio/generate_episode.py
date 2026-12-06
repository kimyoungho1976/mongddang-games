"""generate_episode.py - build one episode of the 1,000-episode series, 0 won.

    python3 generate_episode.py --channel a --ep 1          # channel A, episode 1
    python3 generate_episode.py --channel b --ep 500 --lang kr
    python3 generate_episode.py --channel a --ep 7 --reuse-tts   # keep the voices

Channel A = 로블록스 3배속 탈출 (JARA + COB), channel B = 로블록스 3배속 배달 (MISO + BONG).
Both are 20 seasons x 50 episodes; no episode number produces the same script,
title or world on the two channels.

Outputs, all under out/{channel}/ep{NNN}/:
    ep{NNN}.mp4          1080x1920, 30fps, 50.0s, H.264 + AAC
    ep{NNN}.srt          cut-locked subtitles (25 blocks)
    ep{NNN}_thumb.png    vertical thumbnail
    ep{NNN}_meta.json    YouTube title/description/hashtags/playlist/shopping slot
    timeline_{lang}.json per-line placement (mix_at / srt_start / speech length)
    mix_{lang}.wav       152 BPM BGM + SFX + dubbing
"""
import argparse
import csv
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


MANIFEST_FIELDS = ["channel", "channel_handle", "channel_id", "channel_url", "ep", "lang",
                   "title", "playlist", "publish_slots", "mp4", "srt", "thumb", "meta",
                   "shopping_link", "status"]


def _publish_names(S, base, lang):
    """lang-suffixed copies so every artifact/release asset name is unique per episode."""
    import shutil
    out = S["outdir"]
    for src, dst in ((f"{base}.mp4", f"{base}_{lang}.mp4"), (f"{base}.srt", f"{base}_{lang}.srt")):
        p = os.path.join(out, src)
        if os.path.exists(p):
            shutil.copyfile(p, os.path.join(out, dst))


def write_meta(S, lang="en"):
    """ep{NNN}_meta.json + one row in out/{channel}/upload_manifest.csv"""
    import series as SER
    ch, n = S["channel"], S["ep"]["ep"]
    m = SER.meta(ch, n)
    m["lang"] = lang
    base = f"ep{n:03d}"
    m["files"] = dict(mp4=f"{base}_{lang}.mp4", srt=f"{base}_{lang}.srt",
                      thumb=f"{base}_thumb.png", meta=f"{base}_meta.json",
                      verify=f"{base}_{lang}_verify.json")
    m["render"] = dict(mp4=f"{base}.mp4", srt=f"{base}.srt")
    out = os.path.join(S["outdir"], f"{base}_meta.json")
    json.dump(m, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    # one manifest row per channel, rewritten wholesale so it stays sorted
    man = os.path.join(HERE, "out", ch, "upload_manifest.csv")
    rows = []
    if os.path.exists(man):
        with open(man, encoding="utf-8") as f:
            rows = list(csv.DictReader(f))
    rows = [r for r in rows if not (r.get("ep") == str(n) and r.get("lang") == lang)]
    rows.append(dict(channel=ch, channel_handle=m["channel_handle"], channel_id=m["channel_id"],
                     channel_url=m["channel_url"], ep=n, lang=lang,
                     title=m["title_en"] if lang == "en" else m["title_kr"],
                     playlist=m["playlist_en"] if lang == "en" else m["playlist_kr"],
                     publish_slots="|".join(m["publish_slots_kst"]),
                     mp4=m["files"]["mp4"], srt=m["files"]["srt"],
                     thumb=m["files"]["thumb"], meta=f"{base}_meta.json",
                     shopping_link=m["shopping"]["link"],
                     status="rendered"))
    rows.sort(key=lambda r: (r["channel"], int(r["ep"]), r["lang"]))
    os.makedirs(os.path.dirname(man), exist_ok=True)
    with open(man, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=MANIFEST_FIELDS, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow({k: r.get(k, "") for k in MANIFEST_FIELDS})
    return out, m


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ep", type=int, required=True, help="1..1000")
    ap.add_argument("--channel", default="a", choices=["a", "b"], help="a=탈출 / b=배달")
    ap.add_argument("--lang", default="en", choices=["en", "kr"])
    ap.add_argument("--workers", type=int, default=min(4, os.cpu_count() or 2))
    ap.add_argument("--reuse-tts", action="store_true")
    ap.add_argument("--frames", nargs=2, type=int, default=None, help="frame range for a partial render")
    ap.add_argument("--no-encode", action="store_true")
    ap.add_argument("--encode-only", action="store_true",
                    help="frames + tts already exist: just mix, encode, write meta")
    ap.add_argument("--crf", type=int, default=20)
    ap.add_argument("--preset", default="veryfast")
    a = ap.parse_args()
    if not 1 <= a.ep <= 1000:
        raise SystemExit("--ep must be 1..1000")

    t0 = time.time()
    S = R.load(HERE, a.ep, a.channel)
    ep = S["ep"]
    outdir = S["outdir"]
    lang = a.lang
    base = f"ep{a.ep:03d}"
    print(f"[{a.channel.upper()}{a.ep:03d}] S{S['season']} {ep['theme']} title={ep['title_en']!r} out={outdir}",
          flush=True)

    adir = os.path.join(outdir, f"audio_{lang}")
    srt_path = os.path.join(outdir, f"{base}.srt")
    tlin = os.path.join(adir, f"timeline_{lang}.json")

    if a.encode_only:
        rows = json.load(open(tlin, encoding="utf-8"))
        S["srt"] = R._parse_srt(srt_path)
        mix, stats = A.build_mix(a.ep, lang, adir, rows,
                                 seed=a.ep + (1000 if a.channel == "b" else 0))
        mp4 = os.path.join(outdir, f"{base}.mp4")
        encode(os.path.join(outdir, "frames"), mix, mp4, a.crf, a.preset)
        meta_path, meta = write_meta(S, lang)
        _publish_names(S, base, lang)
        print(f"[{base}] mp4 {mp4} {os.path.getsize(mp4) // 1024}KB · meta {meta_path}", flush=True)
        return

    reuse = a.reuse_tts and os.path.exists(os.path.join(adir, "tts.json"))
    if not reuse:
        print(f"[{base}] tts: 25 lines, voice pair {A.VOICE[lang]}", flush=True)
        A.synth_lines(ep, lang, adir)
    else:
        print(f"[{base}] tts: reusing {adir}/tts.json", flush=True)
    print(f"[{base}] tts done {time.time() - t0:.1f}s", flush=True)

    rows, problems = A.fit(ep, lang, adir, srt_path)
    S["srt"] = R._parse_srt(srt_path)          # frames must use the SRT just written
    if lang != "en":
        import shutil as _sh
        _sh.copy(srt_path, os.path.join(outdir, f"{base}_{lang}.srt"))
    print(f"[{base}] srt: {len(rows)} lines, longest speech {max(r['speech'] for r in rows):.2f}s, "
          f"max frame error {max(abs(r['frame_err_ms']) for r in rows):.1f}ms, overruns {len(problems)}",
          flush=True)
    if problems:
        print("  WARNING lines that do not fit their cut:", problems, flush=True)

    mix, stats = A.build_mix(a.ep, lang, adir, rows, seed=a.ep + (1000 if a.channel == "b" else 0))
    print(f"[{base}] mix {os.path.getsize(mix) // 1024}KB {stats}", flush=True)

    # thumbnail first (cheap) so a failure later still leaves something to look at
    from thumb_ep import build_thumb
    thumb = os.path.join(outdir, f"{base}_thumb.png")
    build_thumb(S, thumb, lang)
    dr = os.path.join(outdir, f"{base}_thumb_1080.jpg")
    sh([A.ff(), "-y", "-hide_banner", "-loglevel", "error", "-i", thumb, "-q:v", "2", dr])
    print(f"[{base}] thumb {thumb}", flush=True)

    if a.frames:
        R.render_frames(S, lang, a.workers, a.frames[0], a.frames[1])
    else:
        R.render_frames(S, lang, a.workers, 0, R.TOTAL)
        if not a.no_encode:
            mp4 = os.path.join(outdir, f"{base}.mp4")
            encode(os.path.join(outdir, "frames"), mix, mp4, a.crf, a.preset)
            print(f"[{base}] mp4 {mp4} {os.path.getsize(mp4) // 1024}KB {time.time() - t0:.0f}s", flush=True)

    meta_path, meta = write_meta(S, lang)
    _publish_names(S, base, lang)
    print(f"[{base}] meta {meta_path} title={meta['title_en'] if lang == 'en' else meta['title_kr']}", flush=True)
    man = dict(channel=a.channel, ep=a.ep, theme=ep["theme"], season=S["season"],
               title_kr=ep["title_kr"], title_en=ep["title_en"], lang=lang,
               srt=srt_path, rows=rows, audio=stats, meta=meta_path,
               seconds=round(time.time() - t0, 1))
    json.dump(man, open(os.path.join(outdir, "manifest.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)
    print(f"[{base}] done in {time.time() - t0:.0f}s", flush=True)


if __name__ == "__main__":
    main()
