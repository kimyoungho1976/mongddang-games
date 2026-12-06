"""worlds.py - parametric stage system: 30 themes from code-drawn parts.

Every stage is composed of four layers, each chosen by the theme dict:
    sky    - what is behind the set (stars / aurora / clouds / storm / ocean / space / dusk)
    wall   - the back wall of the set   (panel / brick / rock / stone / marble / tile / wood /
                                         shelf / server / metal / hedge / glass / candy / cloud /
                                         ice / sand / crater / planks)
    floor  - the ground plane           (plates / grid / tiles / rock / sand / water / marble /
                                         ice / grass / lava / mesh / cloud)
    props  - signature objects placed in world coordinates (vault door, porthole, idol, ...)

No image assets are used: everything is polygons, capsules and gradients.
"""
import math
from engine.common import (Cam, rrect, ellipse, poly, line, capsule, clamp, lerp,
                           smooth, ease_out, rnd, rnd_range, vgrad, radial_bg,
                           glow_blob, wtext, WHITE)

# --------------------------------------------------------------------------- colour
def c3(v):
    return tuple(int(x) for x in v)


def shade(c, k=1.0, add=0):
    return tuple(int(clamp(c[i] * k + add, 0, 255)) for i in range(3))


def mixc(a, b, k):
    return tuple(int(lerp(a[i], b[i], clamp(k))) for i in range(3))


def alpha(c, a):
    return c3(c) + (int(clamp(a, 0, 255)),)


# --------------------------------------------------------------------------- geometry
def q(d, cam, pts, fill=None, outline=None, width=2):
    poly(d, cam, pts, fill=fill, outline=outline, width=width)


def ln(d, cam, p1, p2, col, w=2):
    line(d, cam, p1, p2, col, w)


def circ(d, cam, x, y, r, fill=None, outline=None, w=2, squash=1.0):
    ellipse(d, cam, x, y, r, r * squash, fill=fill, outline=outline, width=w)


def bar(d, cam, p1, p2, w, col):
    capsule(d, cam, p1, p2, w, col)


# =========================================================================== FLOORS
def floor_plates(d, cam, fl, t):
    c1, c2, rim = c3(fl["c1"]), c3(fl.get("c2", fl["c1"])), c3(fl.get("line", (70, 90, 140)))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for j in range(1, 11):
        y = (j ** 1.55) * 24
        col = alpha(rim, 40 + 44 * (1 - j / 11.0))
        ln(d, cam, (-2200 - j * 70, y), (2200 + j * 70, y), col, 3)
    for i in range(-11, 12):
        x = i * 200
        ln(d, cam, (x, 0), (x * 2.2, 1200), alpha(rim, 46), 3)
        ln(d, cam, (x + 100, 0), (x * 2.2 + 220, 1200), alpha(c2, 40), 2)
    # wet sheen band near the wall
    q(d, cam, [(-2200, 0), (2200, 0), (2350, 90), (-2350, 90)], fill=alpha(rim, 22))


def floor_grid(d, cam, fl, t):
    c1, rim, rim2 = c3(fl["c1"]), c3(fl.get("line", (70, 200, 255))), c3(fl.get("line2", fl.get("line", (70, 200, 255))))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for j in range(1, 14):
        y = (j ** 1.7) * 14
        ln(d, cam, (-2200 - j * 50, y), (2200 + j * 50, y), alpha(rim, 90 - j * 5), 3)
    for i in range(-16, 17):
        x = i * 150
        ln(d, cam, (x, 0), (x * 2.3, 1200), alpha(rim2, 70), 3)
    ln(d, cam, (-2200, 6), (2200, 6), alpha(rim, 170), 5)


def floor_tiles(d, cam, fl, t):
    c1, c2, gr = c3(fl["c1"]), c3(fl.get("c2", fl["c1"])), c3(fl.get("line", (40, 46, 70)))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for j in range(0, 10):
        y0 = (j ** 1.6) * 22
        y1 = ((j + 1) ** 1.6) * 22
        for i in range(-10, 10):
            w0 = 150 + j * 26
            x0 = i * (w0 * 1.1) + (j % 2) * 60
            q(d, cam, [(x0, y0), (x0 + w0, y0), (x0 + w0 * 1.35, y1), (x0 - w0 * 0.35, y1)],
              fill=mixc(c1, c2, (i + j) % 2 * 0.55))
            q(d, cam, [(x0, y0), (x0 + w0, y0), (x0 + w0, y0 + 5), (x0, y0 + 5)], fill=alpha(gr, 120))


def floor_marble(d, cam, fl, t):
    c1, c2, gold = c3(fl["c1"]), c3(fl.get("c2", fl["c1"])), c3(fl.get("line", (200, 170, 90)))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for i in range(-6, 6):
        x = i * 380
        q(d, cam, [(x, 0), (x + 190, 0), (x * 2.4 + 420, 1200), (x * 2.4 - 60, 1200)],
          fill=mixc(c1, c2, 0.35 + 0.3 * (i % 2)))
        ln(d, cam, (x, 0), (x * 2.4, 1200), alpha(gold, 70), 3)
    for j in range(1, 6):
        y = (j ** 1.5) * 34
        ln(d, cam, (-2200, y), (2200, y), alpha(gold, 60 - j * 6), 2)
    q(d, cam, [(-2200, 0), (2200, 0), (2200, 16), (-2200, 16)], fill=alpha(gold, 200))


def floor_rock(d, cam, fl, t):
    c1, c2, rim = c3(fl["c1"]), c3(fl.get("c2", fl["c1"])), c3(fl.get("line", (120, 110, 130)))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for i in range(26):
        x0 = rnd_range(31, i, -2000, 2000)
        y0 = rnd_range(31, i, 20, 900, 1)
        rw = rnd_range(31, i, 90, 300, 2)
        rh = rw * rnd_range(31, i, 0.2, 0.38, 3)
        q(d, cam, [(x0 - rw, y0 + rh * 0.5), (x0 - rw * 0.4, y0 - rh), (x0 + rw * 0.7, y0 - rh * 0.6),
                   (x0 + rw, y0 + rh * 0.4)], fill=mixc(c1, c2, rnd(31, i, 4)))
        ln(d, cam, (x0 - rw * 0.4, y0 - rh), (x0 + rw * 0.4, y0 - rh * 0.2), alpha(rim, 50), 2)


def floor_sand(d, cam, fl, t):
    c1, c2 = c3(fl["c1"]), c3(fl.get("c2", fl["c1"]))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for j in range(1, 7):
        y = (j ** 1.5) * 40
        pts = [(-2200, y)]
        for i in range(-4, 5):
            pts.append((i * 520, y + math.sin(i * 1.3 + j) * 16))
        pts += [(2200, y + 20)]
        ln(d, cam, pts[0], pts[1], alpha(c2, 80), 3)
        for a, b in zip(pts, pts[1:]):
            ln(d, cam, a, b, alpha(c2, 70), 3)


def floor_water(d, cam, fl, t):
    c1, c2, hi = c3(fl["c1"]), c3(fl.get("c2", fl["c1"])), c3(fl.get("line", (150, 245, 255)))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for j in range(0, 12):
        y = 12 + j * 12 + (j ** 1.5) * 8
        for i in range(-8, 9):
            x = i * 260 + math.sin(t * 2.0 + j * 0.7 + i) * 40
            ln(d, cam, (x, y), (x + 120 + j * 10, y), alpha(hi, 40 + j * 4), 3)
    q(d, cam, [(-2200, 0), (2200, 0), (2200, 14), (-2200, 14)], fill=alpha(hi, 120))


def floor_ice(d, cam, fl, t):
    c1, c2, hi = c3(fl["c1"]), c3(fl.get("c2", fl["c1"])), c3(fl.get("line", (200, 250, 255)))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for i in range(18):
        x = rnd_range(41, i, -2000, 2000)
        y = rnd_range(41, i, 10, 800, 1)
        w = rnd_range(41, i, 120, 320, 2)
        q(d, cam, [(x, y), (x + w, y - w * 0.2), (x + w * 1.2, y + 40), (x + w * 0.1, y + 54)],
          fill=mixc(c1, c2, rnd(41, i, 3)))
        ln(d, cam, (x, y), (x + w, y - w * 0.2), alpha(hi, 90), 3)


def floor_grass(d, cam, fl, t):
    c1, c2 = c3(fl["c1"]), c3(fl.get("c2", fl["c1"]))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for i in range(90):
        x = rnd_range(51, i, -2000, 2000)
        y = rnd_range(51, i, 4, 860, 1)
        h = rnd_range(51, i, 18, 56, 2) * (1 + y / 900)
        ln(d, cam, (x, y), (x + rnd_range(51, i, -14, 14, 3), y - h), alpha(c2, 150), 4)


def floor_lava(d, cam, fl, t):
    c1, c2, hi = c3(fl["c1"]), c3(fl.get("c2", (255, 110, 20))), c3(fl.get("line", (255, 220, 90)))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for j in range(9):
        y = 20 + j * j * 12
        for i in range(-6, 7):
            x = i * 340 + math.sin(t * 1.6 + j) * 50
            w = 200 + j * 24
            q(d, cam, [(x, y), (x + w, y - 8), (x + w * 1.1, y + 18), (x - 20, y + 22)],
              fill=alpha(mixc(c2, hi, 0.4 + 0.4 * math.sin(t * 2 + i + j)), 120 + j * 10))


def floor_mesh(d, cam, fl, t):
    c1, rim = c3(fl["c1"]), c3(fl.get("line", (150, 160, 190)))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for i in range(-9, 10):
        ln(d, cam, (i * 240, 0), (i * 520, 1200), alpha(rim, 60), 3)
        ln(d, cam, (-i * 520, 0), (i * 520, 1200), alpha(rim, 45), 2)


def floor_cloud(d, cam, fl, t):
    c1, c2 = c3(fl["c1"]), c3(fl.get("c2", (255, 255, 255)))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for i in range(14):
        x = rnd_range(61, i, -1800, 1800)
        y = rnd_range(61, i, 40, 700, 1)
        r = rnd_range(61, i, 120, 320, 2)
        for k in range(4):
            circ(d, cam, x + k * r * 0.5, y + math.sin(t + i + k) * 8, r * (1 - k * 0.14),
                 fill=alpha(c2, 30 + k * 6), squash=0.45)


def floor_wood(d, cam, fl, t):
    c1, c2, gr = c3(fl["c1"]), c3(fl.get("c2", fl["c1"])), c3(fl.get("line", (150, 120, 80)))
    q(d, cam, [(-2200, 0), (2200, 0), (3000, 1200), (-3000, 1200)], fill=c1)
    for j in range(1, 10):
        y = (j ** 1.55) * 26
        ln(d, cam, (-2200 - j * 60, y), (2200 + j * 60, y), alpha(gr, 90), 3)
    for i in range(-14, 15):
        x = i * 190
        q(d, cam, [(x, 0), (x + 176, 0), (x + 300, 1200), (x + 90, 1200)], fill=mixc(c1, c2, 0.35))
        ln(d, cam, (x + 176, 0), (x + 300, 1200), alpha(gr, 120), 3)
    for j in range(6):
        y = 120 + j * 190
        for i in range(-8, 9):
            ln(d, cam, (i * 330 + (j % 2) * 160, y), (i * 330 + 120 + (j % 2) * 160, y),
               alpha(gr, 50), 2)


FLOORS = dict(wood=floor_wood, plates=floor_plates, grid=floor_grid, tiles=floor_tiles, marble=floor_marble,
              rock=floor_rock, sand=floor_sand, water=floor_water, ice=floor_ice,
              grass=floor_grass, lava=floor_lava, mesh=floor_mesh, cloud=floor_cloud)


# ============================================================================ WALLS
def wall_panel(d, cam, wl, t):
    c1, c2, rim = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (90, 140, 220)))
    q(d, cam, [(-2400, -1100), (2400, -1100), (2400, 0), (-2400, 0)], fill=shade(c1, 0.86))
    for cx in range(-9, 10):
        for cy in range(0, 7):
            x = cx * 152
            y = -100 - cy * 154
            rrect(d, cam, x, y, 138, 140, r=9, fill=mixc(c2, c1, 0.25 * ((cx + cy) % 2)))
            rrect(d, cam, x, y, 138, 140, r=9, outline=alpha(rim, 95), width=2)
            ln(d, cam, (x - 48, y - 22), (x + 48, y - 22), alpha(shade(c2, 0.5), 190), 3)
            ln(d, cam, (x - 54, y + 56), (x + 54, y + 56), alpha(rim, 45), 2)
            for (dx, dy) in ((-56, -60), (56, -60), (-56, 60), (56, 60)):
                circ(d, cam, x + dx, y + dy, 4, fill=alpha(shade(c2, 1.3), 170))
            if (cx * 2 + cy) % 5 == 0:
                for k in range(3):
                    ln(d, cam, (x - 38, y - 4 + k * 12), (x + 38, y - 4 + k * 12), alpha(shade(c2, 0.38), 210), 4)
            elif (cx + cy * 2) % 7 == 0:
                ln(d, cam, (x - 20, y - 34), (x + 20, y + 34), alpha(rim, 80), 3)
    # vertical support beams + cable runs
    for bx in (-1100, -550, 550, 1100):
        rrect(d, cam, bx, -470, 44, 980, r=10, fill=shade(c1, 0.7))
        rrect(d, cam, bx, -470, 44, 980, r=10, outline=alpha(rim, 90), width=2)
        ln(d, cam, (bx + 30, -960), (bx + 30, -20), alpha(rim, 45), 6)
    # wall lamps + neon strip along the base
    for lx in (-880, -280, 320, 920):
        rrect(d, cam, lx, -900, 130, 26, r=10, fill=alpha(mixc(rim, (255, 255, 255), 0.45), 210))
        circ(d, cam, lx, -900, 150, fill=alpha(rim, 16), squash=0.6)
    q(d, cam, [(-2400, -18), (2400, -18), (2400, -40), (-2400, -40)], fill=alpha(rim, 150))
    q(d, cam, [(-2400, -70), (2400, -70), (2400, -880), (-2400, -880)], fill=alpha((0, 0, 0), 40))
    q(d, cam, [(-2400, -860), (2400, -860), (2400, -1160), (-2400, -1160)], fill=alpha((0, 0, 0), 120))
    for lx in (-880, -280, 320, 920):
        q(d, cam, [(lx - 90, -860), (lx + 90, -860), (lx + 320, 0), (lx - 320, 0)], fill=alpha(rim, 12))


def wall_brick(d, cam, wl, t):
    c1, c2, gr = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (20, 24, 40)))
    q(d, cam, [(-2400, -1100), (2400, -1100), (2400, 0), (-2400, 0)], fill=gr)
    for row in range(0, 11):
        y = -40 - row * 80
        off = (row % 2) * 60
        for i in range(-14, 15):
            x = i * 120 + off
            q(d, cam, [(x - 56, y), (x + 56, y), (x + 56, y - 66), (x - 56, y - 66)],
              fill=mixc(c1, c2, rnd(71, i, row)))
            ln(d, cam, (x - 56, y - 66), (x + 56, y - 66), alpha(shade(gr, 1.4), 120), 2)


def wall_rock(d, cam, wl, t):
    c1, c2, hi = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (140, 120, 150)))
    q(d, cam, [(-2400, -1200), (2400, -1200), (2400, 0), (-2400, 0)], fill=shade(c1, 0.7))
    for i in range(14):                              # big rock masses for contrast
        x = rnd_range(82, i, -2200, 2200)
        y = rnd_range(82, i, -1000, -100, 1)
        r = rnd_range(82, i, 220, 420, 2)
        pts = []
        for k in range(6):
            a = k / 6 * math.tau
            pts.append((x + math.cos(a) * r * (0.7 + 0.5 * rnd(82, i, k)), y + math.sin(a) * r * 0.7))
        q(d, cam, pts, fill=mixc(c1, c2, 0.4 + 0.4 * rnd(82, i, 7)), outline=alpha(shade(c1, 0.45), 230), width=4)
    for i in range(24):
        x = rnd_range(81, i, -2200, 2200)
        y = rnd_range(81, i, -1000, -60, 1)
        r = rnd_range(81, i, 90, 260, 2)
        pts = []
        for k in range(7):
            a = k / 7 * math.tau
            rr = r * (0.7 + 0.5 * rnd(81, i, k + 3))
            pts.append((x + math.cos(a) * rr, y + math.sin(a) * rr * 0.8))
        q(d, cam, pts, fill=mixc(c1, c2, rnd(81, i, 5)))
        ln(d, cam, (x - r * 0.5, y - r * 0.5), (x + r * 0.3, y - r * 0.1), alpha(hi, 45), 3)


def wall_stone(d, cam, wl, t):
    c1, c2, hi = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (210, 180, 120)))
    q(d, cam, [(-2400, -1100), (2400, -1100), (2400, 0), (-2400, 0)], fill=shade(c1, 0.55))
    for row in range(0, 8):
        y = -50 - row * 130
        off = (row % 2) * 110
        for i in range(-9, 10):
            x = i * 240 + off
            k = 0.25 + 0.75 * rnd(91, i, row)
            q(d, cam, [(x - 112, y), (x + 112, y), (x + 112, y - 110), (x - 112, y - 110)],
              fill=mixc(c2, c1, 1 - k), outline=alpha(shade(c1, 0.4), 220), width=3)
            ln(d, cam, (x - 100, y - 102), (x + 100, y - 102), alpha(hi, 110), 3)
            if rnd(91, i, row + 9) > 0.6:
                ln(d, cam, (x - 60, y - 20), (x - 20, y - 70), alpha(shade(c1, 0.45), 200), 3)
            if (i + row) % 3 == 0:                     # carved glyph strip
                for k in range(3):
                    gx = x - 60 + k * 46
                    ln(d, cam, (gx, y - 40), (gx + 18, y - 70), alpha(hi, 90), 4)
                    ln(d, cam, (gx + 18, y - 70), (gx + 6, y - 92), alpha(hi, 90), 4)


def wall_marble(d, cam, wl, t):
    c1, c2, gold = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (206, 174, 96)))
    q(d, cam, [(-2400, -1100), (2400, -1100), (2400, 0), (-2400, 0)], fill=c1)
    for i in range(-4, 5):
        x = i * 460
        rrect(d, cam, x, -420, 150, 840, r=6, fill=c2)
        rrect(d, cam, x, -420, 150, 840, r=6, outline=alpha(gold, 110), width=3)
        ln(d, cam, (x - 40, -800), (x - 40, -40), alpha(shade(c2, 1.12), 160), 6)
    for y in (-880, -20):
        q(d, cam, [(-2400, y), (2400, y), (2400, y + 26), (-2400, y + 26)], fill=alpha(gold, 200))
    q(d, cam, [(-2400, -940), (2400, -940), (2400, -1100), (-2400, -1100)], fill=shade(c1, 0.6))
    # stone joints + arched niches between the pilasters
    for j in range(1, 5):
        y = -j * 190
        ln(d, cam, (-2400, y), (2400, y), alpha(shade(c1, 1.35), 90), 3)
    for i in range(-5, 6):
        x = i * 460 + 230
        q(d, cam, [(x - 130, 0), (x - 130, -520), (x, -640), (x + 130, -520), (x + 130, 0)],
          fill=shade(c1, 0.5), outline=alpha(gold, 110), width=4)
        circ(d, cam, x, -320, 44, fill=alpha(gold, 90))
        ln(d, cam, (x, -640), (x, -900), alpha(gold, 70), 5)
    q(d, cam, [(-2400, -26), (2400, -26), (2400, -70), (-2400, -70)], fill=alpha(gold, 150))


def wall_tile(d, cam, wl, t):
    c1, c2, gr = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (60, 90, 90)))
    q(d, cam, [(-2400, -1100), (2400, -1100), (2400, 0), (-2400, 0)], fill=gr)
    for row in range(0, 14):
        y = -30 - row * 80
        for i in range(-20, 21):
            x = i * 116
            q(d, cam, [(x, y), (x + 108, y), (x + 108, y - 74), (x, y - 74)],
              fill=mixc(c1, c2, 0.25 * ((i + row) % 2)))
    # grime drips
    for i in range(12):
        x = rnd_range(101, i, -1800, 1800)
        ln(d, cam, (x, -400), (x + rnd_range(101, i, -8, 8, 1), rnd_range(101, i, -60, -10, 2)), alpha(shade(c1, 0.6), 120), 5)


def wall_wood(d, cam, wl, t):
    c1, c2, rim = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (30, 18, 14)))
    q(d, cam, [(-2400, -1100), (2400, -1100), (2400, 0), (-2400, 0)], fill=c1)
    for i in range(-14, 15):
        x = i * 170
        q(d, cam, [(x, 0), (x + 160, 0), (x + 160, -900), (x, -900)], fill=mixc(c1, c2, 0.5 + 0.4 * rnd(111, i)))
        ln(d, cam, (x, 0), (x, -900), alpha(rim, 170), 4)
    for y in (-260, -620):
        q(d, cam, [(-2400, y), (2400, y), (2400, y + 26), (-2400, y + 26)], fill=alpha(shade(c1, 0.65), 220))


def wall_shelf(d, cam, wl, t):
    c1, c2, rim = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (200, 170, 90)))
    q(d, cam, [(-2400, -1300), (2400, -1300), (2400, 0), (-2400, 0)], fill=c1)
    for row in range(0, 6):
        y = -90 - row * 190
        q(d, cam, [(-2400, y), (2400, y), (2400, y + 24), (-2400, y + 24)], fill=alpha(rim, 190))
        for i in range(-16, 17):
            x = i * 140 + rnd_range(121, i, -18, 18, row)
            h = 110 + rnd_range(121, i, 0, 54, row + 1)
            w = 74 + rnd_range(121, i, -14, 26, row + 2)
            col = mixc(c3(wl.get("b1", (120, 40, 60))), c3(wl.get("b2", (40, 90, 120))), rnd(121, i, row + 3))
            q(d, cam, [(x, y), (x + w, y), (x + w, y - h), (x, y - h)], fill=col)
            ln(d, cam, (x + w * 0.2, y - h * 0.7), (x + w * 0.8, y - h * 0.7), alpha(WHITE, 60), 3)


def wall_server(d, cam, wl, t):
    c1, c2, rim = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (90, 240, 255)))
    q(d, cam, [(-2400, -1300), (2400, -1300), (2400, 0), (-2400, 0)], fill=shade(c1, 0.6))
    for i in range(-6, 7):
        x = i * 300
        rrect(d, cam, x, -560, 240, 1100, r=8, fill=c1)
        rrect(d, cam, x, -560, 240, 1100, r=8, outline=alpha(rim, 70), width=3)
        for k in range(12):
            y = -80 - k * 84
            rrect(d, cam, x, y, 200, 62, r=4, fill=shade(c2, 0.8))
            for b in range(4):
                on = (math.sin(t * 7 + i * 2.1 + k * 0.7 + b) > 0.1)
                col = rim if (b + k) % 3 else c3(wl.get("led2", (255, 80, 140)))
                circ(d, cam, x - 70 + b * 26, y - 4, 6, fill=alpha(col, 230 if on else 60))
            ln(d, cam, (x - 60, y + 20), (x + 70, y + 20), alpha(shade(c2, 0.5), 200), 3)


def wall_metal(d, cam, wl, t):
    c1, c2, rim = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (150, 160, 185)))
    q(d, cam, [(-2400, -1200), (2400, -1200), (2400, 0), (-2400, 0)], fill=c1)
    for row in range(0, 6):
        y = -60 - row * 200
        for i in range(-8, 9):
            x = i * 300 + (row % 2) * 150
            q(d, cam, [(x, y), (x + 290, y), (x + 290, y - 190), (x, y - 190)], fill=mixc(c1, c2, 0.2 + 0.4 * rnd(131, i, row)))
            for (dx, dy) in ((18, -18), (272, -18), (18, -172), (272, -172)):
                circ(d, cam, x + dx, y + dy, 6, fill=alpha(shade(rim, 0.8), 200))
    for y in (-980, -400):
        q(d, cam, [(-2400, y), (2400, y), (2400, y + 30), (-2400, y + 30)], fill=alpha(shade(c1, 1.3), 220))


def wall_hedge(d, cam, wl, t):
    c1, c2, hi = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (150, 230, 120)))
    q(d, cam, [(-2400, -1200), (2400, -1200), (2400, 0), (-2400, 0)], fill=shade(c1, 0.55))
    for i in range(120):
        x = rnd_range(141, i, -2200, 2200)
        y = rnd_range(141, i, -1080, -40, 1)
        r = rnd_range(141, i, 70, 150, 2)
        circ(d, cam, x, y + math.sin(t * 1.4 + i) * 5, r, fill=mixc(c1, c2, rnd(141, i, 3)), squash=0.85)
        circ(d, cam, x - r * 0.3, y - r * 0.3, r * 0.5, fill=alpha(hi, 40))
    # hanging vines
    for i in range(16):
        x = rnd_range(151, i, -1800, 1800)
        h = rnd_range(151, i, 80, 260, 1)
        ln(d, cam, (x, -1100), (x + math.sin(i) * 20, -1100 + h), alpha(shade(c1, 1.2), 200), 7)


def wall_glass(d, cam, wl, t):
    c1, c2, rim = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (120, 230, 255)))
    q(d, cam, [(-2400, -1200), (2400, -1200), (2400, 0), (-2400, 0)], fill=c1)
    for i in range(-4, 5):
        x = i * 520
        rrect(d, cam, x, -620, 470, 1080, r=24, fill=alpha(c2, 235))
        rrect(d, cam, x, -620, 470, 1080, r=24, outline=alpha(rim, 150), width=6)
        ln(d, cam, (x - 180, -1100), (x + 60, -120), alpha(WHITE, 40), 10)
    # water light caustics on the glass
    for i in range(10):
        x = -2000 + i * 440 + math.sin(t * 1.2 + i) * 40
        ln(d, cam, (x, -900), (x + 90, -300), alpha(rim, 40), 8)


def wall_candy(d, cam, wl, t):
    c1, c2, rim = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (255, 190, 230)))
    q(d, cam, [(-2400, -1200), (2400, -1200), (2400, 0), (-2400, 0)], fill=c1)
    for i in range(-10, 11):
        x = i * 220
        q(d, cam, [(x, 0), (x + 110, 0), (x + 110, -1200), (x, -1200)],
          fill=mixc(c1, c2, 0.35 + 0.35 * (i % 2)))
    for i in range(40):
        x = rnd_range(161, i, -2000, 2000)
        y = rnd_range(161, i, -1100, -100, 1)
        circ(d, cam, x, y, rnd_range(161, i, 8, 22, 2), fill=alpha(rim, 120))


def wall_cloud(d, cam, wl, t):
    c1, c2 = c3(wl["c1"]), c3(wl.get("c2", wl["c1"]))
    q(d, cam, [(-2600, -1400), (2600, -1400), (2600, 0), (-2600, 0)], fill=c1)
    for i in range(26):
        x = rnd_range(171, i, -2200, 2200)
        y = rnd_range(171, i, -1200, -80, 1)
        r = rnd_range(171, i, 160, 380, 2)
        for k in range(3):
            circ(d, cam, x + k * r * 0.55, y + k * 20, r * (1 - 0.2 * k),
                 fill=alpha(c2, 60 + 20 * k), squash=0.7)


def wall_ice(d, cam, wl, t):
    c1, c2, hi = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (210, 255, 255)))
    q(d, cam, [(-2400, -1200), (2400, -1200), (2400, 0), (-2400, 0)], fill=c1)
    for row in range(0, 7):
        y = -30 - row * 180
        for i in range(-9, 10):
            x = i * 280 + (row % 2) * 140
            pts = [(x - 130, y), (x - 60, y - 160), (x + 80, y - 180), (x + 140, y - 10)]
            q(d, cam, pts, fill=mixc(c1, c2, rnd(181, i, row) * 0.7))
            ln(d, cam, pts[1], pts[2], alpha(hi, 150), 4)
    for i in range(10):                            # icicles
        x = rnd_range(191, i, -1800, 1800)
        h = rnd_range(191, i, 60, 190, 1)
        q(d, cam, [(x - 22, -1180), (x + 22, -1180), (x, -1180 + h)], fill=alpha(hi, 170))


def wall_sand(d, cam, wl, t):
    c1, c2, hi = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (240, 210, 140)))
    q(d, cam, [(-2400, -1200), (2400, -1200), (2400, 0), (-2400, 0)], fill=c1)
    for j in range(0, 7):
        y = -40 - j * 160
        pts = [(-2400, y)]
        for i in range(-6, 7):
            pts.append((i * 400, y + math.sin(i * 1.1 + j * 0.8) * 26))
        pts.append((2400, y))
        for a, b in zip(pts, pts[1:]):
            ln(d, cam, a, b, alpha(c2, 90), 4)
        q(d, cam, pts + [(2400, y - 160), (-2400, y - 160)], fill=alpha(c1, 60))
    for i in range(6):                             # stone-block doorway blocks
        x = -1400 + i * 560
        rrect(d, cam, x, -300, 320, 420, r=8, fill=mixc(c1, c2, 0.5))
        rrect(d, cam, x, -300, 320, 420, r=8, outline=alpha(hi, 60), width=3)


def wall_crater(d, cam, wl, t):
    c1, c2, hi = c3(wl["c1"]), c3(wl.get("c2", wl["c1"])), c3(wl.get("rim", (210, 215, 230)))
    q(d, cam, [(-2600, -1400), (2600, -1400), (2600, 0), (-2600, 0)], fill=c1)
    for i in range(16):
        x = rnd_range(201, i, -2200, 2200)
        y = rnd_range(201, i, -1200, -60, 1)
        r = rnd_range(201, i, 100, 300, 2)
        circ(d, cam, x, y, r, fill=mixc(c1, c2, 0.4), squash=0.35)
        circ(d, cam, x, y - r * 0.12, r * 0.8, fill=alpha(shade(c1, 0.55), 190), squash=0.3)
        ln(d, cam, (x - r * 0.9, y + r * 0.1), (x + r * 0.5, y + r * 0.2), alpha(hi, 60), 3)


WALLS = dict(panel=wall_panel, brick=wall_brick, rock=wall_rock, stone=wall_stone,
             marble=wall_marble, tile=wall_tile, wood=wall_wood, shelf=wall_shelf,
             server=wall_server, metal=wall_metal, hedge=wall_hedge, glass=wall_glass,
             candy=wall_candy, cloud=wall_cloud, ice=wall_ice, sand=wall_sand,
             crater=wall_crater)


# ============================================================================== SKY
def sky_night(d, cam, sk, t):
    c1, c2 = c3(sk["c1"]), c3(sk["c2"])
    q(d, cam, [(-3000, -2400), (3000, -2400), (3000, 60), (-3000, 60)], fill=c1)
    q(d, cam, [(-3000, -900), (3000, -900), (3000, 60), (-3000, 60)], fill=alpha(c2, 120))
    for i in range(70):
        x = rnd_range(211, i, -2600, 2600)
        y = rnd_range(211, i, -2300, -300, 1)
        tw = 0.35 + 0.65 * (0.5 + 0.5 * math.sin(t * 2.2 + i))
        circ(d, cam, x, y, 2 + 3 * rnd(211, i, 2), fill=alpha(WHITE, 220 * tw))
    circ(d, cam, 700, -1700, 150, fill=alpha((255, 248, 226), 240))
    circ(d, cam, 660, -1730, 70, fill=alpha(c2, 220))


def sky_space(d, cam, sk, t):
    c1, c2 = c3(sk["c1"]), c3(sk["c2"])
    q(d, cam, [(-3200, -2600), (3200, -2600), (3200, 60), (-3200, 60)], fill=c1)
    q(d, cam, [(-3200, -1200), (3200, -1200), (3200, 60), (-3200, 60)], fill=alpha(c2, 130))
    for i in range(120):
        x = rnd_range(221, i, -2800, 2800)
        y = rnd_range(221, i, -2500, -200, 1)
        circ(d, cam, x, y, 1.5 + 2.5 * rnd(221, i, 2), fill=alpha(WHITE, 140 + 100 * rnd(221, i, 3)))
    # blue planet limb
    circ(d, cam, -900, -2000, 900, fill=(30, 90, 200), squash=0.9)
    circ(d, cam, -1060, -2120, 700, fill=alpha((90, 200, 255), 90), squash=0.9)
    circ(d, cam, -1250, -1800, 220, fill=alpha((240, 250, 255), 90))


def sky_clouds(d, cam, sk, t):
    c1, c2 = c3(sk["c1"]), c3(sk["c2"])
    q(d, cam, [(-3200, -2600), (3200, -2600), (3200, 60), (-3200, 60)], fill=c1)
    for i in range(22):
        x = rnd_range(231, i, -2600, 2600)
        y = rnd_range(231, i, -2200, -200, 1)
        r = rnd_range(231, i, 220, 520, 2)
        for k in range(4):
            circ(d, cam, x + k * r * 0.5 + math.sin(t * 0.6 + i) * 20, y + k * 26,
                 r * (1 - 0.16 * k), fill=alpha(c2, 70 + 24 * k), squash=0.62)


def sky_storm(d, cam, sk, t):
    c1, c2 = c3(sk["c1"]), c3(sk["c2"])
    q(d, cam, [(-3200, -2600), (3200, -2600), (3200, 60), (-3200, 60)], fill=c1)
    for i in range(18):
        x = rnd_range(241, i, -2600, 2600)
        y = rnd_range(241, i, -2200, -300, 1)
        r = rnd_range(241, i, 260, 600, 2)
        circ(d, cam, x, y, r, fill=alpha(c2, 60), squash=0.5)
    # lightning arc
    ph = (t * 0.9) % 1.0
    if ph < 0.16:
        x = 300
        pts = [(x, -2300)]
        for k in range(1, 9):
            pts.append((x + math.sin(k * 2.7 + t * 30) * 70, -2300 + k * 170))
        for a, b in zip(pts, pts[1:]):
            ln(d, cam, a, b, alpha((220, 240, 255), 220), 8)
        circ(d, cam, x, -1500, 420, fill=alpha((160, 200, 255), 40))


def sky_ocean(d, cam, sk, t):
    c1, c2, hi = c3(sk["c1"]), c3(sk.get("c2", (40, 110, 190))), c3(sk.get("c3", (255, 220, 160)))
    q(d, cam, [(-3200, -2600), (3200, -2600), (3200, 60), (-3200, 60)], fill=c1)
    q(d, cam, [(-3200, -700), (3200, -700), (3200, 60), (-3200, 60)], fill=alpha(c2, 200))
    ln(d, cam, (-3200, -700), (3200, -700), alpha(hi, 200), 6)
    for j in range(6):
        y = -660 + j * 110
        for i in range(-8, 9):
            x = i * 380 + math.sin(t * 1.4 + j + i) * 40
            ln(d, cam, (x, y), (x + 200, y), alpha(hi, 70 - j * 8), 4)
    circ(d, cam, -900, -1600, 130, fill=alpha((255, 240, 200), 230))


def sky_dusk(d, cam, sk, t):
    c1, c2 = c3(sk["c1"]), c3(sk["c2"])
    q(d, cam, [(-3200, -2600), (3200, -2600), (3200, 60), (-3200, 60)], fill=c1)
    # three warm bands toward the horizon
    for i, k in enumerate((0.25, 0.45, 0.7)):
        col = mixc(c1, c2, k)
        y0 = -2400 + i * 520
        q(d, cam, [(-3200, y0), (3200, y0), (3200, y0 + 520), (-3200, y0 + 520)], fill=alpha(col, 150))
    circ(d, cam, 120, -760, 230, fill=alpha((255, 180, 120), 90), squash=0.5)
    circ(d, cam, 120, -760, 120, fill=alpha((255, 226, 180), 130), squash=0.46)
    for i in range(9):
        x = rnd_range(291, i, -2400, 2400)
        y = rnd_range(291, i, -2100, -900, 1)
        w = rnd_range(291, i, 300, 900, 2)
        q(d, cam, [(x, y), (x + w, y - 24), (x + w * 0.9, y + 18), (x, y + 30)],
          fill=alpha(c2, 60 + 40 * i % 60))
    for i in range(40):                       # first stars
        x = rnd_range(292, i, -2600, 2600)
        y = rnd_range(292, i, -2500, -1700, 1)
        circ(d, cam, x, y, 2 + 2 * rnd(292, i, 2), fill=alpha(WHITE, 150))


SKIES = dict(night=sky_night, space=sky_space, clouds=sky_clouds, storm=sky_storm,
             ocean=sky_ocean, dusk=sky_dusk)


# =============================================================== FAR SILHOUETTES
def far_skyline(d, cam, far, t):
    col = c3(far.get("c", (14, 16, 40)))
    win = c3(far.get("win", (255, 214, 140)))
    for i in range(18):
        x = rnd_range(251, i, -2400, 2400)
        h = rnd_range(251, i, 220, 760, 1)
        w = rnd_range(251, i, 150, 320, 2)
        q(d, cam, [(x, 0), (x + w, 0), (x + w, -h), (x, -h)], fill=col)
        q(d, cam, [(x, -h), (x + w, -h), (x + w, -h + 8), (x, -h + 8)], fill=alpha(shade(col, 1.9), 120))
        # lit window grid
        cols = max(2, int(w // 46))
        rows = max(2, int(h // 56))
        for cx in range(cols):
            for cy in range(rows):
                if rnd(251, i, cx * 7 + cy) > 0.55:
                    wx = x + 16 + cx * 46
                    wy = -h + 26 + cy * 56
                    q(d, cam, [(wx, wy), (wx + 20, wy), (wx + 20, wy + 24), (wx, wy + 24)],
                      fill=alpha(win, 70 + 80 * rnd(251, i, cx + cy * 3)))


def far_mountains(d, cam, far, t):
    col = c3(far.get("c", (18, 16, 34)))
    for i in range(9):
        x = -2600 + i * 700
        h = rnd_range(261, i, 500, 1100, 1)
        q(d, cam, [(x - 500, 0), (x, -h), (x + 560, 0)], fill=col)
        q(d, cam, [(x - 120, -h * 0.62), (x, -h), (x + 140, -h * 0.62)], fill=alpha(shade(col, 1.4), 160))


def far_islands(d, cam, far, t):
    col = c3(far.get("c", (30, 40, 60)))
    for i in range(7):
        x = rnd_range(271, i, -2200, 2200)
        y = rnd_range(271, i, -1600, -900, 1)
        r = rnd_range(271, i, 160, 300, 2)
        q(d, cam, [(x - r, y), (x + r, y), (x + r * 0.2, y + r * 0.8), (x - r * 0.3, y + r * 0.7)], fill=col)
        circ(d, cam, x, y, r, fill=alpha(shade(col, 1.5), 200), squash=0.16)


def far_trees(d, cam, far, t):
    col = c3(far.get("c", (16, 34, 28)))
    for i in range(22):
        x = rnd_range(281, i, -2400, 2400)
        h = rnd_range(281, i, 260, 760, 1)
        ln(d, cam, (x, 0), (x, -h * 0.6), col, 16)
        for k in range(3):
            circ(d, cam, x, -h * (0.55 + k * 0.16), h * (0.3 - k * 0.06), fill=col, squash=0.9)


def far_waves(d, cam, far, t):
    col = c3(far.get("c", (20, 60, 110)))
    for j in range(4):
        y = -80 - j * 90
        for i in range(-10, 11):
            x = i * 300 + math.sin(t * 1.6 + j * 2 + i) * 60
            circ(d, cam, x, y, 60 + j * 20, fill=alpha(col, 160), squash=0.25)


FARS = dict(skyline=far_skyline, mountains=far_mountains, islands=far_islands,
            trees=far_trees, waves=far_waves)


# ============================================================================ PROPS
def p_vault_door(d, cam, t, x, y, s, col, extra=None):
    r = 300 * s
    steel = (66, 70, 88)
    circ(d, cam, x, y, r + 46 * s, fill=(18, 18, 26))
    circ(d, cam, x, y, r, fill=steel, outline=alpha((190, 196, 214), 190), w=8 * s)
    for k in range(3):
        circ(d, cam, x, y, r * (0.34 + 0.22 * k), outline=alpha(shade(steel, 0.7), 220), w=5 * s)
    for k in range(8):
        a = k / 8 * math.tau + t * 0.2
        ln(d, cam, (x + math.cos(a) * r * 0.72, y + math.sin(a) * r * 0.72),
           (x + math.cos(a) * r * 0.98, y + math.sin(a) * r * 0.98), alpha(col, 210), 12 * s)
    circ(d, cam, x, y, 54 * s, fill=shade(col, 0.5), outline=alpha((255, 214, 64), 220), w=6 * s)
    for k in range(3):
        a = k / 3 * math.tau + t * 0.6
        ln(d, cam, (x, y), (x + math.cos(a) * 46 * s, y + math.sin(a) * 46 * s), (255, 214, 64), 8 * s)
    for k in range(4):
        circ(d, cam, x - r * 0.55 + k * r * 0.37, y + r * 0.62, 10 * s, fill=(255, 214, 64))


def p_gold(d, cam, t, x, y, s, col, extra=None):
    for i in range(9):
        gx = x + (i % 3 - 1) * 120 * s
        gy = y - (i // 3) * 46 * s
        rrect(d, cam, gx, gy, 116 * s, 54 * s, r=8 * s, fill=(226, 178, 52),
              outline=alpha((255, 236, 150), 200), width=3 * s)
        ln(d, cam, (gx - 50 * s, gy), (gx + 50 * s, gy), alpha((255, 255, 210), 160), 3 * s)


def p_porthole(d, cam, t, x, y, s, col, extra=None):
    circ(d, cam, x, y, 190 * s, fill=shade(col, 0.5))
    circ(d, cam, x, y, 165 * s, fill=(8, 12, 40))
    circ(d, cam, x - 30 * s, y + 40 * s, 120 * s, fill=(30, 90, 200))
    circ(d, cam, x - 60 * s, y + 70 * s, 80 * s, fill=alpha((110, 210, 255), 80))
    circ(d, cam, x, y, 180 * s, outline=alpha((160, 220, 255), 200), w=10 * s)
    for k in range(6):
        a = k / 6 * math.tau
        circ(d, cam, x + math.cos(a) * 178 * s, y + math.sin(a) * 178 * s, 7 * s, fill=(200, 230, 255))


def p_console(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 90 * s, 320 * s, 190 * s, r=14 * s, fill=shade(col, 0.8))
    rrect(d, cam, x, y - 118 * s, 300 * s, 120 * s, r=10 * s, fill=(10, 26, 44))
    for k in range(4):
        ln(d, cam, (x - 120 * s, y - 150 * s + k * 26 * s), (x + 120 * s, y - 150 * s + k * 26 * s),
           alpha((90, 240, 255), 90 + 60 * math.sin(t * 5 + k)), 4 * s)
    rrect(d, cam, x, y - 10 * s, 340 * s, 26 * s, r=8 * s, fill=shade(col, 1.3))
    for k in range(5):
        circ(d, cam, x - 120 * s + k * 60 * s, y + 6 * s, 9 * s,
             fill=alpha((255, 90, 120) if k % 2 else (120, 255, 180), 220))


def p_pipe(d, cam, t, x, y, s, col, extra=None):
    w = 44 * s
    steel = (58, 62, 78)
    bar(d, cam, (x, y + 200 * s), (x, y - 700 * s), w, steel)
    ln(d, cam, (x - 12 * s, y + 190 * s), (x - 12 * s, y - 690 * s), alpha((150, 160, 186), 90), 6 * s)
    for k in range(5):
        rrect(d, cam, x, y - 600 * s + k * 180 * s, 70 * s, 24 * s, r=8 * s, fill=shade(steel, 1.35),
              outline=alpha(col, 150), width=2 * s)
    if extra == "h":
        bar(d, cam, (x - 200 * s, y - 500 * s), (x + 200 * s, y - 500 * s), w * 0.8, shade(steel, 0.9))


def p_rocket(d, cam, t, x, y, s, col, extra=None):
    q(d, cam, [(x - 90 * s, y), (x + 90 * s, y), (x + 70 * s, y - 480 * s), (x, y - 620 * s),
               (x - 70 * s, y - 480 * s)], fill=(226, 232, 244))
    q(d, cam, [(x - 70 * s, y - 240 * s), (x + 70 * s, y - 240 * s), (x + 62 * s, y - 330 * s), (x - 62 * s, y - 330 * s)],
      fill=col)
    q(d, cam, [(x - 90 * s, y), (x - 150 * s, y + 20 * s), (x - 80 * s, y - 150 * s)], fill=shade(col, 0.7))
    q(d, cam, [(x + 90 * s, y), (x + 150 * s, y + 20 * s), (x + 80 * s, y - 150 * s)], fill=shade(col, 0.7))
    circ(d, cam, x, y - 420 * s, 34 * s, fill=(90, 200, 255), outline=(220, 250, 255), w=4 * s)
    fl = 90 * s * (0.8 + 0.3 * math.sin(t * 18))
    q(d, cam, [(x - 44 * s, y + 4 * s), (x + 44 * s, y + 4 * s), (x, y + fl)], fill=alpha((255, 190, 90), 220))


def p_lava_fall(d, cam, t, x, y, s, col, extra=None):
    q(d, cam, [(x - 150 * s, y - 900 * s), (x + 150 * s, y - 900 * s), (x + 210 * s, y), (x - 210 * s, y)],
      fill=alpha((255, 120, 30), 190))
    for k in range(5):
        px = x - 120 * s + k * 60 * s
        q(d, cam, [(px, y - 880 * s), (px + 40 * s, y - 880 * s),
                   (px + 30 * s + math.sin(t * 3 + k) * 20 * s, y)], fill=alpha((255, 230, 140), 150))
    circ(d, cam, x, y - 60 * s, 400 * s, fill=alpha((255, 140, 40), 40), squash=0.5)


def p_crystal(d, cam, t, x, y, s, col, extra=None):
    for i, (dx, h, w) in enumerate(((-90, 260, 54), (0, 380, 66), (90, 300, 58), (40, 180, 40))):
        q(d, cam, [(x + dx * s - w * s, y), (x + dx * s + w * s, y),
                   (x + dx * s + w * 0.3 * s, y - h * s), (x + dx * s - w * 0.4 * s, y - h * 0.9 * s)],
          fill=alpha(mixc(col, (255, 255, 255), 0.25), 210))
        ln(d, cam, (x + dx * s, y - h * 0.9 * s), (x + dx * s, y), alpha(WHITE, 90), 4 * s)
    circ(d, cam, x, y - 120 * s, 340 * s, fill=alpha(col, 26), squash=0.7)


def p_idol(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 60 * s, 340 * s, 120 * s, r=10 * s, fill=shade(col, 0.7))
    q(d, cam, [(x - 140 * s, y - 110 * s), (x + 140 * s, y - 110 * s), (x + 110 * s, y - 400 * s),
               (x - 110 * s, y - 400 * s)], fill=col)
    circ(d, cam, x, y - 470 * s, 120 * s, fill=shade(col, 1.1))
    circ(d, cam, x - 44 * s, y - 490 * s, 22 * s, fill=(20, 20, 30))
    circ(d, cam, x + 44 * s, y - 490 * s, 22 * s, fill=(20, 20, 30))
    q(d, cam, [(x - 60 * s, y - 420 * s), (x + 60 * s, y - 420 * s), (x + 40 * s, y - 380 * s), (x - 40 * s, y - 380 * s)],
      fill=(30, 30, 40))
    for k in range(3):
        circ(d, cam, x - 60 * s + k * 60 * s, y - 300 * s, 12 * s, fill=alpha((255, 214, 64), 220))


def p_torch(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y, 40 * s, 150 * s, r=8 * s, fill=shade(col, 0.8))
    fl = 70 * s * (0.8 + 0.35 * math.sin(t * 12 + x))
    q(d, cam, [(x - 30 * s, y - 70 * s), (x + 30 * s, y - 70 * s), (x + math.sin(t * 9) * 12 * s, y - 70 * s - fl)],
      fill=alpha((255, 190, 70), 230))
    q(d, cam, [(x - 16 * s, y - 80 * s), (x + 16 * s, y - 80 * s), (x, y - 80 * s - fl * 0.7)],
      fill=alpha((255, 250, 200), 240))
    circ(d, cam, x, y - 120 * s, 260 * s, fill=alpha((255, 160, 60), 30), squash=0.8)


def p_lollipop(d, cam, t, x, y, s, col, extra=None):
    ln(d, cam, (x, y), (x, y - 420 * s), (240, 236, 250), 22 * s)
    circ(d, cam, x, y - 480 * s, 140 * s, fill=(255, 140, 200), outline=(255, 230, 245), w=6 * s)
    for k in range(3):
        circ(d, cam, x, y - 480 * s, (40 + k * 40) * s, outline=alpha(WHITE, 160), w=6 * s)


def p_portrait(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 400 * s, 260 * s, 340 * s, r=10 * s, fill=(120, 86, 50))
    rrect(d, cam, x, y - 400 * s, 220 * s, 300 * s, r=6 * s, fill=(28, 24, 40))
    circ(d, cam, x, y - 470 * s, 56 * s, fill=(180, 180, 190))
    q(d, cam, [(x - 70 * s, y - 300 * s), (x + 70 * s, y - 300 * s), (x + 50 * s, y - 400 * s),
               (x - 50 * s, y - 400 * s)], fill=(60, 50, 80))
    circ(d, cam, x - 18 * s, y - 484 * s, 8 * s, fill=(20, 20, 30))
    circ(d, cam, x + 18 * s, y - 484 * s, 8 * s, fill=(20, 20, 30))
    if m_t := 1:  # eye glow flicker (ghost house)
        a = 90 + 80 * math.sin(t * 3 + x)
        circ(d, cam, x - 18 * s, y - 484 * s, 14 * s, fill=alpha((255, 90, 90), a))
        circ(d, cam, x + 18 * s, y - 484 * s, 14 * s, fill=alpha((255, 90, 90), a))


def p_train_window(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 380 * s, 460 * s, 300 * s, r=20 * s, fill=(10, 14, 30),
          outline=shade(col, 1.2), width=10 * s)
    for k in range(6):
        ph = (t * 3 + k / 6) % 1.0
        ln(d, cam, (x - 210 * s - 120 * ph * s, y - 380 * s + 20 * s),
           (x - 210 * s - 20 * ph * s, y - 380 * s + 20 * s), alpha((200, 230, 255), 90), 6 * s)
    for k in range(3):
        circ(d, cam, x + 150 * s, y - 420 * s + k * 50 * s, 5 * s, fill=alpha((255, 240, 160), 200))


def p_statue(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 40 * s, 300 * s, 80 * s, r=8 * s, fill=C3_ASH)
    rrect(d, cam, x, y - 80 * s, 240 * s, 60 * s, r=6 * s, fill=shade(C3_ASH, 0.9))
    q(d, cam, [(x - 120 * s, y - 110 * s), (x + 120 * s, y - 110 * s), (x + 90 * s, y - 420 * s),
               (x - 90 * s, y - 420 * s)], fill=col)
    circ(d, cam, x, y - 480 * s, 84 * s, fill=shade(col, 1.08))
    q(d, cam, [(x - 130 * s, y - 430 * s), (x - 60 * s, y - 400 * s), (x - 130 * s, y - 260 * s)], fill=col)
    ln(d, cam, (x - 70 * s, y - 300 * s), (x + 70 * s, y - 300 * s), alpha(shade(col, 0.7), 150), 6 * s)


C3_ASH = (216, 212, 200)


def p_case(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 40 * s, 300 * s, 90 * s, r=8 * s, fill=shade(col, 0.7))
    rrect(d, cam, x, y - 330 * s, 280 * s, 500 * s, r=12 * s, fill=alpha((180, 230, 255), 90),
          outline=(200, 240, 255), width=6 * s)
    circ(d, cam, x, y - 200 * s, 60 * s, fill=(255, 214, 64))
    circ(d, cam, x, y - 200 * s, 34 * s, outline=(255, 250, 210), w=4 * s)
    ln(d, cam, (x - 120 * s, y - 300 * s), (x + 30 * s, y - 130 * s), alpha(WHITE, 90), 8 * s)


def p_tank(d, cam, t, x, y, s, col, extra=None):
    w, h = 260 * s, 520 * s
    rrect(d, cam, x, y - h / 2, w, h, r=60 * s, fill=alpha((140, 255, 190), 120),
          outline=(200, 250, 230), width=8 * s)
    rrect(d, cam, x, y - h * 0.62, w * 0.9, h * 0.4, r=40 * s, fill=alpha((90, 230, 140), 150))
    for k in range(5):
        circ(d, cam, x - 60 * s + k * 32 * s, y - 60 * s - (t * 90 + k * 40) % 240 * s,
             10 * s, fill=alpha((220, 255, 230), 160))
    rrect(d, cam, x, y - h + 10 * s, w * 0.8, 40 * s, r=8 * s, fill=shade(col, 0.9))
    rrect(d, cam, x, y + 6 * s, w * 0.8, 34 * s, r=8 * s, fill=shade(col, 0.9))


def p_channel(d, cam, t, x, y, s, col, extra=None):
    q(d, cam, [(x - 700 * s, y + 40 * s), (x + 700 * s, y + 40 * s), (x + 760 * s, y + 320 * s),
               (x - 760 * s, y + 320 * s)], fill=(20, 40, 60))
    for j in range(4):
        yy = y + 80 * s + j * 60 * s
        for i in range(-4, 5):
            xx = x + i * 200 * s + math.sin(t * 1.8 + j + i) * 30 * s
            ln(d, cam, (xx, yy), (xx + 120 * s, yy), alpha((120, 220, 255), 80), 5 * s)


def p_roulette(d, cam, t, x, y, s, col, extra=None):
    r = 300 * s
    circ(d, cam, x, y, r, fill=(70, 20, 30), outline=(255, 200, 90), w=10 * s)
    for k in range(24):
        a0 = k / 24 * math.tau + t * 0.5
        a1 = (k + 1) / 24 * math.tau + t * 0.5
        q(d, cam, [(x, y), (x + math.cos(a0) * r * 0.92, y + math.sin(a0) * r * 0.92),
                   (x + math.cos(a1) * r * 0.92, y + math.sin(a1) * r * 0.92)],
          fill=(200, 40, 50) if k % 2 else (30, 30, 36))
    circ(d, cam, x, y, 60 * s, fill=(255, 214, 64))
    circ(d, cam, x, y, r * 1.3, outline=alpha((255, 200, 90), 90), w=8 * s)


def p_hangar_door(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 500 * s, 1200 * s, 1000 * s, r=16 * s, fill=shade(col, 0.85))
    for k in range(6):
        rrect(d, cam, x, y - 900 * s + k * 150 * s, 1160 * s, 120 * s, r=8 * s, fill=shade(col, 0.7 + 0.06 * k))
    for k in range(10):
        q(d, cam, [(x - 600 * s + k * 120 * s, y - 40 * s), (x - 540 * s + k * 120 * s, y - 40 * s),
                   (x - 580 * s + k * 120 * s, y - 100 * s), (x - 640 * s + k * 120 * s, y - 100 * s)],
          fill=(255, 200, 40) if k % 2 else (30, 30, 36))


def p_gear(d, cam, t, x, y, s, col, extra=None):
    r = 260 * s
    rot = t * (0.35 if extra != "slow" else 0.12)
    for k in range(14):
        a = k / 14 * math.tau + rot
        q(d, cam, [(x + math.cos(a) * r * 0.9, y + math.sin(a) * r * 0.9),
                   (x + math.cos(a + 0.12) * r * 1.12, y + math.sin(a + 0.12) * r * 1.12),
                   (x + math.cos(a + 0.26) * r * 1.12, y + math.sin(a + 0.26) * r * 1.12),
                   (x + math.cos(a + 0.34) * r * 0.9, y + math.sin(a + 0.34) * r * 0.9)], fill=col)
    circ(d, cam, x, y, r * 0.92, fill=col)
    circ(d, cam, x, y, r * 0.5, fill=shade(col, 0.4))
    for k in range(5):
        a = k / 5 * math.tau + rot
        ln(d, cam, (x + math.cos(a) * r * 0.5, y + math.sin(a) * r * 0.5),
           (x + math.cos(a) * r * 0.88, y + math.sin(a) * r * 0.88), alpha(shade(col, 0.6), 200), 16 * s)


def p_robot_arm(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 60 * s, 220 * s, 120 * s, r=12 * s, fill=shade(col, 0.8))
    a1 = math.sin(t * 1.5 + x) * 20
    ex, ey = x + math.sin(math.radians(a1)) * 320 * s, y - 120 * s - math.cos(math.radians(a1)) * 320 * s
    bar(d, cam, (x, y - 100 * s), (ex, ey), 44 * s, shade(col, 1.1))
    a2 = a1 + math.sin(t * 2 + x) * 30
    ex2 = ex + math.sin(math.radians(a2)) * 240 * s
    ey2 = ey - math.cos(math.radians(a2)) * 240 * s
    bar(d, cam, (ex, ey), (ex2, ey2), 34 * s, shade(col, 0.95))
    circ(d, cam, ex2, ey2, 34 * s, fill=(255, 200, 60))


def p_mine_cart(d, cam, t, x, y, s, col, extra=None):
    q(d, cam, [(x - 180 * s, y), (x + 180 * s, y), (x + 220 * s, y - 220 * s), (x - 220 * s, y - 220 * s)],
      fill=(110, 90, 70))
    for k in range(4):
        ln(d, cam, (x - 170 * s + k * 110 * s, y - 20 * s), (x - 200 * s + k * 110 * s, y - 200 * s),
           alpha((60, 50, 40), 200), 6 * s)
    circ(d, cam, x - 110 * s, y - 10 * s, 46 * s, fill=(40, 40, 48))
    circ(d, cam, x + 110 * s, y - 10 * s, 46 * s, fill=(40, 40, 48))
    for k in range(5):
        circ(d, cam, x - 100 * s + k * 50 * s, y - 230 * s, 34 * s, fill=(240, 190, 80))


def p_ferris(d, cam, t, x, y, s, col, extra=None):
    r = 520 * s
    circ(d, cam, x, y - r, r, outline=shade(col, 1.2), w=12 * s)
    for k in range(12):
        a = k / 12 * math.tau + t * 0.15
        ln(d, cam, (x, y - r), (x + math.cos(a) * r, y - r + math.sin(a) * r), alpha(shade(col, 1.1), 170), 5 * s)
        circ(d, cam, x + math.cos(a) * r, y - r + math.sin(a) * r, 42 * s, fill=(255, 140, 180) if k % 2 else (120, 220, 255))
    q(d, cam, [(x - 60 * s, y), (x - 20 * s, y), (x, y - r), (x - 40 * s, y - r)], fill=shade(col, 0.8))
    q(d, cam, [(x + 60 * s, y), (x + 20 * s, y), (x, y - r), (x + 40 * s, y - r)], fill=shade(col, 0.8))


def p_sail(d, cam, t, x, y, s, col, extra=None):
    ln(d, cam, (x, y), (x, y - 900 * s), (150, 110, 70), 26 * s)
    q(d, cam, [(x + 16 * s, y - 850 * s), (x + 16 * s, y - 260 * s), (x + 440 * s, y - 320 * s)],
      fill=(238, 232, 218))
    q(d, cam, [(x - 16 * s, y - 800 * s), (x - 16 * s, y - 300 * s), (x - 300 * s, y - 340 * s)],
      fill=(214, 208, 196))
    for k in range(4):
        ln(d, cam, (x - 280 * s + k * 200 * s, y - 880 * s), (x - 260 * s + k * 200 * s, y - 940 * s),
           alpha((120, 100, 80), 190), 6 * s)


def p_gurney(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 200 * s, 440 * s, 60 * s, r=12 * s, fill=(220, 224, 230))
    rrect(d, cam, x, y - 250 * s, 380 * s, 60 * s, r=10 * s, fill=(180, 220, 230))
    for dx in (-180, 180):
        ln(d, cam, (x + dx * s, y - 180 * s), (x + dx * s, y - 10 * s), (150, 156, 166), 12 * s)
        circ(d, cam, x + dx * s, y - 6 * s, 26 * s, fill=(60, 62, 70))


def p_blast_door(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 420 * s, 760 * s, 840 * s, r=28 * s, fill=shade(col, 0.8))
    rrect(d, cam, x, y - 420 * s, 680 * s, 760 * s, r=22 * s, fill=shade(col, 0.65))
    circ(d, cam, x, y - 420 * s, 150 * s, fill=shade(col, 1.1), outline=(255, 200, 60), w=8 * s)
    for k in range(6):
        a = k / 6 * math.tau + (0.2 if extra == "open" else t * 0.1)
        ln(d, cam, (x, y - 420 * s), (x + math.cos(a) * 130 * s, y - 420 * s + math.sin(a) * 130 * s),
           (255, 200, 60), 10 * s)
    for k in range(8):
        q(d, cam, [(x - 340 * s + k * 96 * s, y - 60 * s), (x - 292 * s + k * 96 * s, y - 60 * s),
                   (x - 316 * s + k * 96 * s, y - 130 * s), (x - 364 * s + k * 96 * s, y - 130 * s)],
          fill=(255, 200, 40) if k % 2 else (40, 40, 46))


def p_coil(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 30 * s, 200 * s, 60 * s, r=8 * s, fill=shade(col, 0.7))
    for k in range(6):
        rrect(d, cam, x, y - 80 * s - k * 70 * s, 160 * s - k * 10 * s, 34 * s, r=16 * s,
              fill=alpha((200, 220, 255), 210), outline=(120, 180, 255), width=3 * s)
    circ(d, cam, x, y - 500 * s, 60 * s, fill=alpha((180, 220, 255), 200))
    if (t * 3) % 1.0 < 0.4:
        pts = [(x - 60 * s, y - 500 * s)]
        for k in range(1, 6):
            pts.append((x + math.sin(k * 3 + t * 40) * 70 * s, y - 500 * s - k * 90 * s))
        for a, b in zip(pts, pts[1:]):
            ln(d, cam, a, b, alpha((200, 235, 255), 230), 7 * s)


def p_dome(d, cam, t, x, y, s, col, extra=None):
    r = 460 * s
    q(d, cam, [(x - r, y), (x + r, y), (x + r * 0.9, y - r * 0.5), (x, y - r), (x - r * 0.9, y - r * 0.5)],
      fill=alpha((190, 210, 230), 110), outline=(230, 245, 255), width=8 * s)
    for k in range(6):
        ln(d, cam, (x - r + k * r * 0.4, y), (x - r * 0.4 + k * r * 0.3, y - r * 0.9), alpha((220, 240, 255), 60), 4 * s)
    rrect(d, cam, x, y - 60 * s, r * 1.2, 90 * s, r=10 * s, fill=shade(col, 0.8))
    circ(d, cam, x + r * 0.5, y - r * 0.4, 24 * s, fill=alpha((120, 255, 180), 220))


def p_sign(d, cam, t, x, y, s, col, extra=None):
    txt = extra or "AREA 7"
    rrect(d, cam, x, y, 400 * s, 120 * s, r=12 * s, fill=(10, 14, 28), outline=alpha(col, 210), width=5 * s)
    from engine.common import font as _font
    px, py = cam.pt(x, y)
    size = max(10, int(cam.sc(58 * s)))
    f = _font("BlackHanSans.ttf", size)
    while size > 10 and d.textlength(txt, font=f) > cam.sc(360 * s):
        size -= 4
        f = _font("BlackHanSans.ttf", size)
    d.text((px, py), txt, font=f, fill=col + (235,), anchor="mm")
    for k in (-1, 1):
        ln(d, cam, (x + k * 150 * s, y - 60 * s), (x + k * 150 * s, y - 200 * s), alpha(col, 90), 6 * s)
    for k in range(2):
        ln(d, cam, (x - 40 * s + k * 80 * s, y - 120 * s), (x - 40 * s + k * 80 * s, y - 20 * s),
           alpha(col, 120), 8 * s)


def p_laser(d, cam, t, x, y, s, col, extra=None):
    n = 3
    for k in range(n):
        yy = y - 260 * s - k * 180 * s
        pulse = 0.55 + 0.45 * math.sin(t * 9 + k)
        ln(d, cam, (x - 700 * s, yy), (x + 700 * s, yy), alpha(col, 150 + 90 * pulse), 8 * s)
        ln(d, cam, (x - 700 * s, yy), (x + 700 * s, yy), alpha(WHITE, 120 * pulse), 3 * s)
    for sx in (-1, 1):
        rrect(d, cam, x + sx * 700 * s, y - 460 * s, 60 * s, 500 * s, r=10 * s, fill=shade(col, 0.6))


def p_crate(d, cam, t, x, y, s, col, extra=None):
    for i, (dx, dy, ss) in enumerate(((0, 0, 1.0), (150, 0, 0.8), (60, 140, 0.7))):
        rrect(d, cam, x + dx * s, y - dy * s - 90 * s * ss, 170 * ss * s, 170 * ss * s, r=8 * ss * s,
              fill=shade(col, 0.9 + 0.1 * i), outline=shade(col, 0.55), width=4 * ss * s)
        ln(d, cam, (x + dx * s - 70 * ss * s, y - dy * s - 160 * ss * s),
           (x + dx * s + 70 * ss * s, y - dy * s - 20 * ss * s), alpha(shade(col, 0.6), 200), 5 * ss * s)


def p_palm(d, cam, t, x, y, s, col, extra=None):
    ln(d, cam, (x, y), (x + 30 * s, y - 620 * s), (120, 90, 60), 34 * s)
    for k in range(6):
        a = -160 + k * 34
        ex = x + 30 * s + math.cos(math.radians(a)) * 300 * s
        ey = y - 620 * s + math.sin(math.radians(a)) * 200 * s
        q(d, cam, [(x + 30 * s, y - 640 * s), (ex, ey), (ex + 40 * s, ey + 60 * s), (x + 30 * s, y - 580 * s)],
          fill=(50, 130, 80))
    for k in range(3):
        circ(d, cam, x + 20 * s + k * 24 * s, y - 570 * s, 18 * s, fill=(120, 80, 50))


def p_vine(d, cam, t, x, y, s, col, extra=None):
    for k in range(3):
        h = 300 * s + k * 90 * s
        ln(d, cam, (x + k * 40 * s, y - 1200 * s), (x + k * 40 * s + math.sin(t + k) * 20 * s, y - 1200 * s + h),
           (40, 110, 60), 8 * s)
        for j in range(5):
            yy = y - 1200 * s + h * (j / 5)
            circ(d, cam, x + k * 40 * s + math.sin(t + j) * 14 * s, yy, 16 * s, fill=(60, 150, 80), squash=0.6)


def p_beacon(d, cam, t, x, y, s, col, extra=None):
    rrect(d, cam, x, y - 60 * s, 26 * s, 120 * s, r=6 * s, fill=shade(col, 0.7))
    circ(d, cam, x, y - 130 * s, 40 * s, fill=alpha(col, 240))
    a0 = (t * 120) % 360
    q(d, cam, [(x, y - 130 * s),
               (x + math.cos(math.radians(a0 - 14)) * 800 * s, y - 130 * s + math.sin(math.radians(a0 - 14)) * 800 * s),
               (x + math.cos(math.radians(a0 + 14)) * 800 * s, y - 130 * s + math.sin(math.radians(a0 + 14)) * 800 * s)],
      fill=alpha(col, 36))


def p_barrier(d, cam, t, x, y, s, col, extra=None):
    for dx in (-160, 160):
        rrect(d, cam, x + dx * s, y - 60 * s, 26 * s, 120 * s, r=4 * s, fill=(90, 92, 100))
    rrect(d, cam, x, y - 110 * s, 380 * s, 46 * s, r=6 * s, fill=(240, 240, 244))
    for k in range(5):
        q(d, cam, [(x - 180 * s + k * 76 * s, y - 90 * s), (x - 140 * s + k * 76 * s, y - 90 * s),
                   (x - 180 * s + k * 76 * s, y - 130 * s), (x - 220 * s + k * 76 * s, y - 130 * s)],
          fill=(240, 120, 30))



def p_rock(d, cam, t, x, y, s, col, extra=None):
    """boulder cluster (volcano / moon)."""
    for i, (dx, dy, k) in enumerate(((0, 0, 1.0), (-150, 20, 0.66), (150, 30, 0.55))):
        r = 150 * k * s
        q(d, cam, [(x + dx * s - r, y - dy * s), (x + dx * s - r * 0.5, y - dy * s - r * 1.1),
                   (x + dx * s + r * 0.6, y - dy * s - r * 0.95), (x + dx * s + r, y - dy * s)],
          fill=shade(col, 0.8 + 0.15 * i), outline=shade(col, 0.45), width=4 * s)
        q(d, cam, [(x + dx * s - r * 0.5, y - dy * s - r * 1.1),
                   (x + dx * s - r * 0.1, y - dy * s - r * 1.3),
                   (x + dx * s + r * 0.4, y - dy * s - r * 1.0)],
          fill=shade(col, 1.25))


def p_shelf(d, cam, t, x, y, s, col, extra=None):
    """store shelf: 4 tiers of boxed goods (mall / mart)."""
    for side in (-1, 1):
        ln(d, cam, (x + side * 300 * s, y - 780 * s), (x + side * 300 * s, y),
           shade(col, 0.55), 18 * s)
    for tier in range(4):
        yy = y - 150 * s - tier * 200 * s
        rrect(d, cam, x, yy, 690 * s, 26 * s, r=6 * s, fill=shade(col, 0.7))
        for i in range(6):
            gx = x - 270 * s + i * 108 * s
            h = 90 * s + rnd(401, i, tier) * 46 * s
            c = mixc(shade(col, 1.15), shade(col, 0.6), rnd(401, i, tier + 1))
            rrect(d, cam, gx, yy - h / 2 - 12 * s, 78 * s, h, r=6 * s, fill=c)
            ln(d, cam, (gx - 26 * s, yy - h * 0.7), (gx + 26 * s, yy - h * 0.7),
               alpha(WHITE, 110), 4 * s)
    rrect(d, cam, x, y - 60 * s, 700 * s, 60 * s, r=6 * s, fill=shade(col, 0.5))


def p_cart(d, cam, t, x, y, s, col, extra=None):
    """shopping cart with a wobbling wheel and a full load."""
    rrect(d, cam, x, y - 300 * s, 430 * s, 300 * s, r=18 * s, fill=alpha((220, 230, 240), 120),
          outline=shade(col, 1.1), width=6 * s)
    for i in range(4):
        ln(d, cam, (x - 180 * s + i * 120 * s, y - 430 * s), (x - 180 * s + i * 120 * s, y - 180 * s),
           alpha((230, 240, 250), 120), 5 * s)
    for i in range(3):
        bx = x - 130 * s + i * 130 * s
        rrect(d, cam, bx, y - 470 * s, 100 * s, 110 * s, r=8 * s,
              fill=shade(col, 0.9 + 0.1 * i))
    ln(d, cam, (x + 200 * s, y - 430 * s), (x + 300 * s, y - 560 * s), shade(col, 0.6), 14 * s)
    for wxx in (-150, 150):
        circ(d, cam, x + wxx * s, y - 30 * s, 42 * s, fill=(30, 32, 40), outline=shade(col, 1.1), w=5 * s)
        circ(d, cam, x + wxx * s, y - 30 * s, 14 * s, fill=(200, 210, 220))


def p_vending(d, cam, t, x, y, s, col, extra=None):
    """vending machine with a glowing front panel."""
    rrect(d, cam, x, y - 420 * s, 330 * s, 840 * s, r=16 * s, fill=shade(col, 0.55))
    rrect(d, cam, x - 90 * s, y - 560 * s, 110 * s, 620 * s, r=10 * s,
          fill=alpha((190, 240, 255), 160), outline=alpha(WHITE, 160), width=4 * s)
    for row in range(4):
        for i in range(3):
            c = mixc((255, 120, 90), (120, 220, 255), rnd(402, i, row))
            rrect(d, cam, x - 100 * s + i * 32 * s, y - 540 * s + row * 140 * s, 26 * s, 60 * s,
                  r=6 * s, fill=c)
    rrect(d, cam, x + 90 * s, y - 420 * s, 90 * s, 220 * s, r=8 * s, fill=(20, 24, 34))
    circ(d, cam, x + 90 * s, y - 150 * s, 16 * s, fill=alpha((255, 220, 90), 220))
    ln(d, cam, (x - 150 * s, y - 20 * s), (x + 150 * s, y - 20 * s), shade(col, 0.4), 6 * s)


def p_sale(d, cam, t, x, y, s, col, extra=None):
    """hanging SALE / price tag banner."""
    txt = extra or "SALE"
    swing = math.sin(t * 1.7) * 3
    q(d, cam, [(x - 230 * s, y - 640 * s), (x + 230 * s, y - 660 * s),
               (x + 210 * s, y - 470 * s + swing * s), (x - 250 * s, y - 450 * s + swing * s)],
      fill=alpha(shade(col, 0.9), 235))
    ln(d, cam, (x - 230 * s, y - 700 * s), (x - 230 * s, y - 640 * s), alpha(WHITE, 120), 5 * s)
    ln(d, cam, (x + 230 * s, y - 720 * s), (x + 230 * s, y - 660 * s), alpha(WHITE, 120), 5 * s)
    from engine.common import font as _font
    px, py = cam.pt(x, y - 555 * s)
    size = max(12, int(cam.sc(96 * s)))
    f = _font("BlackHanSans.ttf", size)
    while size > 12 and d.textlength(txt, font=f) > cam.sc(400 * s):
        size -= 4
        f = _font("BlackHanSans.ttf", size)
    d.text((px, py), txt, font=f, fill=(30, 12, 26, 245), anchor="mm")


def p_locker(d, cam, t, x, y, s, col, extra=None):
    """row of school lockers."""
    rrect(d, cam, x, y - 560 * s, 720 * s, 1120 * s, r=10 * s, fill=shade(col, 0.6))
    for i in range(4):
        lx = x - 270 * s + i * 180 * s
        rrect(d, cam, lx, y - 560 * s, 160 * s, 1120 * s, r=6 * s,
              fill=shade(col, 0.85 + 0.05 * (i % 2)), outline=shade(col, 0.45), width=4 * s)
        for k in range(6):
            ln(d, cam, (lx - 60 * s, y - 1050 * s + k * 24 * s), (lx + 60 * s, y - 1050 * s + k * 24 * s),
               alpha(shade(col, 0.5), 150), 3 * s)
        circ(d, cam, lx + 55 * s, y - 560 * s, 9 * s, fill=alpha((240, 240, 250), 220))


def p_desk(d, cam, t, x, y, s, col, extra=None):
    """school desk + chair."""
    rrect(d, cam, x, y - 260 * s, 340 * s, 40 * s, r=8 * s, fill=shade(col, 0.9))
    for dx in (-140, 140):
        ln(d, cam, (x + dx * s, y - 240 * s), (x + dx * s, y), shade(col, 0.45), 12 * s)
    rrect(d, cam, x + 30 * s, y - 200 * s, 260 * s, 30 * s, r=6 * s, fill=shade(col, 0.7))
    rrect(d, cam, x + 120 * s, y - 150 * s, 40 * s, 150 * s, r=6 * s, fill=shade(col, 0.5))
    rrect(d, cam, x - 60 * s, y - 320 * s, 120 * s, 12 * s, r=4 * s, fill=alpha((255, 255, 255), 200))


def p_board(d, cam, t, x, y, s, col, extra=None):
    """blackboard with chalk scribbles."""
    rrect(d, cam, x, y - 420 * s, 900 * s, 520 * s, r=12 * s, fill=(24, 40, 36))
    rrect(d, cam, x, y - 420 * s, 940 * s, 560 * s, r=16 * s, outline=shade(col, 0.7), width=12 * s)
    for i in range(4):
        w_ = 380 * s + rnd(403, i) * 240 * s
        ln(d, cam, (x - 380 * s, y - 600 * s + i * 90 * s), (x - 380 * s + w_, y - 600 * s + i * 90 * s),
           alpha((235, 250, 240), 170), 5 * s)


PROPS = dict(vault_door=p_vault_door, gold=p_gold, porthole=p_porthole, console=p_console,
             pipe=p_pipe, rocket=p_rocket, lava_fall=p_lava_fall, crystal=p_crystal,
             idol=p_idol, torch=p_torch, lollipop=p_lollipop, portrait=p_portrait,
             train_window=p_train_window, statue=p_statue, case=p_case, tank=p_tank,
             channel=p_channel, roulette=p_roulette, hangar_door=p_hangar_door, gear=p_gear,
             robot_arm=p_robot_arm, mine_cart=p_mine_cart, ferris=p_ferris, sail=p_sail,
             gurney=p_gurney, blast_door=p_blast_door, coil=p_coil, dome=p_dome,
             sign=p_sign, laser=p_laser, crate=p_crate, palm=p_palm, vine=p_vine,
             beacon=p_beacon, barrier=p_barrier, rock=p_rock,
             shelf=p_shelf, cart=p_cart, vending=p_vending, sale=p_sale,
             locker=p_locker, desk=p_desk, board=p_board)


def draw_prop(d, cam, kind, x, y, s, col, extra=None, t=0.0):
    fn = PROPS.get(kind)
    if fn:
        fn(d, cam, t, x, y, s, c3(col), extra)


# ========================================================================= AMBIENT
def ambient(d, cam, amb, t):
    if not amb:
        return
    kind, col, n = amb[0], c3(amb[1]), int(amb[2])
    if kind == "dust":
        for i in range(n):
            x = rnd_range(301, i, -1600, 1600) + math.sin(t * 0.6 + i) * 30
            y = rnd_range(301, i, -1200, 300, 1) + math.cos(t * 0.5 + i) * 24
            circ(d, cam, x, y, 3 + 4 * rnd(301, i, 2), fill=alpha(col, 70 + 60 * rnd(301, i, 3)))
    elif kind == "bubble":
        for i in range(n):
            ph = (t * 0.35 + rnd(301, i, 1)) % 1.0
            x = rnd_range(301, i, -1600, 1600, 2) + math.sin(t * 2 + i) * 20
            y = 300 - ph * 1500
            circ(d, cam, x, y, 6 + 14 * rnd(301, i, 3), outline=alpha(col, 130), w=3)
    elif kind == "snow":
        for i in range(n):
            ph = (t * 0.22 + rnd(301, i, 1)) % 1.0
            x = rnd_range(301, i, -1600, 1600, 2) + math.sin(t + i) * 50
            y = -1200 + ph * 1500
            circ(d, cam, x, y, 3 + 4 * rnd(301, i, 3), fill=alpha(col, 160))
    elif kind == "ember":
        for i in range(n):
            ph = (t * 0.5 + rnd(301, i, 1)) % 1.0
            x = rnd_range(301, i, -1600, 1600, 2) + math.sin(t * 2 + i) * 60
            y = 300 - ph * 1500
            circ(d, cam, x, y, 3 + 5 * rnd(301, i, 3), fill=alpha(col, 190 * (1 - ph)))
    elif kind == "data":
        for i in range(n):
            x = rnd_range(301, i, -1500, 1500)
            ph = (t * 0.9 + rnd(301, i, 1)) % 1.0
            y = -1300 + ph * 1600
            ln(d, cam, (x, y), (x, y + 70), alpha(col, 180 * (1 - ph * 0.6)), 4)
    elif kind == "rain":
        for i in range(n):
            ph = (t * 1.6 + rnd(301, i, 1)) % 1.0
            x = rnd_range(301, i, -1600, 1600, 2)
            y = -1300 + ph * 1700
            ln(d, cam, (x, y), (x - 20, y + 90), alpha(col, 140), 4)
    elif kind == "spore":
        for i in range(n):
            ph = (t * 0.3 + rnd(301, i, 1)) % 1.0
            x = rnd_range(301, i, -1600, 1600, 2) + math.sin(t + i * 2) * 40
            y = 300 - ph * 1500
            circ(d, cam, x, y, 5 + 6 * rnd(301, i, 3), fill=alpha(col, 120))


# =========================================================================== STAGE
def draw_stage(d, cam, t, th, setname="A", hazard=0.0):
    """draw the full environment (no characters) for a theme.

    setname "A" is the room the episode starts in, "B" the escape route / vista.
    """
    if setname == "B":
        sk = th.get("sky")
        if sk:
            SKIES.get(sk.get("style", "night"), sky_night)(d, cam, sk, t)
        far = th.get("far")
        if far:
            FARS.get(far.get("style", "skyline"), far_skyline)(d, cam, far, t)
        fl = th.get("floorB") or th.get("floor")
        FLOORS.get(fl.get("style", "plates"), floor_plates)(d, cam, fl, t)
        for pr in th.get("propsB", []):
            draw_prop(d, cam, pr[0], pr[1], pr[2], pr[3] if len(pr) > 3 else 1.0,
                      th.get("accent", (90, 240, 255)), pr[4] if len(pr) > 4 else None, t)
    else:
        wl = th.get("wall", {"style": "panel", "c1": (30, 34, 62)})
        WALLS.get(wl.get("style", "panel"), wall_panel)(d, cam, wl, t)
        fl = th.get("floor", {"style": "plates", "c1": (24, 28, 50)})
        FLOORS.get(fl.get("style", "plates"), floor_plates)(d, cam, fl, t)
        for pr in th.get("propsA", []):
            draw_prop(d, cam, pr[0], pr[1], pr[2], pr[3] if len(pr) > 3 else 1.0,
                      th.get("accent", (90, 240, 255)), pr[4] if len(pr) > 4 else None, t)
    amb = th.get("ambient")
    ambient(d, cam, amb, t)
    if hazard > 0:
        acc = c3(th.get("accent2", (255, 60, 80)))
        q(d, cam, [(-2400, -1200), (2400, -1200), (2400, 1200), (-2400, 1200)], fill=alpha(acc, 26 * hazard))
        for k in range(6):
            ph = (t * 0.8 + k / 6) % 1.0
            x = -2400 + ph * 4800
            ln(d, cam, (x, -1200), (x + 220, 1200), alpha(acc, 40 * hazard), 26)
