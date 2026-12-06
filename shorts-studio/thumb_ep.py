"""thumb_ep.py - 1080x1920 thumbnail for one episode (theme stage + ?! + title)."""
import math
import os

from PIL import Image, ImageDraw

import worlds
from engine.common import (Cam, SS, RW, RH, W, H, text_img, paste_center, poly,
                           clamp, CYAN, MAGENTA, YELLOW, WHITE, vgrad)
import engine.chars as ch
from engine import hud


def build_thumb(S, path, lang="en"):
    ep = S["ep"]
    th = S["theme"]
    t = 46.4
    img = Image.new("RGB", (RW, RH), (10, 8, 24))
    d = ImageDraw.Draw(img, "RGBA")
    worlds.draw_stage(d, Cam(0, -218, 2.0), t, th, "A", 0.0)
    # red alert wash
    poly(d, Cam(0, -218, 2.0), [(-900, -300), (900, -300), (1400, 900), (-1400, 900)],
         fill=tuple(th.get("accent2", (255, 60, 90))) + (30,))
    cam = Cam(0, -218, 2.0)
    for who, x, s, rot in (("jail", -178, 1.0, -7), ("cob", 0, 1.03, 5), ("jara", 178, 1.0, -4)):
        ch.draw_char(d, cam, who, x, 0, s=s, facing=1,
                     pose=dict(expr="shock", mouth=0.95, arm_f=120, arm_b=125,
                               leg_f=26, knee_f=-18, leg_b=-26, knee_b=-14, rot=rot))
    base = img.resize((W, H), Image.LANCZOS)

    q = text_img("?!", "BlackHanSans.ttf", 400, (255, 214, 64), 26, (30, 6, 26), pad=40)
    sh = text_img("?!", "BlackHanSans.ttf", 400, (255, 40, 120), 26, (30, 6, 26), pad=40)
    paste_center(base, sh, W / 2 + 20, 330, alpha=0.92, angle=13, scale=0.74)
    paste_center(base, q, W / 2 - 6, 312, alpha=1.0, angle=-7, scale=0.74)

    hud.badge(base, 0.0, lang, ep=ep["ep"],
              series_kr=S["eps"]["series_kr"], series_en=S["eps"]["series_en"])
    d2 = ImageDraw.Draw(base, "RGBA")
    title = ep["title_kr"] if lang == "kr" else ep["title_en"]
    size = 96
    while size > 48 and text_img(title, "BlackHanSans.ttf", size, WHITE, 14, (30, 6, 30), pad=34).width > W - 70:
        size -= 6
    im = text_img(title, "BlackHanSans.ttf", size, WHITE, 14, (30, 6, 30), pad=34)
    plate_w = min(W - 40, im.width + 40)
    d2.rounded_rectangle([(W - plate_w) / 2, 1400, (W + plate_w) / 2, 1400 + im.height + 16],
                         radius=26, fill=(12, 8, 30, 218))
    base.paste(im, (int((W - im.width) / 2), 1408), im)
    series_kr, series_en = S["eps"]["series_kr"], S["eps"]["series_en"]
    sub = (f"{series_kr} · {S['season']}시즌" if lang == "kr" else f"{series_en} · S{S['season']:02d}")
    im2 = text_img(sub, "NotoSansKR.ttf", 44, (140, 240, 255), 0, pad=12)
    paste_center(base, im2, W / 2, 1620)
    st = text_img("PPL 3종" if lang == "kr" else "3 PPL", "BlackHanSans.ttf", 44, (20, 10, 26), 0, pad=18)
    d2.rounded_rectangle([54, 1700, 54 + st.width + 20, 1700 + st.height], radius=18,
                         fill=(255, 214, 64, 235))
    base.paste(st, (64, 1706), st)
    st2 = text_img("EP.%03d" % ep["ep"], "BlackHanSans.ttf", 44, (255, 255, 255), 8, (30, 6, 30), pad=14)
    d2.rounded_rectangle([W - st2.width - 84, 1700, W - 54, 1700 + st2.height], radius=18,
                         fill=(255, 45, 149, 230))
    base.paste(st2, (W - st2.width - 70, 1706), st2)
    base.save(path)
    return path


if __name__ == "__main__":
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import render_ep as R
    root = os.path.dirname(os.path.abspath(__file__))
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    chan = sys.argv[2] if len(sys.argv) > 2 else "a"
    S = R.load(root, n, chan)
    print(build_thumb(S, os.path.join(root, "preview", f"thumb_{chan}_ep{n:03d}.png"), "en"))
