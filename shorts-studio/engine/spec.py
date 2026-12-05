"""spec.py - single loader/validator for spec.json (the only place fixed values live).

Every drawing module (chars / hud / stage / scenes) reads its numbers from here, so a
colour, a block size or a safe-area constant can never drift from scene to scene.
"""
import json
import os

W_DIR = os.path.dirname(os.path.abspath(__file__))
SPEC_PATH = os.path.join(W_DIR, "spec.json")
SPEC = json.load(open(SPEC_PATH, encoding="utf-8"))


# ------------------------------------------------------------------ palette ---
def rgb(v):
    """accept [r,g,b] or '#rrggbb' -> tuple"""
    if isinstance(v, (list, tuple)):
        return tuple(int(x) for x in v)
    s = v.lstrip("#")
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


def color(name):
    """named palette colour -> (r,g,b)"""
    return rgb(SPEC["palette"][name])


def col(v):
    """named colour or [r,g,b] -> (r,g,b)"""
    return color(v) if isinstance(v, str) else rgb(v)


PAL = {k: rgb(v) for k, v in SPEC["palette"].items()}


# --------------------------------------------------------------- characters ---
def char(who):
    """palette dict in the shape chars.py wants (rgb tuples; trim/accent resolved)"""
    c = SPEC["characters"][who]
    out = {}
    for k, v in c.items():
        if k in ("role", "eyes", "voice", "height_px"):
            continue
        out[k] = col(v) if not isinstance(v, str) else color(v)
    return out


CHARS = {k: char(k) for k in SPEC["characters"]}


# ------------------------------------------------------------------ helpers ---
def get(path, default=None):
    """spec.get('rig.head.size')"""
    node = SPEC
    for part in path.split("."):
        if not isinstance(node, dict) or part not in node:
            if default is not None:
                return default
            raise KeyError(path)
        node = node[part]
    return node


def rig(*path, default=None):
    node = SPEC["rig"]
    for p in path:
        if p not in node:
            if default is not None:
                return default
            raise KeyError("rig." + ".".join(path))
        node = node[p]
    return node


def cam_preset(name):
    return SPEC["camera"]["presets"][name]


def bg_stops(key):
    stops = SPEC["backgrounds"][key]
    return [(p, rgb(c)) for p, c in stops]


def fonts():
    return SPEC["meta"]["font_title"], SPEC["meta"]["font_ui"]


# --------------------------------------------------------------- validation ---
def validate():
    """fail loudly on a spec that would silently produce inconsistent frames."""
    errs = []
    meta = SPEC["meta"]
    cw, chh = meta["canvas"]["w"], meta["canvas"]["h"]
    if cw != 1080 or chh != 1920:
        errs.append("canvas must be 1080x1920")
    if abs(meta["duration_s"] / meta["cut_length_s"] - 25) > 1e-6:
        errs.append("duration_s / cut_length_s must be 25 cuts")
    for name, c in SPEC["characters"].items():
        for key in ("skin", "skin_d", "skin_l", "shirt", "shirt_d", "shirt_l",
                    "pants", "shoe", "hair", "hair_d", "trim", "accent"):
            if key not in c:
                errs.append(f"char {name}: missing {key}")
        for key in ("skin", "shirt", "hair"):
            v = c.get(key)
            if not (isinstance(v, list) and len(v) == 3 and all(0 <= x <= 255 for x in v)):
                errs.append(f"char {name}: {key} not rgb")
    r = SPEC["rig"]
    if r["head"]["size"] + r["torso"]["w"] <= 0:
        errs.append("rig: degenerate")
    if not (r["head"]["cy"] < r["torso"]["top"] < r["hip"]["belt_y"]):
        errs.append("rig: head/torso/hip order broken")
    cam = SPEC["camera"]
    if cam["zoom"]["min"] > cam["zoom"]["max"]:
        errs.append("camera zoom limits inverted")
    if cam["fit"]["safe_x"][0] >= cam["fit"]["safe_x"][1]:
        errs.append("camera safe_x inverted")
    if SPEC["typography"]["subtitle"]["size_min"] > SPEC["typography"]["subtitle"]["size_max"]:
        errs.append("subtitle size range inverted")
    for key, stops in SPEC["backgrounds"].items():
        for p, c in stops:
            if not (0 <= p <= 1) or len(c) != 3:
                errs.append(f"background {key}: bad stop")
    return errs


if __name__ == "__main__":
    e = validate()
    print("spec ok" if not e else "\n".join(e))
