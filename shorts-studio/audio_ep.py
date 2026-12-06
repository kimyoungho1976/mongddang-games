"""audio_ep.py - one episode's audio: edge-tts dubbing -> cut-locked SRT -> 152BPM mix.

The timing method is the one approved for roblox_code_50s_en.mp4:
  * every line is synthesised with edge-tts (free, no key) and converted to 48k mono
  * internal pauses longer than 280ms are squeezed to 140ms so a line fits its 2s cut
  * each clip is placed so its FIRST audible sample lands on cut_start + LEAD
  * the SRT start is that exact sample (audio-first lock), end = last sample + HOLD
  * the mix is 152 BPM arcade BGM (synthesised) + SFX (synthesised) + the dubbing
"""
import asyncio
import json
import math
import os
import subprocess
import wave

import numpy as np

SR = 48000
FPS = 30.0
DUR = 50.0
N = int(SR * DUR)
BPM = 152.0
BEAT = 60.0 / BPM
BAR = BEAT * 4
S16 = BEAT / 4
LEAD = 0.10
HOLD = 0.30
MIN_TAIL = 0.10
FR = 0.010

# ---- voice-first mix (2026-12-06): the dubbing must sit clearly above the bed
VOICE_GAIN = 1.45       # dubbing gain before the soft-knee limiter (was 0.95)
BED_MUSIC = 0.24        # music bed level (was 0.42)
BED_SFX = 0.25          # sfx bed level (was 0.42)
DUCK_MUSIC = 0.78       # music dips this much under speech (was 0.62)
DUCK_SFX = 0.45         # sfx dips too, so the voice is never masked by hits
MIX_CEIL = 0.82         # -1.7 dBFS programme peak (AAC decode stays under 1.25)

VOICE = {
    "en": {"jara": ("en-US-JennyNeural", "+45%", "+18Hz"),
           "cob": ("en-US-GuyNeural", "+45%", "+6Hz"),
           "miso": ("en-US-AvaNeural", "+45%", "+12Hz"),
           "bong": ("en-US-AndrewNeural", "+45%", "-4Hz")},
    "kr": {"jara": ("ko-KR-SunHiNeural", "+45%", "+0Hz"),
           "cob": ("ko-KR-InJoonNeural", "+44%", "-2Hz"),
           "miso": ("ko-KR-SunHiNeural", "+45%", "+14Hz"),
           "bong": ("ko-KR-HyunsuMultilingualNeural", "+44%", "-6Hz")},
}


def ff(bin_name="ffmpeg"):
    p = os.environ.get("FFMPEG_BIN")
    if p:
        return os.path.join(p, bin_name)
    return bin_name


# --------------------------------------------------------------------------- tts
def synth_lines(ep, lang, outdir, conc=3):
    """synthesise all 25 lines concurrently; writes v_XX.mp3/.wav + tts.json"""
    import edge_tts
    os.makedirs(outdir, exist_ok=True)

    async def one(ln, sem):
        i = ln["i"]
        mp3 = os.path.join(outdir, f"v_{i:02d}.mp3")
        wav = os.path.join(outdir, f"v_{i:02d}.wav")
        v, rate, pitch = VOICE[lang].get(ln["who"]) or VOICE[lang]["jara"]
        err = None
        async with sem:
            for attempt in range(4):
                try:
                    com = edge_tts.Communicate(ln[lang], v, rate=rate, pitch=pitch,
                                               boundary="WordBoundary")
                    sm = edge_tts.SubMaker()
                    with open(mp3, "wb") as f:
                        async for chunk in com.stream():
                            if chunk["type"] == "audio":
                                f.write(chunk["data"])
                            elif chunk["type"] == "WordBoundary":
                                sm.feed(chunk)
                    cues = [{"t": c.content, "a": c.start.total_seconds(), "b": c.end.total_seconds()}
                            for c in sm.cues]
                    subprocess.run([ff(), "-y", "-hide_banner", "-loglevel", "error", "-i", mp3,
                                    "-ac", "1", "-ar", str(SR), "-af",
                                    "highpass=f=70,acompressor=threshold=0.12:ratio=3:attack=6:release=90",
                                    wav], check=True)
                    if os.path.getsize(wav) < 2000:
                        raise RuntimeError("empty wav")
                    return i, cues, None
                except Exception as e:            # network hiccup / throttling
                    err = f"{type(e).__name__}: {e}"
                    await asyncio.sleep(1.5 * (attempt + 1))
        return i, [], err

    async def run():
        sem = asyncio.Semaphore(conc)
        return await asyncio.gather(*[one(ln, sem) for ln in ep["lines"]])

    rows = asyncio.run(run())
    meta = {}
    for i, cues, err in rows:
        meta[str(i)] = {"wav": f"v_{i:02d}.wav", "words": cues, "err": err}
    json.dump(meta, open(os.path.join(outdir, "tts.json"), "w"), ensure_ascii=False, indent=1)
    failed = [k for k, v in meta.items() if v["err"]]
    if failed:
        raise SystemExit(f"TTS failed for lines {sorted(failed, key=int)}: {meta[failed[0]]['err']}")
    return meta


# -------------------------------------------------------------------- waveform
def load(p):
    raw = subprocess.run([ff(), "-v", "error", "-i", p, "-f", "f32le", "-ac", "1",
                          "-ar", str(SR), "-"], capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def segs(x, thr_db):
    n = int(FR * SR)
    k = len(x) // n
    r = np.sqrt((x[:k * n].reshape(k, n) ** 2).mean(1) + 1e-12)
    on = 20 * np.log10(r) > thr_db
    out = []
    i = 0
    while i < k:
        if on[i]:
            j = i
            while j + 1 < k and (on[j + 1] or (j + 2 < k and on[j + 2])):
                j += 1
            out.append((i * FR, (j + 1) * FR))
            i = j + 1
        else:
            i += 1
    return out


def compact(x, segments, maxgap=0.28, keep=0.14):
    if not segments:
        return x, []
    parts = [(segments[0][0], segments[0][1])]
    for (a, b) in segments[1:]:
        gap = a - parts[-1][1]
        if gap > maxgap:
            parts.append((a, b))
        else:
            parts[-1] = (parts[-1][0], b)
    chunks, newsegs, cursor = [], [], 0.0
    for idx, (a, b) in enumerate(parts):
        if idx > 0:
            gap_start = parts[idx - 1][1]
            gap = a - gap_start
            if gap > maxgap:
                gs = int((gap_start + (gap - keep) / 2) * SR)
                chunks.append(x[gs:int(gs + keep * SR)])
                newsegs.append((cursor, cursor + keep))
                cursor += keep
            else:
                gs, ge = int(gap_start * SR), int(a * SR)
                chunks.append(x[gs:ge])
                newsegs.append((cursor, cursor + (ge - gs) / SR))
                cursor += (ge - gs) / SR
        s, e = int(a * SR), int(b * SR)
        chunks.append(x[s:e])
        newsegs.append((cursor, cursor + (e - s) / SR))
        cursor += (e - s) / SR
    return np.concatenate(chunks), newsegs


def srt_ts(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def fit(ep, lang, outdir, srt_path=None):
    """place every line into its 2s cut; returns rows + writes SRT."""
    rows = []
    problems = []
    for ln in ep["lines"]:
        i = ln["i"]
        wav = os.path.join(outdir, f"v_{i:02d}.wav")
        if not os.path.exists(wav):
            raise SystemExit(f"missing {wav}")
        x = load(wav)
        peak_db = 20 * np.log10(np.abs(x).max() + 1e-9)
        sg = segs(x, max(-55.0, peak_db - 38))
        raw_dur = (sg[-1][1] - sg[0][0]) if sg else len(x) / SR
        y, ysg = compact(x, sg)
        head, tail = 0.02, 0.04
        s0 = int(ysg[0][0] * SR)
        s1 = min(len(y), int((ysg[-1][1] + tail) * SR))
        body = y[s0:s1].copy()
        f = int(0.008 * SR)
        body[-f:] *= np.linspace(1, 0, f)
        clip = np.concatenate([np.zeros(int(head * SR)), body])
        on, off = head, head + (ysg[-1][1] - ysg[0][0])
        slot = 2.0 * (i - 1)
        t_on = slot + LEAD
        speech = off - on
        if speech + HOLD > 2.0 - LEAD - MIN_TAIL:
            t_on = slot + 0.04
        mix_at = t_on - on
        srt_start = mix_at + on
        srt_end = min(mix_at + off + HOLD, slot + 2.0 - MIN_TAIL)
        p = os.path.join(outdir, f"v_{i:02d}_fit.wav")
        with wave.open(p, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes((np.clip(clip, -1, 1) * 32767).astype(np.int16).tobytes())
        if srt_end <= srt_start or off + 0.02 > 1.98:
            problems.append((i, round(speech, 2)))
        rows.append(dict(i=i, who=ln["who"], text=ln[lang], slot=round(slot, 3),
                         mix_at=round(mix_at, 4), on=round(on, 4), off=round(off, 4),
                         srt_start=round(srt_start, 3), srt_end=round(srt_end, 3),
                         speech=round(speech, 3), raw=round(raw_dur, 3),
                         wav=f"v_{i:02d}_fit.wav"))
    for r in rows:
        f = round(r["srt_start"] * FPS)
        r["frame_err_ms"] = round((f / FPS - r["srt_start"]) * 1000, 2)
    json.dump(rows, open(os.path.join(outdir, f"timeline_{lang}.json"), "w"),
              ensure_ascii=False, indent=1)
    if srt_path:
        blocks = []
        for n, r in enumerate(rows, 1):
            blocks.append(f"{n}\n{srt_ts(r['srt_start'])} --> {srt_ts(r['srt_end'])}\n{r['text']}\n")
        open(srt_path, "w", encoding="utf-8").write("\n".join(blocks))
    return rows, problems


# ------------------------------------------------------------------------- music
def _env(n, a=0.005, d=0.2, sus=0.6, r=0.05):
    e = np.zeros(n)
    A = min(int(a * SR), n)
    e[:A] = np.linspace(0, 1, A) if A else 0
    D = min(int(d * SR), n - A)
    if D > 0:
        e[A:A + D] = np.linspace(1, sus, D)
    rest = n - A - D
    if rest > 0:
        e[A + D:] = sus
    R = min(int(r * SR), rest)
    if R > 0:
        e[n - R:] *= np.linspace(1, 0, R)
    return e


def _exp(n, k=8.0):
    return np.exp(-np.linspace(0, k, n))


def _saw(f, t, det=0.0):
    return 2 * ((t * (f + det)) % 1.0) - 1


def _sq(f, t, duty=0.5):
    return np.where((t * f) % 1.0 < duty, 1.0, -1.0)


def _lowpass(x, cutoff):
    n = len(x)
    if n < 8:
        return x
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(n, 1.0 / SR)
    H = 1.0 / np.sqrt(1.0 + (f / max(cutoff, 20.0)) ** 2)
    return np.fft.irfft(X * H, n)


def _add(buf, sig, t, gain=1.0):
    i = int(t * SR)
    if i < 0:
        sig = sig[-i:]
        i = 0
    j = min(len(buf), i + len(sig))
    if j > i:
        buf[i:j] += sig[:j - i] * gain


def build_bgm(seed=0, transpose=0):
    rng = np.random.default_rng(20261205 + seed)
    buf = np.zeros(N)
    base = {"A2": 110.0, "C3": 130.81, "D3": 146.83, "E3": 164.81, "F3": 174.61, "G3": 196.0,
            "A3": 220.0, "C4": 261.63, "D4": 293.66, "E4": 329.63, "F4": 349.23, "G4": 392.0,
            "A4": 440.0, "C5": 523.25, "D5": 587.33, "E5": 659.25, "F5": 698.46, "G5": 783.99}
    k = 2 ** (transpose / 12.0)
    NOTES = {n: f * k for n, f in base.items()}
    prog = [("A2", ["A3", "C4", "E4"]), ("F3", ["F3", "A3", "C4"]),
            ("C3", ["C4", "E4", "G4"]), ("G3", ["G3", "D4", "G4"])]
    shift = seed % 4
    prog = prog[shift:] + prog[:shift]

    def kick(dur=0.32):
        n = int(dur * SR)
        t = np.arange(n) / SR
        f = 120 * np.exp(-t * 26) + 42
        return np.sin(np.cumsum(2 * np.pi * f / SR)) * _exp(n, 9)

    def snare(dur=0.22):
        n = int(dur * SR)
        t = np.arange(n) / SR
        noise = rng.standard_normal(n)
        noise = noise - np.concatenate([[0], noise[:-1]]) * 0.5
        return (noise * 0.6 + np.sin(2 * np.pi * 190 * t) * 0.4) * _exp(n, 16)

    def hat(dur=0.06):
        n = int(dur * SR)
        noise = np.diff(np.concatenate([[0], rng.standard_normal(n)]))
        return noise * _exp(n, 16)

    def bass_note(f, dur):
        n = int(dur * SR)
        t = np.arange(n) / SR
        s = _sq(f, t, 0.5) * 0.6 + _saw(f, t) * 0.4
        return _lowpass(s, 600) * _env(n, 0.004, 0.06, 0.7, 0.02)

    def arp(f, dur):
        n = int(dur * SR)
        t = np.arange(n) / SR
        return (_sq(f, t, 0.25) * 0.5 + _sq(f * 2.01, t, 0.5) * 0.2) * _exp(n, 7)

    def pad(freqs, dur):
        n = int(dur * SR)
        t = np.arange(n) / SR
        s = np.zeros(n)
        for f in freqs:
            s += _saw(f, t, 0.7) + _saw(f, t, -0.7)
        return _lowpass(s / (len(freqs) * 2), 1400) * _env(n, 0.35, 0.1, 0.85, 0.35)

    def lead(f, dur):
        n = int(dur * SR)
        t = np.arange(n) / SR
        vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t)
        return (_sq(f * vib, t, 0.35) * 0.6 + np.sin(2 * np.pi * 2 * f * vib) * 0.25) * _env(n, 0.01, 0.08, 0.6, 0.05)

    nbars = int(math.ceil(DUR / BAR)) + 1
    lead_pat = [("A4", 0.5), ("C5", 0.5), ("E5", 1.0), ("D5", 0.5), ("C5", 0.5), ("A4", 1.0)]
    for bar in range(nbars):
        t0 = bar * BAR
        root, tones = prog[bar % 4]
        for b in (0, 2):
            _add(buf, kick(), t0 + b * BEAT, 0.9)
        _add(buf, kick(0.16), t0 + 3.5 * BEAT, 0.45)
        for b in (1, 3):
            _add(buf, snare(), t0 + b * BEAT, 0.55)
        for i in range(16):
            _add(buf, hat(), t0 + i * S16, 0.22 if i % 4 == 2 else 0.12)
        for i in range(8):
            f = NOTES[root] * (2 if i in (3, 7) else 1)
            _add(buf, bass_note(f, S16 * 1.8), t0 + i * S16 * 2, 0.34)
        seq = [tones[0], tones[1], tones[2], tones[1]]
        for i in range(16):
            _add(buf, arp(NOTES[seq[i % 4]] * 2, S16 * 0.9), t0 + i * S16, 0.10)
        _add(buf, pad([NOTES[x] for x in tones], BAR * 1.02), t0, 0.22)
        if bar >= 16 and bar % 2 == 0:
            tt = t0
            for nm, beats in lead_pat[:4]:
                _add(buf, lead(NOTES[nm], beats * BEAT * 0.9), tt, 0.10)
                tt += beats * BEAT
    return buf


# --------------------------------------------------------------------------- sfx
def _whoosh(dur=0.45, up=True, rng=None):
    rng = rng or np.random.default_rng(11)
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    low, high = _lowpass(noise, 700), _lowpass(noise, 4500)
    k = np.linspace(0, 1, n)
    mk = k if up else 1 - k
    body = low * (1 - mk) + high * mk
    sweep = np.sin(2 * np.pi * np.cumsum((200 + 2200 * mk) / SR))
    return (body * 0.8 + sweep * 0.25) * np.sin(np.pi * t / dur) ** 1.5


def _explosion(dur=1.4, rng=None):
    rng = rng or np.random.default_rng(12)
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    body = _lowpass(noise, 900) * _exp(n, 8)
    rumble = np.sin(2 * np.pi * (70 * np.exp(-t * 3) + 34) * t) * _exp(n, 5)
    crack = noise * _exp(n, 40) * 0.5
    return body * 1.2 + rumble * 0.9 + crack


def _zap(dur=0.22, rng=None):
    rng = rng or np.random.default_rng(13)
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 2400 * np.exp(-t * 22) + 180
    return (np.sin(np.cumsum(2 * np.pi * f / SR)) * 0.6 + rng.standard_normal(n) * 0.4) * _exp(n, 12)


def _ding(dur=0.9, base=880):
    n = int(dur * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * base * t) * _exp(n, 6)
            + np.sin(2 * np.pi * base * 1.5 * t) * _exp(n, 9) * 0.4)


def _riser(dur=1.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 120 * (2 ** (t / dur * 3.2))
    return (_saw(f, t) * 0.35 + _lowpass(np.random.default_rng(3).standard_normal(n), 5000) * 0.4) * (t / dur) ** 1.4


def _boom(dur=0.9):
    n = int(dur * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * (55 * np.exp(-t * 4) + 30) * t) * _exp(n, 5) * 1.1


def _portal(dur=1.6):
    n = int(dur * SR)
    t = np.arange(n) / SR
    mod = np.sin(2 * np.pi * 6 * t) * 300
    return (np.sin(2 * np.pi * (600 + mod * t / dur) * t) * _exp(n, 2) * 0.5
            + np.sin(2 * np.pi * 1800 * t + np.sin(t * 30) * 2) * _exp(n, 3) * 0.25)


def _engine(dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = 78 + 6 * np.sin(2 * np.pi * 3.2 * t)
    s = _saw(f, t) * 0.4 + _saw(f * 2.02, t) * 0.2 + _saw(f * 0.5, t) * 0.3
    return _lowpass(s, 900) * (0.7 + 0.3 * np.sin(2 * np.pi * 7 * t))


def _alarm(dur):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = np.where((t % 0.8) < 0.4, 740, 920)
    return _lowpass(_sq(1.0, np.cumsum(f / SR)), 3000) * 0.35


def _beep(dur=0.08, f=1400):
    n = int(dur * SR)
    t = np.arange(n) / SR
    return _sq(f, t, 0.3) * _exp(n, 10) * 0.5


def _clank(dur=0.35, rng=None):
    rng = rng or np.random.default_rng(14)
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n) * _exp(n, 25)
    ring = np.sin(2 * np.pi * 620 * t) * _exp(n, 12) + np.sin(2 * np.pi * 1240 * t) * _exp(n, 18) * 0.5
    return noise * 0.6 + ring * 0.5


def _fizz(dur=1.0):
    n = int(dur * SR)
    return np.diff(np.concatenate([[0], np.random.default_rng(5).standard_normal(n)])) * _exp(n, 3) * 0.5


def sfx_layer():
    """hit points follow the board: cut k happens at 2*k seconds."""
    rng = np.random.default_rng(909)
    buf = np.zeros(N)
    at = lambda t, sig, g=1.0: _add(buf, sig, t, g)
    at(0.0, _alarm(10.0), 0.30)
    for t in (0.05, 1.9, 3.9, 5.9, 7.9):
        at(t, _whoosh(0.34), 0.22)
    for i in range(12):                      # the tool sequence
        at(2.3 + i * 0.16, _beep(0.06, 900 + (i % 5) * 220), 0.18)
    at(4.95, _ding(0.9, 1040), 0.5)          # access granted
    at(4.98, _ding(1.2, 1560), 0.28)
    at(6.02, _zap(0.4, rng), 0.45)
    at(6.05, _explosion(0.7, rng), 0.32)
    at(8.4, _whoosh(0.5), 0.32)
    at(8.6, _zap(0.18, rng), 0.3)
    at(10.0, _whoosh(0.45), 0.38)            # the guard
    at(10.6, _clank(0.3, rng), 0.32)
    at(12.1, _fizz(0.7), 0.2)
    at(14.0, _whoosh(0.4), 0.4)
    at(16.0, _explosion(1.6, rng), 0.95)     # blast
    at(16.05, _boom(1.2), 0.6)
    for i in range(4):
        at(16.1 + i * 0.07, _clank(0.25, rng), 0.24)
    at(16.9, _clank(0.5, rng), 0.28)
    at(18.1, _whoosh(0.5), 0.34)
    at(20.0, _whoosh(0.6), 0.42)             # vista
    at(20.9, _clank(0.4, rng), 0.28)
    at(22.3, _clank(0.35, rng), 0.28)
    at(24.2, _fizz(1.1), 0.45)               # the can
    at(24.3, _riser(1.4), 0.4)
    at(26.0, _explosion(1.0, rng), 0.55)
    at(26.1, _boom(1.2), 0.7)
    at(26.2, _engine(3.8), 0.34)
    at(28.0, _whoosh(0.8), 0.48)
    at(30.0, _whoosh(0.9), 0.52)             # hazard run
    at(30.1, _engine(10.0), 0.42)
    for i in range(8):
        at(31.0 + i * 0.55, _zap(0.25, rng), 0.42)
    at(32.2, _whoosh(0.35), 0.38)
    at(33.4, _clank(0.3, rng), 0.32)
    at(34.0, _riser(1.6), 0.34)
    at(34.2, _whoosh(0.7), 0.42)
    at(36.0, _explosion(1.2, rng), 0.9)      # the chaser crashes
    at(36.4, _clank(0.6, rng), 0.3)
    at(38.2, _portal(2.0), 0.5)
    at(39.4, _riser(0.9), 0.3)
    at(40.0, _whoosh(0.8), 0.48)
    at(40.6, _portal(2.2), 0.56)
    at(42.0, _riser(0.8), 0.3)
    at(42.2, _portal(2.0), 0.45)
    at(44.0, _boom(0.7), 0.55)
    at(44.1, _clank(0.5, rng), 0.35)
    at(44.3, _alarm(1.4), 0.12)
    at(46.0, _zap(0.2, rng), 0.35)
    at(46.4, _ding(0.7, 520), 0.3)
    at(48.0, _whoosh(0.5), 0.4)
    at(48.2, _ding(1.2, 1320), 0.35)
    at(49.0, _ding(1.0, 1760), 0.22)
    return buf


# --------------------------------------------------------------------------- mix
def _duck(voice):
    blk = 512
    m = np.maximum.reduceat(np.abs(voice), np.arange(0, len(voice), blk))
    m_s = np.convolve(m, np.ones(12) / 12, mode="same")
    smooth = np.interp(np.arange(len(voice)), np.arange(len(m)) * blk + blk / 2, m_s)
    return np.clip(smooth / (np.max(smooth) or 1), 0, 1)


def make_bed(ep_no=None, seed=None):
    """the music + sfx bed exactly as build_mix uses it (deterministic)."""
    seed = (ep_no if seed is None else seed) or 0
    music = build_bgm(seed=seed, transpose=(seed % 5) - 2)
    sfx = sfx_layer()
    music = music / (np.percentile(np.abs(music), 99.5) or 1) * BED_MUSIC
    music = np.tanh(music * 0.9) * 0.85
    sfx = sfx / (np.percentile(np.abs(sfx), 99.0) or 1) * BED_SFX
    sfx = np.tanh(sfx) * 0.9
    return music, sfx


def build_mix(ep_no, lang, outdir, rows, seed=None):
    seed = ep_no if seed is None else seed
    music, sfx = make_bed(ep_no, seed)
    voice = np.zeros(N)
    for r in rows:
        x = load(os.path.join(outdir, r["wav"]))
        peak = np.max(np.abs(x)) or 1.0
        _add(voice, x / peak * 0.92, r["mix_at"], 1.0)
    duck = _duck(voice)
    music = music * (1 - DUCK_MUSIC * duck)
    sfx = sfx * (1 - DUCK_SFX * duck)
    bed = music + sfx
    mix = bed + voice * VOICE_GAIN
    # soft knee limiter (tanh) so the boosted dubbing never hard-clips,
    # then bring the programme peak to -1 dBFS for the AAC encoder
    mix = np.tanh(mix * 0.95) / 0.95
    peak = np.max(np.abs(mix)) or 1.0
    mix *= min(1.0, MIX_CEIL / peak)
    st = np.stack([mix, mix * 0.985 + np.roll(mix, 240) * 0.015], axis=1)
    f = int(0.05 * SR)
    st[:f] *= np.linspace(0, 1, f)[:, None]
    st[-f:] *= np.linspace(1, 0, f)[:, None]
    pcm = (np.clip(st, -1, 1) * 32767).astype(np.int16)
    out = os.path.join(outdir, f"mix_{lang}.wav")
    with wave.open(out, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    # measured evidence: how far the dubbing sits above the bed while someone speaks
    sp = duck > 0.35
    vs = float(np.sqrt(np.mean((voice[sp] * VOICE_GAIN) ** 2))) if sp.any() else 0.0
    bs = float(np.sqrt(np.mean(bed[sp] ** 2))) if sp.any() else 0.0
    return out, dict(voice_rms=round(float(np.sqrt(np.mean(voice ** 2))), 4),
                     voice_gain=VOICE_GAIN,
                     voice_rms_on_speech=round(vs, 4), bed_rms_on_speech=round(bs, 4),
                     voice_over_bed_db=round(20 * math.log10((vs + 1e-9) / (bs + 1e-9)), 2),
                     mix_peak=round(float(np.max(np.abs(mix))), 3),
                     duck_on_speech=round(float(duck[duck > 0.35].mean()), 2) if (duck > 0.35).any() else 0.0)
