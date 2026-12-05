"""Shared rendering helpers for the code-only Roblox-style 50s short."""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageFont

W, H = 1080, 1920
SS = 1.5                      # supersampling factor for world layer
RW, RH = int(W * SS), int(H * SS)

FONT_DIR = os.environ.get("SHORTS_FONT_DIR") or os.path.normpath(
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fonts"))
FONT_TITLE = "BlackHanSans.ttf"
FONT_SUB = "BlackHanSans.ttf"
FONT_UI = "NotoSansKR.ttf"


def fpath(name):
    """resolve a bare font file name against the repo fonts/ folder"""
    if os.path.isabs(name) or os.path.exists(name):
        return name
    p = os.path.join(FONT_DIR, name)
    return p if os.path.exists(p) else name

_font_cache = {}


def font(path, size):
    path = fpath(path)
    key = (path, size)
    if key not in _font_cache:
        f = ImageFont.truetype(path, size)
        if path == FONT_UI:
            try:
                f.set_variation_by_name("Bold")
            except Exception:
                pass
        _font_cache[key] = f
    return _font_cache[key]


# ---------------------------------------------------------------- palette ----
INK      = (8, 10, 26)
INK2     = (16, 20, 46)
NAVY     = (12, 16, 38)
CYAN     = (34, 230, 255)
CYAN_D   = (12, 120, 155)
MAGENTA  = (255, 45, 149)
PINK     = (255, 118, 190)
PURPLE   = (123, 44, 255)
VIOLET   = (167, 105, 255)
LIME     = (182, 255, 60)
YELLOW   = (255, 214, 64)
ORANGE   = (255, 138, 0)
RED      = (255, 62, 72)
WHITE    = (255, 255, 255)
SKIN_COB = (72, 214, 205)      # teal
SKIN_JARA = (255, 176, 205)    # pink
SKIN_JAIL = (255, 205, 160)    # peach for the prisoner colleague


# ----------------------------------------------------------------- easing ----
def clamp(v, a=0.0, b=1.0):
    return a if v < a else (b if v > b else v)


def lerp(a, b, k):
    return a + (b - a) * k


def smooth(k):
    k = clamp(k)
    return k * k * (3 - 2 * k)


def ease_out(k):
    k = clamp(k)
    return 1 - (1 - k) ** 3


def ease_in(k):
    k = clamp(k)
    return k ** 3


def ease_out_back(k, s=1.7):
    k = clamp(k) - 1
    return k * k * ((s + 1) * k + s) + 1


def seg(t, t0, t1):
    """normalised 0..1 position of t inside [t0,t1]"""
    if t1 <= t0:
        return 1.0 if t >= t1 else 0.0
    return clamp((t - t0) / (t1 - t0))


def track(t, keys):
    """keys: [(time, value), ...] piecewise smooth interpolation"""
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            k = smooth((t - t0) / (t1 - t0)) if t1 > t0 else 1.0
            if isinstance(v0, (int, float)):
                return lerp(v0, v1, k)
            return tuple(lerp(a, b, k) for a, b in zip(v0, v1))
    return keys[-1][1]


def track_lin(t, keys):
    if t <= keys[0][0]:
        return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if t <= t1:
            k = clamp((t - t0) / (t1 - t0)) if t1 > t0 else 1.0
            return lerp(v0, v1, k)
    return keys[-1][1]


# ----------------------------------------------------------------- camera ----
class Cam:
    """world -> render-pixel mapping with zoom, shake and optional roll"""

    def __init__(self, cx=0.0, cy=0.0, zoom=1.0):
        self.cx, self.cy, self.zoom = cx, cy, zoom
        self.sx = self.sy = 0.0
        self.rot = 0.0

    def copy(self):
        c = Cam(self.cx, self.cy, self.zoom)
        c.sx, c.sy, c.rot = self.sx, self.sy, self.rot
        return c

    def pt(self, x, y):
        return ((x - self.cx) * self.zoom * SS + RW / 2 + self.sx * SS,
                (y - self.cy) * self.zoom * SS + RH / 2 + self.sy * SS)

    def sc(self, v):
        return v * self.zoom * SS


def shake(cam, t, amp, freq=37.0, seed=0):
    if amp <= 0:
        return
    cam.sx += amp * math.sin(t * freq + seed)
    cam.sy += amp * math.cos(t * freq * 1.31 + seed * 2.1)


# ------------------------------------------------------------------ shapes ----
def rr_pts(cx, cy, w, h, ang=0.0, r=0.0):
    """rounded-rect outline points in world space, rotated by ang degrees"""
    w = max(w, 0.01); h = max(h, 0.01)
    r = max(0.0, min(r, w / 2, h / 2))
    a = math.radians(ang)
    ca, sa = math.cos(a), math.sin(a)
    pts = []
    corners = [(w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90),
               (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)]
    for ox, oy, a0 in corners:
        for i in range(5):
            th = math.radians(a0 + 90 * i / 4)
            px, py = ox + r * math.cos(th), oy + r * math.sin(th)
            pts.append((cx + px * ca - py * sa, cy + px * sa + py * ca))
    return pts


def rrect(d, cam, cx, cy, w, h, r=0, fill=None, outline=None, width=2, ang=0.0):
    pts = [cam.pt(x, y) for x, y in rr_pts(cx, cy, w, h, ang, r)]
    if fill is not None:
        d.polygon(pts, fill=fill)
    if outline is not None:
        d.line(pts + [pts[0]], fill=outline, width=max(1, int(cam.sc(width))), joint="curve")


def ellipse(d, cam, cx, cy, rx, ry, fill=None, outline=None, width=2):
    x0, y0 = cam.pt(cx - rx, cy - ry)
    x1, y1 = cam.pt(cx + rx, cy + ry)
    if x1 - x0 < 1 or y1 - y0 < 1:
        return
    d.ellipse([x0, y0, x1, y1], fill=fill, outline=outline,
              width=max(1, int(cam.sc(width))))


def capsule(d, cam, p1, p2, w, fill, outline=None, ow=0):
    a = cam.pt(*p1); b = cam.pt(*p2)
    ww = max(1, int(cam.sc(w)))
    d.line([a, b], fill=fill, width=ww)
    r = ww / 2
    for p in (a, b):
        d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=fill)
    if outline is not None and ow > 0:
        d.line([a, b], fill=outline, width=max(1, int(cam.sc(ow + w))) if False else ww + 2 * int(cam.sc(ow)))
        # redraw inner
        d.line([a, b], fill=fill, width=ww)


def limb(d, cam, x, y, ang, length, w, fill, outline=None, ow=0, r=0):
    """capsule limb starting at (x,y) heading ang degrees, returns tip"""
    a = math.radians(ang)
    x2, y2 = x + math.cos(a) * length, y + math.sin(a) * length
    capsule(d, cam, (x, y), (x2, y2), w, fill, outline, ow)
    return x2, y2


def poly(d, cam, pts, fill=None, outline=None, width=2):
    ps = [cam.pt(x, y) for x, y in pts]
    if fill is not None:
        d.polygon(ps, fill=fill)
    if outline is not None:
        d.line(ps + [ps[0]], fill=outline, width=max(1, int(cam.sc(width))), joint="curve")


def line(d, cam, p1, p2, fill, width=2):
    d.line([cam.pt(*p1), cam.pt(*p2)], fill=fill, width=max(1, int(cam.sc(width))))


def glow_blob(d, cam, cx, cy, r, color, alpha=120):
    """soft radial light (cheap: concentric circles)"""
    steps = 5
    for i in range(steps):
        k = 1 - i / steps
        rr = r * (0.35 + 0.65 * k)
        a = int(alpha * (0.16 + 0.3 * (1 - k)))
        ellipse(d, cam, cx, cy, rr, rr, fill=color + (max(0, a),))


# ------------------------------------------------------------- glow layer ----
class Glow:
    """bright shapes drawn on a separate layer, blurred, then added to base."""

    def __init__(self):
        self.img = Image.new("RGB", (RW, RH), (0, 0, 0))
        self.d = ImageDraw.Draw(self.img)

    def add(self, base, radius=10, strength=1.0):
        bl = self.img.filter(ImageFilter.GaussianBlur(radius))
        if strength != 1.0:
            bl = bl.point(lambda v: int(clamp(v * strength, 0, 255)))
        return ImageChops.add(base, bl)


# ------------------------------------------------------------------- text ----
_text_cache = {}


def text_img(txt, fpath, size, fill, stroke=0, stroke_fill=(0, 0, 0),
             pad=24, spacing=6):
    key = (txt, fpath, size, tuple(fill) if isinstance(fill, tuple) else fill,
           stroke, tuple(stroke_fill), pad, spacing)
    if key in _text_cache:
        return _text_cache[key]
    f = font(fpath, size)
    lines = txt.split("\n")
    tmp = Image.new("RGBA", (8, 8))
    td = ImageDraw.Draw(tmp)
    widths, heights = [], []
    for ln in lines:
        b = td.textbbox((0, 0), ln, font=f, stroke_width=stroke)
        widths.append(b[2] - b[0]); heights.append(b[3] - b[1])
    w = max(widths) + pad * 2 + stroke * 2
    h = sum(heights) + spacing * (len(lines) - 1) + pad * 2 + stroke * 2
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dd = ImageDraw.Draw(im)
    y = pad
    for i, ln in enumerate(lines):
        b = dd.textbbox((0, 0), ln, font=f, stroke_width=stroke)
        lw = b[2] - b[0]
        dd.text(((w - lw) / 2 - b[0], y - b[1]), ln, font=f, fill=fill,
                stroke_width=stroke, stroke_fill=stroke_fill)
        y += heights[i] + spacing
    _text_cache[key] = im
    return im


def paste_center(base, im, cx, cy, alpha=1.0, angle=0.0, scale=1.0):
    if scale != 1.0:
        im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))),
                       Image.LANCZOS)
    if angle:
        im = im.rotate(angle, resample=Image.BICUBIC, expand=True)
    if alpha < 1.0:
        a = im.getchannel("A").point(lambda v: int(v * alpha))
        im = im.copy(); im.putalpha(a)
    base.paste(im, (int(cx - im.width / 2), int(cy - im.height / 2)), im)


# ------------------------------------------------------------------ random ----
def rnd(seed, i, j=0):
    """deterministic pseudo random 0..1"""
    x = math.sin(seed * 12.9898 + i * 78.233 + j * 37.719) * 43758.5453
    return x - math.floor(x)


def rnd_range(seed, i, a, b, j=0):
    return a + (b - a) * rnd(seed, i, j)


# ------------------------------------------------------------- backgrounds ----
_grad_cache = {}


def vgrad(w, h, stops):
    """vertical gradient image, stops = [(pos0..1, (r,g,b)), ...]"""
    key = (w, h, tuple(stops))
    if key in _grad_cache:
        return _grad_cache[key]
    im = Image.new("RGB", (1, h))
    px = im.load()
    for y in range(h):
        k = y / max(1, h - 1)
        col = stops[0][1]
        for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
            if p0 <= k <= p1:
                kk = (k - p0) / max(1e-6, (p1 - p0))
                col = tuple(int(lerp(a, b, kk)) for a, b in zip(c0, c1))
                break
        else:
            col = stops[-1][1]
        px[0, y] = col
    im = im.resize((w, h), Image.BILINEAR)
    _grad_cache[key] = im
    return im


def radial_bg(w, h, inner, outer, cx=0.5, cy=0.5, power=1.1):
    key = ("rad", w, h, inner, outer, cx, cy, power)
    if key in _grad_cache:
        return _grad_cache[key]
    small = Image.new("RGB", (64, 114))
    px = small.load()
    for y in range(114):
        for x in range(64):
            dx = (x / 63 - cx) * 1.0
            dy = (y / 113 - cy) * 1.78
            d = clamp(math.sqrt(dx * dx + dy * dy) / 1.2, 0, 1) ** power
            px[x, y] = tuple(int(lerp(a, b, d)) for a, b in zip(inner, outer))
    small = small.resize((w, h), Image.BICUBIC)
    _grad_cache[key] = small
    return small


def add_noise(im, amount=6):
    import numpy as np
    a = np.asarray(im).astype(np.int16)
    n = np.random.default_rng(7).integers(-amount, amount + 1, a.shape[:2] + (1,))
    a = np.clip(a + n, 0, 255).astype(np.uint8)
    return Image.fromarray(a)


def vignette(size=(W, H), strength=110):
    key = ("vig", size, strength)
    if key in _grad_cache:
        return _grad_cache[key]
    w, h = size
    im = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(im)
    d.ellipse([-w * 0.25, -h * 0.18, w * 1.25, h * 1.18], fill=255)
    im = im.filter(ImageFilter.GaussianBlur(w * 0.12))
    dark = Image.new("RGBA", (w, h), (0, 0, 0, strength))
    dark.putalpha(ImageChops.invert(im).point(lambda v: int(v * strength / 255)))
    _grad_cache[key] = dark
    return dark


def speed_lines(d, cam, cx, cy, t, n=26, seed=3, color=(255, 255, 255, 90),
                r0=380, r1=1500, width=4):
    for i in range(n):
        a = rnd(seed, i) * math.tau
        rr0 = r0 + rnd(seed, i, 1) * 380
        rr1 = rr0 + 180 + rnd(seed, i, 2) * 520
        ph = (t * 2.2 + rnd(seed, i, 3)) % 1.0
        aa = a + math.sin(ph * math.tau) * 0.05
        p1 = (cx + math.cos(aa) * rr0, cy + math.sin(aa) * rr0)
        p2 = (cx + math.cos(aa) * rr1, cy + math.sin(aa) * rr1)
        a_ = int(color[3] * (0.35 + 0.65 * rnd(seed, i, 4)))
        line(d, cam, p1, p2, color[:3] + (a_,), width)


def paste_world(base, cam, im, x, y, scale=1.0, angle=0.0, alpha=1.0):
    """paste an RGBA image at world (x,y) scaled by camera"""
    k = cam.zoom * SS * scale
    w = max(2, int(im.width * k))
    h = max(2, int(im.height * k))
    if abs(w - im.width) > 1:
        im = im.resize((w, h), Image.LANCZOS)
    if angle:
        im = im.rotate(angle, resample=Image.BICUBIC, expand=True)
    if alpha < 1:
        im = im.copy()
        im.putalpha(im.getchannel("A").point(lambda v: int(v * alpha)))
    px, py = cam.pt(x, y)
    base.paste(im, (int(px - im.width / 2), int(py - im.height / 2)), im)


def wtext(base, cam, txt, x, y, size, fill=(255, 255, 255), stroke=0,
          stroke_fill=(0, 0, 0), angle=0.0, alpha=1.0, scale=1.0,
          fpath="BlackHanSans.ttf"):
    px = size * cam.zoom * SS * scale
    px = max(8, int(round(px / 8.0)) * 8)
    im = text_img(txt, fpath, px, fill, stroke, stroke_fill, pad=int(px * 0.3))
    pxx, pyy = cam.pt(x, y)
    if angle:
        im = im.rotate(angle, resample=Image.BICUBIC, expand=True)
    if alpha < 1:
        im = im.copy()
        im.putalpha(im.getchannel("A").point(lambda v: int(v * alpha)))
    base.paste(im, (int(pxx - im.width / 2), int(pyy - im.height / 2)), im)
