"""render_ep.py - compose one episode: 1500 frames at 1080x1920 / 30 fps.

The frame is built in three passes, exactly like the approved reference video:
    1. world layer at 1.5x supersampling (stage + characters + fx)
    2. downscale to 1080x1920, vignette, flash
    3. screen-space HUD: series badge, PPL cards, subtitle from the locked SRT, end card
"""
import json
import math
import os
import sys

from PIL import Image

import gen_scenes as gs
import worlds
from engine import hud as HUD
from engine.common import (W, H, RW, RH, clamp, vignette, CYAN, MAGENTA)

FPS = 30
TOTAL = 1500
SRT_HOLD = 0.30

# PPL windows (seconds) - the three pauses the approved cut leaves for product cards
PPL_WINDOWS = [(2.25, 5.95), (10.25, 13.95), (24.25, 27.95)]

VEHICLE = {
    "space": "rocket", "moon": "rocket", "airship": "rocket", "lightning": "rocket",
    "undersea": "boat", "pirate": "boat", "sewer": "boat",
    "mine": "cart", "volcano": "cart", "train": "cart", "robo": "cart",
}


def _parse_srt(p):
    out = []
    raw = open(p, encoding="utf-8-sig").read().replace("\r\n", "\n").strip()
    for block in raw.split("\n\n"):
        parts = block.strip().split("\n")
        if len(parts) < 2 or "-->" not in parts[1]:
            continue

        def ts(x):
            h, m, rest = x.strip().split(":")
            s, ms = rest.split(",")
            return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000.0

        a, b = parts[1].split("-->")[:2]
        out.append((ts(a), ts(b), " ".join(parts[2:]).strip()))
    return out


class Ctx:
    def __init__(self, img, d, t, lang, ep, theme, ppl, srt):
        self.img = img
        self.d = d
        self.t = t
        self.lang = lang
        self.ep = ep
        self.theme = theme
        self.ppl = ppl
        self.srt = srt
        self.cam = None
        self.flash = 0.0
        self.vehicle = VEHICLE.get(theme.get("key", ""), "car")
        self.vehicle_label = theme.get("vehicle_label", ("VEHICLE", "탈출 차량"))
        self.hazard_label = theme.get("hazard_label", ("HAZARD!", "함정!"))


CASTS = {"a": {"jail": "jail", "jara": "jara", "cob": "cob"},
         "b": {"jail": "podo", "jara": "miso", "cob": "bong"}}


def load(root, ep_no, channel="a"):
    """build one episode from the 1,000-episode series engine (no JSON tables)."""
    import series as SER
    ep = SER.episode(channel, ep_no)
    theme = SER.theme(channel, ep_no)
    theme["key"] = ep["world"]
    ppl = [dict(id=i, **SER.PPL_ITEMS[i]) for i in ep["ppl"]]
    outdir = os.path.join(root, "out", channel, f"ep{ep_no:03d}")
    os.makedirs(outdir, exist_ok=True)
    srt_path = os.path.join(outdir, f"ep{ep_no:03d}.srt")
    srt = _parse_srt(srt_path) if os.path.exists(srt_path) else []
    if srt and len(srt) != 25:
        raise SystemExit(f"SRT has {len(srt)} blocks, need 25")
    overlays = {"4": ["OPEN!", "열렸다!"], "8": ["BOMB!", "폭탄!"],
                "15": [ep["punch_en"], ep["punch_kr"]]}
    ep = dict(ep)
    ep["overlays"] = overlays
    theme.setdefault("vehicle_label", ("ESCAPE RIDE", "탈출 차량"))
    cast = dict(CASTS[channel])
    SECOND = {"bow": "cap", "cap": "beanie", "beanie": "band", "helmet": "goggles",
              "band": "cap", "goggles": "visor", "visor": "cap", "beret": "cap"}
    look = {cast["jara"]: dict(ep["look"])}
    look[cast["cob"]] = dict(ep["look"], hat=SECOND.get(ep["look"].get("hat"), "cap"))
    look[cast["jail"]] = dict(hat="beanie", hat_c=[60, 90, 160], badge=True,
                              badge_c=(255, 214, 64))
    import engine.chars as ch
    ch.set_cast(cast)
    ch.set_look(look)
    return dict(eps=dict(series_kr=SER.CHANNELS[channel]["series_kr"],
                         series_en=SER.CHANNELS[channel]["series_en"]),
                ep=ep, theme=theme, ppl=ppl, srt=srt, outdir=outdir,
                channel=channel, cast=cast, names_kr=ep["names_kr"],
                names_en=ep["names_en"], season=ep["season"])


def world_layer(t, lang, S):
    img = Image.new("RGB", (RW, RH), (10, 8, 24))
    from PIL import ImageDraw
    d = ImageDraw.Draw(img, "RGBA")
    ctx = Ctx(img, d, t, lang, S["ep"], S["theme"], S["ppl"], S["srt"])
    idx = int(t // 2.0)
    idx = max(0, min(len(gs.CUTS) - 1, idx))
    tl = t - idx * 2.0
    gs.PUNCH = 1.0 + 0.055 * math.exp(-tl * 22.0)
    gs.CUTS[idx](ctx, tl * 1.45)
    return img.resize((W, H), Image.LANCZOS), ctx


def subtitle_for(t, lang, S):
    srt = S["srt"]
    for k, (st, en, txt) in enumerate(srt):
        if st <= t < en:
            who = S["ep"]["lines"][k]["who"]
            return txt, who, 1.0
    return None, None, 0


def post(base, flash):
    base = Image.alpha_composite(base.convert("RGBA"), vignette(strength=118)).convert("RGB")
    if flash > 0:
        base = Image.blend(base, Image.new("RGB", (W, H), (255, 255, 255)), clamp(flash))
    return base


def finish(base, t, lang, flash, S):
    base = post(base, flash)
    ep = S["ep"]
    HUD.badge(base, t, lang, ep=ep["ep"],
              series_kr=S["eps"]["series_kr"], series_en=S["eps"]["series_en"])
    for i, (s, e) in enumerate(PPL_WINDOWS):
        if s <= t <= e:
            it = S["ppl"][i]
            HUD.ppl_card(base, t - s, e - s,
                         it["kr"] if lang == "kr" else it["en"],
                         it["kr_price"] if lang == "kr" else it["en_price"],
                         lang, it["icon"])
    if 46.0 <= t < 48.0:
        HUD.question_pop(base, t - 46.0)
    if t >= 47.9:
        HUD.endcard(base, t - 47.9, lang,
                    title_kr=ep["title_kr"], title_en=ep["title_en"], ep=ep["ep"],
                    next_kr=ep["next_kr"], next_en=ep["next_en"])
    txt, who, ap = subtitle_for(t, lang, S)
    if txt:
        accent = MAGENTA if who == "jara" else CYAN
        nm = S.get("names_en" if lang == "en" else "names_kr", {})
        speaker = nm.get(who) or ("JARA" if who == "jara" else "COB")
        HUD.subtitle(base, txt, who, lang, y=1600, appear=ap, accent=accent, speaker=speaker)
    return base


def compose(t, lang, S):
    base, ctx = world_layer(t, lang, S)
    return finish(base, t, lang, ctx.flash, S)


# ------------------------------------------------------------------ frame writer
_STATE = {}


def _job(args):
    f0, f1, outdir = args
    S = _STATE["S"]
    lang = _STATE["lang"]
    if S.get("cast"):
        import engine.chars as _ch
        _ch.set_cast(S["cast"])
        _ch.set_look({S["cast"][k]: v for k, v in
                      zip(("jara", "cob"), (S["ep"]["look"], S["ep"]["look"]))})
    for f in range(f0, f1):
        t = f / FPS
        img = compose(t, lang, S)
        img.save(os.path.join(outdir, f"{f:05d}.jpg"), quality=92, subsampling=1)
    return f1 - f0


def render_frames(S, lang="en", workers=2, start=0, end=TOTAL, verbose=True):
    import multiprocessing as mp
    outdir = os.path.join(S["outdir"], "frames")
    os.makedirs(outdir, exist_ok=True)
    _STATE["S"] = S
    _STATE["lang"] = lang
    span = max(1, (end - start) // workers + 1)
    chunks = [(s, min(end, s + span), outdir) for s in range(start, end, span)]
    if workers <= 1:
        total = sum(_job(c) for c in chunks)
    else:
        with mp.Pool(workers) as pool:
            total = sum(pool.map(_job, chunks))
    if verbose:
        print(f"frames {total} -> {outdir}", flush=True)
    return outdir


if __name__ == "__main__":
    root = os.path.dirname(os.path.abspath(__file__))
    ep_no = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    times = [float(x) for x in sys.argv[2:]] or [1.0]
    S = load(root, ep_no)
    for t in times:
        im = compose(t, "en", S)
        p = os.path.join(root, "preview", f"ep{ep_no:02d}_t{t:05.2f}.png")
        os.makedirs(os.path.dirname(p), exist_ok=True)
        im.save(p)
        print(p)
