"""gen_scenes.py - the 25-cut (2.0s each) story board of one episode.

Five acts of five cuts, the rhythm of the approved roblox_code_50s_en.mp4:
    act 1 0-10s  where we are, the tool, the door opens, we run, they chase
    act 2 10-20s the guard's item, the throw, the blast, out through the smoke
    act 3 20-30s the escape vehicle, the key problem, the fuel gag, launch
    act 4 30-40s the hazard run, dodge, stunt, crash, the portal
    act 5 40-50s jump, warp, land back at the start, "?!" close, end pose

Everything a theme changes (set, palette, props, vehicle, hazard colour) comes from
themes_30.json; everything the story changes (words, PPL items) comes from
episodes_30.json. The board itself is data-free.
"""
import math
from engine.common import (Cam, rrect, ellipse, poly, line, clamp, lerp, smooth,
                           ease_out, ease_in, ease_out_back, rnd, rnd_range,
                           W, H, SS, CYAN, MAGENTA, YELLOW, WHITE, RED, LIME)
import engine.bg as bg
import engine.fx as fx
import engine.chars as ch
import worlds

HEAD_Y = -352.0
PUNCH = 1.0
_haz_c = (255, 70, 90)


def P(**kw):
    d = dict(expr="focus", mouth=0.0, arm_f=14, arm_b=-14, leg_f=8, leg_b=-8)
    d.update(kw)
    return d


def frame_cam(cx, zoom, frac=0.34, head_y=HEAD_Y, y=0.0):
    zoom = zoom * PUNCH
    cy = (y + head_y) - (frac * H - H / 2) / zoom
    return Cam(cx, cy, zoom)


def frame_feet(cx, zoom, feet=0.75):
    zoom = zoom * PUNCH
    cy = -(feet * H - H / 2) / zoom
    return Cam(cx, cy, zoom)


def wt(ctx, txt, x, y, size, color=(255, 255, 255), alpha=1.0, angle=0.0, scale=1.0):
    from engine.common import wtext
    wtext(ctx.img, ctx.cam, txt, x, y, size, fill=color,
          stroke=max(2, int(size * 0.13)), stroke_fill=(8, 6, 18),
          alpha=alpha, angle=angle, scale=scale)


def gsh(d, cam, x, y, w=110, a=70):
    ellipse(d, cam, x, y, w, w * 0.2, fill=(0, 0, 0, a))


def speed_streaks(d, cam, t, cx, cy, n=14, alpha=90, length=700, spread=560):
    for i in range(n):
        y = cy + rnd_range(21, i, -spread, spread)
        ph = (t * 4 + rnd(21, i, 1)) % 1.0
        x0 = cx - length * ph
        a = int(alpha * math.sin(ph * math.pi) * (0.4 + 0.6 * rnd(21, i, 2)))
        line(d, cam, (x0, y), (x0 + length * 0.8, y), (210, 235, 255, a), 4)


def floor_pool(d, cam, x, y, w, color=CYAN, a=40):
    for i in range(3):
        ellipse(d, cam, x, y, w * (1 - i * 0.22), w * 0.42 * (1 - i * 0.22), fill=color + (a // 3,))


def stage(ctx, setname="A", hazard=0.0):
    worlds.draw_stage(ctx.d, ctx.cam, ctx.t, ctx.theme, setname, hazard)


def overlay(ctx, key, y=-700, size=58, color=(255, 255, 255), angle=-6, alpha=1.0):
    ov = ctx.ep.get("overlays", {}).get(key)
    if not ov:
        return
    wt(ctx, ov[0] if ctx.lang == "en" else ov[1], 0, y, size, color, alpha, angle)


# ------------------------------------------------------------------- vehicle
def vehicle(d, cam, kind, x, y, s=1.0, tilt=0.0, boost=0.0, t=0.0, crew=False):
    if kind == "car":
        bg.hover_car(d, cam, x, y, s=s, tilt=tilt, boost=boost, t=t, crew=crew)
    elif kind == "rocket":
        worlds.draw_prop(d, cam, "rocket", x, y, s * 0.9, (230, 236, 248), None, t)
        if boost > 0.2:
            fl = (120 + 60 * math.sin(t * 20)) * s * boost
            poly(d, cam, [(x - 40 * s, y + 4), (x + 40 * s, y + 4), (x, y + fl)],
                 fill=(255, 190, 90, 230))
    elif kind == "boat":
        poly(d, cam, [(x - 300 * s, y), (x + 300 * s, y), (x + 210 * s, y + 150 * s), (x - 210 * s, y + 150 * s)],
             fill=(92, 70, 52), outline=(150, 120, 80), width=4)
        rrect(d, cam, x, y - 60 * s, 300 * s, 90 * s, r=12 * s, fill=(60, 46, 36))
        for i in range(4):
            rrect(d, cam, x - 120 * s + i * 80 * s, y - 4 * s, 50 * s, 60 * s, r=8 * s, fill=(180, 220, 240, 160))
        if boost > 0.2:
            for i in range(5):
                k = (t * 2 + i / 5) % 1.0
                ellipse(d, cam, x - 300 * s - 120 * k * s, y + 60 * s, 30 * (1 - k) * s + 8, 22 * (1 - k) * s + 6,
                        fill=(190, 240, 255, int(150 * (1 - k))))
    elif kind == "cart":
        worlds.draw_prop(d, cam, "mine_cart", x, y, s * 0.9, (120, 96, 70), None, t)
        if boost > 0.2:
            for i in range(4):
                k = (t * 3 + i / 4) % 1.0
                ellipse(d, cam, x - 200 * s - 150 * k * s, y - 40 * s, 26 * (1 - k) * s + 6, 26 * (1 - k) * s + 6,
                        fill=(200, 220, 255, int(120 * (1 - k))))


# ------------------------------------------------------------------- hazards
def hazard_beams(d, cam, t, th, y0=-360, n=3, spread=170, alpha=200):
    col = tuple(th.get("accent2", (255, 70, 90)))
    for k in range(n):
        yy = y0 - k * spread
        pulse = 0.55 + 0.45 * math.sin(t * 9 + k)
        line(d, cam, (-900, yy), (900, yy), col + (int(alpha * pulse),), 8)
        line(d, cam, (-900, yy), (900, yy), (255, 255, 255, int(120 * pulse)), 3)
    for sx in (-1, 1):
        rrect(d, cam, sx * 900, y0 - spread * (n - 1) / 2, 44, spread * n + 60, r=10,
              fill=tuple(int(c * 0.6) for c in col))


# ============================================================================ CUTS
def c00(ctx, tl):
    """wide: where are we"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_feet(30, 1.34 + 0.05 * tl, feet=0.78)
    stage(ctx, "A")
    floor_pool(d, ctx.cam, 120, 0, 440, tuple(ctx.theme.get("accent", CYAN)), 46)
    ch.draw_char(d, ctx.cam, "jail", -230, 0, s=1.0, facing=-1,
                 pose=P(expr="scared", mouth=0.5, arm_f=32, arm_b=44, elbow_f=-24))
    ch.draw_char(d, ctx.cam, "jara", 0, 0, s=1.0, facing=-1,
                 pose=P(expr="angry", mouth=0.3, arm_f=-52, elbow_f=-58, arm_b=56, elbow_b=-34, leg_f=12))
    ch.draw_char(d, ctx.cam, "cob", 210, 0, s=1.0, facing=1,
                 pose=P(expr="focus", arm_f=44, elbow_f=-60, arm_b=10, hold="controller", look=(0.5, 0.1)))
    poly(d, ctx.cam, [(-700, 200), (700, 200), (1100, 900), (-1100, 900)],
         fill=tuple(ctx.theme.get("accent2", (255, 60, 90))) + (int(14 + 8 * math.sin(t * 8)),))


def c01(ctx, tl):
    """close: the tool"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_cam(300 + 26 * tl, 1.95, frac=0.28)
    stage(ctx, "A")
    for i in range(3):
        wt(ctx, "0x" + "".join("0123456789ABCDEF"[int(rnd(4, i * 3 + q) * 16)] for q in range(4)),
           480, -400 - i * 54, 30, (90, 250, 220), 0.6 - i * 0.12)
    ch.draw_char(d, ctx.cam, "jara", 20, 0, s=1.0, facing=1,
                 pose=P(expr="angry", mouth=0.2, arm_f=-24, arm_b=24, leg_f=10))
    ch.draw_char(d, ctx.cam, "cob", 300, 0, s=1.0, facing=1,
                 pose=P(expr="focus", mouth=0.15, arm_f=58 + math.sin(tl * 27) * 6, elbow_f=-74,
                        arm_b=40, elbow_b=-52, hold="controller", look=(0.7, 0.2), leg_f=10))
    for i in range(2):
        k = (tl * 2.4 + i / 2) % 1.0
        ellipse(d, ctx.cam, 360, -300, 40 + 120 * k, 40 + 120 * k,
                outline=(90, 240, 255, int(90 * (1 - k))), width=4)


def c02(ctx, tl):
    """the door opens (success)"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_cam(320, 2.55 - 0.1 * tl, frac=0.22)
    stage(ctx, "A")
    granted = tl > 0.85
    wt(ctx, "ACCESS GRANTED" if granted else "ACCESS DENIED", 330, -680, 60,
       (120, 255, 180) if granted else (255, 90, 110))
    ch.draw_char(d, ctx.cam, "cob", 300, 0, s=1.0, facing=1,
                 pose=P(expr="grin" if granted else "focus", mouth=0.45 if granted else 0.15,
                        arm_f=62 + math.sin(tl * 30) * 4, elbow_f=-62, arm_b=50, elbow_b=-58,
                        hold="controller", look=(0.7, 0.3)))
    for i in range(3):
        k = (tl * 2.8 + i * 0.33) % 1.0
        ellipse(d, ctx.cam, 430, -170, 40 + 130 * k, 40 + 130 * k,
                outline=((120, 255, 180) if granted else (255, 90, 110)) + (int(110 * (1 - k)),), width=4)
    if granted:
        fx.spark_burst(d, ctx.cam, tl - 0.85, 430, -170, s=0.95, n=12, seed=6, color=(150, 255, 200))
        overlay(ctx, 4, y=-760, size=64, color=(150, 255, 200), alpha=clamp((tl - 0.85) / 0.2))
    if tl < 0.16:
        ctx.flash = 0.18 * (1 - tl / 0.16)


def c03(ctx, tl):
    """run out"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_feet(-150 - 220 * ease_in(clamp(tl / 1.8)), 1.7, feet=0.75)
    stage(ctx, "A")
    off = -480 * ease_in(clamp(tl / 1.5))
    for who, dx, ph in (("jail", -170, 0.2), ("jara", 20, 0.6), ("cob", 280, 0.0)):
        x = dx + off
        gsh(d, ctx.cam, x, 0, 90, 50)
        ch.draw_char(d, ctx.cam, who, x, 0, s=1.0, facing=-1,
                     pose=P(run=1.0, phase=tl * 34 + dx * 0.01, expr="shock", mouth=0.45,
                            arm_f=-52, arm_b=48, lean=-6))
        fx.dust(d, ctx.cam, clamp(tl), x + 50, 0, s=0.9, seed=abs(dx // 10) + 1)
    speed_streaks(d, ctx.cam, t, -150, -300, n=14, alpha=90)


def c04(ctx, tl):
    """they chase"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_feet(-300 - 200 * tl, 1.6, feet=0.75)
    stage(ctx, "A", hazard=0.35)
    for who, dx, ph in (("cob", 20, 0.0), ("jara", -150, 0.5), ("jail", -320, 0.2)):
        x = dx - 460 * ease_in(clamp(tl / 1.25))
        gsh(d, ctx.cam, x, 0, 90, 50)
        ch.draw_char(d, ctx.cam, who, x, 0, s=1.0, facing=-1,
                     pose=P(run=1.0, phase=tl * 36 + ph * 3, expr="shock", mouth=0.4,
                            arm_f=-56, arm_b=50, lean=-8))
        fx.dust(d, ctx.cam, clamp(tl / 1.4), x + 50, 0, s=0.8, seed=int(ph * 10) + 1)
    dz = clamp((tl - 0.1) / 0.9)
    if dz > 0.02:
        dx_ = -240 + 40 * dz
        dy_ = -880 + 520 * ease_out(dz)
        bg.drone(d, ctx.cam, dx_, dy_, s=1.2, t=t, seed=2)
        bg.searchlight(d, ctx.cam, dx_, dy_ + 26, 122, spread=44, alpha=34)
        fx.spark_burst(d, ctx.cam, t, dx_, dy_ + 40, s=0.6, n=5, seed=3, color=(255, 80, 90))
    speed_streaks(d, ctx.cam, t, 0, -300, n=16, alpha=85)
    if tl > 1.8:
        ctx.flash = 0.2 * clamp((tl - 1.8) / 0.2)


def c05(ctx, tl):
    """the guard and the item"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_feet(40, 1.85, feet=0.75)
    stage(ctx, "A")
    ch.draw_char(d, ctx.cam, "cob", -300, 0, s=1.0, facing=1,
                 pose=P(expr="shock", mouth=0.4, arm_f=40, arm_b=-30, leg_f=20, knee_f=-30,
                        leg_b=-14, knee_b=-20, bob=-30))
    ch.draw_char(d, ctx.cam, "jara", -130, 0, s=1.0, facing=1,
                 pose=P(expr="focus", mouth=0.1, arm_f=-20, arm_b=30, leg_f=18, knee_f=-26,
                        leg_b=-14, knee_b=-18, bob=-24))
    gx = 260 - 30 * tl
    ch.draw_char(d, ctx.cam, "jail", gx, 0, s=1.15, facing=-1,
                 pose=P(run=0.5, phase=tl * 10, expr="angry", mouth=0.1, arm_f=44, arm_b=-18,
                        hold="box", bob=abs(math.sin(tl * 8)) * 6))
    for i in range(3):
        k = (t * 2 + i / 3) % 1.0
        ellipse(d, ctx.cam, gx - 60 + i * 60, -340 - 30 * k, 10 + 16 * k, 10 + 16 * k,
                outline=(255, 240, 140, int(200 * (1 - k))), width=3)
    wt(ctx, ctx.ppl[1]["en"].upper() if ctx.lang == "en" else ctx.ppl[1]["kr"],
       -40, -560, 30, (255, 214, 100), 0.85)


def c06(ctx, tl):
    """close on the item"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_cam(250, 2.0, frac=0.30)
    stage(ctx, "A")
    ch.draw_char(d, ctx.cam, "jail", 330, 0, s=1.3, facing=-1,
                 pose=P(expr="angry", mouth=0.2, arm_f=50, arm_b=-24, hold="box", leg_f=6))
    ch.draw_char(d, ctx.cam, "jara", -60, 0, s=1.05, facing=1,
                 pose=P(expr="focus", mouth=0.2, arm_f=72, elbow_f=-30, arm_b=-20, leg_f=16,
                        knee_f=-20, leg_b=-10, lean=6))
    fx.spark_burst(d, ctx.cam, t, 200, -290, s=0.5, n=6, seed=8,
                   color=(255, 240, 160), life=0.3)
    wt(ctx, ctx.ppl[1]["en"].upper() if ctx.lang == "en" else ctx.ppl[1]["kr"],
       -30, -560, 30, (255, 255, 255), 0.85)


def c07(ctx, tl):
    """throw"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_cam(20, 1.6, frac=0.30)
    stage(ctx, "A")
    ch.draw_char(d, ctx.cam, "jara", -230, 0, s=1.1, facing=1,
                 pose=P(expr="angry", mouth=0.4, arm_f=-40 + 150 * clamp(tl / 0.25), elbow_f=-30,
                        arm_b=30, leg_f=22, leg_b=-18, lean=8))
    ch.draw_char(d, ctx.cam, "cob", -50, 0, s=1.0, facing=1,
                 pose=P(expr="shock", mouth=0.6, arm_f=-50, arm_b=40, leg_f=14, leg_b=-12))
    k = clamp((tl - 0.15) / 1.2)
    dx = lerp(-150, 320, k)
    dy = -260 - 230 * math.sin(k * math.pi)
    if 0 < k < 1:
        for i in range(3):
            kk = clamp(k - i * 0.05)
            ellipse(d, ctx.cam, lerp(-150, 320, kk), -260 - 230 * math.sin(kk * math.pi),
                    26, 26, fill=(240, 160, 195, 90))
        ch.draw_prop(d, ctx.cam, "donut", dx, dy, s=1.5, angle=tl * 720)
    ch.draw_char(d, ctx.cam, "jail", 320, 0, s=1.25, facing=-1,
                 pose=P(expr="scared", mouth=0.85, arm_f=70, arm_b=60, elbow_f=-30))
    speed_streaks(d, ctx.cam, t, 0, -300, n=10, alpha=70)
    overlay(ctx, 8, y=-720, size=64, color=(255, 214, 64), alpha=0.95)


def c08(ctx, tl):
    """blast opens the wall"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_cam(80, 1.45 + 0.15 * tl, frac=0.26)
    stage(ctx, "A", hazard=0.2)
    t_exp = tl - 0.1
    fx.explosion(d, ctx.cam, t_exp, 300, -270, s=1.15, seed=5, power=1.0)
    gk = clamp((tl - 0.15) / 1.2)
    ch.draw_char(d, ctx.cam, "jail", 300 + 520 * ease_out(gk), -40 - 160 * math.sin(gk * 2.2),
                 s=1.25, facing=-1,
                 pose=P(rot=-20 - 40 * gk, expr="shock", mouth=0.9, arm_f=120, arm_b=130,
                        leg_f=60, leg_b=-50))
    ch.draw_char(d, ctx.cam, "cob", -230, 0, s=1.05, facing=1,
                 pose=P(expr="shock", mouth=0.6, arm_f=90, elbow_f=-50, arm_b=70, leg_f=16,
                        knee_f=-24, leg_b=-12, lean=-8))
    ch.draw_char(d, ctx.cam, "jara", -60, 0, s=1.05, facing=1,
                 pose=P(expr="grin", mouth=0.6, arm_f=95, elbow_f=-40, arm_b=80, leg_f=14,
                        knee_f=-20, leg_b=-10, lean=-6))
    fx.dust(d, ctx.cam, clamp((tl - 0.2) / 1.2), -60, 0, s=1.2, seed=3)
    if tl < 0.45:
        ctx.flash = 0.55 * (1 - tl / 0.45)


def c09(ctx, tl):
    """through the smoke"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_cam(60 + 220 * tl, 1.55, frac=0.30)
    stage(ctx, "A", hazard=0.5)
    fx.smoke_cloud(d, ctx.cam, t, 180, -220, s=1.6, seed=4, n=7, rise=160, alpha=70)
    for who, dx, ph in (("cob", 0, 0.0), ("jara", -170, 0.6), ("jail", 150, 0.3)):
        x = dx - 120 + 520 * ease_in(clamp(tl / 1.4))
        gsh(d, ctx.cam, x, 0, 90, 50)
        ch.draw_char(d, ctx.cam, who, x, 0, s=1.0, facing=1,
                     pose=P(run=1.0, phase=tl * 36 + ph * 4, expr="grin", mouth=0.4,
                            arm_f=-50, arm_b=48, lean=-6))
    speed_streaks(d, ctx.cam, t, 100, -300, n=14, alpha=80)


def c10(ctx, tl):
    """vista: the escape vehicle"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_feet(60, 1.3, feet=0.76)
    stage(ctx, "B")
    ctx.cam.cx += 40 * tl
    vehicle(d, ctx.cam, ctx.vehicle, 430, -60, s=1.15, tilt=-2, boost=0.0, t=t)
    ch.draw_char(d, ctx.cam, "jail", -260, 0, s=1.0, facing=1,
                 pose=P(expr="scared", mouth=0.4, arm_f=30, arm_b=20, leg_f=10))
    ch.draw_char(d, ctx.cam, "jara", -80, 0, s=1.0, facing=1,
                 pose=P(expr="grin", mouth=0.4, arm_f=80, elbow_f=-30, arm_b=30, leg_f=12))
    ch.draw_char(d, ctx.cam, "cob", 40, 0, s=1.0, facing=1,
                 pose=P(expr="smug", mouth=0.2, arm_f=20, arm_b=-20, leg_f=10))
    wt(ctx, ctx.vehicle_label[0] if ctx.lang == "en" else ctx.vehicle_label[1],
       -400, -620, 40, tuple(ctx.theme.get("accent", CYAN)), 0.8)


def c11(ctx, tl):
    """at the vehicle: the key"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_feet(150, 1.95, feet=0.75)
    stage(ctx, "B")
    vehicle(d, ctx.cam, ctx.vehicle, 430, -40, s=1.15, tilt=-2, boost=0.02, t=t)
    ch.draw_char(d, ctx.cam, "jara", 70, 0, s=1.05, facing=1,
                 pose=P(expr="smug", mouth=0.3, arm_f=-30, elbow_f=-60, arm_b=24, leg_f=10,
                        hold="can", hold_s=0.9))
    ch.draw_char(d, ctx.cam, "cob", 240, 0, s=1.05, facing=1,
                 pose=P(expr="scared", mouth=0.5, arm_f=40, elbow_f=-70, arm_b=-30, leg_f=12,
                        look=(0.5, 0)))
    wt(ctx, "?", 250, -520, 90, (255, 214, 64), 0.9, angle=10)


def c12(ctx, tl):
    """PPL hero shot: the energy drink"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_feet(150, 1.72, feet=0.84)
    stage(ctx, "B")
    vehicle(d, ctx.cam, ctx.vehicle, 560, -40, s=1.2, tilt=-2, boost=0.05, t=t)
    ch.draw_char(d, ctx.cam, "jara", 40, 0, s=1.2, facing=1,
                 pose=P(expr="grin", mouth=0.45, arm_f=62, elbow_f=-24, arm_b=-24, leg_f=10,
                        hold="can", hold_s=1.5))
    for i in range(8):
        a = i / 8 * math.tau + tl * 0.4
        line(d, ctx.cam, (250 + math.cos(a) * 90, -240 + math.sin(a) * 90),
             (250 + math.cos(a) * 280, -240 + math.sin(a) * 280), (255, 220, 120, 60), 8)
    for i in range(3):
        k = (tl * 2 + i / 3) % 1.0
        ellipse(d, ctx.cam, 250, -240, 60 + 200 * k, 60 + 200 * k,
                outline=(255, 220, 120, int(120 * (1 - k))), width=5)
    wt(ctx, "1 CAN = ROCKET" if ctx.lang == "en" else "1캔 = 로켓", 220, -470, 36, (255, 214, 100), 0.95)


def c13(ctx, tl):
    """fuel gag"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_feet(200, 1.62, feet=0.78)
    stage(ctx, "B")
    vehicle(d, ctx.cam, ctx.vehicle, 470, -30, s=1.05, tilt=-2, boost=0.15, t=t)
    ch.draw_char(d, ctx.cam, "jara", 130, 0, s=1.1, facing=1,
                 pose=P(expr="focus", mouth=0.2, arm_f=100, elbow_f=-40, arm_b=-30, leg_f=10,
                        hold="can"))
    ch.draw_char(d, ctx.cam, "cob", 10, 0, s=1.1, facing=1,
                 pose=P(expr="shock", mouth=0.8, arm_f=110, elbow_f=-20, arm_b=70, leg_f=14))
    for i in range(12):
        k = (tl * 2.2 + rnd(9, i)) % 1.0
        px = 210 + rnd_range(9, i, -40, 40, 1)
        py = -240 + 140 * k
        ellipse(d, ctx.cam, px, py, 6 + 8 * k, 6 + 8 * k, fill=(120, 255, 200, int(180 * (1 - k))))
    fx.spark_burst(d, ctx.cam, t, 250, -120, s=0.8, n=8, seed=11, color=(150, 255, 220), life=0.4)
    ov = ctx.ep.get("overlays", {}).get(15)
    if ov:
        wt(ctx, ov[0] if ctx.lang == "en" else ov[1], 150, -580, 46, (150, 255, 220), 0.9)


def c14(ctx, tl):
    """launch"""
    d, t = ctx.d, ctx.t
    cam = frame_cam(200 + 260 * tl, 1.3 + 0.2 * tl, frac=0.30)
    cam.rot = -4 * ease_in(clamp(tl / 1.6))
    ctx.cam = cam
    stage(ctx, "B")
    ky = -120 - 420 * ease_in(clamp(tl / 1.5))
    vehicle(d, ctx.cam, ctx.vehicle, 200 + 120 * tl, ky, s=1.25, tilt=-18 - 8 * tl, boost=1.0, t=t)
    for i in range(10):
        k = i / 10
        ellipse(d, ctx.cam, 200 + 120 * tl - 240 * k, ky + 130 + 260 * k,
                40 * (1 - k * 0.6), 40 * (1 - k * 0.6), fill=(255, 150, 60, int(90 * (1 - k))))
    speed_streaks(d, ctx.cam, t, 200, -400, n=16, alpha=110, spread=800)
    wt(ctx, "WHOOOSH!" if ctx.lang == "en" else "슈우우욱!", 0, -700, 52, (255, 214, 64), 0.95, angle=-6)


def c15(ctx, tl):
    """into the hazard run"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_cam(0, 1.5, frac=0.44)
    stage(ctx, "B", hazard=0.8)
    hazard_beams(d, ctx.cam, t, ctx.theme, y0=-420, n=3, spread=200)
    vehicle(d, ctx.cam, ctx.vehicle, 0, -120, s=1.05, tilt=-6, boost=0.7, t=t, crew=True)
    speed_streaks(d, ctx.cam, t, 0, -260, n=18, alpha=120, spread=900)
    wt(ctx, ctx.hazard_label[0] if ctx.lang == "en" else ctx.hazard_label[1],
       0, -720, 50, tuple(ctx.theme.get("accent2", RED)), 0.9)


def c16(ctx, tl):
    """dodge"""
    d, t = ctx.d, ctx.t
    cam = frame_cam(-40 - 160 * tl, 1.65, frac=0.46)
    cam.rot = 8 * math.sin(tl * 3)
    ctx.cam = cam
    stage(ctx, "B", hazard=0.9)
    hazard_beams(d, ctx.cam, t, ctx.theme, y0=-380, n=2, spread=300)
    vehicle(d, ctx.cam, ctx.vehicle, -40 - 160 * tl, -120, s=1.05, tilt=-26 + 10 * tl, boost=0.8, t=t, crew=True)
    fx.spark_burst(d, ctx.cam, t, -220, -60, s=1.2, n=12, seed=13, color=(255, 200, 120))
    ctx.flash = 0.06
    wt(ctx, "VWOOM" if ctx.lang == "en" else "위잉!", -120, -640, 52, (255, 120, 180), 0.9, angle=-8)


def c17(ctx, tl):
    """stunt"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_cam(0, 1.55, frac=0.46)
    stage(ctx, "B", hazard=0.4)
    vehicle(d, ctx.cam, ctx.vehicle, 0, -120, s=1.05,
            tilt=-360 * ease_in(clamp(tl / 1.1)), boost=1.0, t=t, crew=True)
    for i in range(12):
        a = rnd(14, i) * math.tau + tl * 6
        r = 200 + rnd(14, i, 1) * 800
        line(d, ctx.cam, (math.cos(a) * r, -180 + math.sin(a) * r * 0.7),
             (math.cos(a) * (r + 160), -180 + math.sin(a) * (r + 160) * 0.7), (200, 240, 255, 90), 4)
    wt(ctx, "360°!", 0, -700, 90, (255, 214, 64), 0.95, angle=-12)


def c18(ctx, tl):
    """the chaser crashes"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_cam(-60, 1.55, frac=0.44)
    stage(ctx, "B", hazard=0.3)
    ch_ = ctx.theme.get("accent2", (255, 70, 90))
    bg.drone(d, ctx.cam, 260 + 40 * tl, -240 + 60 * tl, s=1.0, t=t, seed=5)
    fx.explosion(d, ctx.cam, clamp(tl - 0.15), 220, -260, s=1.3, seed=17, power=1.0)
    if tl < 0.4:
        ctx.flash = 0.3 * (1 - tl / 0.4)
    wt(ctx, "KRASH!" if ctx.lang == "en" else "콰광!", -20, -660, 54, tuple(ch_), 0.95, angle=6)


def c19(ctx, tl):
    """the portal"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_cam(0, 1.4 + 0.35 * tl, frac=0.44)
    stage(ctx, "B", hazard=0.1)
    fx.portal_swirl(ctx.img, ctx.cam, 0, -190, 320 + 40 * tl, t,
                    colors=(tuple(ctx.theme.get("accent", CYAN)),
                            tuple(ctx.theme.get("accent2", MAGENTA)), WHITE))
    vehicle(d, ctx.cam, ctx.vehicle, -120, -100, s=1.05, tilt=-4, boost=0.9, t=t, crew=True)
    speed_streaks(d, ctx.cam, t, 0, -200, n=16, alpha=120, length=900)
    wt(ctx, "PORTAL!" if ctx.lang == "en" else "포털!", 0, -760, 56,
       tuple(ctx.theme.get("accent", MAGENTA)), 0.95)


def c20(ctx, tl):
    """jump"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_cam(0, 1.35, frac=0.42)
    stage(ctx, "B", hazard=0.0)
    fx.portal_swirl(ctx.img, ctx.cam, 0, -320, 420, t,
                    colors=(tuple(ctx.theme.get("accent", CYAN)), WHITE,
                            tuple(ctx.theme.get("accent2", MAGENTA))))
    for who, dx, ph in (("cob", -180, 0.0), ("jara", 40, 0.15), ("jail", 200, 0.3)):
        k = clamp((tl - ph) / 1.5)
        ch.draw_char(d, ctx.cam, who, dx * (1 - 0.4 * k), -120 - 300 * ease_out(k), s=1.05, facing=1,
                     pose=P(rot=14 + 24 * k, expr="grin", mouth=0.5, arm_f=120, arm_b=120,
                            leg_f=50, leg_b=-40))
    for i in range(10):
        k = (tl * 3 + rnd(19, i)) % 1.0
        ellipse(d, ctx.cam, rnd_range(19, i, -420, 420, 1), -900 + 700 * k,
                4 + 6 * k, 4 + 6 * k, fill=(255, 240, 180, int(200 * (1 - k))))
    if tl > 1.5:
        ctx.flash = 0.7 * clamp((tl - 1.5) / 0.5)
    wt(ctx, "JUMP!" if ctx.lang == "en" else "점프!", 0, -780, 62, WHITE, 0.9, angle=-6)


def c21(ctx, tl):
    """warp"""
    d, t = ctx.d, ctx.t
    cam = frame_cam(0, 1.3, frac=0.44)
    cam.rot = 18 * math.sin(tl * 4)
    ctx.cam = cam
    stage(ctx, "B")
    bg.warp(d, ctx.cam, t, power=1.0)
    for who, dx, ph in (("cob", -230, 0.0), ("jara", 0, 0.25), ("jail", 230, 0.5)):
        ch.draw_char(d, ctx.cam, who, dx + math.sin(tl * 5 + ph * 6) * 40,
                     -200 + math.cos(tl * 4 + ph * 6) * 50, s=1.0, facing=1,
                     pose=P(rot=tl * 260 + ph * 120, expr="shock", mouth=0.7,
                            arm_f=120, arm_b=-120, leg_f=30, leg_b=-30))
    speed_streaks(d, ctx.cam, t, 0, -200, n=20, alpha=90, length=1200, spread=1000)
    wt(ctx, "DIMENSION!" if ctx.lang == "en" else "차원 이동!", 0, -760, 50, (200, 240, 255), 0.9)


def c22(ctx, tl):
    """land back at the start"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_feet(20, 1.8 - 0.18 * tl, feet=0.75)
    stage(ctx, "A")
    ch.draw_char(d, ctx.cam, "cob", -160, 0, s=1.0, facing=1,
                 pose=P(expr="shock", mouth=0.8, arm_f=24, arm_b=-24, leg_f=22, knee_f=-30,
                        leg_b=-16, lean=-6))
    ch.draw_char(d, ctx.cam, "jara", 20, 0, s=1.0, facing=1,
                 pose=P(expr="shock", mouth=0.8, arm_f=-26, arm_b=26, leg_f=-18, leg_b=20,
                        knee_b=-26, lean=5))
    ch.draw_char(d, ctx.cam, "jail", 200, 0, s=0.98, facing=1,
                 pose=P(expr="scared", mouth=0.9, arm_f=46, arm_b=40, elbow_f=-30, leg_f=14, bob=-6))
    fx.dust(d, ctx.cam, clamp(tl / 1.2), 60, 0, s=2.0, seed=7)
    if tl < 0.35:
        ctx.flash = 0.9 * (1 - tl / 0.35)
    if tl > 0.85:
        wt(ctx, "…", 0, -640, 90, WHITE, 0.7)


def c23(ctx, tl):
    """?!" close"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_feet(-60, 2.1 + 0.25 * tl, feet=0.75)
    stage(ctx, "A")
    ch.draw_char(d, ctx.cam, "cob", -180, 0, s=1.05, facing=1,
                 pose=P(expr="shock", mouth=0.9, arm_f=20, arm_b=-20))
    ch.draw_char(d, ctx.cam, "jara", 60, 0, s=1.05, facing=1,
                 pose=P(expr="shock", mouth=0.9, arm_f=10, arm_b=-10))
    ctx.flash = 0.06 if tl < 0.2 else 0.0


def c24(ctx, tl):
    """end pose"""
    d, t = ctx.d, ctx.t
    ctx.cam = frame_feet(0, 1.75, feet=0.75)
    stage(ctx, "A")
    ch.draw_char(d, ctx.cam, "jail", -230, 0, s=1.05, facing=1,
                 pose=P(expr="grin", mouth=0.5, arm_f=120, elbow_f=-30, arm_b=-20))
    ch.draw_char(d, ctx.cam, "jara", 0, 0, s=1.05, facing=1,
                 pose=P(expr="smug", mouth=0.4, arm_f=-20, arm_b=20, leg_f=10, knee_f=-16))
    ch.draw_char(d, ctx.cam, "cob", 230, 0, s=1.05, facing=1,
                 pose=P(expr="grin", mouth=0.5, arm_f=-150, elbow_f=40, arm_b=20, hold="controller"))


CUTS = [c00, c01, c02, c03, c04, c05, c06, c07, c08, c09, c10, c11, c12, c13, c14,
        c15, c16, c17, c18, c19, c20, c21, c22, c23, c24]
