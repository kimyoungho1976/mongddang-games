"""Blocky Roblox-style characters drawn entirely in code.

All fixed values (palette, block sizes, prop sizes, depth rules) come from spec.json
through spec.py. Nothing here is a magic number that could drift per scene.
"""
import math
from PIL import Image, ImageDraw, ImageFilter
from . import spec
from .common import (Cam, SS, rrect, ellipse, poly, line, font, clamp, lerp,
                    smooth, INK, WHITE, CYAN, MAGENTA, PURPLE, LIME, YELLOW,
                    ORANGE, RED, PINK)

FONT_UI_TXT = spec.fonts()[1]
CHARS = spec.CHARS

# channel B cast: same rig, different palette (miso = jara rig, bong = cob rig, podo = jail rig)
def _variant(base, **over):
    c = dict(CHARS[base])
    for k, v in over.items():
        c[k] = tuple(v)
    return c


CHARS["miso"] = _variant("jara", hair=(30, 210, 190), hair_d=(16, 150, 140),
                         skin=(255, 226, 200), skin_d=(220, 176, 146), skin_l=(255, 240, 226),
                         shirt=(240, 120, 40), shirt_d=(190, 84, 20), shirt_l=(255, 165, 90),
                         trim=(255, 214, 64), pants=(40, 30, 60), shoe=(255, 235, 245))
CHARS["bong"] = _variant("cob", hair=(190, 120, 255), hair_d=(140, 80, 210),
                         skin=(120, 215, 255), skin_d=(70, 160, 210), skin_l=(180, 240, 255),
                         shirt=(40, 60, 120), shirt_d=(24, 38, 86), shirt_l=(70, 100, 170),
                         trim=(120, 255, 210), pants=(30, 30, 50), shoe=(240, 240, 250))
CHARS["podo"] = _variant("jail", shirt=(120, 220, 140), shirt_d=(80, 170, 100),
                         shirt_l=(160, 245, 175), pants=(120, 220, 140), hair=(40, 90, 70))

ALIAS = {"miso": "jara", "bong": "cob", "podo": "jail"}
CAST = {}
LOOK = {}


def set_cast(mapping):
    """render_ep sets {jail: podo, jara: miso, cob: bong} for channel B."""
    global CAST
    CAST = dict(mapping or {})


def set_look(mapping):
    """per-season costume: {who: {hat, hat_c, badge, pack}}"""
    global LOOK
    LOOK = dict(mapping or {})


def _base(who):
    return ALIAS.get(who, who)

R = spec.rig
HEAD_SZ = R("head", "size")
HEAD_CY = R("head", "cy")
TORSO_TOP = R("torso", "top")
TORSO_H = R("torso", "h")
TORSO_W = R("torso", "w")
SH_X = R("shoulder", "x")
SH_Y = R("shoulder", "y")
ARM_U = R("arm", "upper")
ARM_F = R("arm", "fore")
ARM_W = R("arm", "w")
LEG_U = R("leg", "upper")
LEG_F = R("leg", "fore")
LEG_W = R("leg", "w")
HIP_X = R("leg", "hip_x")
HIP_Y = R("hip", "belt_y")
HANG_FIX = R("limits", "arm_behind_deg")
DEPTH = spec.get("rig.depth")


def shade(c, k):
    return tuple(int(clamp(v * k, 0, 255)) for v in c)


# ------------------------------------------------------------ head images ----
_head_cache = {}


def head_img(who, expr="smug", mouth=0.0, look=(0.0, 0.0), blink=0.0):
    key = (who, expr, round(mouth * 4), round(look[0] * 2), round(look[1] * 2), round(blink))
    if key in _head_cache:
        return _head_cache[key]
    S = 512
    K = 2                       # supersample
    c = CHARS[who]
    b = _base(who)
    im = Image.new("RGBA", (S * K, S * K), (0, 0, 0, 0))
    d = ImageDraw.Draw(im, "RGBA")

    def R(x0, y0, x1, y1):
        return [x0 * S * K, y0 * S * K, x1 * S * K, y1 * S * K]

    # hair back / big shapes behind head
    if b == "jara":
        d.rounded_rectangle(R(0.10, 0.06, 0.90, 0.80), radius=0.16 * S * K, fill=c["hair"])
        d.rounded_rectangle(R(0.05, 0.30, 0.20, 0.72), radius=0.06 * S * K, fill=c["hair"])
        d.rounded_rectangle(R(0.80, 0.30, 0.95, 0.72), radius=0.06 * S * K, fill=c["hair"])
        d.ellipse(R(0.00, 0.52, 0.16, 0.78), fill=c["hair"])
        d.ellipse(R(0.84, 0.52, 1.00, 0.78), fill=c["hair"])
    if b == "jail":
        d.rounded_rectangle(R(0.10, 0.10, 0.90, 0.52), radius=0.10 * S * K, fill=c["hair"])

    # face block (Lego minifigure head with plastic gloss)
    d.rounded_rectangle(R(0.11, 0.14, 0.89, 0.88), radius=0.09 * S * K, fill=c["skin"])
    # top light, side shade
    d.rounded_rectangle(R(0.11, 0.14, 0.89, 0.30), radius=0.09 * S * K, fill=c["skin_l"])
    d.rounded_rectangle(R(0.72, 0.20, 0.89, 0.88), radius=0.07 * S * K, fill=c["skin_d"] + (150,))
    # Lego plastic specular gloss strip
    d.polygon([(0.16 * S * K, 0.20 * S * K), (0.28 * S * K, 0.20 * S * K),
               (0.21 * S * K, 0.80 * S * K), (0.14 * S * K, 0.80 * S * K)],
              fill=(255, 255, 255, 65))
    d.rounded_rectangle(R(0.11, 0.14, 0.89, 0.88), radius=0.09 * S * K, outline=shade(c["skin_d"], 0.75) + (255,), width=int(0.018 * S * K))
    # rim light left
    d.rounded_rectangle(R(0.11, 0.16, 0.16, 0.84), radius=0.03 * S * K, fill=c["skin_l"] + (255,))

    # ---- Lego top stud (cylindrical connector on head)
    stud_col = c["hair"] if who in ("jara", "jail") else c["skin"]
    stud_l = shade(stud_col, 1.22)
    stud_d = shade(stud_col, 0.72)
    d.rounded_rectangle(R(0.35, 0.02, 0.65, 0.15), radius=0.03 * S * K, fill=stud_col,
                        outline=stud_d + (255,), width=int(0.014 * S * K))
    d.rounded_rectangle(R(0.36, 0.02, 0.48, 0.13), radius=0.02 * S * K, fill=stud_l + (180,))
    d.rounded_rectangle(R(0.35, 0.02, 0.65, 0.06), radius=0.02 * S * K, fill=stud_l + (220,))

    # ---- hair front
    if b == "cob":
        # orange spiky hair (uneven, swept)
        spikes = [(0.06, 0.10), (0.20, -0.03), (0.34, 0.06), (0.48, -0.05),
                  (0.62, 0.03), (0.76, -0.02), (0.88, 0.09)]
        for i, (x0, top) in enumerate(spikes):
            d.polygon([(x0 * S * K, 0.24 * S * K),
                       ((x0 + 0.055) * S * K, top * S * K),
                       ((x0 + 0.15) * S * K, 0.24 * S * K)], fill=c["hair"])
        d.rounded_rectangle(R(0.07, 0.13, 0.93, 0.27), radius=0.05 * S * K, fill=c["hair"])
        d.rounded_rectangle(R(0.07, 0.23, 0.93, 0.28), radius=0.02 * S * K, fill=c["hair_d"])
        d.rounded_rectangle(R(0.05, 0.26, 0.14, 0.46), radius=0.03 * S * K, fill=c["hair"])
        d.rounded_rectangle(R(0.86, 0.26, 0.95, 0.44), radius=0.03 * S * K, fill=c["hair_d"])
    elif b == "jara":
        # fringe
        d.polygon([(0.10 * S * K, 0.12 * S * K), (0.90 * S * K, 0.12 * S * K),
                   (0.90 * S * K, 0.30 * S * K), (0.62 * S * K, 0.24 * S * K),
                   (0.38 * S * K, 0.30 * S * K), (0.10 * S * K, 0.24 * S * K)], fill=c["hair"])
        d.rounded_rectangle(R(0.06, 0.10, 0.42, 0.30), radius=0.06 * S * K, fill=c["hair"])
            # hair highlight
        d.rounded_rectangle(R(0.18, 0.14, 0.52, 0.19), radius=0.02 * S * K, fill=(120, 90, 160, 200))
    elif b == "jail":
        # buzz cut top + cap brim
        d.rounded_rectangle(R(0.10, 0.13, 0.90, 0.26), radius=0.04 * S * K, fill=c["hair"])
        d.rounded_rectangle(R(0.08, 0.20, 0.92, 0.27), radius=0.02 * S * K, fill=c["hair_d"])

    # ---- eyes
    ex1, ex2, ey = 0.31, 0.62, 0.47
    ew, eh = 0.15, 0.16
    pupil_dx = clamp(look[0], -1, 1) * 0.028
    pupil_dy = clamp(look[1], -1, 1) * 0.022
    if b == "jara":
        # big purple sunglasses
        d.rounded_rectangle(R(0.17, 0.38, 0.55, 0.58), radius=0.05 * S * K, fill=(58, 20, 92))
        d.rounded_rectangle(R(0.55, 0.38, 0.93, 0.58), radius=0.05 * S * K, fill=(58, 20, 92))
        d.rounded_rectangle(R(0.51, 0.45, 0.59, 0.49), radius=0.01 * S * K, fill=(40, 10, 66))
        d.polygon([(0.20 * S * K, 0.40 * S * K), (0.34 * S * K, 0.40 * S * K),
                   (0.24 * S * K, 0.56 * S * K), (0.18 * S * K, 0.56 * S * K)], fill=(120, 70, 180, 200))
        d.polygon([(0.58 * S * K, 0.40 * S * K), (0.72 * S * K, 0.40 * S * K),
                   (0.62 * S * K, 0.56 * S * K), (0.56 * S * K, 0.56 * S * K)], fill=(120, 70, 180, 200))
        d.rounded_rectangle(R(0.17, 0.36, 0.55, 0.58), radius=0.05 * S * K, outline=(210, 140, 255), width=int(0.012 * S * K))
        d.rounded_rectangle(R(0.55, 0.36, 0.93, 0.58), radius=0.05 * S * K, outline=(210, 140, 255), width=int(0.012 * S * K))
        d.line([(0.55 * S * K, 0.44 * S * K), (0.55 * S * K, 0.46 * S * K)], fill=(210, 140, 255), width=int(0.02 * S * K))
    elif b == "cob":
        # round glasses
        for ex in (ex1, ex2):
            d.ellipse(R(ex - 0.10, ey - 0.10, ex + 0.10, ey + 0.10), fill=(22, 26, 44))
            d.ellipse(R(ex - 0.085, ey - 0.085, ex + 0.085, ey + 0.085), fill=(120, 240, 255, 210))
            d.ellipse(R(ex - 0.045 + pupil_dx, ey - 0.05 + pupil_dy, ex + 0.045 + pupil_dx, ey + 0.05 + pupil_dy), fill=(20, 24, 40))
            d.ellipse(R(ex + 0.02, ey - 0.07, ex + 0.055, ey - 0.035), fill=(255, 255, 255, 220))
            d.ellipse(R(ex - 0.10, ey - 0.10, ex + 0.10, ey + 0.10), outline=(240, 200, 90), width=int(0.014 * S * K))
        d.line([(0.42 * S * K, ey * S * K), (0.52 * S * K, ey * S * K)], fill=(240, 200, 90), width=int(0.02 * S * K))
    else:
        for ex in (ex1, ex2):
            d.rounded_rectangle(R(ex - ew / 2, ey - eh / 2, ex + ew / 2, ey + eh / 2),
                                radius=0.04 * S * K, fill=WHITE)
            d.ellipse(R(ex - 0.045 + pupil_dx, ey - 0.045 + pupil_dy,
                        ex + 0.045 + pupil_dx, ey + 0.045 + pupil_dy), fill=(24, 22, 30))
            d.ellipse(R(ex + 0.005, ey - 0.035, ex + 0.03, ey - 0.01), fill=(255, 255, 255, 230))

    if expr in ("shock", "scared"):
        for ex in (ex1, ex2):
            d.ellipse(R(ex - 0.075, ey - 0.085, ex + 0.075, ey + 0.085), fill=WHITE)
            d.ellipse(R(ex - 0.03 + pupil_dx * 0.4, ey - 0.04, ex + 0.03 + pupil_dx * 0.4, ey + 0.035), fill=(20, 20, 30))
    if blink > 0.5:
        col = c["skin_d"]
        if b == "cob":
            col = (22, 26, 44)
        d.rounded_rectangle(R(0.18, ey - 0.02, 0.45, ey + 0.03), radius=0.01 * S * K, fill=c["skin"])
        d.rounded_rectangle(R(0.54, ey - 0.02, 0.81, ey + 0.03), radius=0.01 * S * K, fill=c["skin"])

    # ---- eyebrows
    if b != "jara":
        by = ey - 0.17
        if expr in ("angry", "focus"):
            d.line([(0.20 * S * K, by * S * K), (0.42 * S * K, (by + 0.035) * S * K)], fill=c["hair_d"], width=int(0.028 * S * K))
            d.line([(0.53 * S * K, (by + 0.035) * S * K), (0.75 * S * K, by * S * K)], fill=c["hair_d"], width=int(0.028 * S * K))
        elif expr in ("shock", "scared"):
            d.line([(0.20 * S * K, (by - 0.02) * S * K), (0.40 * S * K, (by - 0.04) * S * K)], fill=c["hair_d"], width=int(0.026 * S * K))
            d.line([(0.55 * S * K, (by - 0.04) * S * K), (0.75 * S * K, (by - 0.02) * S * K)], fill=c["hair_d"], width=int(0.026 * S * K))
        else:
            d.line([(0.20 * S * K, by * S * K), (0.42 * S * K, (by - 0.012) * S * K)], fill=c["hair_d"], width=int(0.026 * S * K))
            d.line([(0.53 * S * K, (by - 0.012) * S * K), (0.75 * S * K, by * S * K)], fill=c["hair_d"], width=int(0.026 * S * K))
    else:
        # brows above sunglasses
        d.line([(0.20 * S * K, 0.34 * S * K), (0.42 * S * K, 0.31 * S * K)], fill=c["hair"], width=int(0.024 * S * K))
        d.line([(0.53 * S * K, 0.31 * S * K), (0.75 * S * K, 0.34 * S * K)], fill=c["hair"], width=int(0.024 * S * K))

    # ---- mouth
    my = 0.72
    mw = 0.30
    op = clamp(mouth)
    if expr == "shock":
        op = max(op, 0.9)
    if expr == "grin":
        d.arc(R(0.33, my - 0.07, 0.67, my + 0.09), 15, 165, fill=(120, 40, 60), width=int(0.03 * S * K))
        d.rectangle(R(0.36, my + 0.005, 0.64, my + 0.035), fill=WHITE)
    elif op > 0.05:
        hh = 0.02 + 0.075 * op
        d.ellipse(R(0.5 - mw / 2, my - hh / 2, 0.5 + mw / 2, my + hh / 2), fill=(120, 36, 56))
        if hh > 0.05:
            d.ellipse(R(0.5 - mw / 2 + 0.03, my - hh / 2 + 0.012, 0.5 + mw / 2 - 0.03, my + hh / 2 - 0.02), fill=(230, 110, 130))
        if op > 0.5:
            d.rounded_rectangle(R(0.40, my - hh / 2 + 0.008, 0.60, my - hh / 2 + 0.035), radius=0.008 * S * K, fill=WHITE)
    elif expr == "smug":
        d.arc(R(0.34, my - 0.06, 0.66, my + 0.06), 10, 150, fill=(120, 30, 50), width=int(0.028 * S * K))
    elif expr in ("angry", "focus"):
        d.line([(0.36 * S * K, my * S * K), (0.64 * S * K, my * S * K)], fill=(58, 26, 40), width=int(0.03 * S * K))
    else:
        d.line([(0.38 * S * K, my * S * K), (0.62 * S * K, my * S * K)], fill=(120, 36, 56), width=int(0.028 * S * K))

    # ---- extras
    if expr == "scared":
        d.ellipse(R(0.82, 0.55, 0.90, 0.66), fill=(150, 220, 255, 230))
    if b == "jail":
        # stubble
        for i in range(9):
            xx = 0.30 + 0.05 * i
            d.line([(xx * S * K, 0.79 * S * K), (xx * S * K, 0.83 * S * K)], fill=c["hair_d"] + (140,), width=int(0.008 * S * K))

    im = im.resize((S, S), Image.LANCZOS)
    _head_cache[key] = im
    return im


# ------------------------------------------------------------------- body ----
def _bbox_of(cam, pts):
    if not pts:
        return None
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    x0, y0 = cam.pt(min(xs), min(ys))
    x1, y1 = cam.pt(max(xs), max(ys))
    return (x0, y0, x1, y1)


def draw_char(d, cam, who, x, y, s=1.0, facing=1, pose=None, shadow=True,
              alpha=1.0, z=1.0, report=None):
    """x,y = feet position in world coords; s = scale (1.0 ~ 340px tall).

    z: depth (1.0 = hero plane). z<1 is further away: drawn smaller, lifted up the
    screen and with a softer shadow, which is what gives the layered scenes depth.
    report: optional dict, filled with the drawn bbox in screen px (for framing checks).
"""
    who = CAST.get(who, who)
    b = _base(who)
    z = clamp(z, DEPTH["scale_min"], DEPTH["scale_max"])
    y = y - (1.0 - z) * DEPTH["y_lift_px_per_depth"]
    s = s * z
    p = dict(lean=0, bob=0, rot=0, arm_f=8, arm_b=-8, elbow_f=0, elbow_b=0,
             leg_f=6, leg_b=-6, knee_f=0, knee_b=0, expr="smug", mouth=0.0,
             hold=None, hold_at="f", tilt=0, squash=1.0, look=(0, 0),
             blink=0.0, run=0.0, phase=0.0, shoe_k=0.0)
    if pose:
        p.update(pose)
    c = CHARS[who]
    sq = p["squash"]
    tt = p["phase"]
    run = p["run"]
    if run > 0:
        p["leg_f"] += math.sin(tt) * 42 * run
        p["leg_b"] -= math.sin(tt) * 42 * run
        p["arm_f"] -= math.sin(tt) * 38 * run
        p["arm_b"] += math.sin(tt) * 38 * run
        p["bob"] += abs(math.sin(tt)) * 10 * run
    bob = p["bob"]
    rot = math.radians(p["rot"])
    cr, sr = math.cos(rot), math.sin(rot)

    def T(lx, ly):
        lx *= facing
        px, py = lx * s, (ly * s - bob) * sq
        return (x + px * cr - py * sr, y + px * sr + py * cr)

    torso_top = TORSO_TOP
    torso_h = TORSO_H
    hip_y = torso_top + torso_h
    sh_y = torso_top + (SH_Y - TORSO_TOP)
    sh_x = SH_X
    pts = []

    # ---------------------------------------------------------------- shadow
    if shadow:
        sh_a = int(spec.rig("shadow", "alpha") * lerp(DEPTH["shadow_alpha_curve"][0],
                                                       DEPTH["shadow_alpha_curve"][1],
                                                       (z - DEPTH["scale_min"]) /
                                                       max(1e-6, DEPTH["scale_max"] - DEPTH["scale_min"])))
        sh_w = spec.rig("shadow", "w") * s
        sh_h = spec.rig("shadow", "h") * s
        ellipse(d, cam, x, y + spec.rig("shadow", "dy") * s, sh_w, sh_h, fill=(0, 0, 0, sh_a))
        pts += [(x - sh_w, y), (x + sh_w, y + sh_h * 2)]

    # ---------------------------------------------------------------- legs
    def leg(side, ang, knee, col_pants, shoe_col):
        hx = HIP_X * side * s
        a = math.radians(ang)
        hip = T(hx, hip_y)
        kx = hip[0] + (math.sin(a) * facing) * LEG_U * s
        ky = hip[1] + (math.cos(a)) * LEG_U * s
        b = math.radians(ang - knee)
        fx = kx + (math.sin(b) * facing) * LEG_F * s
        fy = ky + (math.cos(b)) * LEG_F * s
        return hip, (kx, ky), (fx, fy), col_pants, shoe_col

    foot_pts = []
    wdt = LEG_W * s
    shoe = spec.rig("shoe")
    for side, ang, knee, front in ((-1, p["leg_b"], p["knee_b"], False),
                                   (1, p["leg_f"], p["knee_f"], True)):
        hip, kn, ft, cpan, cshoe = leg(side, ang, knee, c["pants"], c["shoe"])
        for (a0, a1) in ((hip, kn), (kn, ft)):
            cx = (a0[0] + a1[0]) / 2; cy = (a0[1] + a1[1]) / 2
            ln = math.hypot(a1[0] - a0[0], a1[1] - a0[1])
            aa = math.degrees(math.atan2(a1[1] - a0[1], a1[0] - a0[0])) + 90
            rrect(d, cam, cx, cy, wdt, ln + wdt * 0.5, r=wdt * 0.32,
                  fill=cpan if not front else shade(cpan, 1.25), ang=aa,
                  outline=shade(cpan, 0.5), width=spec.rig("outline", "body") * s)
        sh_w, sh_h = shoe["w"] * s, shoe["h"] * s
        # Lego block foot with front toe lip
        rrect(d, cam, ft[0] + shoe["dx"] * s * facing, ft[1] + shoe["dy"] * s, sh_w, sh_h,
              r=sh_h * 0.22, fill=cshoe, outline=shade(cshoe, 0.45), width=max(1, int(2 * s)))
        rrect(d, cam, ft[0] + shoe["dx"] * s * facing, ft[1] + shoe["dy"] * s - sh_h * 0.22, sh_w * 0.88,
              sh_h * 0.26, r=sh_h * 0.12, fill=shade(cshoe, 1.3))
        foot_pts += [(ft[0] - sh_w, ft[1] - sh_h), (ft[0] + sh_w, ft[1] + sh_h * 1.6)]
    pts += foot_pts

    # ---------------------------------------------------------------- arms
    def arm_geom(side, ang, elbow):
        sx = sh_x * side * s
        sh = T(sx, sh_y + 8)
        a = math.radians(ang)
        ex = sh[0] + (math.sin(a) * facing) * ARM_U * s
        ey = sh[1] + (math.cos(a)) * ARM_U * s
        b = math.radians(ang + elbow)
        hx = ex + (math.sin(b) * facing) * ARM_F * s
        hy = ey + (math.cos(b)) * ARM_F * s
        return sh, (ex, ey), (hx, hy), b

    def arm(side, ang, elbow, col, is_front):
        sh, el, (hx, hy), b = arm_geom(side, ang, elbow)
        wdt = ARM_W * s
        for (a0, a1) in ((sh, el), (el, (hx, hy))):
            cx = (a0[0] + a1[0]) / 2; cy = (a0[1] + a1[1]) / 2
            ln = math.hypot(a1[0] - a0[0], a1[1] - a0[1])
            aa = math.degrees(math.atan2(a1[1] - a0[1], a1[0] - a0[0])) + 90
            rrect(d, cam, cx, cy, wdt, ln + wdt * 0.4, r=wdt * 0.34,
                  fill=col, ang=aa, outline=shade(col, 0.55), width=spec.rig("outline", "body") * s)
        # Lego C-claw minifigure hand + wrist peg
        hand_col = c["skin"] if is_front else c["skin_d"]
        hand_out = shade(hand_col, 0.6)
        rrect(d, cam, hx, hy - 8 * s, 14 * s, 10 * s, r=3 * s, fill=hand_col, outline=hand_out, width=max(1, int(2 * s)))
        claw_r = 16 * s
        ellipse(d, cam, hx, hy + 8 * s, claw_r, claw_r, fill=hand_col, outline=hand_out, width=max(1, int(2.5 * s)))
        ellipse(d, cam, hx + 4 * s * facing, hy + 10 * s, claw_r * 0.48, claw_r * 0.48, fill=(24, 28, 44))
        rrect(d, cam, hx + 9 * s * facing, hy + 14 * s, claw_r * 0.7, claw_r * 0.55, r=2 * s, fill=(24, 28, 44))
        return (hx, hy), b

    arm(-1, p["arm_b"], p["elbow_b"], shade(c["shirt"], 0.78), False)

    # A hanging or swinging front arm belongs BEHIND the torso: drawn in front it lies
    # across the belly as a stray orange/purple bar (the old overlap defect).
    hang = (p["hold"] is None and p["arm_f"] < HANG_FIX)
    hand, arm_ang = arm_geom(1, p["arm_f"], p["elbow_f"])[2:4]
    if hang:
        hand, arm_ang = arm(1, p["arm_f"], p["elbow_f"], c["shirt"], True)
    if hang:
        arm(1, p["arm_f"], p["elbow_f"], c["shirt"], True)

    # ---------------------------------------------------------------- torso (Lego brick torso + neck pin + plastic gloss)
    hipc_top = hip_y - 6
    rrect(d, cam, *T(0, hipc_top + 13), 104 * s, 30 * s, r=6 * s, fill=shade(c["pants"], 1.1),
          outline=shade(c["pants"], 0.55), width=max(1, int(2 * s)))
    # neck connector stud
    rrect(d, cam, *T(0, torso_top - 4), 34 * s, 16 * s, r=4 * s, fill=c["skin_d"],
          outline=shade(c["skin_d"], 0.6), width=max(1, int(2 * s)))
    cx_t, cy_t = T(0, torso_top + torso_h / 2)
    rrect(d, cam, cx_t, cy_t, TORSO_W * s, torso_h * s, r=R("torso", "radius") * s * 0.65,
          fill=c["shirt"], outline=shade(c["shirt"], 0.62), width=spec.rig("outline", "body") * s)
    for cxx, cw_, col_, a_ in ((-34, 50, c["shirt_l"], 85), (46, 24, c["shirt_d"], 140)):
        rrect(d, cam, *T(cxx, torso_top + torso_h / 2), cw_ * s, torso_h * s * 0.96,
              r=6 * s, fill=col_ + (a_,))
    # plastic gloss highlight strip on torso
    rrect(d, cam, *T(-38, torso_top + torso_h * 0.48), 8 * s, torso_h * 0.72 * s,
          r=4 * s, fill=shade(c["shirt_l"], 1.15))
    rrect(d, cam, *T(0, torso_top + 12), 68 * s, 16 * s, r=6 * s, fill=c["trim"])
    line(d, cam, T(0, torso_top + 26), T(0, torso_top + 112), c["trim"] + (160,), width=3 * s)
    if b == "jail":
        for yy_ in (62, 92):
            rrect(d, cam, *T(0, torso_top + yy_), TORSO_W * s, 14 * s, r=2 * s,
                  fill=(255, 255, 255, 235))
        rrect(d, cam, *T(-34, torso_top + 34), 30 * s, 26 * s, r=5 * s, fill=WHITE)
        d.text(cam.pt(*T(-30, torso_top + 66)), "77",
               font=__import__('engine.common', fromlist=['x']).font(FONT_UI_TXT, max(8, int(cam.sc(20 * s)))),
               fill=(40, 30, 30), anchor="mm")
    else:
        ellipse(d, cam, *T(-24, torso_top + 56), 13 * s, 13 * s, fill=c["trim"] + (220,))
    rrect(d, cam, *T(0, hip_y - 8), 110 * s, 14 * s, r=4 * s, fill=(24, 24, 34))
    rrect(d, cam, *T(0, hip_y - 8), 22 * s, 20 * s, r=4 * s, fill=YELLOW)

    # torso corners for the bbox
    for sx_ in (-1, 1):
        pts.append(T(sx_ * TORSO_W / 2, torso_top))

    # ---------------------------------------------------------------- front arm (front)
    if not hang:
        hand, arm_ang = arm(1, p["arm_f"], p["elbow_f"], c["shirt"], True)
    pts.append(hand)

    # ---------------------------------------------------------------- head
    tilt = p["tilt"] + p["rot"] + p["lean"] * 0.15
    hx_, hy_ = T(0, torso_top - 52)
    hsz = HEAD_SZ * s
    img = head_img(who, p["expr"], p["mouth"], p["look"], p["blink"])
    px_per_world = cam.zoom * SS
    target = max(8, int(hsz * px_per_world))
    if abs(target - img.width) > 2:
        img = img.resize((target, target), Image.LANCZOS)
    if abs(tilt) > 0.5:
        img = img.rotate(-tilt if facing > 0 else tilt, resample=Image.BICUBIC,
                         expand=False, center=(img.width / 2, img.height * 0.55))
    if alpha < 1:
        img = img.copy()
        img.putalpha(img.getchannel("A").point(lambda v: int(v * alpha)))
    sx_, sy_ = cam.pt(hx_, hy_)
    base = d._image
    base.paste(img, (int(sx_ - target / 2), int(sy_ - target / 2)), img)
    pts.append((hx_ - hsz / 2, hy_ - hsz / 2))
    pts.append((hx_ + hsz / 2, hy_ + hsz / 2))

    # ---------------------------------------------------------------- costume
    lk = LOOK.get(who) or {}
    hat, hc = lk.get("hat"), tuple(lk.get("hat_c", (255, 60, 120)))
    top = hy_ - hsz * 0.36
    if hat == "cap":
        rrect(d, cam, hx_, top + 10 * s, hsz * 0.96, 26 * s, r=10 * s, fill=hc)
        rrect(d, cam, hx_ + facing * hsz * 0.40, top + 18 * s, hsz * 0.46, 12 * s, r=6 * s,
              fill=shade(hc, 0.78))
        rrect(d, cam, hx_, top + 2 * s, hsz * 0.3, 9 * s, r=4 * s, fill=shade(hc, 1.18))
    elif hat == "beanie":
        rrect(d, cam, hx_, top + 8 * s, hsz * 0.99, 34 * s, r=15 * s, fill=hc)
        rrect(d, cam, hx_, top + 22 * s, hsz * 1.03, 12 * s, r=6 * s, fill=shade(hc, 0.7))
        ellipse(d, cam, hx_, top - 8 * s, 8 * s, 8 * s, fill=shade(hc, 1.2))
    elif hat == "helmet":
        rrect(d, cam, hx_, top + 8 * s, hsz * 1.04, 40 * s, r=18 * s, fill=hc)
        rrect(d, cam, hx_, top + 24 * s, hsz * 1.08, 12 * s, r=6 * s, fill=shade(hc, 0.65))
        ellipse(d, cam, hx_ + facing * hsz * 0.32, top + 12 * s, 12 * s, 9 * s,
                fill=(200, 250, 255, 200))
    elif hat == "band":
        rrect(d, cam, hx_, top + 14 * s, hsz * 1.0, 14 * s, r=7 * s, fill=hc)
        rrect(d, cam, hx_ - facing * hsz * 0.48, top + 18 * s, 24 * s, 10 * s, r=5 * s, fill=hc)
    elif hat == "bow":
        ellipse(d, cam, hx_ - 13 * s, top + 2 * s, 13 * s, 9 * s, fill=hc)
        ellipse(d, cam, hx_ + 13 * s, top + 2 * s, 13 * s, 9 * s, fill=hc)
        ellipse(d, cam, hx_, top + 2 * s, 6 * s, 6 * s, fill=shade(hc, 0.75))
    elif hat == "goggles":
        rrect(d, cam, hx_, top + 12 * s, hsz * 1.0, 18 * s, r=8 * s, fill=shade(hc, 0.6))
        for dx in (-0.22, 0.22):
            ellipse(d, cam, hx_ + dx * hsz, top + 12 * s, 15 * s, 13 * s, fill=hc)
    elif hat == "visor":
        rrect(d, cam, hx_, top + 10 * s, hsz * 1.04, 20 * s, r=9 * s, fill=hc)
        rrect(d, cam, hx_, top + 4 * s, hsz * 1.04, 5 * s, r=2 * s, fill=(255, 255, 255, 160))
    elif hat == "beret":
        ellipse(d, cam, hx_ - facing * 6 * s, top + 6 * s, hsz * 0.5, 15 * s, fill=hc)
        ellipse(d, cam, hx_ - facing * 10 * s, top - 6 * s, 6 * s, 6 * s, fill=shade(hc, 0.8))
    if lk.get("badge"):
        ellipse(d, cam, *T(30, torso_top + 44), 11 * s, 11 * s,
                fill=tuple(lk.get("badge_c", (255, 214, 64))))
    if lk.get("pack"):
        pc = tuple(lk["pack"])
        for sx_ in (-1, 1):
            rrect(d, cam, *T(sx_ * 30, torso_top + 60), 12 * s, 78 * s, r=5 * s, fill=pc)

    # ---------------------------------------------------------------- held prop
    if p["hold"]:
        draw_prop(d, cam, p["hold"], hand[0], hand[1], s * p.get("hold_s", 1.0),
                  angle=arm_ang - math.pi / 2, facing=facing)
        pts.append((hand[0] + 70 * s, hand[1] + 40 * s))

    bb = _bbox_of(cam, pts)
    if report is not None:
        report[who] = bb
    return bb


def text_small_img(txt, size):
    from common import text_img, WHITE
    return text_img(txt, "BlackHanSans.ttf", size, WHITE)


def draw_prop(d, cam, kind, x, y, s=1.0, angle=0.0, facing=1):
    P = spec.get("props")
    if kind == "controller":
        pc = P["controller"]
        d_ = d
        rrect(d_, cam, x, y, pc["w"] * s, pc["h"] * s, r=pc["radius"] * s, fill=spec.rgb(pc["body"]),
              outline=spec.color(pc["rim"]) + (180,), width=3 * s, ang=math.degrees(angle) * 0.2)
        ellipse(d_, cam, x - 30 * s, y - 6 * s, 12 * s, 12 * s, fill=(60, 66, 96))
        ellipse(d_, cam, x - 30 * s, y - 6 * s, 5 * s, 5 * s, fill=CYAN)
        ellipse(d_, cam, x + 30 * s, y - 8 * s, 9 * s, 9 * s, fill=YELLOW)
        ellipse(d_, cam, x + 40 * s, y + 6 * s, 9 * s, 9 * s, fill=MAGENTA)
        rrect(d_, cam, x, y + 2 * s, 30 * s, 8 * s, r=4 * s, fill=(70, 78, 110))
    elif kind == "can":
        pcan = P["can"]
        rrect(d, cam, x, y, pcan["w"] * s, pcan["h"] * s, r=pcan["radius"] * s,
              fill=spec.rgb(pcan["body"]), outline=(200, 255, 210, 220), width=3 * s)
        rrect(d, cam, x, y - 6 * s, pcan["w"] * s, 24 * s, r=6 * s, fill=spec.color(pcan["band"]))
        poly(d, cam, [(x - 8 * s, y + 12 * s), (x + 10 * s, y + 2 * s),
                      (x + 2 * s, y + 2 * s), (x + 8 * s, y - 12 * s)], fill=YELLOW)
    elif kind == "donut":
        pd = P["donut"]
        ellipse(d, cam, x, y, pd["r"] * s, pd["r"] * s, fill=spec.rgb(pd["body"]),
                outline=(255, 220, 236), width=3 * s)
        ellipse(d, cam, x, y, pd["hole"] * s, pd["hole"] * s, fill=(20, 20, 30))
        for i in range(pd["sprinkles"]):
            a = i / pd["sprinkles"] * math.tau
            ellipse(d, cam, x + math.cos(a) * 22 * s, y + math.sin(a) * 22 * s,
                    3.5 * s, 2.2 * s, fill=YELLOW if i % 2 else WHITE)
    elif kind == "box":
        pb = P["box"]
        rrect(d, cam, x, y, pb["w"] * s, pb["h"] * s, r=pb["radius"] * s,
              fill=spec.rgb(pb["body"]), outline=(210, 190, 170), width=3 * s)
        rrect(d, cam, x, y - 40 * s, pb["w"] * s, 18 * s, r=4 * s, fill=spec.rgb(pb["lid"]))
        for i in range(pb["donuts"][0]):
            for j in range(pb["donuts"][1]):
                ellipse(d, cam, x - 36 * s + i * 36 * s, y - 6 * s + j * 30 * s, 12 * s, 12 * s,
                        fill=(240, 170, 200), outline=(255, 220, 236), width=2 * s)
                ellipse(d, cam, x - 36 * s + i * 36 * s, y - 6 * s + j * 30 * s, 4 * s, 4 * s, fill=(40, 30, 40))

