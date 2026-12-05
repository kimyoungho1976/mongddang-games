"""Procedural backgrounds and props for the code-only Roblox short."""
import math
from PIL import Image, ImageDraw, ImageFilter
from .common import (Cam, SS, rrect, ellipse, poly, line, capsule, clamp, lerp, smooth,
                    rnd, rnd_range, INK, INK2, NAVY, CYAN, CYAN_D, MAGENTA,
                    PINK, PURPLE, VIOLET, LIME, YELLOW, ORANGE, RED, WHITE,
                    vgrad, radial_bg, font, text_img)


# ------------------------------------------------------------------ helpers ----
def panel(d, cam, x, y, w, h, fill, rim=None, r=10, rim_w=2):
    rrect(d, cam, x, y, w, h, r=r, fill=fill)
    if rim:
        rrect(d, cam, x, y, w, h, r=r, outline=rim, width=rim_w)


def neon_bar(d, cam, x, y0, y1, w, color, t, seed=0, glow_d=None):
    flick = 0.75 + 0.25 * math.sin(t * 17 + seed * 2.3) * math.sin(t * 5.1 + seed)
    core = tuple(int(clamp(c * flick)) for c in color)
    capsule(d, cam, (x, y0), (x, y1), w, (255, 255, 255, 200))
    capsule(d, cam, (x, y0), (x, y1), w * 2.2, core + (170,))


def scanlines(d, cam, x0, y0, x1, y1, t, step=10, alpha=26):
    y = y0
    i = 0
    while y < y1:
        line(d, cam, (x0, y), (x1, y), (150, 240, 255, alpha), 2)
        y += step
        i += 1


def starfield(d, cam, t, n=70, seed=11, y0=-1500, y1=0, alpha=200):
    for i in range(n):
        x = rnd_range(seed, i, -1600, 1600)
        y = rnd_range(seed, i, y0, y1, 1)
        tw = 0.4 + 0.6 * (0.5 + 0.5 * math.sin(t * 3 + i))
        s = 1.5 + 2.5 * rnd(seed, i, 2)
        ellipse(d, cam, x, y, s, s, fill=(255, 255, 255, int(alpha * tw)))


# ---------------------------------------------------------------- 1. prison ----
def prison_cell(d, cam, t, bars=True, gate_x=-420, gate_w=560, alarm=1.0,
                keypad=True, dim=0.0, paint=0, gate_bar_k=1.0):
    # floor
    poly(d, cam, [(-1100, 0), (1100, 0), (1500, 900), (-1500, 900)], fill=(20, 22, 46))
    for i in range(-12, 13):
        line(d, cam, (i * 110, 0), (i * 170, 900), (48, 60, 120, 90), 2)
    for j in range(1, 8):
        y = (j ** 1.7) * 22
        line(d, cam, (-1100 - j * 30, y), (1100 + j * 30, y), (48, 60, 120, 80), 2)
    # back wall
    poly(d, cam, [(-1100, -900), (1100, -900), (1100, 0), (-1100, 0)], fill=(24, 26, 58))
    for cx in range(-3, 4):
        for cy in range(0, 2):
            panel(d, cam, cx * 300, -300 - cy * 280, 280, 250, (30, 33, 72),
                  rim=(56, 78, 160, 150), r=14)
            if (cx + cy) % 3 == 0:
                line(d, cam, (cx * 300 - 110, -300 - cy * 280), (cx * 300 + 110, -300 - cy * 280),
                     (40, 48, 96, 180), 3)
    # ceiling light strips
    for x in (-420, 0, 420):
        panel(d, cam, x, -880, 220, 22, (120, 240, 255, 210), r=10)
    # hazard stripe
    for i in range(-14, 15):
        poly(d, cam, [(i * 90, -860), (i * 90 + 45, -860), (i * 90 + 25, -830), (i * 90 - 20, -830)],
             fill=(255, 190, 40, 90) if i % 2 else (30, 30, 40, 120))
    if paint:
        im = text_img(str(paint), "BlackHanSans.ttf", 240, (58, 62, 120, 150))
        px, py = cam.pt(-720, -560)
        d._image.paste(im, (int(px), int(py)), im)
    if alarm > 0:
        for sx in (-1, 1):
            lx, ly = sx * 820, -800
            ellipse(d, cam, lx, ly, 34, 34, fill=(255, 80, 90, 230))
            ellipse(d, cam, lx, ly, 16, 16, fill=(255, 240, 200, 240))
            a0 = (t * 90 + (0 if sx > 0 else 180)) % 360
            pts = [(lx, ly)]
            for k in range(0, 24):
                aa = math.radians(a0 - 26 + 52 * k / 23)
                pts.append((lx + math.cos(aa) * 1400, ly + math.sin(aa) * 1400))
            poly(d, cam, pts, fill=(255, 40, 60, int(26 * alarm)))
    if keypad:
        kx, ky = 620, -420
        panel(d, cam, kx, ky, 240, 300, (10, 18, 40, 235), rim=CYAN + (200,), r=16, rim_w=3)
        panel(d, cam, kx, ky - 150, 190, 26, (40, 200, 230, 220), r=6)
        for r_ in range(4):
            for c_ in range(3):
                on = (r_ * 3 + c_ + int(t * 12)) % 7 == 0
                panel(d, cam, kx - 66 + c_ * 66, ky - 70 + r_ * 52, 52, 40,
                      (40, 230, 190, 210) if on else (26, 60, 86, 230), r=8)
        line(d, cam, (kx - 100, ky + 110), (kx + 100, ky + 110), (90, 250, 255, 130), 3)
    if bars:
        prison_bars(d, cam, t, gate_x, gate_w, front=True, k=gate_bar_k)
    if dim > 0:
        poly(d, cam, [(-1500, -1400), (1500, -1400), (1500, 1200), (-1500, 1200)],
             fill=(4, 4, 14, int(200 * dim)))


def prison_bars(d, cam, t, gate_x=-420, gate_w=560, front=True, k=1.0, alpha=1.0):
    x0 = gate_x - gate_w / 2
    n = 7
    for i in range(n):
        x = x0 + 40 + (gate_w - 80) * i / (n - 1)
        top = -800 + (1 - k) * 800
        if k <= 0.02:
            break
        on = (0.62 + 0.38 * math.sin(t * 21 + i * 1.9) ** 2) * alpha
        capsule(d, cam, (x, top), (x, 0), 13, (255, 235, 250, int(210 * on)))
        capsule(d, cam, (x, top), (x, 0), 26, MAGENTA + (int(130 * on),))
        ellipse(d, cam, x, top, 16, 16, fill=(255, 230, 250, int(230 * on)))
        for q in range(4):
            a = int(34 * on * (1 - q / 4))
            poly(d, cam, [(x - 15, q * 30), (x + 15, q * 30),
                          (x + 21, (q + 1) * 30), (x - 21, (q + 1) * 30)],
                 fill=MAGENTA + (a,))
    # gate frame
    gate_frame(d, cam, gate_x, gate_w, alpha=alpha)


def gate_frame(d, cam, gate_x=-420, gate_w=560, alpha=1.0):
    x0, x1 = gate_x - gate_w / 2, gate_x + gate_w / 2
    for x in (x0, x1):
        panel(d, cam, x, -420, 56, 860, (34, 38, 74), rim=(120, 140, 220, int(200 * alpha)), r=8)
        for q in range(6):
            line(d, cam, (x - 22, -800 + q * 140), (x + 22, -800 + q * 140), (12, 14, 30, int(220 * alpha)), 3)
    panel(d, cam, gate_x, -830, gate_w + 56, 56, (40, 44, 84),
          rim=(120, 240, 255, int(160 * alpha)), r=8)
    panel(d, cam, gate_x, -20, gate_w + 56, 44, (40, 44, 84),
          rim=(120, 240, 255, int(120 * alpha)), r=6)
    # hazard stripes on the top beam
    for i in range(6):
        x = gate_x - gate_w / 2 + 20 + i * (gate_w - 40) / 6
        poly(d, cam, [(x, -852), (x + 26, -852), (x + 14, -808), (x - 12, -808)],
             fill=(255, 190, 40, int(150 * alpha)))


# -------------------------------------------------------------- 2. corridor ----
def corridor(d, cam, t, vp=(0, -260), speed=0.0):
    # vanishing-point perspective corridor
    vx, vy = vp
    # floor / walls / ceiling as big trapezoids
    poly(d, cam, [(-1400, 1200), (1400, 1200), (vx + 190, vy + 210), (vx - 190, vy + 210)],
         fill=(22, 24, 52))
    poly(d, cam, [(-1400, 1200), (vx - 190, vy + 210), (vx - 150, vy - 150), (-1400, -1200)],
         fill=(16, 18, 40))
    poly(d, cam, [(1400, 1200), (vx + 190, vy + 210), (vx + 150, vy - 150), (1400, -1200)],
         fill=(24, 26, 58))
    poly(d, cam, [(-1400, -1200), (vx - 150, vy - 150), (vx + 150, vy - 150), (1400, -1200)],
         fill=(12, 14, 32))
    # floor grid moving
    off = (t * 0.9) % 1.0
    for i in range(14):
        k = (i + off) / 14
        kk = (k ** 2.2)
        y = lerp(vy + 210, 1200, kk)
        halfw = lerp(190, 1400, kk)
        line(d, cam, (vx - halfw, y), (vx + halfw, y), (60, 90, 170, int(80 + 90 * kk)), 2)
    for i in range(-9, 10):
        line(d, cam, (vx + i * 22, vy + 210), (vx + i * 160, 1200), (60, 90, 170, 90), 2)
    # side light strips
    for side in (-1, 1):
        x0 = vx + side * 175
        line(d, cam, (x0, vy + 200), (side * 1300, 1100), (120, 210, 255, 70), 10)
        line(d, cam, (x0, vy - 120), (side * 1300, -1000), (255, 90, 200, 60), 10)
    # arch frames receding
    for i in range(6):
        k = ((i + off) % 6) / 6
        kk = k ** 2.0
        y = lerp(vy + 210, 1200, kk)
        halfw = lerp(190, 1400, kk)
        top = lerp(vy - 150, -1200, kk)
        a = int(30 + 140 * (1 - kk))
        poly(d, cam, [(vx - halfw, y), (vx + halfw, y), (vx + halfw * 0.98, top),
                      (vx - halfw * 0.98, top)], outline=(150, 160, 255, a), width=3)
    # end gate
    gw, gh = 170, 250
    panel(d, cam, vx, vy + 40, gw, gh, (24, 40, 60, 255), rim=(90, 240, 255, 200), r=10, rim_w=4)
    for i in range(4):
        line(d, cam, (vx - gw / 2 + 14, vy - 130 + i * 90), (vx + gw / 2 - 14, vy - 130 + i * 90),
             (60, 110, 140, 190), 4)
    # pipes on ceiling
    for side in (-1, 1):
        line(d, cam, (vx + side * 120, vy - 160), (side * 900, -1000), (70, 80, 130, 200), 12)
        line(d, cam, (vx + side * 120, vy - 160), (side * 900, -1000), (140, 160, 220, 90), 4)


def gate_open(d, cam, t, vx=0, vy=-220):
    """blast door sliding open at the vanishing point"""
    k = clamp(t)
    gw, gh = 320, 420
    for side in (-1, 1):
        shift = side * gw / 2 * smooth(k)
        panel(d, cam, vx + side * gw / 4 + shift, vy + 40, gw / 2, gh,
              (40, 46, 78), rim=(255, 200, 80, 180), r=8, rim_w=3)
    if k > 0.05:
        ellipse(d, cam, vx, vy + 40, gw * 0.55 * k, gh * 0.55 * k, fill=(255, 240, 180, int(50 * k)))


# --------------------------------------------------------------- 3. rooftop ----
def sky_night(d, cam, t, h=2600):
    y0 = -h
    poly(d, cam, [(-2600, y0), (2600, y0), (2600, 400), (-2600, 400)],
         fill=(10, 12, 34))
    # aurora bands
    for i in range(3):
        col = [CYAN, MAGENTA, PURPLE][i]
        pts = []
        for k in range(0, 41):
            x = -2400 + k * 120
            y = -1500 + i * 260 + math.sin(k * 0.22 + t * 0.9 + i) * 90
            pts.append((x, y))
        for k in range(40, -1, -1):
            x = -2400 + k * 120
            y = -1500 + i * 260 + math.sin(k * 0.22 + t * 0.9 + i) * 90 + 200
            pts.append((x, y))
        poly(d, cam, pts, fill=col + (16,))


def skyline(d, cam, t, seed=5, base=300, scale=1.0, color=(14, 16, 38), win=(120, 200, 255),
            n=22, spread=3000):
    for i in range(n):
        w = rnd_range(seed, i, 160, 320) * scale
        h = rnd_range(seed, i, 300, 1100, 1) * scale
        x = -spread / 2 + (i + 0.5) * (spread / n) + rnd_range(seed, i, -40, 40, 2)
        top = base - h
        poly(d, cam, [(x - w / 2, base), (x + w / 2, base), (x + w / 2, top), (x - w / 2, top)],
             fill=color)
        # windows
        cols = int(w / 46)
        rows = int(h / 60)
        for cx in range(cols):
            for cy in range(rows):
                if rnd(seed + i, cx * 13 + cy) > 0.55:
                    wx = x - w / 2 + 18 + cx * 46
                    wy = top + 24 + cy * 60
                    a = int(120 + 100 * rnd(seed + i, cx + cy * 7, 3))
                    col = win if rnd(seed, cx + cy, i) > 0.25 else (255, 210, 140)
                    poly(d, cam, [(wx, wy), (wx + 16, wy), (wx + 16, wy + 22), (wx, wy + 22)],
                         fill=col + (a,))


def rooftop(d, cam, t):
    # floor
    poly(d, cam, [(-1800, 0), (1800, 0), (2400, 1200), (-2400, 1200)], fill=(36, 34, 62))
    for i in range(-14, 15):
        line(d, cam, (i * 120, 0), (i * 190, 1200), (60, 58, 96, 120), 2)
    for j in range(1, 9):
        y = (j ** 1.62) * 26
        line(d, cam, (-1800, y), (1800, y), (60, 58, 96, 100), 2)
    # parapet
    poly(d, cam, [(-1800, -120), (1800, -120), (1800, 0), (-1800, 0)], fill=(28, 28, 52))
    for i in range(-9, 10):
        poly(d, cam, [(i * 200, -110), (i * 200 + 90, -110), (i * 200 + 80, -20), (i * 200 - 10, -20)],
             fill=(255, 190, 40, 55) if i % 2 else (18, 18, 34, 120))
    line(d, cam, (-1800, -120), (1800, -120), (120, 200, 255, 120), 4)
    # AC units / vents
    for (x, w, h) in ((-700, 220, 130), (-520, 120, 90), (760, 260, 150)):
        panel(d, cam, x, -h / 2 - 10, w, h, (52, 56, 86), rim=(120, 150, 220, 120), r=8)
        for k in range(4):
            line(d, cam, (x - w / 2 + 14, -h + 20 + k * 20), (x + w / 2 - 14, -h + 20 + k * 20),
                 (30, 32, 54, 220), 6)
    # antenna
    line(d, cam, (900, -20), (900, -420), (140, 150, 190, 220), 8)
    line(d, cam, (830, -300), (970, -300), (140, 150, 190, 220), 6)
    ellipse(d, cam, 900, -430, 12, 12, fill=(255, 60, 80, 230))


def hover_car(d, cam, x, y, s=1.0, tilt=0.0, boost=0.0, facing=1, t=0.0, glass=True,
              crew=False):
    """blocky hover car, boost 0..1"""
    ang = tilt
    def P(px, py):
        a = math.radians(ang)
        return (x + (px * math.cos(a) - py * math.sin(a)) * s * facing,
                y + (px * math.sin(a) + py * math.cos(a)) * s)
    # thruster glow under
    if boost > 0:
        for k in range(3):
            ellipse(d, cam, *P(-150 - k * 22, 26), 26 * s * (1 - k * 0.22),
                    70 * s * (1 - k * 0.2) * boost,
                    fill=(255, 170 + k * 20, 60, int(70 * boost)))
    # body
    poly(d, cam, [P(-210, -20), P(-150, -80), P(120, -84), P(200, -40), P(210, 10),
                  P(120, 60), P(-160, 60), P(-215, 20)], fill=(48, 52, 96))
    poly(d, cam, [P(-210, -20), P(-150, -80), P(120, -84), P(200, -40), P(120, -20), P(-160, -18)],
         fill=(86, 92, 160))
    poly(d, cam, [P(-200, 40), P(190, 40), P(188, 58), P(-196, 58)], fill=(230, 60, 120))
    # canopy
    if glass:
        poly(d, cam, [P(-110, -84), P(60, -84), P(30, -150), P(-70, -150)], fill=(120, 240, 255, 90))
        poly(d, cam, [P(-110, -84), P(60, -84), P(30, -150), P(-70, -150)],
             outline=(200, 250, 255, 200), width=3)
    if crew:
        from . import chars as _ch
        for who, dx in (("jail", -44), ("cob", -2), ("jara", 40)):
            im = _ch.head_img(who, "shock", 0.35, (0.4, 0))
            px, py = P(dx, -112)
            k = 54.0 * s * cam.zoom * SS / im.width
            im2 = im.resize((max(8, int(im.width * k)),) * 2, Image.LANCZOS)
            cam_pt = cam.pt(px, py)
            d._image.paste(im2, (int(cam_pt[0] - im2.width / 2), int(cam_pt[1] - im2.height / 2)), im2)
        poly(d, cam, [P(-105, -86), P(55, -86), P(28, -146), P(-66, -146)],
             fill=(120, 240, 255, 60))
    # fins
    poly(d, cam, [P(150, -60), P(220, -110), P(230, -70), P(180, -40)], fill=(255, 80, 160))
    poly(d, cam, [P(-150, -60), P(-220, -104), P(-226, -64), P(-170, -40)], fill=(255, 80, 160))
    # hover pods
    for px in (-140, 150):
        ellipse(d, cam, *P(px, 64), 26 * s, 15 * s, fill=(60, 240, 255, 230))
        ellipse(d, cam, *P(px, 66), 48 * s, 12 * s, fill=(60, 240, 255, 90))
    # rear boost flame
    if boost > 0:
        for k in range(4):
            fl = (0.6 + 0.4 * math.sin(t * 30 + k)) * boost
            poly(d, cam, [P(-212, -6), P(-212, 34),
                          P(-212 - (60 + k * 26) * fl, 14 - k * 2),
                          P(-212 - (40 + k * 20) * fl, -4)], fill=(255, 200, 60, 220))
            poly(d, cam, [P(-212, 2), P(-212, 28),
                          P(-212 - (34 + k * 18) * fl, 14)], fill=(255, 90, 60, 200))


def drone(d, cam, x, y, s=1.0, t=0.0, seed=0, hostile=True):
    wob = math.sin(t * 3 + seed) * 6 * s
    yy = y + wob
    # rotors
    for dx in (-56, 56):
        line(d, cam, (x + dx * s * 0.5, yy), (x + dx * s, yy - 16 * s), (120, 130, 170, 220), 6 * s)
        ellipse(d, cam, x + dx * s, yy - 18 * s, 26 * s, 7 * s, fill=(200, 210, 240, 130))
    # body
    poly(d, cam, [(x, yy - 46 * s), (x + 52 * s, yy - 6 * s), (x, yy + 34 * s), (x - 52 * s, yy - 6 * s)],
         fill=(56, 60, 96))
    poly(d, cam, [(x, yy - 46 * s), (x + 52 * s, yy - 6 * s), (x, yy + 2 * s), (x - 52 * s, yy - 6 * s)],
         fill=(86, 92, 140))
    # eye
    col = (255, 60, 70) if hostile else (80, 240, 255)
    ellipse(d, cam, x, yy - 6 * s, 15 * s, 15 * s, fill=col + (240,))
    ellipse(d, cam, x, yy - 6 * s, 6 * s, 6 * s, fill=(255, 255, 255, 250))
    # spotlight cone
    if hostile:
        poly(d, cam, [(x, yy), (x - 120 * s, yy + 520 * s), (x + 120 * s, yy + 520 * s)],
             fill=(255, 240, 160, 22))


def searchlight(d, cam, x, y, ang, spread=70, length=1400, alpha=26):
    pts = [(x, y)]
    for k in range(0, 13):
        a = math.radians(ang - spread / 2 + spread * k / 12)
        pts.append((x + math.cos(a) * length, y + math.sin(a) * length))
    poly(d, cam, pts, fill=(255, 245, 190, alpha))


# ---------------------------------------------------------------- 4. tunnel ----
def neon_tunnel(d, cam, t, phase=0.0, lasers=True, portal=0.0):
    # deep gradient
    poly(d, cam, [(-2400, -2400), (2400, -2400), (2400, 2400), (-2400, 2400)],
         fill=(8, 8, 22))
    cx, cy = 0, -180
    # rings
    for i in range(16, 0, -1):
        k = i / 16
        rw = 150 + (1 - k) * 1500
        rh = 110 + (1 - k) * 1100
        a = int(30 + 190 * (1 - k))
        col = CYAN if i % 2 else MAGENTA
        pts = []
        for j in range(24):
            aa = math.tau * j / 24
            pts.append((cx + math.cos(aa) * rw, cy + math.sin(aa) * rh))
        poly(d, cam, pts, outline=col + (a,), width=max(2, 4 * (1 - k) + 1))
    # moving light streaks
    for i in range(18):
        a = rnd(4, i) * math.tau
        k = ((t * 0.6 + rnd(4, i, 1)) % 1.0)
        r = 200 + k * 1500
        x1, y1 = cx + math.cos(a) * r, cy + math.sin(a) * r * 0.72
        x2, y2 = cx + math.cos(a) * (r + 120), cy + math.sin(a) * (r + 120) * 0.72
        line(d, cam, (x1, y1), (x2, y2), (200, 230, 255, int(60 + 150 * k)), 3)
    # laser beams
    if lasers:
        for i in range(5):
            yy = -700 + i * 330
            on = 0.5 + 0.5 * math.sin(t * 6 + i * 1.3)
            col = RED if i % 2 else MAGENTA
            line(d, cam, (-1400, yy), (1400, yy - 40), col + (int(60 + 120 * on),), 6)
            line(d, cam, (-1400, yy), (1400, yy - 40), (255, 230, 240, int(150 * on)), 2)
    if portal > 0:
        # portal at tunnel end
        pr = 120 + 80 * portal
        for k in range(6, 0, -1):
            rr = pr * k / 6
            ellipse(d, cam, cx, cy, rr, rr * 0.8, fill=(120, 240, 255, int(30 + 30 * k)))
        ellipse(d, cam, cx, cy, pr, pr * 0.8, fill=(240, 250, 255, 200))
        for j in range(3):
            aa = t * 180 + j * 120
            pts = [(cx + math.cos(math.radians(aa + k * 8)) * pr * (0.4 + k / 20),
                    cy + math.sin(math.radians(aa + k * 8)) * pr * 0.8 * (0.4 + k / 20)) for k in range(12)]
            poly(d, cam, pts, outline=(255, 120, 220, 200), width=4)


# ----------------------------------------------------------------- 5. warp ----
def warp(d, cam, t, power=1.0):
    poly(d, cam, [(-3000, -3000), (3000, -3000), (3000, 3000), (-3000, 3000)],
         fill=(10, 6, 30))
    cx, cy = 0, -150
    # radial rays
    for i in range(34):
        a = i / 34 * math.tau + t * 0.7
        r0 = 120 + 200 * rnd(3, i)
        r1 = r0 + 900 + 900 * rnd(3, i, 1)
        col = [CYAN, MAGENTA, VIOLET, LIME][i % 4]
        poly(d, cam, [(cx + math.cos(a) * r0, cy + math.sin(a) * r0),
                      (cx + math.cos(a + 0.03) * r0, cy + math.sin(a + 0.03) * r0),
                      (cx + math.cos(a + 0.05) * r1, cy + math.sin(a + 0.05) * r1),
                      (cx + math.cos(a) * r1, cy + math.sin(a) * r1)],
             fill=col + (int(40 + 60 * power),))
    # swirling concentric arcs
    for i in range(9):
        r = 140 + i * 130 + math.sin(t * 4 + i) * 20
        aa = t * 160 + i * 40
        pts = []
        for k in range(14):
            ang = math.radians(aa + k * 12)
            pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r * 0.9))
        poly(d, cam, pts, outline=(200, 240, 255, int(80 + 20 * i)), width=6)
    # floating blocks
    for i in range(14):
        bx = rnd_range(8, i, -1100, 1100)
        by = rnd_range(8, i, -1300, 900, 1) - (t * 90) % 2400
        bs = rnd_range(8, i, 40, 130, 2)
        col = [CYAN, MAGENTA, YELLOW, LIME, VIOLET][i % 5]
        ang = t * 60 * (1 if i % 2 else -1)
        poly(d, cam, [(bx + math.cos(math.radians(ang + k * 90)) * bs * 0.7,
                       by + math.sin(math.radians(ang + k * 90)) * bs * 0.7) for k in range(4)],
             fill=col + (90,), outline=col + (220,), width=3)


def bars_across(d, cam, t, x0=-700, x1=700, n=9, alpha=0.85, top=-840):
    for i in range(n):
        x = x0 + (x1 - x0) * i / (n - 1)
        on = 0.7 + 0.3 * math.sin(t * 19 + i * 1.7) ** 2
        capsule(d, cam, (x, top), (x, 0), 7, (255, 235, 250, int(160 * alpha * on)))
        capsule(d, cam, (x, top), (x, 0), 16, MAGENTA + (int(80 * alpha * on),))
        ellipse(d, cam, x, top, 13, 13, fill=(255, 230, 250, int(220 * alpha)))
