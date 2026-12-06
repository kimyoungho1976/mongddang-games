"""Screen-space HUD: series badge, synced subtitles, PPL callouts, end card."""
import math
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from .common import (W, H, font, text_img, paste_center, clamp, lerp, smooth,
                    ease_out, ease_out_back, rrect, ellipse, poly, INK, CYAN,
                    MAGENTA, YELLOW, WHITE, ORANGE, RED, VIOLET, LIME, PURPLE)

F_TITLE = "BlackHanSans.ttf"
F_UI = "NotoSansKR.ttf"


def _rrect(d, box, r, fill=None, outline=None, width=3):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def badge(base, t, lang="kr", ep=3, series_kr="\ub85c\ubc31\uc2a4 3\ubc30\uc18d \ud0c8\ucd9c", series_en="ROBLOX ESCAPE 3X"):
    d = ImageDraw.Draw(base, "RGBA")
    name = series_kr if lang == "kr" else series_en
    im = text_img(name, F_TITLE, 38, (255, 255, 255), 0, pad=6)
    ep_t = text_img("EP.%03d" % ep, F_TITLE, 32, (20, 10, 30), 0, pad=8)
    x0, y0 = 36, 54
    inner = 18 + im.width + 16 + ep_t.width + 20 + 14
    x1, y1 = x0 + max(300, inner), y0 + 74
    _rrect(d, [x0, y0, x1, y1], 20, fill=(10, 12, 30, 205), outline=CYAN + (210,), width=3)
    d.line([x0 + 14, y1 - 8, x1 - 14, y1 - 8], fill=MAGENTA + (150,), width=3)
    base.paste(im, (x0 + 18, y0 + 12), im)
    cw = ep_t.width + 18
    cx = x1 - cw - 10
    _rrect(d, [cx, y0 + 12, x1 - 10, y1 - 12], 12, fill=MAGENTA)
    base.paste(ep_t, (int(cx + 6), y0 + 18), ep_t)

    # right 3X chip
    cx1 = W - 36
    bx0 = cx1 - 206
    _rrect(d, [bx0, 54, cx1, 54 + 74], 20, fill=(10, 12, 30, 205), outline=YELLOW + (220,), width=3)
    lx, ly = bx0 + 34, 91
    d.polygon([(lx + 6, ly - 26), (lx - 12, ly + 4), (lx + 2, ly + 4), (lx - 6, ly + 28),
               (lx + 16, ly - 6), (lx + 2, ly - 6)], fill=YELLOW)
    im3 = text_img("3X", F_TITLE, 46, YELLOW, 0, pad=6)
    base.paste(im3, (bx0 + 56, 66), im3)
    im4 = text_img("\ubc30\uc18d" if lang == "kr" else "SPEED", F_UI, 21, (255, 255, 255, 230), 0, pad=4)
    base.paste(im4, (bx0 + 128, 98), im4)

    prog = clamp(t / 50.0)
    d.rectangle([36, 140, W - 36, 144], fill=(255, 255, 255, 40))
    d.rectangle([36, 140, 36 + (W - 72) * prog, 144], fill=CYAN + (190,))


def _seg_width(f, s):
    return f.getlength(s)


def subtitle(base, text, who=None, lang="kr", y=1580, appear=1.0, accent=CYAN,
             speaker=None):
    """text may contain *highlighted* parts"""
    if appear <= 0 or not text:
        return
    d = ImageDraw.Draw(base, "RGBA")
    parts = []
    hi = False
    for chunk in text.split("*"):
        if chunk:
            parts.append((chunk, hi))
        hi = not hi

    # choose font size to fit one or two lines
    size = 66
    maxw = W - 150
    while size > 40:
        f = font(F_TITLE, size)
        tw = sum(_seg_width(f, s) for s, _ in parts)
        if tw <= maxw:
            break
        size -= 2
    f = font(F_TITLE, size)
    # wrap if needed
    lines = [[]]
    cur = 0
    for s, is_hi in parts:
        words = s.split(" ")
        for wi, wd in enumerate(words):
            piece = wd + (" " if wi < len(words) - 1 else "")
            wl = _seg_width(f, piece)
            if cur + wl > maxw and cur > 0:
                lines.append([])
                cur = 0
            lines[-1].append((piece, is_hi))
            cur += wl
    lines = [ln for ln in lines if ln]
    lh = int(size * 1.18)
    block_h = lh * len(lines)
    pad = 26
    panel_w = int(max(sum(_seg_width(f, s) for s, _ in ln) for ln in lines)) + pad * 2
    panel_w = min(W - 40, max(panel_w, 320))
    top = y - block_h - pad
    a = int(235 * appear)
    # band gradient behind
    band = Image.new("RGBA", (W, 260), (0, 0, 0, 0))
    bd = ImageDraw.Draw(band)
    for i in range(260):
        al = int(150 * (i / 259) ** 1.4)
        bd.line([(0, i), (W, i)], fill=(4, 6, 18, al))
    base.paste(band, (0, H - 260 - 30), band)
    # panel
    px0 = (W - panel_w) // 2
    _rrect(d, [px0, top, px0 + panel_w, top + block_h + pad * 2 - 8], 22,
           fill=(8, 10, 26, int(200 * appear)), outline=(255, 255, 255, int(40 * appear)), width=2)
    d.rectangle([px0 + 18, top + 16, px0 + 24, top + block_h + pad * 1.4], fill=accent + (int(230 * appear),))
    yy = top + pad
    for ln in lines:
        tw = sum(_seg_width(f, s) for s, _ in ln)
        xx = (W - tw) / 2
        for s, is_hi in ln:
            fill = (255, 226, 90) if is_hi else (255, 255, 255)
            d.text((xx, yy), s, font=f, fill=fill + (int(255 * appear),),
                   stroke_width=max(2, size // 22), stroke_fill=(10, 8, 20, int(240 * appear)))
            xx += _seg_width(f, s)
        yy += lh
    # speaker tag
    if speaker:
        f2 = font(F_UI, 26)
        tw = f2.getlength(speaker) + 26
        tx = (W - panel_w) / 2 + 14
        ty = top - 34
        _rrect(d, [tx, ty, tx + tw, ty + 36], 12, fill=(accent[0], accent[1], accent[2], int(230 * appear)))
        d.text((tx + 13, ty + 3), speaker, font=f2, fill=(12, 10, 22, int(255 * appear)))


def ppl_card(base, t, dur, name, price, lang="kr", icon="controller", price_note="예시가"):
    """floating hand-drawn product card, slides in at t=0.15, out at dur-0.25"""
    if t < 0.12 or t > dur - 0.05:
        return
    kin = clamp((t - 0.12) / 0.3)
    kout = clamp((t - (dur - 0.35)) / 0.3)
    xoff = (1 - ease_out_back(kin)) * -420 + ease_out(kout) * -460
    alpha = min(clamp(kin * 2), 1 - kout)
    cw, ch = 560, 200
    x0, y0 = 22 + xoff, 1250
    card = Image.new("RGBA", (cw + 20, ch + 20), (0, 0, 0, 0))
    d = ImageDraw.Draw(card, "RGBA")
    # hand drawn wobbly border (two passes)
    def wobble(pts, amp, seed):
        out = []
        for i, (x, y) in enumerate(pts):
            j1 = math.sin(i * 2.3 + seed) * amp
            j2 = math.cos(i * 1.7 + seed * 1.7) * amp
            out.append((x + j1, y + j2))
        return out
    body = [(8, 8), (cw - 8, 14), (cw - 2, ch - 10), (10, ch - 2)]
    d.polygon(wobble(body, 3, 1.7), fill=(12, 14, 34, 226))
    d.line(wobble(body, 3, 1.7) + [wobble(body, 3, 1.7)[0]], fill=(255, 214, 64, 235), width=5)
    d.line(wobble([(12, 12), (cw - 12, 17), (cw - 6, ch - 14), (14, ch - 6)], 2.4, 3.1) * 2,
           fill=(255, 255, 255, 90), width=2)
    # AD chip
    d.rounded_rectangle([16, 14, 74, 48], radius=8, fill=(255, 62, 72, 235))
    d.text((30, 17), "AD", font=font(F_UI, 24), fill=(255, 255, 255, 255))
    # icon plate
    d.rounded_rectangle([20, 44, 156, 180], radius=18, fill=(26, 30, 62, 255),
                        outline=(90, 240, 255, 160), width=3)
    _icon(d, icon, 88, 112)
    # name
    fsz = 38
    while fsz > 22 and font(F_TITLE, fsz).getlength(name) > cw - 200:
        fsz -= 2
    f1 = font(F_TITLE, fsz)
    d.text((176, 40 + (38 - fsz) // 2), name, font=f1, fill=(255, 255, 255, 255))
    # price
    f2 = font(F_TITLE, 48)
    d.text((176, 88), price, font=f2, fill=(255, 214, 64, 255))
    f3 = font(F_UI, 22)
    note = "예시가" if lang == "kr" else "sample"
    d.text((176 + f2.getlength(price) + 8, 110), note, font=f3, fill=(255, 255, 255, 150))
    # link line
    d.text((176, 148), "고정댓글 링크 →" if lang == "kr" else "pinned comment →",
           font=font(F_UI, 28), fill=(90, 240, 255, 255))
    # arrow badge
    d.polygon([(cw - 56, 150), (cw - 24, 168), (cw - 56, 186)], fill=(255, 214, 64, 235))
    card = card.rotate(-1.5, resample=Image.BICUBIC, expand=True)
    if alpha < 1:
        card.putalpha(card.getchannel("A").point(lambda v: int(v * alpha)))
    base.paste(card, (int(x0), int(y0)), card)


def _icon(d, kind, cx, cy):
    if kind == "controller":
        d.rounded_rectangle([cx - 62, cy - 30, cx + 62, cy + 30], radius=22, fill=(40, 44, 70),
                            outline=(90, 240, 255, 220), width=3)
        d.ellipse([cx - 42, cy - 12, cx - 22, cy + 8], fill=(90, 240, 255, 230))
        d.ellipse([cx + 18, cy - 16, cx + 34, cy], fill=(255, 214, 64, 235))
        d.ellipse([cx + 34, cy + 2, cx + 50, cy + 18], fill=(255, 45, 149, 235))
        d.rounded_rectangle([cx - 14, cy - 4, cx + 10, cy + 6], radius=4, fill=(120, 130, 160))
    elif kind == "donut":
        d.ellipse([cx - 54, cy - 54, cx + 54, cy + 54], fill=(240, 160, 195),
                  outline=(255, 226, 240), width=4)
        d.ellipse([cx - 20, cy - 20, cx + 20, cy + 20], fill=(20, 22, 40))
        for i in range(8):
            a = i / 8 * math.tau
            d.ellipse([cx + math.cos(a) * 34 - 5, cy + math.sin(a) * 34 - 3,
                       cx + math.cos(a) * 34 + 5, cy + math.sin(a) * 34 + 3],
                      fill=(255, 214, 64) if i % 2 else (255, 255, 255))
    elif kind == "can":
        d.rounded_rectangle([cx - 26, cy - 58, cx + 26, cy + 58], radius=12, fill=(30, 220, 120),
                            outline=(220, 255, 230), width=3)
        d.rounded_rectangle([cx - 26, cy - 28, cx + 26, cy + 2], radius=6, fill=(255, 45, 149))
        d.polygon([(cx - 10, cy - 10), (cx + 14, cy - 22), (cx + 4, cy - 22), (cx + 12, cy - 44)],
                  fill=(255, 214, 64))
    elif kind == "headset":
        d.arc([cx - 58, cy - 62, cx + 58, cy + 34], 180, 360, fill=(90, 240, 255, 235), width=10)
        d.rounded_rectangle([cx - 68, cy - 14, cx - 40, cy + 40], radius=10, fill=(60, 66, 110, 255),
                            outline=(90, 240, 255, 200), width=3)
        d.rounded_rectangle([cx + 40, cy - 14, cx + 68, cy + 40], radius=10, fill=(60, 66, 110, 255),
                            outline=(90, 240, 255, 200), width=3)
        d.line([cx - 54, cy + 34, cx - 20, cy + 56], fill=(255, 45, 149, 230), width=6)
    elif kind == "phone":
        d.rounded_rectangle([cx - 42, cy - 60, cx + 42, cy + 60], radius=12, fill=(30, 34, 58, 255),
                            outline=(90, 240, 255, 220), width=4)
        d.rounded_rectangle([cx - 32, cy - 46, cx + 32, cy + 34], radius=6, fill=(120, 240, 255, 150))
        d.ellipse([cx - 8, cy + 42, cx + 8, cy + 54], fill=(255, 255, 255, 200))
    elif kind == "sneaker":
        d.polygon([(cx - 62, cy + 26), (cx - 20, cy + 26), (cx + 10, cy - 10), (cx + 40, cy + 6),
                   (cx + 66, cy + 26)], fill=(240, 240, 248))
        d.rectangle([cx - 66, cy + 26, cx + 68, cy + 44], fill=(90, 240, 255))
        for i in range(3):
            d.line([cx - 34 + i * 16, cy + 18, cx - 6 + i * 16, cy + 2], fill=(60, 66, 96), width=4)
    elif kind == "snack":
        d.rounded_rectangle([cx - 30, cy - 58, cx + 30, cy + 58], radius=8, fill=(40, 44, 70, 255),
                            outline=(255, 214, 64, 220), width=4)
        d.rectangle([cx - 30, cy - 20, cx + 30, cy + 18], fill=(255, 138, 0, 230))
        d.text((cx - 16, cy - 14), "PRO", font=font(F_UI, 20), fill=(20, 20, 30, 255))
        d.line([cx - 30, cy + 40, cx + 30, cy - 40], fill=(255, 255, 255, 60), width=3)
    elif kind == "tool":
        d.line([cx - 44, cy + 44, cx + 30, cy - 40], fill=(200, 206, 220), width=12)
        d.ellipse([cx + 12, cy - 56, cx + 52, cy - 16], outline=(255, 214, 64, 240), width=10)
        d.rectangle([cx - 58, cy + 26, cx - 30, cy + 54], fill=(90, 240, 255, 220))
    elif kind == "lantern":
        d.rounded_rectangle([cx - 26, cy - 20, cx + 26, cy + 50], radius=8, fill=(255, 220, 120, 220))
        d.rectangle([cx - 34, cy - 34, cx + 34, cy - 18], fill=(60, 66, 96))
        d.rectangle([cx - 34, cy + 48, cx + 34, cy + 62], fill=(60, 66, 96))
        d.arc([cx - 20, cy - 66, cx + 20, cy - 26], 180, 360, fill=(200, 206, 220), width=6)
    elif kind == "bag":
        d.rounded_rectangle([cx - 40, cy - 34, cx + 40, cy + 56], radius=14, fill=(40, 44, 70, 255),
                            outline=(90, 240, 255, 220), width=4)
        d.arc([cx - 26, cy - 60, cx + 26, cy - 6], 180, 360, fill=(255, 214, 64), width=6)
        d.rectangle([cx - 16, cy + 6, cx + 16, cy + 24], fill=(255, 45, 149, 220))
    elif kind == "pad":
        d.rounded_rectangle([cx - 44, cy - 44, cx + 44, cy + 44], radius=12, fill=(30, 34, 58, 255),
                            outline=(90, 240, 255, 220), width=4)
        d.ellipse([cx - 26, cy - 26, cx + 26, cy + 26], outline=(255, 214, 64, 230), width=5)
        d.ellipse([cx - 8, cy - 8, cx + 8, cy + 8], fill=(255, 45, 149, 230))
    elif kind == "car":
        d.rounded_rectangle([cx - 62, cy - 18, cx + 62, cy + 26], radius=14, fill=(60, 66, 110))
        d.rounded_rectangle([cx - 34, cy - 40, cx + 20, cy - 10], radius=10, fill=(120, 240, 255, 160))
        d.ellipse([cx - 54, cy + 16, cx - 28, cy + 34], fill=(90, 240, 255))
        d.ellipse([cx + 26, cy + 16, cx + 52, cy + 34], fill=(90, 240, 255))


def question_pop(base, t, x=W * 0.5, y=H * 0.44, size=330, alpha=1.0):
    if t < 0:
        return
    k = clamp(t / 0.26)
    sc = 0.3 + 0.7 * ease_out_back(k)
    wob = math.sin(t * 18) * 4
    im = text_img("?!", F_TITLE, 260, (255, 214, 64), 16, (24, 8, 30), pad=30)
    sh = text_img("?!", F_TITLE, 260, (255, 45, 149), 16, (24, 8, 30), pad=30)
    paste_center(base, sh, x + 18 * sc, y + 16 * sc, alpha=0.85 * alpha, angle=10 + wob * 0.4, scale=sc)
    paste_center(base, im, x, y, alpha=alpha, angle=-6 + wob, scale=sc)


def endcard(base, t, lang="kr", dur=2.0, title_kr="\ub85c\ubc31\uc2a4 3\ubc30\uc18d \ud0c8\ucd9c",
            title_en="ROBLOX ESCAPE 3X", ep=3, next_kr="", next_en=""):
    """final CTA card, fades in over 0.35s"""
    if t < 0:
        return
    a = clamp(t / 0.35)
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov, "RGBA")
    for i in range(H):
        al = int(150 * a * (i / H) ** 0.6)
        d.line([(0, i), (W, i)], fill=(4, 4, 16, al))
    base.paste(ov, (0, 0), ov)

    d.rounded_rectangle([16, 540, W - 16, 1290], radius=34, fill=(6, 6, 18, int(228 * a)))
    k = ease_out_back(clamp(t / 0.45))
    title = title_kr if lang == "kr" else title_en
    size = 92
    while size > 44 and text_img(title, F_TITLE, size, (255, 255, 255), 10, (30, 10, 40), pad=30).width > W - 90:
        size -= 6
    im = text_img(title, F_TITLE, size, (255, 255, 255), 10, (30, 10, 40), pad=30)
    paste_center(base, im, W / 2, 680, alpha=a, scale=0.8 + 0.2 * k)
    im2 = text_img("EP.%03d" % ep, F_TITLE, 60, (20, 10, 26), 0, pad=14)
    d2 = ImageDraw.Draw(base, "RGBA")
    d2.rounded_rectangle([W / 2 - im2.width / 2 - 14, 780, W / 2 + im2.width / 2 + 14, 872],
                         radius=16, fill=MAGENTA + (int(240 * a),))
    base.paste(im2, (int(W / 2 - im2.width / 2), 788), im2)

    cta = "\uad6c\ub3c5\ud558\uba74 \ubb38 \uc5f4\ub9bc!" if lang == "kr" else "SUBSCRIBE = DOOR OPENS"
    im3 = text_img(cta, F_TITLE, 80, (255, 214, 64), 12, (30, 10, 40), pad=30)
    paste_center(base, im3, W / 2, 1020, alpha=a, scale=0.85 + 0.15 * k)
    sub = next_kr if lang == "kr" else next_en
    if sub:
        im4 = text_img(sub, F_UI, 40, (200, 240, 255), 0, pad=10)
        paste_center(base, im4, W / 2, 1140, alpha=a)
    d3 = ImageDraw.Draw(base, "RGBA")
    for i in range(9):
        x = W / 2 - 260 + i * 65
        d3.rectangle([x, 1290, x + 10, 1370], fill=(255, 45, 149, int(70 * a)))
