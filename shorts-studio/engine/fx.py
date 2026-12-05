"""Time-parametric effects: explosions, sparks, smoke, comic words, portals."""
import math
from PIL import Image, ImageDraw
from .common import (Cam, SS, rrect, ellipse, poly, line, clamp, lerp, smooth,
                    ease_out, ease_out_back, rnd, rnd_range,
                    CYAN, MAGENTA, PURPLE, VIOLET, LIME, YELLOW, ORANGE, RED,
                    WHITE, wtext, paste_world, text_img)


def ring(d, cam, x, y, r, color, alpha=200, w=6, squash=1.0):
    if r <= 0:
        return
    ellipse(d, cam, x, y, r, r * squash, outline=color + (int(alpha),), width=w)


def explosion(d, cam, t, x, y, s=1.0, seed=1, power=1.0, smoke=True):
    """t = seconds since the blast"""
    if t < 0 or t > 1.4:
        return
    k = clamp(t / 0.55)
    fade = 1 - clamp((t - 0.25) / 1.15)
    # core
    for i, (col, kk) in enumerate([((255, 250, 210), 0.35), ((255, 214, 64), 0.62),
                                   ((255, 138, 0), 0.9), ((255, 62, 72), 1.25)]):
        r = (60 + 210 * ease_out(k)) * s * kk * power
        ellipse(d, cam, x, y, r * (1 + 0.05 * math.sin(t * 40 + i)), r * 0.9,
                fill=col + (int(210 * fade * (1 - i * 0.15)),))
    # shockwave rings
    for i in range(2):
        rr = (80 + 620 * ease_out(clamp(t / (0.5 + i * 0.2)))) * s * power
        ring(d, cam, x, y, rr, (255, 245, 220), 200 * fade * (1 - i * 0.4), int(10 * s), 0.55)
    # sparks
    for i in range(int(22 * power)):
        a = rnd(seed, i) * math.tau
        sp = rnd_range(seed, i, 380, 1300, 1) * s
        life = 0.5 + rnd(seed, i, 2) * 0.7
        if t > life:
            continue
        tt = t
        px = x + math.cos(a) * sp * tt
        py = y + math.sin(a) * sp * tt + 900 * tt * tt
        ln = 26 * s * (1 - tt / life)
        line(d, cam, (px, py), (px - math.cos(a) * ln, py - math.sin(a) * ln - 8),
             (255, 230, 150, int(255 * (1 - tt / life))), 4 * s)
    # debris blocks
    for i in range(int(9 * power)):
        a = rnd(seed + 3, i) * math.tau
        sp = rnd_range(seed + 3, i, 300, 900, 1) * s
        life = 0.8 + rnd(seed + 3, i, 2) * 0.6
        if t > life:
            continue
        px = x + math.cos(a) * sp * t
        py = y + math.sin(a) * sp * t + 1200 * t * t
        bs = rnd_range(seed + 3, i, 10, 26, 3) * s
        ang = t * 420 * (1 if i % 2 else -1)
        poly(d, cam, [(px + math.cos(math.radians(ang + q * 90)) * bs,
                       py + math.sin(math.radians(ang + q * 90)) * bs) for q in range(4)],
             fill=(60, 60, 80, int(230 * (1 - t / life))),
             outline=(255, 190, 90, int(200 * (1 - t / life))), width=2)
    if smoke:
        for i in range(8):
            delay = rnd(seed + 7, i) * 0.18
            tt = t - delay
            if tt <= 0:
                continue
            sp = rnd_range(seed + 7, i, 60, 320, 1) * s
            a = rnd(seed + 7, i) * math.tau
            px = x + math.cos(a) * sp * tt * 1.4
            py = y + math.sin(a) * sp * tt - 260 * tt
            r = (60 + 150 * tt) * s * rnd_range(seed + 7, i, 0.7, 1.2, 2)
            al = int(90 * clamp(1 - tt / 1.1))
            for q in range(3):
                ellipse(d, cam, px + q * 6, py - q * 8, r * (1 - q * 0.18), r * (1 - q * 0.2),
                        fill=(40, 36, 52, al))


def spark_burst(d, cam, t, x, y, s=1.0, n=10, seed=2, color=(255, 220, 120), life=0.45):
    if t < 0 or t > life:
        return
    k = t / life
    for i in range(n):
        a = rnd(seed, i) * math.tau
        sp = rnd_range(seed, i, 120, 520, 1) * s
        px = x + math.cos(a) * sp * t
        py = y + math.sin(a) * sp * t + 700 * t * t
        line(d, cam, (px, py), (px - math.cos(a) * 14 * s, py - math.sin(a) * 14 * s),
             color + (int(255 * (1 - k)),), 3 * s)


def smoke_cloud(d, cam, t, x, y, s=1.0, seed=4, n=6, rise=260, alpha=90):
    for i in range(n):
        delay = rnd(seed, i) * 0.25
        tt = t - delay
        if tt <= 0:
            continue
        px = x + rnd_range(seed, i, -120, 120, 1) * s + math.sin(tt * 2 + i) * 14 * s
        py = y - rise * tt + rnd_range(seed, i, -40, 30, 2) * s
        r = (50 + 130 * tt) * s * rnd_range(seed, i, 0.7, 1.3, 3)
        a = int(alpha * clamp(1 - tt / 1.4))
        for q in range(3):
            ellipse(d, cam, px + q * 8 * s, py - q * 10 * s, r * (1 - q * 0.15), r * (1 - q * 0.18),
                    fill=(58, 52, 74, a))


def dust(d, cam, t, x, y, s=1.0, seed=9):
    if t < 0 or t > 0.7:
        return
    k = t / 0.7
    for i in range(10):
        a = rnd(seed, i) * math.tau
        rr = (40 + 260 * ease_out(k)) * s * rnd_range(seed, i, 0.6, 1.2, 1)
        ellipse(d, cam, x + math.cos(a) * rr, y + math.sin(a) * rr * 0.25,
                (26 + 34 * k) * s, (16 + 20 * k) * s,
                fill=(190, 180, 170, int(120 * (1 - k))))


def comic(base, cam, txt, x, y, t, color=(255, 214, 64), size=110, angle=-8,
          stroke=10, scale_from=0.4, dur=0.28, fade_at=None, alpha=1.0):
    if t < 0:
        return
    k = clamp(t / dur)
    sc = scale_from + (1 - scale_from) * ease_out_back(k)
    wob = math.sin(t * 22) * 3 * (1 - clamp(t / 0.5))
    a = alpha
    if fade_at is not None:
        a *= 1 - clamp((t - fade_at) / 0.25)
    if a <= 0:
        return
    wtext(base, cam, txt, x, y, size, fill=color, stroke=stroke,
          stroke_fill=(20, 10, 30), angle=angle + wob, alpha=a, scale=sc)


def portal_swirl(base, cam, x, y, r, t, colors=(CYAN, VIOLET, MAGENTA), alpha=1.0):
    for i in range(7):
        rr = r * (1 - i * 0.11)
        aa = t * 260 + i * 46
        pts = []
        for k in range(16):
            ang = math.radians(aa + k * 15)
            pts.append((x + math.cos(ang) * rr * (0.55 + 0.45 * k / 15),
                        y + math.sin(ang) * rr * (0.55 + 0.45 * k / 15)))
        col = colors[i % len(colors)]
        poly(d_of(base), cam, pts, outline=col + (int(190 * alpha),), width=max(3, 9 - i))
    for i in range(3):
        rr = r * (0.35 + 0.2 * i)
        ellipse(d_of(base), cam, x, y, rr, rr, fill=(255, 255, 255, int(40 * alpha)))


def d_of(base):
    return ImageDraw.Draw(base, "RGBA")


def hologram_digits(d, cam, x, y, t, n=8, seed=5, spread=(240, 200), color=CYAN):
    for i in range(n):
        tt = (t * 1.4 + rnd(seed, i)) % 1.0
        px = x + rnd_range(seed, i, -spread[0] / 2, spread[0] / 2, 1)
        py = y - tt * spread[1]
        ch = "0123456789ABCDEF"[int(rnd(seed, i, 2) * 16)]
        a = int(220 * (1 - tt))
        wtext(d._image, cam, ch, px, py, 26, fill=color, stroke=0, alpha=a)


def speed_streaks(d, cam, t, cx, cy, n=16, seed=6, color=(200, 230, 255), length=520,
                  spread=900, alpha=120):
    for i in range(n):
        y = cy + rnd_range(seed, i, -spread / 2, spread / 2)
        ph = (t * 3 + rnd(seed, i, 1)) % 1.0
        x0 = cx - length * ph
        a = int(alpha * (0.3 + 0.7 * rnd(seed, i, 2)) * math.sin(ph * math.pi))
        line(d, cam, (x0, y), (x0 + length * 0.6, y), color + (a,), 3)


def neon_glow_rings(d, cam, x, y, t, r=300, n=3, color=CYAN):
    for i in range(n):
        rr = r * (1 + 0.25 * math.sin(t * 4 + i * 2))
        ellipse(d, cam, x, y, rr, rr, outline=color + (70,), width=6)
