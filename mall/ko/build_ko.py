#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
몽땅 컴퍼니몰 — 한국어 카테고리 10개 사이트 생성기 (GitHub Pages)

입력 : mall/data.json            (통합몰 상품 원본: 쿠팡 파트너스 + 토스 쉐어링크 + KDP + 게임/앱)
출력 : mall/ko/index.html        (한국어 카테고리 허브)
       mall/ko/<slug>/index.html (카테고리 사이트 10개)
       mall/ko/style.css         (10개 사이트 공용 스타일)

실행 (저장소 맨 위에서):
    python3 mall/ko/build_ko.py

2026-12-09 개편: 카테고리 사이트 10개를 "한 화면 고정 + 가로 슬라이드 쇼룸"으로 바꿨습니다.
  · body 는 100dvh, 세로 스크롤 없음
  · 가운데 : 다이아몬드(마름모 ◆) 5슬롯 쇼케이스 — 중앙에 우리 KDP 책 1권, 전후좌우에 책/상품 4개
  · 맨 아래 : 광고 바 형태로 고정된 가로 상품 슬라이더 (◀ ▶ + 스와이프 + 페이지 점)
  · 실제 출간된 KDP 책 6권만 사용하고, 가격·쪽수·판형은 data.json 의 확인된 값만 씁니다.
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))          # mall/ko
MALL = os.path.dirname(HERE)                               # mall
DATA = os.path.join(MALL, "data.json")
BASE = "https://kimyoungho1976.github.io/mongddang-games/mall/ko/"
CSSV = "20261210a"   # style.css 를 고치면 이 값을 바꿔 주세요(브라우저 옛 파일 방지)

# ── 카테고리 10개 정의 ───────────────────────────────────────────────
EXTRA_TILE = """<a class="tile" href="./car/" style="--accent:#2F6F4E">
  <span class="tn">자동차 · 장기렌트 안내</span>
  <span class="tc">읽을거리</span>
  <span class="tl">상담 전에 정해야 하는 5가지 — 선납금·계약기간·주행거리·보험 포함 여부·심사 조건. 같은 조건으로 견적을 받아야 비교가 됩니다.</span>
  <span class="tb">바로 열기 →</span>
</a>"""

CATS = [
    dict(slug="fashion", name="패션·잡화", short="패션·잡화", accent="#34568B",
         lead="겨울 패딩부터 양말·가방·운동화까지, 매일 손이 가는 것만 골랐습니다.",
         hint="겨울 패딩"),
    dict(slug="beauty", name="뷰티·스킨케어", short="뷰티", accent="#A6396E",
         lead="크림·세럼·클렌징·쿠션. 끝까지 쓰게 되는 것들만 모았습니다.",
         hint="수분 크림"),
    dict(slug="food", name="식품·간식", short="식품·간식", accent="#C2571A",
         lead="계란·채소·고기부터 과자·빵·커피까지, 장바구니에 자주 올리는 것들.",
         hint="냉동 간편식"),
    dict(slug="health", name="건강·영양제", short="건강", accent="#2E7D5B",
         lead="닭가슴살·두유·고단백 간식. 먹으면서 챙기는 단백질과 영양입니다.",
         hint="단백질 쉐이크"),
    dict(slug="living", name="생활·주방", short="생활·주방", accent="#5B7A3A",
         lead="세제·물티슈·화장지부터 냄비·밀폐용기·정리용품까지, 살림 한 번에.",
         hint="주방 정리"),
    dict(slug="tech", name="가전·IT 주변기기", short="가전·IT", accent="#1F6F8B",
         lead="노트북 가방·충전기·케이블·스마트 플러그부터 무선 시계·멀티쿠커까지, 책상과 집 안의 작은 기기.",
         hint="노트북 거치대"),
    dict(slug="under10k", name="만원 이하 알뜰템", short="만원이하", accent="#B0501F",
         lead="1만 원 이하로 살 수 있는 것만 모았습니다. 커피·과자·생활용품처럼 자주 사는 것부터.",
         hint="만원 이하 생활용품"),
    dict(slug="toss", name="토스특가·인기템", short="토스특가", accent="#2F55B5",
         lead="토스쇼핑에서 지금 특가로 나온 상품을 쉐어링크로 모았습니다. 누르면 토스쇼핑으로 바로 갑니다.",
         hint="토스쇼핑 특가"),
    dict(slug="books", name="KDP 도서·동화책", short="KDP 도서", accent="#B98423",
         lead="직접 만든 아마존 KDP 컬러링북·그림책, 그리고 양장본 에세이입니다. 표지를 누르면 아마존으로 갑니다.",
         hint="coloring book"),
    dict(slug="games", name="무료게임·미니앱", short="게임·미니앱", accent="#6A4CE0",
         lead="설치도 회원가입도 없이 바로 하는 무료 게임 6종과, 토스 앱에서 여는 무료 미니앱 7종.",
         hint="무료 게임"),
]
PRICE_CAP = 10000   # '만원 이하 알뜰템' 기준

HEALTH_KW = ["닭가슴살", "고단백", "단백질", "두유", "유산균", "비타민", "오메가", "홍삼",
             "프로틴", "오트밀", "곤약", "저당", "루테인", "마그네슘", "칼슘", "효소",
             "밀크씨슬", "비오틴", "영양", "제로"]
IT_KW = ["노트북", "충전", "케이블", "콘센트", "스마트폰", "스마트 알약통", "USB", "무선 마우스"]

# ── 우리 KDP 책 6권 (data.json books 섹션 = 실제 출간 완료된 책만) ──────
# ⚠️ 여기에 책을 추가할 때는 아마존 판매 페이지가 실제로 열리는 것만 넣습니다.
BOOK_LINE = {
    # slug: (한 줄 소개, 강조 카피)
    "gift-of-ordinary-days": ("평범한 하루를 알아차리는 에세이 24편",
                              "오늘 지나간 하루를, 한 편의 글로 다시 만나는 24일"),
    "light-you-keep": ("우리를 만든 사람들에 대한 에세이 24편",
                       "떠올리면 따뜻한 사람이 한 명쯤은 있으실 겁니다"),
    "cozy-valentine": ("하트 머그·컵케이크·토끼와 곰, 굵은 선 50장",
                       "굵은 선 50장 — 한 장이면 끝나는 20분"),
    "goodnight-little-cloud": ("아기 구름 핍의 잠자리 그림책",
                               "잠들기 전 5분, 구름 위에서 별을 세는 이야기"),
    "magical-europe": ("에펠탑·성·운하를 요정과 함께, 104쪽",
                       "집에서 떠나는 104쪽 유럽 여행"),
    "wonderful-asia": ("정자·등불·연못을 담은 104쪽",
                       "정자와 등불, 연못까지 — 104쪽 아시아 여행"),
}

# 카테고리별 쇼케이스 배정: 가운데 책, 전후좌우 슬롯(책/상품), 한 줄 카피
#   sats 순서 = 위, 왼쪽, 오른쪽, 아래
SHELF = {
    "fashion":   dict(center="cozy-valentine", top="goodnight-little-cloud",
                      picks=(0, 1), bottom="light-you-keep",
                      line="패딩 안쪽에 손난로 하나. 저녁엔 20분짜리 취미 하나."),
    "beauty":    dict(center="light-you-keep", top="cozy-valentine",
                      picks=(0, 1), bottom="gift-of-ordinary-days",
                      line="바르는 것보다 오래 남는 건, 나를 만든 사람들의 이야기."),
    "food":      dict(center="gift-of-ordinary-days", top="goodnight-little-cloud",
                      picks=(0, 1), bottom="light-you-keep",
                      line="오늘 저녁 한 끼가 기억이 되는 건, 그 자리에 누가 있었기 때문."),
    "health":    dict(center="goodnight-little-cloud", top="gift-of-ordinary-days",
                      picks=(0, 1), bottom="cozy-valentine",
                      line="잠을 지키는 귀마개, 그리고 잠들기 전 5분."),
    "living":    dict(center="magical-europe", top="gift-of-ordinary-days",
                      picks=(0, 1), bottom="cozy-valentine",
                      line="집에서 떠나는 104쪽 유럽 여행. 청소기 돌린 다음 페이지."),
    "tech":      dict(center="wonderful-asia", top="light-you-keep",
                      picks=(0, 1), bottom="goodnight-little-cloud",
                      line="화면을 끄고 넘기는 104쪽. 가전보다 조용한 밤."),
    "under10k":  dict(center="cozy-valentine", top="goodnight-little-cloud",
                      picks=(0, 1), bottom="magical-europe",
                      line="만원으로 바꾸는 저녁 20분. 색연필 한 자루만 있으면."),
    "toss":      dict(center="goodnight-little-cloud", top="cozy-valentine",
                      picks=(0, 1), bottom="gift-of-ordinary-days",
                      line="오늘의 특가 옆에, $3.99짜리 잠자리 책 한 권."),
    "books":     dict(center="gift-of-ordinary-days", top="light-you-keep",
                      picks=(), bottom="cozy-valentine",
                      line="우리가 쓰고 그린 책 6권. 지금 아마존에서 살 수 있는 것만 모았습니다."),
    "games":     dict(center="wonderful-asia", top="cozy-valentine",
                      picks=(0, 1), bottom="goodnight-little-cloud",
                      line="게임 한 판 대신 한 장. 104쪽을 한 장씩 끝내는 재미."),
}
# 책 페이지는 전후좌우도 모두 책으로 (상품 없이)
BOOK_SATS = {"books": ("light-you-keep", "cozy-valentine", "magical-europe", "goodnight-little-cloud")}

STARTER_TITLE = "🔥 자취·대학생·고시생 갓성비 20종"
STARTER_NOTE = ("자취·고시생 코너 상품은 쿠팡 파트너스 활동의 일환으로, 링크를 통한 구매가 발생하면 "
                "일정액의 수수료를 제공받습니다. 가격·재고는 2026년 12월 8일 조회 값이니 결제 전에 쿠팡에서 확인하세요.")

DISCLOSURE = ("쿠팡 파트너스·토스쇼핑 쉐어링크 활동으로 일정액의 수수료를 받습니다 · "
              "가격·재고는 각 사이트에서 확인하세요")


def esc(s):
    return (str("" if s is None else s)
            .replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace('"', "&quot;").replace("'", "&#39;"))


def won(v):
    try:
        return "{:,}원".format(int(v))
    except (TypeError, ValueError):
        return ""


def img_path(src):
    """data.json 의 이미지 경로를 카테고리 페이지 기준 상대경로로 바꿉니다."""
    if not src:
        return ""
    if src.startswith("http://") or src.startswith("https://"):
        return src
    return "../../" + src.lstrip("./")


def classify(data):
    secs = {s["id"]: s for s in data["sections"]}
    items = secs["all"]["items"]
    bucket = {c["slug"]: [] for c in CATS}

    for it in items:
        if it.get("starter"):
            continue
        cat = it.get("cat") or ""
        name = it.get("name") or ""
        if cat == "식품":
            slug = "health" if any(k in name for k in HEALTH_KW) else "food"
        elif cat in ("생활·살림", "주방"):
            slug = "tech" if any(k in name for k in IT_KW) else "living"
        elif cat == "뷰티·관리":
            slug = "beauty"
        elif cat == "패션·잡화":
            slug = "tech" if any(k in name for k in IT_KW) else "fashion"
        elif cat == "가전·디지털":
            slug = "tech"
        else:
            slug = "living"
        if "알약통" in name or "자동 디스펜서" in name:
            slug = "tech"
        bucket[slug].append(it)

    cheap = [x for x in items if x.get("price") and int(x["price"]) <= PRICE_CAP]
    cheap.sort(key=lambda x: (-(x.get("disc") or 0), x["price"], x.get("n") or 0))
    bucket["under10k"] = cheap

    for slug in bucket:
        if slug in ("books", "games", "toss"):
            continue
        bucket[slug].sort(key=lambda x: (0 if x.get("img") else 1, x.get("n") or 0))
    bucket["toss"] = sorted(secs["toss"]["items"], key=lambda x: (0 if x.get("img") else 1, x.get("n") or 0))
    bucket["books"] = secs["books"]["items"]
    bucket["games"] = secs["games"]["items"] + secs["apps"]["items"]
    return bucket, secs


def shade(hexcolor, factor=0.82):
    h = hexcolor.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    r, g, b = (max(0, min(255, int(v * factor))) for v in (r, g, b))
    return "#%02X%02X%02X" % (r, g, b)


# ── HTML 조각 ────────────────────────────────────────────────────────
def head_html(cat, books_by_slug, title=None, desc=None):
    t = title or ("%s — 몽땅 컴퍼니몰" % cat["name"])
    d = desc or cat["lead"]
    url = BASE + cat["slug"] + "/"
    return """<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>{title}</title>
<meta name="description" content="{desc}" />
<meta name="theme-color" content="{accent}" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="몽땅 컴퍼니몰" />
<meta property="og:title" content="{title}" />
<meta property="og:description" content="{desc}" />
<meta property="og:url" content="{url}" />
<meta property="og:image" content="https://kimyoungho1976.github.io/mongddang-games/mall/assets/og-mall.png" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="canonical" href="{url}" />
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23D64A28'/%3E%3Ctext x='32' y='46' font-size='38' text-anchor='middle' fill='%23fff' font-family='sans-serif'%3E몽%3C/text%3E%3C/svg%3E" />
<link rel="stylesheet" href="../style.css?v={cssv}" />
<style>:root{{--accent:{accent};--accent-d:{accent_d}}}</style>
</head>
<body class="fx">
""".format(title=esc(t), desc=esc(d), url=esc(url), cssv=CSSV,
           accent=cat["accent"], accent_d=shade(cat["accent"]))


def header_html(cat):
    nav = "".join(
        '<a href="../{slug}/"{cur}>{name}</a>'.format(
            slug=c["slug"], name=esc(c["short"]),
            cur=' aria-current="page"' if c["slug"] == cat["slug"] else "")
        for c in CATS)
    nav += '<a href="../../qna/">궁금증 해결</a>'
    return """<header class="hd">
  <div class="hd-in">
    <a class="mark" href="../../" aria-label="몽땅 컴퍼니몰 통합몰로">몽</a>
    <div class="brand">
      <a class="bn" href="../">몽땅 컴퍼니몰</a>
      <span>한국어 카테고리 · <b>{name}</b></span>
    </div>
    <a class="all-btn" href="../../">통합몰</a>
  </div>
  <nav class="cats" aria-label="카테고리 10개">{nav}</nav>
</header>
<div class="disc"><span>{disc}</span></div>
""".format(name=esc(cat["name"]), nav=nav, disc=esc(DISCLOSURE))


def book_meta(b):
    """책 카드/쇼케이스에 쓰는 사실 정보. data.json 값만 사용합니다."""
    slug = b["slug"]
    ko, line = BOOK_LINE.get(slug, (b.get("ko", ""), b.get("name", "")))
    price = b.get("price") or "가격은 아마존에서 확인"
    return dict(slug=slug, name=b["name"], ko=ko, line=line,
                spec=b.get("spec", ""), price=price,
                url=b.get("url", ""), img=img_path(b.get("img")),
                alt=b.get("imgAlt") or b["name"], brand=b.get("brand", ""))


def diamond_html(cat, center, sats):
    """가운데 책 1권 + 전후좌우 4슬롯 다이아몬드 쇼케이스."""
    c = book_meta(center)
    sat_html = []
    pos = ["s-top", "s-left", "s-right", "s-bottom"]
    for i, s in enumerate(sats):
        sat_html.append("""<a class="sat {pos}" href="{url}" target="_blank" rel="nofollow sponsored noopener">
    <span class="sat-img">{thumb}</span>
    <span class="sat-t">{label}</span>
  </a>""".format(pos=pos[i], url=esc(s["url"]), thumb=s["thumb"], label=esc(s["label"])))
    return """<section class="show" aria-label="이 사이트의 주인공 책">
  <div class="hero-row">
  <div class="leftcol">
  <p class="kick">◆ 오늘 이 사이트의 주인공 · 우리가 만든 책</p>
  <div class="dm">
    {sats}
    <a class="core" href="{url}" target="_blank" rel="noopener nofollow sponsored">
      <span class="core-img"><img src="{img}" alt="{alt} 표지" width="400" height="530" /></span>
      <span class="core-badge">◆ 아마존에서 판매 중</span>
    </a>
  </div>
  </div>
  <div class="copy">
    <p class="shelfname">{shelf}</p>
    <h2>{name}</h2>
    <p class="q">{line}</p>
    <p class="meta">{spec}{price_bit}</p>
    <a class="cta" href="{url}" target="_blank" rel="noopener nofollow sponsored">아마존에서 보기 <b>↗</b></a>
  </div>
  </div>
</section>
""".format(sats="".join(sat_html), url=esc(c["url"]), img=esc(c["img"]), alt=esc(c["alt"]),
           shelf=esc(cat["name"]), name=esc(c["name"]), line=esc(c["line"]), spec=esc(c["spec"]),
           price_bit=(" · %s" % esc(c["price"])) if c["price"] else "")


def sat_book(b):
    m = book_meta(b)
    return dict(url=m["url"], label=_short(m["name"]),
                thumb='<img src="%s" alt="%s 표지" loading="lazy" width="200" height="265" />'
                      % (esc(m["img"]), esc(m["alt"])))


def _short(name):
    """마름모 배지 폭(약 105px, 8.5px 글자)에 한 줄로 들어가게 줄입니다."""
    n = name.replace(" Coloring Book", "").replace(": Bold & Easy", "")
    n = re.sub(r",\s*\d+\s*(개|매|g|ml|L|cm|m|입|팩|세트|롤|장|정|호|kg|p|P).*$", "", n)
    def w(t):
        return sum(2 if ord(ch) > 0x2E80 else 1 for ch in t)
    if w(n) <= 22:
        return n
    out = ""
    for ch in n:
        if w(out + ch) > 20:
            break
        out += ch
    return out.rstrip(" ,·-") + "…"


def sat_item(it, src_default="coupang"):
    img = img_path(it.get("img"))
    if img:
        thumb = '<img src="%s" alt="%s" loading="lazy" width="200" height="200" />' % (
            esc(img), esc(it.get("imgAlt") or it["name"]))
    else:
        thumb = '<span class="sat-ph" aria-hidden="true">◆</span>'
    return dict(url=it["url"], label=_short(it["name"]), thumb=thumb)


def card_item(it, group, src_default="coupang"):
    """아래 광고 바의 상품 카드 (가로 슬라이드)."""
    src = it.get("source") or src_default
    img = img_path(it.get("img"))
    if img:
        thumb = '<img src="%s" alt="%s" loading="lazy" width="300" height="300" />' % (
            esc(img), esc(it.get("imgAlt") or it["name"]))
    else:
        big = ("%s%%" % it["disc"]) if it.get("disc") else "특가"
        small = won(it.get("price")) if it.get("price") else esc((it.get("cat") or "")[:6])
        thumb = ('<span class="noimg"><b class="bigoff">%s</b><span class="pmini">%s</span></span>'
                 % (esc(big), esc(small)))
    off = '<span class="aoff">%s%%</span>' % it["disc"] if it.get("disc") else ""
    price = ("<b>%s</b>" % won(it["price"])) if it.get("price") else "<i>가격 확인</i>"
    origin = "<s>%s</s>" % won(it["origin"]) if it.get("origin") and it.get("price") else ""
    tag = "토스쇼핑" if src == "toss" else "쿠팡"
    rel = "nofollow sponsored noopener"
    return """<a class="acard" data-group="{group}" href="{url}" target="_blank" rel="{rel}">
  <span class="aimg{noimg_class}">{thumb}{off}</span>
  <span class="aname">{name}</span>
  <span class="aprice">{price}{origin}</span>
  <span class="asrc">{tag}</span>
</a>""".format(group=group, url=esc(it["url"]), rel=rel, thumb=thumb, off=off,
               noimg_class=" noimg-bg" if not img else "",
               name=esc(it["name"]), price=price, origin=origin, tag=tag)


def card_book(b, group="books"):
    m = book_meta(b)
    return """<a class="acard bk" data-group="{group}" href="{url}" target="_blank" rel="noopener nofollow sponsored">
  <span class="aimg"><img src="{img}" alt="{alt} 표지" loading="lazy" width="300" height="397" /></span>
  <span class="aname">{name}</span>
  <span class="aprice"><b>{price}</b></span>
  <span class="asrc">KDP · 아마존</span>
</a>""".format(group=group, url=esc(m["url"]), img=esc(m["img"]), alt=esc(m["alt"]),
               name=esc(m["name"]), price=esc(m["price"]))


def card_game(g, group="games", kind="무료 게임"):
    img = img_path(g.get("img"))
    thumb = ('<img src="%s" alt="%s 화면" loading="lazy" width="300" height="188" />'
             % (esc(img), esc(g["name"]))) if img else '<span class="ph" aria-hidden="true">◆</span>'
    badge = '<span class="aoff">{}</span>'.format(esc(g["badge"])) if g.get("badge") else ""
    inner = """<span class="aimg">{thumb}{badge}</span>
  <span class="aname">{name}</span>
  <span class="aprice"><i>{desc}</i></span>
  <span class="asrc">{kind}</span>""".format(thumb=thumb, badge=badge,
               name=esc(g["name"]), desc=esc(g.get("desc") or ""), kind=esc(kind))
    if g.get("url"):
        return '<a class="acard gm" data-group="%s" href="%s" target="_blank" rel="noopener">%s</a>' % (
            group, esc(g["url"]), inner)
    # 주소가 아직 없는 미니앱은 링크 없이 안내 카드로 (없는 링크를 만들지 않습니다)
    return '<div class="acard gm" data-group="%s">%s<span class="asrc">토스 앱에서 검색</span></div>' % (group, inner)


def adbar(groups, note=""):
    """화면 맨 아래 고정 광고 바 — 가로 슬라이드 + ◀▶ + 페이지 점."""
    chips = []
    cards = []
    for g in groups:
        chips.append('<button class="chip{on}" type="button" data-g="{key}">{label}<em>{n}</em></button>'.format(
            on=" on" if g is groups[0] else "", key=esc(g["key"]), label=esc(g["label"]), n=len(g["cards"])))
        cards.extend(g["cards"])
    return """<aside class="adbar" aria-label="카테고리 인기 상품·우리 책 가로 슬라이드">
  <div class="ab-hd">
    <div class="chips" id="chips">{chips}</div>
    <span class="ab-cnt" id="abCnt"></span>
    <div class="dots" id="dots"></div>
  </div>
  <div class="ab-body">
    <button class="arw l" type="button" aria-label="왼쪽으로">◀</button>
    <div class="track" id="track" tabindex="0">{cards}</div>
    <button class="arw r" type="button" aria-label="오른쪽으로">▶</button>
  </div>
</aside>
""".format(chips="".join(chips), cards="".join(cards))


def page(cat, body, data):
    html = head_html(cat, {}) + header_html(cat) + body + SCRIPT + "\n</body>\n</html>\n"
    return html


# ── 페이지 본문 ──────────────────────────────────────────────────────
def shelf_page(cat, items, groups, books, source_default="coupang"):
    rule = SHELF[cat["slug"]]
    center = books[rule["center"]]
    sats = []
    if cat["slug"] in BOOK_SATS:
        for s in BOOK_SATS[cat["slug"]]:
            sats.append(sat_book(books[s]))
    else:
        sats.append(sat_book(books[rule["top"]]))
        for idx in rule["picks"]:
            if idx < len(items):
                sats.append(sat_item(items[idx], source_default))
        sats.append(sat_book(books[rule["bottom"]]))
    # 슬롯 순서: 위, 왼쪽, 오른쪽, 아래
    if cat["slug"] not in BOOK_SATS and len(sats) < 4:
        while len(sats) < 4:
            sats.append(sat_book(books["cozy-valentine"]))
    return diamond_html(cat, center, sats[:4]) + adbar(groups)


def main():
    data = json.load(open(DATA, encoding="utf-8"))
    bucket, secs = classify(data)
    books = {b["slug"]: b for b in secs["books"]["items"] if b.get("status") == "published"}
    starter_items = secs.get("starter", {}).get("items", [])
    starter_cards = [card_item(it, "starter") for it in starter_items]
    book_cards = [card_book(b) for b in secs["books"]["items"] if b.get("status") == "published"]

    open(os.path.join(HERE, "style.css"), "w", encoding="utf-8").write(CSS)
    open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(hub_html(data, bucket))

    made = []
    for cat in CATS:
        slug = cat["slug"]
        if slug == "books":
            items = []
            groups = [
                dict(key="books", label="우리 책", cards=book_cards),
                dict(key="starter", label="책상 준비물", cards=starter_cards),
            ]
            body = shelf_page(cat, [], groups, books)
        elif slug == "games":
            g = [card_game(x, "games", "무료 게임") for x in secs["games"]["items"]]
            a = [card_game(x, "apps", "토스 미니앱") for x in secs["apps"]["items"]]
            groups = [
                dict(key="games", label="무료 게임", cards=g),
                dict(key="apps", label="토스 미니앱", cards=a),
                dict(key="books", label="우리 책", cards=book_cards),
            ]
            body = shelf_page(cat, secs["games"]["items"], groups, books)
        else:
            src = "toss" if slug == "toss" else "coupang"
            items = bucket[slug]
            groups = [
                dict(key="shop", label="이 사이트 인기", cards=[card_item(it, "shop", src) for it in items]),
                dict(key="starter", label="자취·고시생 20", cards=starter_cards),
                dict(key="books", label="우리 책", cards=book_cards),
            ]
            body = shelf_page(cat, items, groups, books, src)
        html = page(cat, body, data)
        out = os.path.join(HERE, slug)
        os.makedirs(out, exist_ok=True)
        open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(html)
        made.append((slug, cat["name"], len(bucket[slug]), BASE + slug + "/"))

    print("%-10s %-18s %5s  %s" % ("slug", "카테고리", "상품", "URL"))
    for slug, name, n, url in made:
        print("%-10s %-18s %5d  %s" % (slug, name, n, url))
    print("\n책 %d권 · 스타터 %d종 · 합계 배치 %d건" %
          (len(books), len(starter_items), sum(len(bucket[c["slug"]]) for c in CATS)))


def hub_html(data, bucket):
    tiles = []
    for c in CATS:
        n = len(bucket[c["slug"]])
        unit = "권" if c["slug"] == "books" else ("종" if c["slug"] == "games" else "개")
        tiles.append("""<a class="tile" href="./{slug}/" style="--accent:{accent}">
  <span class="tn">{name}</span>
  <span class="tc">{n}{unit}</span>
  <span class="tl">{lead}</span>
  <span class="tb">바로 열기 →</span>
</a>""".format(slug=c["slug"], accent=c["accent"], name=esc(c["name"]), n=n, unit=unit,
               lead=esc(c["lead"])))
    total = len({s["id"]: s for s in data["sections"]}["all"]["items"])
    return """<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>몽땅 컴퍼니몰 한국어 카테고리 — 10개 사이트</title>
<meta name="description" content="몽땅 컴퍼니몰 한국어 카테고리 10개. 패션·뷰티·식품·건강·생활·가전·IT·토스특가·KDP도서·무료게임을 주제별 사이트로 나눠 담았습니다." />
<meta name="theme-color" content="#D64A28" />
<link rel="canonical" href="{base}" />
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23D64A28'/%3E%3Ctext x='32' y='46' font-size='38' text-anchor='middle' fill='%23fff' font-family='sans-serif'%3E몽%3C/text%3E%3C/svg%3E" />
<link rel="stylesheet" href="style.css?v={cssv}" />
<style>:root{{--accent:#D64A28;--accent-d:#A93314}}</style>
</head>
<body>
<header class="hd">
  <div class="hd-in">
    <a class="mark" href="../" aria-label="통합몰로">몽</a>
    <div class="brand">
      <a class="bn" href="../">몽땅 컴퍼니몰</a>
      <span>한국어 카테고리 <b>10개 사이트</b></span>
    </div>
    <a class="all-btn" href="../">통합몰</a>
  </div>
</header>
<main>
  <div class="notice">
    <p><b>쿠팡 파트너스 고지</b> {coupang}</p>
    <p><b>토스 쉐어링크 고지</b> {toss}</p>
  </div>
  <div class="hero">
    <p class="crumb"><a href="../">통합몰</a></p>
    <h1>한국어 카테고리 10개 사이트</h1>
    <p class="lead">통합몰에 모아 둔 한국 상품 {n}개를 주제별로 나눴습니다.
      어느 사이트를 들어가도 가운데에는 우리가 만든 책 한 권, 아래에는 그 카테고리 상품이
      가로로 넘어가는 광고 바가 고정되어 있습니다.</p>
  </div>
  <section class="tiles">{tiles}</section>
</main>
<footer>
  <div class="f-in">
    <div class="f-note">
      <p><b>대가성 고지</b> {coupang}</p>
      <p>{toss}</p>
    </div>
    <p class="f-meta">
      <b>몽땅 컴퍼니몰</b> — 운영 (주)몽땅컴퍼니 · 문의
      <a href="https://litt.ly/habasa" target="_blank" rel="noopener">litt.ly/habasa</a><br />
      <a href="../">통합몰(전체 상품)</a> · <a href="../en/">English store</a><br />
      {price}
    </p>
  </div>
</footer>
</body>
</html>
""".format(base=BASE, cssv=CSSV, coupang=esc(data["notices"]["coupang"]),
           toss=esc(data["notices"]["toss"]), n=total, tiles="".join(tiles) + EXTRA_TILE,
           price=esc(data["notices"].get("price", "")))


SCRIPT = """<script>
(function(){
  var track = document.getElementById('track');
  if(!track) return;
  var dots = document.getElementById('dots'), cnt = document.getElementById('abCnt');
  var chips = document.getElementById('chips');
  var cards = Array.prototype.slice.call(track.children);

  function visible(){
    return cards.filter(function(c){ return !c.hidden; });
  }
  function pageW(){ return Math.max(1, track.clientWidth - 2); }
  function pageCount(){
    var v = visible();
    if(!v.length) return 1;
    var per = Math.max(1, Math.floor(track.clientWidth / (v[0].offsetWidth + 8)));
    return Math.max(1, Math.ceil(v.length / per));
  }
  function curPage(){
    return Math.round(track.scrollLeft / pageW());
  }
  function paintDots(){
    var n = pageCount(), i;
    dots.innerHTML = '';
    for(i = 0; i < n; i++){
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'dot' + (i === curPage() ? ' on' : '');
      b.setAttribute('aria-label', (i+1) + '번째 화면');
      b.dataset.i = i;
      dots.appendChild(b);
    }
    if(cnt) cnt.textContent = (Math.min(curPage()+1, n)) + ' / ' + n;
  }
  function goTo(i){
    var n = pageCount();
    i = Math.max(0, Math.min(n - 1, i));
    track.scrollTo({left: i * pageW(), behavior: 'smooth'});
  }
  dots.addEventListener('click', function(e){
    var d = e.target.closest('.dot'); if(d) goTo(+d.dataset.i);
  });
  var arrows = document.querySelectorAll('.arw');
  Array.prototype.forEach.call(arrows, function(b){
    b.addEventListener('click', function(){
      goTo(curPage() + (b.classList.contains('r') ? 1 : -1));
    });
  });
  track.addEventListener('scroll', function(){
    var n = pageCount(), c = Math.max(0, Math.min(n - 1, curPage()));
    Array.prototype.forEach.call(dots.children, function(d, i){ d.classList.toggle('on', i === c); });
    if(cnt) cnt.textContent = (c + 1) + ' / ' + n;
  }, {passive: true});

  /* 마우스로 끌어서 넘기기 (터치 스와이프는 브라우저 기본 스크롤) */
  var down = false, sx = 0, sl = 0;
  track.addEventListener('mousedown', function(e){
    down = true; sx = e.pageX; sl = track.scrollLeft; track.classList.add('grab');
  });
  window.addEventListener('mouseup', function(){ down = false; track.classList.remove('grab'); });
  track.addEventListener('mousemove', function(e){
    if(!down) return; e.preventDefault(); track.scrollLeft = sl - (e.pageX - sx);
  });
  track.addEventListener('keydown', function(e){
    if(e.key === 'ArrowRight'){ e.preventDefault(); goTo(curPage() + 1); }
    if(e.key === 'ArrowLeft'){ e.preventDefault(); goTo(curPage() - 1); }
  });

  if(chips){
    (function(){
      var first = chips.querySelector('.chip.on') || chips.querySelector('.chip');
      if(first){
        var g0 = first.dataset.g;
        cards.forEach(function(c){ c.hidden = (c.dataset.group !== g0); });
      }
    })();
    chips.addEventListener('click', function(e){
      var b = e.target.closest('.chip'); if(!b) return;
      Array.prototype.forEach.call(chips.querySelectorAll('.chip'), function(x){
        x.classList.toggle('on', x === b);
      });
      var g = b.dataset.g;
      cards.forEach(function(c){ c.hidden = (c.dataset.group !== g); });
      track.scrollLeft = 0;
      paintDots();
    });
  }
  window.addEventListener('resize', paintDots);
  paintDots();
})();
</script>"""


CSS = r"""/* 몽땅 컴퍼니몰 — 한국어 카테고리 10개 사이트 공용 스타일
   2026-12-09: 카테고리 페이지는 한 화면 고정 + 가로 슬라이드 쇼룸 (body.fx) */
:root{
  --ink:#161C2B; --ink2:#3B4453; --muted:#6C7484; --line:#E9DECC; --bg:#FBF6EE; --card:#fff;
  --accent:#D64A28; --accent-d:#A93314; --gold:#C98A16;
  --r:15px; --shadow:0 1px 2px rgba(22,28,43,.05), 0 10px 22px -18px rgba(22,28,43,.5);
  --maxw:1080px;
  --sat:clamp(44px,13vw,64px);
  --core:min(44vw,25vh);
  --bar:clamp(178px,23vh,228px);
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);line-height:1.5;
  font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif;
  -webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit}
img{display:block}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* ───── 공통 헤더 ───── */
.hd{position:sticky;top:0;z-index:40;background:rgba(251,246,238,.97);backdrop-filter:blur(10px) saturate(1.3);
  border-bottom:1px solid var(--line)}
.hd-in{display:flex;align-items:center;gap:9px;padding:8px 12px 6px;max-width:var(--maxw);margin:0 auto}
.mark{width:34px;height:34px;flex:0 0 auto;border-radius:10px;display:grid;place-items:center;
  background:linear-gradient(145deg,#E4593A,#A93314);color:#fff;font-size:18px;font-weight:800;
  box-shadow:0 5px 12px -6px rgba(214,74,40,.85)}
.brand{min-width:0;flex:1}
.brand .bn{display:block;font-size:16.5px;font-weight:800;letter-spacing:-.5px;line-height:1.15}
.brand span{display:block;font-size:10.5px;color:var(--muted);margin-top:2px;letter-spacing:-.2px;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.brand span b{color:var(--accent-d)}
.all-btn{flex:0 0 auto;font-size:11.5px;font-weight:800;border:1px solid var(--line);background:#fff;
  border-radius:9px;padding:6px 10px;color:var(--ink2)}
.cats{display:flex;gap:5px;overflow-x:auto;padding:0 10px 8px;scrollbar-width:none;max-width:var(--maxw);margin:0 auto}
.cats::-webkit-scrollbar{display:none}
.cats a{flex:0 0 auto;font-size:12.5px;font-weight:700;color:var(--ink2);padding:5px 9px;border-radius:8px;
  background:#fff;border:1px solid var(--line);letter-spacing:-.3px;white-space:nowrap}
.cats a[aria-current="page"]{background:var(--accent);border-color:var(--accent);color:#fff}

/* ───── 한 화면 고정 본문 ───── */
body.fx{height:100dvh;overflow:hidden;display:flex;flex-direction:column;position:fixed;inset:0}
body.fx .hd{position:static;flex:0 0 auto}
body.fx .hd-in{padding:5px 11px 3px}
body.fx .mark{width:28px;height:28px;border-radius:9px;font-size:15px}
body.fx .brand .bn{font-size:14px}
body.fx .brand span{display:none}
body.fx .all-btn{padding:4px 8px;font-size:10.5px}
body.fx .cats{padding:0 8px 5px;gap:4px}
body.fx .cats a{font-size:11px;padding:3.5px 7px;border-radius:7px}
.disc{flex:0 0 auto;background:#FFF7EA;border-bottom:1px solid #F0DBB8;padding:3px 10px;
  font-size:9px;line-height:1.35;color:#6B5636;text-align:center;letter-spacing:-.1px;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.disc b{color:#8A5B0F}
body.fx main.stage{flex:1 1 auto;min-height:0;max-width:none;margin:0;padding:0;display:flex;flex-direction:column}

/* ───── 다이아몬드 쇼케이스 ───── */
.show{flex:1 1 auto;min-height:0;display:flex;flex-direction:column;align-items:center;
  justify-content:center;gap:4px;padding:4px 10px 2px;position:relative;overflow:hidden;
  background:radial-gradient(120% 80% at 50% 0%,#FFF9EE 0%,rgba(255,249,238,0) 60%)}
.hero-row{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;min-height:0}
.leftcol{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;min-height:0}
.kick{margin:0;font-size:9.5px;font-weight:800;color:var(--accent-d);letter-spacing:.02em;
  background:#fff;border:1px solid var(--line);border-radius:999px;padding:2.5px 10px;white-space:nowrap}
.dm{position:relative;flex:0 1 auto;min-height:0;display:grid;
  grid-template-columns:var(--sat) var(--core) var(--sat);
  grid-template-rows:auto auto auto;justify-content:center;justify-items:center;align-items:center;
  column-gap:clamp(6px,2vw,18px);row-gap:1px;margin:2px 0}
.dm::before{content:"";position:absolute;left:50%;top:50%;width:calc(var(--core) * 1.42);
  height:calc(var(--core) * 1.42);transform:translate(-50%,-50%) rotate(45deg);
  border:1px dashed rgba(201,138,22,.45);border-radius:10px;pointer-events:none}
.dm::after{content:"";position:absolute;left:50%;top:50%;width:86%;height:86%;transform:translate(-50%,-50%);
  background:radial-gradient(closest-side,rgba(201,138,22,.18),rgba(201,138,22,0));pointer-events:none}
.core{position:relative;z-index:3;display:block;width:var(--core);filter:drop-shadow(0 12px 22px rgba(22,28,43,.28))}
.core-img{display:block;aspect-ratio:400/530;border-radius:6px;overflow:hidden;background:#EFE7D9;
  box-shadow:0 0 0 3px #fff,0 0 0 4px var(--accent)}
.core-img img{width:100%;height:100%;object-fit:cover}
.core-badge{position:absolute;left:50%;bottom:6px;transform:translateX(-50%);white-space:nowrap;
  background:var(--accent);color:#fff;font-size:8px;font-weight:800;letter-spacing:-.2px;
  padding:2px 7px;border-radius:999px;box-shadow:0 4px 10px -4px rgba(0,0,0,.5)}
.sat{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;gap:2px;
  width:calc(var(--sat) * 1.7);min-width:0}
.sat-img{width:var(--sat);height:var(--sat);background:#fff;border:1px solid var(--line);
  display:grid;place-items:center;overflow:hidden;
  clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);
  box-shadow:0 6px 14px -8px rgba(22,28,43,.6);transition:transform .18s ease}
.sat-img img{width:100%;height:100%;object-fit:cover}
.sat-ph{display:block;line-height:1;font-size:18px;color:var(--accent);opacity:.45}
.sat-t{display:block;font-size:8.5px;line-height:1.25;color:var(--ink2);font-weight:700;text-align:center;
  letter-spacing:-.2px;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media(hover:hover){.sat:hover .sat-img{transform:scale(1.07)}}
.sat.s-top{grid-area:1/2;flex-direction:column-reverse}
.sat.s-left{grid-area:2/1}
.core{grid-area:2/2}
.sat.s-right{grid-area:2/3}
.sat.s-bottom{grid-area:3/2}
.copy{flex:0 0 auto;text-align:center;max-width:min(100%,560px);padding:0 4px}
.copy .shelfname{margin:0 0 1px;font-size:8.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#9AA0AB}
.copy h2{margin:0;font-size:clamp(13px,3.6vw,19px);font-weight:900;letter-spacing:-.6px;line-height:1.22}
.copy .q{margin:3px 0 0;font-size:clamp(10px,2.7vw,12.5px);color:var(--ink2);line-height:1.42;
  letter-spacing:-.2px;font-weight:600}
.copy .meta{margin:2px 0 0;font-size:9.5px;color:var(--muted);letter-spacing:-.2px}
.copy .cta{display:inline-flex;align-items:center;gap:3px;margin-top:6px;height:clamp(30px,4.4vh,38px);
  padding:0 clamp(14px,4vw,22px);border-radius:999px;background:linear-gradient(180deg,#E4593A,#A93314);
  color:#fff;font-size:clamp(11.5px,3vw,13.5px);font-weight:900;letter-spacing:-.3px;
  box-shadow:0 8px 18px -10px rgba(214,74,40,.95)}
.copy .cta b{font-size:11px}

/* ───── 맨 아래 고정 광고 바 ───── */
.adbar{flex:0 0 auto;height:var(--bar);display:flex;flex-direction:column;
  background:#fff;border-top:1px solid var(--line);
  box-shadow:0 -10px 24px -18px rgba(22,28,43,.75);padding:5px 0 2px;position:relative;z-index:20}
.ab-hd{display:flex;align-items:center;gap:6px;padding:0 8px;min-height:22px}
.chips{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;flex:1 1 auto;min-width:0}
.chips::-webkit-scrollbar{display:none}
.chip{flex:0 0 auto;border:1px solid var(--line);background:#FBF6EE;color:var(--ink2);border-radius:999px;
  padding:2.5px 8px;font-size:10px;font-weight:800;cursor:pointer;white-space:nowrap;letter-spacing:-.3px}
.chip em{font-style:normal;color:#A2A8B4;margin-left:3px;font-size:8.5px}
.chip.on{background:var(--accent);border-color:var(--accent);color:#fff}
.chip.on em{color:#FFE2D8}
.ab-cnt{margin:0;font-size:9px;color:var(--muted);font-weight:700;white-space:nowrap}
.ab-body{flex:1 1 auto;min-height:0;position:relative;display:flex;align-items:stretch}
.track{flex:1 1 auto;min-width:0;display:flex;align-items:stretch;gap:8px;overflow-x:auto;overflow-y:hidden;
  scroll-snap-type:x mandatory;scroll-behavior:smooth;padding:3px 6px 2px;scrollbar-width:none;
  -webkit-overflow-scrolling:touch;cursor:grab;outline:none}
.track::-webkit-scrollbar{display:none}
.track.grab{cursor:grabbing}
.acard{flex:0 0 auto;width:clamp(104px,28vw,152px);align-self:stretch;scroll-snap-align:start;
  display:flex;flex-direction:column;gap:0;padding-bottom:3px;background:#fff;border:1px solid var(--line);
  border-radius:11px;overflow:hidden;padding-bottom:3px;box-shadow:0 6px 14px -14px rgba(22,28,43,.7)}
.acard[hidden]{display:none}
.aimg{position:relative;flex:1 1 0;min-height:0;display:grid;place-items:center;overflow:hidden;
  background:linear-gradient(150deg,#F4EEE5,#EDE4D6);margin-bottom:2px}
.aimg img{width:100%;height:100%;object-fit:cover}
.aimg .ph{font-size:24px;color:var(--accent);opacity:.35}
.aimg.noimg-bg{background:linear-gradient(150deg,#FFF3E3,#F2DDC4);display:flex;align-items:center;justify-content:center}
.noimg{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:100%;height:100%}
.bigoff{font-size:clamp(19px,5.4vw,28px);font-weight:900;color:var(--accent);letter-spacing:-1.2px;line-height:1}
.pmini{font-size:9px;font-weight:800;color:#7C6A52;letter-spacing:-.3px;text-align:center;padding:0 4px;
  display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}
.aoff{position:absolute;top:3px;right:3px;background:var(--accent);color:#fff;font-size:8.5px;font-weight:900;
  padding:1px 4px;border-radius:4px;letter-spacing:-.2px}
.aname{font-size:9px;line-height:1.22;font-weight:800;letter-spacing:-.3px;padding:0 5px;height:2.44em;
  overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:keep-all}
.aprice{display:flex;align-items:baseline;gap:2px;padding:0 5px;font-size:10px;letter-spacing:-.4px;
  white-space:nowrap;overflow:hidden}
.aprice b{font-weight:900;color:var(--ink)}
.aprice s{font-size:8px;color:#A6ACB8}
.aprice i{font-style:normal;font-size:8.5px;color:var(--muted);font-weight:600}
.asrc{font-size:7px;line-height:1.4;color:#A9AFBA;padding:0 5px;letter-spacing:-.1px;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.arw{position:absolute;top:50%;transform:translateY(-50%);z-index:5;width:26px;height:26px;
  border-radius:50%;border:1px solid var(--line);background:rgba(255,255,255,.95);color:var(--ink2);
  font-size:9px;display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 10px -6px rgba(0,0,0,.6)}
.arw.l{left:1px}
.arw.r{right:1px}
.dots{display:flex;gap:3px;align-items:center;flex:0 0 auto;padding-right:2px}
.dot{width:4px;height:4px;padding:0;border:0;border-radius:50%;background:#D9CDB8;cursor:pointer}
.dot.on{background:var(--accent);width:11px;border-radius:3px}

/* ───── 허브(index.html)·통합몰 공용(스크롤 허용) ───── */
main{max-width:var(--maxw);margin:0 auto;padding:0 12px 26px}
.notice{max-width:var(--maxw);margin:9px auto 0;padding:0 12px}
.notice p{margin:0;background:#FFF7EA;border:1px solid #F0DBB8;border-left:4px solid var(--gold);
  border-radius:10px;padding:7px 10px;font-size:11px;line-height:1.45;color:#5D4A2C;letter-spacing:-.15px}
.notice p+p{margin-top:5px}
.notice b{color:#8A5B0F}
.hero{padding:13px 0 0}
.crumb{margin:0 0 6px;font-size:11.5px;color:var(--muted)}
.crumb a{font-weight:700;color:var(--accent-d)}
.hero h1{font-size:21px;margin:0 0 4px;letter-spacing:-.8px;line-height:1.28}
.hero .lead{margin:0;font-size:12.5px;color:var(--muted);line-height:1.55;letter-spacing:-.2px;max-width:60ch}
.tiles{display:grid;grid-template-columns:repeat(1,minmax(0,1fr));gap:9px;margin:13px 0 0}
@media(min-width:560px){.tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}}
.tile{background:#fff;border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:13px;
  padding:11px 13px;display:grid;grid-template-columns:1fr auto;gap:2px 8px;box-shadow:var(--shadow)}
.tile .tn{font-size:14.5px;font-weight:800;letter-spacing:-.4px}
.tile .tc{font-size:11.5px;font-weight:800;color:var(--accent-d);background:#FFF4EC;border-radius:999px;
  padding:2px 8px;align-self:start}
.tile .tl{grid-column:1/-1;font-size:11.5px;color:var(--muted);line-height:1.45;letter-spacing:-.15px}
.tile .tb{grid-column:1/-1;font-size:11.5px;font-weight:800;color:var(--accent-d);margin-top:3px}
footer{margin-top:26px;background:#fff;border-top:1px solid var(--line);padding:16px 0 30px}
.f-in{max-width:var(--maxw);margin:0 auto;padding:0 12px;font-size:12px;color:var(--ink2);line-height:1.7;letter-spacing:-.15px}
.f-note p{margin:0;background:#FFF7EA;border:1px solid #F0DBB8;border-radius:10px;padding:8px 10px;
  font-size:10.5px;color:#5D4A2C;line-height:1.5}
.f-note p+p{margin-top:4px}
.f-meta{margin:11px 0 0;font-size:10.5px;color:#9AA0AB;line-height:1.65}
.f-meta a{color:var(--accent-d);font-weight:700}

/* 큰 화면 */
@media(min-width:900px){
  :root{--sat:62px;--core:min(17vw,178px);--bar:238px}
  .hero-row{flex-direction:row;gap:clamp(24px,5vw,72px)}
  .show{padding:6px 24px}
  .copy{text-align:left;flex:1 1 auto;max-width:380px}
  .copy h2{font-size:25px;line-height:1.18}
  .copy .q{font-size:14px;margin-top:8px}
  .copy .meta{font-size:11.5px;margin-top:6px}
  .copy .cta{margin-top:14px;height:42px;font-size:14px;padding:0 26px}
  .acard{width:150px}
}
@media(max-height:720px){
  :root{--sat:40px;--core:min(34vw,138px);--bar:164px}
  .copy .q{display:none}
}
"""

if __name__ == "__main__":
    main()
