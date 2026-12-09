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

상품을 고치려면 mall/data.json 을 고친 뒤 이 스크립트를 다시 돌리면 됩니다.
영어 몰(mall/en/)과는 완전히 분리되어 있고, 한국 상품만 사용합니다.
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))          # mall/ko
MALL = os.path.dirname(HERE)                               # mall
DATA = os.path.join(MALL, "data.json")
BASE = "https://kimyoungho1976.github.io/mongddang-games/mall/ko/"
CSSV = "20261208c"   # style.css 를 고치면 이 값을 바꿔 주세요(브라우저 옛 파일 방지)

# ── 카테고리 10개 정의 ───────────────────────────────────────────────
# slug, 이름, 짧은 이름, 강조색, 한 줄 소개, 검색 안내어, 추가 안내(note), 함께 볼 카테고리(related)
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
         hint="단백질 쉐이크",
         note=("건강 카테고리는 지금 단백질·두유 중심으로 %s개를 골라 두었습니다. "
               "두유·우유·계란 같은 신선식품은 <a href=\"../food/\">식품·간식 사이트</a>에 더 있습니다. "
               "영양제·홍삼 같은 정식 건강기능식품은 쿠팡에서 직접 확인하는 편이 안전합니다."),
         related=[("food", "식품·간식 사이트"), ("toss", "토스특가 사이트")]),
    dict(slug="living", name="생활·주방", short="생활·주방", accent="#5B7A3A",
         lead="세제·물티슈·화장지부터 냄비·밀폐용기·정리용품까지, 살림 한 번에.",
         hint="주방 정리"),
    dict(slug="tech", name="가전·IT 주변기기", short="가전·IT", accent="#1F6F8B",
         lead="노트북 가방·충전기·케이블·스마트 플러그부터 무선 시계·멀티쿠커까지, 책상과 집 안의 작은 기기.",
         hint="노트북 거치대",
         note=("노트북·휴대폰 주변기기(가방·충전기·케이블·스마트 플러그)를 맨 위에 두었습니다. "
               "새 주변기기가 들어오면 이 카테고리 앞쪽에 계속 더합니다.")),
    dict(slug="under10k", name="만원 이하 알뜰템", short="만원이하", accent="#B0501F",
         lead="1만 원 이하로 살 수 있는 것만 모았습니다. 커피·과자·생활용품처럼 자주 사는 것부터.",
         hint="만원 이하 생활용품",
         note=("가격은 조회일 기준이고, 지금은 달라졌을 수 있습니다. 결제 전에 쿠팡·토스에서 최종 가격을 꼭 확인하세요.")),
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

# 건강·영양제로 보낼 식품 키워드
HEALTH_KW = ["닭가슴살", "고단백", "단백질", "두유", "유산균", "비타민", "오메가", "홍삼",
             "프로틴", "오트밀", "곤약", "저당", "루테인", "마그네슘", "칼슘", "효소",
             "밀크씨슬", "비오틴", "영양", "제로"]
# IT·노트북 주변기기로 보낼 키워드(가전·패션·생활에서)
IT_KW = ["노트북", "충전", "케이블", "콘센트", "스마트폰", "스마트 알약통", "USB", "무선 마우스"]

SOON_NOTE = ("지금은 이 카테고리에 상품이 {n}개뿐입니다. 새 상품이 들어오면 이 자리에 "
             "하나씩 더 채웁니다. 그동안은 아래 쿠팡 검색으로 먼저 둘러보셔도 됩니다.")

# ── 🔥 자취·대학생·고시생 갓성비 : 10개 사이트 공통 코너 ──────────────
# 상품·링크는 10곳이 똑같고, 사이트 주제에 맞춰 제목과 한 줄 소개만 다르게 씁니다.
STARTER_COPY = {
    "fashion": ("🛒 자취·고시생이 옷보다 먼저 사는 것",
                "원룸 살림은 생활용품부터 시작합니다. 화장지·세제·멀티탭부터 빨래건조대까지, "
                "쿠팡 리뷰가 수만 건 붙은 1인가구 필수템 20종입니다."),
    "beauty": ("🛒 자취 첫 장보기 — 화장품보다 먼저",
               "세안하고 설거지하고 빨래하는 데 쓰는 것부터 챙겼습니다. "
               "혼자 살기 시작할 때 장바구니에 먼저 담기는 20종입니다."),
    "food": ("🔥 자취·고시생 갓성비 먹거리",
             "생수·즉석밥·라면·컵밥·카누까지. 혼자 사는 집 장바구니에 매달 다시 올라가는 "
             "4,000원대~13,000원대 식품 20종입니다."),
    "health": ("🔥 고시생 체력 장보기",
               "끼니는 햇반·라면·계란으로 채우고, 잠은 귀마개로 지킵니다. "
               "공부하는 혼자 살이 먼저 사는 20종입니다."),
    "living": ("🔥 자취·대학생·고시생 갓성비 (1인가구 필수템)",
               "혼자 사는 집·기숙사·고시원에서 매달 다시 사는 것만 20종 골랐습니다. "
               "4,100원 귀마개부터 15,210원 빨래건조대까지, 리뷰 수만~수십만 건이 붙은 실제 인기 상품입니다."),
    "tech": ("🔥 자취방 가전·책상 필수템",
             "무선 전기주전자·LED 학습 스탠드·개별 멀티탭·900ml 텀블러까지, "
             "원룸 주방과 책상에 바로 쓰는 20종입니다."),
    "under10k": ("🔥 만원 안팎 자취 필수템",
                 "4,100원 귀마개부터 15,210원 건조대까지. 대부분 만원 안팎인 1인가구 필수품 20종입니다. "
                 "이 코너는 만원을 조금 넘는 상품도 함께 담았습니다."),
    "toss": ("🔥 토스특가와 함께 보는 자취 필수템",
             "토스특가 옆에 두면 좋은 생활 기본템 20종입니다. 이 코너 카드는 쿠팡 파트너스 링크로 연결됩니다."),
    "books": ("🔥 책상 위 준비물 — 고시생·자취 필수템",
              "책을 펴 놓을 독서대, 눈을 지키는 스탠드, 60자루 볼펜, 잠을 지키는 귀마개까지 "
              "공부하는 방에 필요한 20종입니다."),
    "games": ("🔥 게임만 하지 말고 — 자취 살림 장보기",
              "게임하다 배고플 때 쓸 라면·햇반·컵밥부터 화장지·세제까지, "
              "혼자 사는 집 살림 기본템 20종입니다."),
}
STARTER_NOTE = ("이 코너 상품은 쿠팡 파트너스 활동의 일환으로, 링크를 통한 구매가 발생하면 "
                "일정액의 수수료를 제공받습니다. 가격·재고는 2026년 12월 8일 조회 값이니 "
                "결제 전에 쿠팡에서 확인하세요.")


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
    """상품을 10개 카테고리로 배분합니다."""
    secs = {s["id"]: s for s in data["sections"]}
    items = secs["all"]["items"]
    bucket = {c["slug"]: [] for c in CATS}

    for it in items:
        if it.get("starter"):
            continue          # 자취·고시생 코너 상품은 모든 사이트에 따로 붙이므로 카테고리 분류에서 뺀다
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
        if slug == "tech":
            # 카테고리 사이트 안에서 보기 좋게 이름을 바꿔 답니다
            if any(k in name for k in ("노트북", "스마트폰", "충전", "케이블", "GaN")):
                it["tag"] = "노트북·휴대폰"
            elif any(k in name for k in ("알약통", "디스펜서", "콘센트")):
                it["tag"] = "스마트 생활"
            else:
                it["tag"] = "집안 가전"
        bucket[slug].append(it)

    # 만원 이하 알뜰템: 가격이 확인된 상품만, 낮은 가격 순
    cheap = [x for x in items if x.get("price") and int(x["price"]) <= PRICE_CAP]
    cheap.sort(key=lambda x: (-(x.get("disc") or 0), x["price"], x.get("n") or 0))
    bucket["under10k"] = cheap

    # 가전·IT 페이지는 노트북·휴대폰 주변기기를 앞에 둡니다
    tech = bucket["tech"]
    order_tag = {"노트북·휴대폰": 0, "스마트 생활": 1, "집안 가전": 2}
    tech.sort(key=lambda x: (order_tag.get(x.get("tag"), 3), x.get("n") or 0))

    bucket["toss"] = secs["toss"]["items"]
    bucket["books"] = secs["books"]["items"]
    bucket["games"] = secs["games"]["items"] + secs["apps"]["items"]
    return bucket, secs


# ── HTML 조각 ────────────────────────────────────────────────────────
def head_html(cat, count, kind="products"):
    title = "%s (%d개) — 몽땅 컴퍼니몰" % (cat["name"], count)
    if kind == "books":
        title = "%s (%d권) — 몽땅 컴퍼니몰" % (cat["name"], count)
    elif kind == "games":
        title = "%s (%d종) — 몽땅 컴퍼니몰" % (cat["name"], count)
    desc = cat["lead"]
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
<body>
""".format(title=esc(title), desc=esc(desc), url=esc(url), cssv=CSSV,
           accent=cat["accent"], accent_d=shade(cat["accent"]))


def shade(hexcolor, factor=0.82):
    h = hexcolor.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
    r, g, b = (max(0, min(255, int(v * factor))) for v in (r, g, b))
    return "#%02X%02X%02X" % (r, g, b)


def header_html(cat):
    nav = "".join(
        '<a href="../{slug}/"{cur}>{name}</a>'.format(
            slug=c["slug"], name=esc(c["short"]),
            cur=' aria-current="page"' if c["slug"] == cat["slug"] else "")
        for c in CATS)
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
""".format(name=esc(cat["name"]), nav=nav)


def notice_html(notices, where):
    return """<div class="notice" id="notice-{where}">
  <p><b>쿠팡 파트너스 고지</b> {coupang}</p>
  <p><b>토스 쉐어링크 고지</b> {toss}</p>
</div>""".format(where=where, coupang=esc(notices["coupang"]), toss=esc(notices["toss"]))


def footer_html(cat, data):
    cats = "".join('<li><a href="../{s}/">{n}</a></li>'.format(s=c["slug"], n=esc(c["name"]))
                   for c in CATS)
    return """<footer>
  <div class="f-in">
    <div class="f-cats">
      <h2>다른 카테고리 사이트</h2>
      <ul>{cats}</ul>
    </div>
    <div class="f-note">
      <p><b>대가성 고지</b> {coupang}</p>
      <p>{toss}</p>
    </div>
    <p class="f-meta">
      <b>몽땅 컴퍼니몰 · {cat}</b> — 운영 (주)몽땅컴퍼니 · 문의
      <a href="mailto:koko5555ko@gmail.com">koko5555ko@gmail.com</a><br />
      <a href="../../">통합몰(전체 상품)</a> · <a href="../">카테고리 허브</a> ·
      <a href="../../en/">English store</a><br />
      {price} 결제와 배송은 쿠팡·토스에서 이루어지고, 이 사이트는 상품을 소개하고 연결만 합니다.
      상품 이미지·상품명·가격의 권리는 각 판매자와 쿠팡·토스에 있습니다.
    </p>
  </div>
</footer>
<button class="totop" id="toTop" type="button" aria-label="맨 위로">↑</button>
""".format(cats=cats, coupang=esc(data["notices"]["coupang"]),
           toss=esc(data["notices"]["toss"]), cat=esc(cat["name"]),
           price=esc(data["notices"].get("price", "")))


ICONS = {
    "식품": '<path d="M7.5 3.5v6.6a2 2 0 0 0 4 0V3.5"/><path d="M9.5 10.5V20.5"/><path d="M16.5 3.5c-1.4 1.8-2 3.8-2 5.6 0 1.4.8 2 2 2v9.4"/>',
    "패션·잡화": '<path d="M8.5 4 12 6l3.5-2L19 6.8l-2.6 2.6L14.8 8v12H9.2V8L7.6 9.4 5 6.8 8.5 4Z"/>',
    "뷰티·관리": '<path d="M12 3.5s6 6.6 6 10.2a6 6 0 0 1-12 0c0-3.6 6-10.2 6-10.2Z"/>',
    "생활·살림": '<path d="M4 9h16l-1.5 9.4A2 2 0 0 1 16.5 20h-9a2 2 0 0 1-2-1.6L4 9Z"/><path d="M9.5 13v3M14.5 13v3"/>',
    "주방": '<path d="M3.5 10.5h11v2.8a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4v-2.8Z"/><path d="M14.5 11.5h3.2a2 2 0 0 1 0 4h-1.2"/>',
    "가전·디지털": '<path d="M9 3.5v5M15 3.5v5"/><path d="M6 8.5h12v2.6a6 6 0 0 1-12 0V8.5Z"/><path d="M12 17v3.5"/>',
    "기타": '<path d="M4 8.5h16V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19V8.5Z"/><path d="M3 8.5 5.5 4h13L21 8.5"/>',
}

GRADS = {
    "생활·살림": "linear-gradient(150deg,#E6F1EA,#CFE4D7)",
    "주방": "linear-gradient(150deg,#FDECDE,#F7D6BE)",
    "패션·잡화": "linear-gradient(150deg,#E7EDF8,#D3DDF2)",
    "뷰티·관리": "linear-gradient(150deg,#FAE7EF,#F2D1DF)",
    "식품": "linear-gradient(150deg,#F6F1DC,#E9E2C2)",
    "가전·디지털": "linear-gradient(150deg,#E9EBF0,#D6D9E2)",
}


def product_card(it, order, source_default):
    src = it.get("source") or source_default
    cat = it.get("tag") or it.get("cat") or "기타"
    img = img_path(it.get("img"))
    if img:
        thumb = '<img src="%s" alt="%s" loading="lazy" width="300" height="300" />' % (
            esc(img), esc(it.get("imgAlt") or it["name"]))
    else:
        thumb = ('<span class="ph" aria-hidden="true"><svg viewBox="0 0 24 24" stroke="#7A7060" '
                 'fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">%s</svg>'
                 '</span>') % ICONS.get(cat, ICONS["기타"])

    if it.get("price"):
        price = '<b>%s</b>' % won(it["price"]) + (
            '<s>%s</s>' % won(it["origin"]) if it.get("origin") else "")
    else:
        price = '<i>가격은 사이트에서 확인</i>'

    tag = "토스쇼핑 쉐어링크" if src == "toss" else "쿠팡 파트너스 링크"
    where = ""
    if src == "toss" and (it.get("where") or "") not in ("", "구매전환율") and "기존발급" not in (it.get("where") or ""):
        where = '<span class="where">%s</span>' % esc(it["where"])
    disc = '<span class="off">%s%%</span>' % it["disc"] if it.get("disc") else ""

    return """<article class="card" data-cat="{cat}" data-price="{price_n}" data-order="{order}" data-key="{key}">
  <a class="thumb" href="{url}" target="_blank" rel="nofollow sponsored noopener" style="background:{grad}" tabindex="-1" aria-hidden="true">
    {thumb}{disc}
  </a>
  <div class="body">
    <span class="src">{cat}</span>
    <h3><a href="{url}" target="_blank" rel="nofollow sponsored noopener" title="{full}">{name}</a></h3>
    {desc_html}
    <p class="price">{price}</p>
    <a class="buy" href="{url}" target="_blank" rel="nofollow sponsored noopener">구매하기 ↗</a>
    <span class="tag">{tag}</span>{where}
  </div>
</article>""".format(
        cat=esc(cat), price_n=it.get("price") or 0, order=order,
        key=esc((it["name"] + " " + (it.get("desc") or "")).lower()),
        url=esc(it["url"]), grad=GRADS.get(cat, "linear-gradient(150deg,#F1EEE7,#E2DCD0)"),
        thumb=thumb, disc=disc, full=esc(it.get("full") or it["name"]),
        name=esc(it["name"]),
        desc_html='<p class="d">%s</p>' % esc(it["desc"]) if it.get("desc") else "",
        price=price, tag=tag, where=where)


def book_card(b):
    live = (b.get("status") == "published") and b.get("url")
    flag = '<p class="bf pub">● 아마존 판매 중</p>' if live else '<p class="bf soon">○ 출간 준비 중</p>'
    cover = '<img src="%s" alt="%s" loading="lazy" width="400" height="530" />' % (
        esc(img_path(b.get("img"))), esc(b.get("imgAlt") or b["name"]))
    cta = ('<a class="buy" href="%s" target="_blank" rel="noopener">아마존에서 찾기 ↗</a>' % esc(b["url"])
           if live else '<span class="buy off">출간 준비 중</span>')
    price = '<p class="bprice">%s</p>' % esc(b["price"]) if b.get("price") else ""
    return """<article class="book">
  {open}{cover}{close}
  <div class="bbody">{flag}<h3>{name}</h3>{ko}{spec}{price}{cta}</div>
</article>""".format(
        open='<a class="bcover" href="%s" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">' % esc(b["url"]) if live else '<span class="bcover">',
        cover=cover,
        close="</a>" if live else "</span>",
        flag=flag, name=esc(b["name"]),
        ko='<p class="ko">%s</p>' % esc(b["ko"]) if b.get("ko") else "",
        spec='<p class="spec">%s</p>' % esc(b["spec"]) if b.get("spec") else "",
        price=price, cta=cta)


def game_card(g):
    return """<article class="game">
  <a class="shot" href="{url}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">
    {img}{badge}
  </a>
  <div class="gb">
    <h3><a href="{url}" target="_blank" rel="noopener">{name}</a></h3>
    <p>{desc}</p>
    <a class="play" href="{url}" target="_blank" rel="noopener">바로 플레이 ↗</a>
  </div>
</article>""".format(url=esc(g["url"]),
                     img='<img src="%s" alt="%s 화면" loading="lazy" />' % (esc(img_path(g.get("img"))), esc(g["name"])) if g.get("img") else "",
                     badge='<span class="bd">%s</span>' % esc(g["badge"]) if g.get("badge") else "",
                     name=esc(g["name"]), desc=esc(g.get("desc") or ""))


def app_card(a):
    act = ('<a class="go" href="%s" target="_blank" rel="noopener">토스에서 열기 ↗</a>' % esc(a["url"])
           if a.get("url") else
           '<span class="guide">토스 앱 → 검색 →<br /><b>%s</b></span>' % esc(a["name"]))
    return """<article class="app">
  <span class="icon" aria-hidden="true" style="background:{bg};color:{color}">{glyph}</span>
  <h3>{name}</h3>
  <p>{desc}</p>
  {act}
</article>""".format(bg=a.get("bg") or "linear-gradient(150deg,#F3F6FF,#E4ECFF)",
                     color=a.get("color") or "#3182F6",
                     glyph=GLYPH.get(a.get("icon"), "★"),
                     name=esc(a["name"]), desc=esc(a.get("desc") or ""), act=act)


GLYPH = {"sparkle": "✦", "heart": "♥", "check": "✓", "coin": "₩", "book": "❏",
         "cube": "◧", "broom": "⌁", "bell": "♫", "star": "★"}


def products_section(cat, items, source_default, thin_ok=False):
    """상품 목록 페이지 본문."""
    subcats = []
    for it in items:
        c = it.get("tag") or it.get("cat") or "기타"
        if c not in subcats:
            subcats.append(c)
    chips = []
    if len(subcats) >= 2:
        chips.append('<button class="chip" data-cat="전체" aria-pressed="true">전체<em>%d</em></button>' % len(items))
        for c in subcats:
            n = sum(1 for x in items if (x.get("tag") or x.get("cat") or "기타") == c)
            chips.append('<button class="chip" data-cat="%s" aria-pressed="false">%s<em>%d</em></button>'
                         % (esc(c), esc(c), n))
    chips_html = ('<div class="chips" id="chips">%s</div>' % "".join(chips)) if chips else "" 

    cards = "".join(product_card(it, i, source_default) for i, it in enumerate(items))

    tips = []
    if cat.get("note"):
        note = cat["note"]
        if "%s" in note:
            note = note % len(items)
        tips.append('<div class="tip"><b>이 카테고리 안내</b><p>%s</p></div>' % note)
    elif len(items) <= 8:
        tips.append(("""<div class="tip">
      <b>상품이 %d개뿐인 이유</b>
      <p>%s</p>
      <a class="tip-btn" href="https://www.coupang.com/np/search?q=%s" target="_blank" rel="noopener">
        쿠팡에서 ‘%s’ 검색하기 ↗</a>
      <small>이 검색 링크에는 수수료가 붙지 않습니다. 위 상품 카드만 파트너스 링크입니다.</small>
    </div>""") % (len(items), SOON_NOTE.format(n=len(items)), esc(cat["hint"]), esc(cat["hint"])))
    if cat.get("related"):
        tips.append('<div class="rel"><b>함께 보면 좋은 사이트</b><div class="relrow">%s</div></div>' %
                    "".join('<a href="../%s/">%s →</a>' % (s, esc(label))
                            for s, label in cat["related"]))
    tip_html = "".join(tips)

    return """<main>
  {notice_top}
  <div class="hero">
    <p class="crumb"><a href="../">카테고리 허브</a> · <a href="../../">통합몰</a></p>
    <h1>{name} <em>{n}개</em></h1>
    <p class="lead">{lead}</p>
  </div>
  <div class="tools">
    <label class="sr" for="q">상품 검색</label>
    <input id="q" type="search" inputmode="search" autocomplete="off" placeholder="이 사이트에서 찾기 (계란, 양말, 냄비…)" />
    <button class="clr" id="clr" type="button" hidden>지우기</button>
  </div>
  {chips_html}
  <div class="cntrow">
    <p class="cnt" id="cnt" aria-live="polite">전체 <b>{n}</b>개</p>
    <label class="sr" for="sort">정렬</label>
    <select id="sort">
      <option value="order">추천순</option>
      <option value="low">가격 낮은순</option>
      <option value="high">가격 높은순</option>
    </select>
  </div>
  <section class="grid" id="grid">{cards}</section>
  <div class="empty" id="nores" hidden>
    <b>찾는 상품이 없어요</b>
    <p>다른 단어로 검색하거나 ‘전체’를 눌러 보세요.</p>
  </div>
  {tip_html}
</main>
""".format(notice_top=notice_html_slot("top"), name=esc(cat["name"]), n=len(items),
           lead=esc(cat["lead"]), chips_html=chips_html, cards=cards, tip_html=tip_html)


def notice_html_slot(where):
    return '<div class="notice" id="notice-%s"><!--NOTICE--></div>' % where


def page(cat, body, data):
    """공통 틀에 본문을 넣고, 고지 문구를 실제 문장으로 바꿉니다."""
    html = head_html(cat, count_for(cat, body), kind_for(cat)) + header_html(cat) + body + footer_html(cat, data)
    top = notice_html(data["notices"], "top")
    bottom = notice_html(data["notices"], "bottom")
    html = html.replace('<div class="notice" id="notice-top"><!--NOTICE--></div>', top, 1)
    html = html.replace('<div class="notice" id="notice-bottom"><!--NOTICE--></div>', bottom, 1)
    html = html + SCRIPT + "\n</body>\n</html>\n"
    return html


def count_for(cat, body):
    m = re.search(r'<h1>[^<]*<em>(\d+)', body)
    return int(m.group(1)) if m else 0


def kind_for(cat):
    return {"books": "books", "games": "games"}.get(cat["slug"], "products")


SCRIPT = """<script>
(function(){
  var grid = document.getElementById('grid');
  if(grid){
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.card'));
    var q = document.getElementById('q'), clr = document.getElementById('clr');
    var cnt = document.getElementById('cnt'), sortSel = document.getElementById('sort');
    var nores = document.getElementById('nores');
    var state = {cat:'전체', q:'', sort:'order'};

    function filter(){
      var tokens = state.q.trim().toLowerCase().split(/\\s+/).filter(Boolean);
      var shown = 0;
      cards.forEach(function(c){
        var ok = (state.cat === '전체' || c.getAttribute('data-cat') === state.cat);
        if(ok && tokens.length){
          var key = c.getAttribute('data-key') || '';
          ok = tokens.every(function(t){ return key.indexOf(t) > -1; });
        }
        c.hidden = !ok;
        if(ok) shown++;
      });
      cnt.innerHTML = (state.q ? '‘'+state.q.replace(/[<>&]/g,'')+'’ 결과 ' :
                       (state.cat === '전체' ? '전체 ' : state.cat+' ')) + '<b>'+shown+'</b>개';
      nores.hidden = shown !== 0;
      clr.hidden = !state.q;
    }

    function sortCards(){
      var v = state.sort;
      var arr = cards.slice();
      if(v === 'low') arr.sort(function(a,b){ return (+a.dataset.price||1e12) - (+b.dataset.price||1e12); });
      else if(v === 'high') arr.sort(function(a,b){ return (+b.dataset.price||-1) - (+a.dataset.price||-1); });
      else arr.sort(function(a,b){ return (+a.dataset.order) - (+b.dataset.order); });
      arr.forEach(function(c){ grid.appendChild(c); });
    }

    if(q){
      q.addEventListener('input', function(){ state.q = q.value; filter(); });
      q.addEventListener('keydown', function(e){ if(e.key === 'Escape'){ q.value=''; state.q=''; filter(); } });
    }
    if(clr) clr.addEventListener('click', function(){ q.value=''; state.q=''; filter(); q.focus(); });
    var chipsBox = document.getElementById('chips');
    if(chipsBox) chipsBox.addEventListener('click', function(e){
      var b = e.target.closest('.chip'); if(!b) return;
      state.cat = b.getAttribute('data-cat');
      Array.prototype.forEach.call(this.querySelectorAll('.chip'), function(x){
        x.setAttribute('aria-pressed', String(x === b));
      });
      filter();
    });
    if(sortSel) sortSel.addEventListener('change', function(){ state.sort = this.value; sortCards(); filter(); });
    filter();
  }

  var top = document.getElementById('toTop');
  if(top){
    window.addEventListener('scroll', function(){ top.classList.toggle('on', window.scrollY > 700); }, {passive:true});
    top.addEventListener('click', function(){ window.scrollTo({top:0, behavior:'smooth'}); });
  }
})();
</script>"""


def books_section(cat, books):
    cards = "".join(book_card(b) for b in books)
    live = sum(1 for b in books if b.get("status") == "published")
    soon = len(books) - live
    if soon:
        tip = ("<b>지금 아마존에서 살 수 있는 책은 {live}권</b>\n"
               "    <p>나머지 {soon}권은 출간 준비 중입니다. 표지를 누르면 아마존 책 페이지(또는 검색 결과)로 넘어갑니다.\n"
               "       가격은 아마존에서 달러로 표시되고, 배송·환율은 아마존 안내를 따릅니다.</p>").format(live=live, soon=soon)
    else:
        tip = ("<b>지금 아마존에서 살 수 있는 책 {live}권</b>\n"
               "    <p>표지를 누르면 아마존 책 페이지로 넘어갑니다. 가격은 아마존에서 달러로 표시되고, 배송·환율은 아마존 안내를 따릅니다.\n"
               "       출간 준비 중인 책은 아마존에 판매 페이지가 생긴 뒤에 이 목록에 올립니다.</p>").format(live=live)
    return """<main>
  {notice}
  <div class="hero">
    <p class="crumb"><a href="../">카테고리 허브</a> · <a href="../../">통합몰</a></p>
    <h1>{name} <em>{n}권</em></h1>
    <p class="lead">{lead}</p>
  </div>
  <section class="bookgrid">{cards}</section>
  <div class="tip">
    {tip}
  </div>
</main>
""".format(notice=notice_html_slot("top"), name=esc(cat["name"]), n=len(books),
           lead=esc(cat["lead"]), cards=cards, tip=tip)


def games_section(cat, games, apps):
    g = "".join(game_card(x) for x in games)
    a = "".join(app_card(x) for x in apps)
    liveapps = sum(1 for x in apps if x.get("url"))
    return """<main>
  {notice}
  <div class="hero">
    <p class="crumb"><a href="../">카테고리 허브</a> · <a href="../../">통합몰</a></p>
    <h1>{name} <em>{n}종</em></h1>
    <p class="lead">{lead}</p>
  </div>
  <h2 class="sec">무료 게임 <small>{gn}종 · 설치 없이 브라우저에서</small></h2>
  <section class="grid games">{g}</section>
  <h2 class="sec">토스 미니앱 <small>{an}종 · 토스 앱에서 바로</small></h2>
  <section class="grid apps">{a}</section>
  <div class="tip">
    <b>게임은 컴퓨터·휴대폰 모두 됩니다</b>
    <p>컴퓨터에서는 WASD 키나 방향키, 휴대폰에서는 화면 방향패드로 조작합니다.
       바로 열리는 미니앱은 {liveapps}종이고, 나머지는 토스 앱 → 전체 → 검색에서 이름을 입력하면 나옵니다.</p>
  </div>
</main>
""".format(notice=notice_html_slot("top"), name=esc(cat["name"]), n=len(games) + len(apps),
           lead=esc(cat["lead"]), gn=len(games), g=g, an=len(apps), a=a, liveapps=liveapps)


def starter_section(cat, items):
    """10개 사이트 공통 🔥 자취·고시생 코너 (상품은 같고 제목·소개만 사이트별)."""
    if not items:
        return ""
    title, lead = STARTER_COPY.get(cat["slug"], ("🔥 자취·고시생 갓성비", ""))
    cards = "".join(product_card(it, i, "coupang") for i, it in enumerate(items))
    return """<section class="starter">
  <h2 class="sec">{title} <small>{n}종 · 1인가구 필수</small></h2>
  <p class="starter-lead">{lead}</p>
  <div class="grid" id="starterGrid">{cards}</div>
  <p class="starter-note">{note}</p>
</section>
""".format(title=esc(title), n=len(items), lead=esc(lead), cards=cards, note=esc(STARTER_NOTE))


def hub_html(data, bucket):
    tracks = {"food": "쇼핑", "fashion": "쇼핑", "beauty": "쇼핑", "health": "쇼핑",
              "living": "쇼핑", "appliance": "쇼핑", "it-gear": "쇼핑",
              "toss": "특가", "books": "책", "games": "무료"}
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
      보고 싶은 카테고리만 골라 들어가면, 그 주제 상품만 모여 있습니다.
      어느 사이트를 들어가도 <b>🔥 자취·고시생 갓성비 20종</b>은 함께 있습니다.</p>
  </div>
  <section class="tiles">{tiles}</section>
  <div class="tip">
    <b>찾는 상품이 없을 때</b>
    <p>통합몰의 검색을 쓰면 {n}개를 한 번에 찾을 수 있습니다.
       카테고리 사이트는 주제별로 좁혀 보는 용도입니다.</p>
    <a class="tip-btn" href="../">통합몰에서 전체 검색 ↗</a>
  </div>
</main>
<footer>
  <div class="f-in">
    <div class="f-note">
      <p><b>대가성 고지</b> {coupang}</p>
      <p>{toss}</p>
    </div>
    <p class="f-meta">
      <b>몽땅 컴퍼니몰</b> — 운영 (주)몽땅컴퍼니 · 문의
      <a href="mailto:koko5555ko@gmail.com">koko5555ko@gmail.com</a><br />
      <a href="../">통합몰(전체 상품)</a> · <a href="../en/">English store</a><br />
      {price}
    </p>
  </div>
</footer>
</body>
</html>
""".format(base=BASE, cssv=CSSV, coupang=esc(data["notices"]["coupang"]), toss=esc(data["notices"]["toss"]),
           n=total, tiles="".join(tiles), price=esc(data["notices"].get("price", "")))


def main():
    data = json.load(open(DATA, encoding="utf-8"))
    bucket, secs = classify(data)
    starter_items = secs.get("starter", {}).get("items", [])

    # style.css
    open(os.path.join(HERE, "style.css"), "w", encoding="utf-8").write(CSS)
    open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(hub_html(data, bucket))

    made = []
    for cat in CATS:
        slug = cat["slug"]
        if slug == "books":
            body = books_section(cat, bucket["books"])
        elif slug == "games":
            body = games_section(cat, secs["games"]["items"], secs["apps"]["items"])
        else:
            src = "toss" if slug == "toss" else "coupang"
            body = products_section(cat, bucket[slug], src)
        block = starter_section(cat, starter_items)
        if block:
            body = body.replace("</main>", block + "</main>", 1)
        html = page(cat, body, data)
        out = os.path.join(HERE, slug)
        os.makedirs(out, exist_ok=True)
        open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(html)
        made.append((slug, cat["name"], len(bucket[slug]), BASE + slug + "/"))

    print("%-10s %-18s %5s  %s" % ("slug", "카테고리", "상품", "URL"))
    for slug, name, n, url in made:
        print("%-10s %-18s %5d  %s" % (slug, name, n, url))
    print("\n합계 배치 %d건 (원본 상품 %d개)" %
          (sum(len(bucket[c["slug"]]) for c in CATS), len(secs["all"]["items"])))
    print("파일: mall/ko/index.html, mall/ko/style.css, mall/ko/<slug>/index.html ×%d" % len(made))


CSS = r"""/* 몽땅 컴퍼니몰 — 한국어 카테고리 10개 사이트 공용 스타일 */
:root{
  --ink:#161C2B; --ink2:#3B4453; --muted:#6C7484; --line:#E9DECC; --bg:#FBF6EE; --card:#fff;
  --accent:#D64A28; --accent-d:#A93314; --gold:#C98A16;
  --r:15px; --shadow:0 1px 2px rgba(22,28,43,.05), 0 10px 22px -18px rgba(22,28,43,.5);
  --maxw:1080px;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);line-height:1.5;
  font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif;
  -webkit-font-smoothing:antialiased;padding-bottom:env(safe-area-inset-bottom)}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit}
img{display:block}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* 헤더 */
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

/* 대가성 고지 */
.notice{max-width:var(--maxw);margin:9px auto 0;padding:0 12px}
.notice p{margin:0;background:#FFF7EA;border:1px solid #F0DBB8;border-left:4px solid var(--gold);
  border-radius:10px;padding:7px 10px;font-size:11px;line-height:1.45;color:#5D4A2C;letter-spacing:-.15px}
.notice p+p{margin-top:5px}
.notice b{color:#8A5B0F}

/* 본문 */
main{max-width:var(--maxw);margin:0 auto;padding:0 12px 26px}
.hero{padding:13px 0 0}
.crumb{margin:0 0 6px;font-size:11.5px;color:var(--muted)}
.crumb a{font-weight:700;color:var(--accent-d)}
.hero h1{font-size:21px;margin:0 0 4px;letter-spacing:-.8px;line-height:1.28}
.hero h1 em{font-style:normal;font-size:13px;font-weight:800;color:var(--accent);background:#fff;
  border:1px solid var(--line);border-radius:999px;padding:2px 8px;margin-left:5px;vertical-align:3px;letter-spacing:-.2px}
.hero .lead{margin:0;font-size:12.5px;color:var(--muted);line-height:1.55;letter-spacing:-.2px;max-width:60ch}

/* 검색·칩·정렬 */
.tools{position:relative;margin:11px 0 0}
.tools input{width:100%;height:42px;border:1px solid var(--line);background:#fff;border-radius:12px;
  padding:0 70px 0 13px;font-size:14.5px;color:var(--ink);outline:none;appearance:none;letter-spacing:-.2px}
.tools input::placeholder{color:#A0A6B2}
.tools input:focus{border-color:var(--accent);box-shadow:0 0 0 3px rgba(214,74,40,.13)}
.tools .clr{position:absolute;right:6px;top:6px;height:30px;border:0;background:#F1EADD;color:var(--ink2);
  border-radius:9px;padding:0 10px;font-size:12px;font-weight:700;cursor:pointer}
.chips{display:flex;gap:6px;overflow-x:auto;margin:8px -12px 0;padding:0 12px 2px;scrollbar-width:none}
.chips::-webkit-scrollbar{display:none}
.chip{flex:0 0 auto;border:1px solid var(--line);background:#fff;color:var(--ink2);border-radius:999px;
  padding:6px 11px;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;letter-spacing:-.2px}
.chip em{font-style:normal;color:#A2A8B4;margin-left:3px;font-size:10.5px}
.chip[aria-pressed="true"]{background:var(--accent);border-color:var(--accent);color:#fff}
.chip[aria-pressed="true"] em{color:#FFE2D8}
.cntrow{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:11px 0 8px}
.cnt{margin:0;font-size:12.5px;color:var(--muted);letter-spacing:-.2px}
.cnt b{color:var(--ink);font-size:13.5px}
.cntrow select{height:32px;border:1px solid var(--line);background:#fff;border-radius:9px;padding:0 8px;
  font-size:12.5px;font-weight:700;color:var(--ink2);cursor:pointer}

/* 상품 카드 */
.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
@media(min-width:600px){.grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}}
@media(min-width:900px){.grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--r);overflow:hidden;
  display:flex;flex-direction:column;box-shadow:var(--shadow);transition:transform .16s ease, box-shadow .16s ease}
@media(hover:hover){.card:hover{transform:translateY(-2px);box-shadow:0 1px 2px rgba(22,28,43,.05),0 16px 26px -20px rgba(22,28,43,.55)}}
.thumb{position:relative;aspect-ratio:1/1;display:grid;place-items:center;overflow:hidden;background:#F3ECE1}
.thumb img{width:100%;height:100%;object-fit:cover}
.ph{display:flex;flex-direction:column;align-items:center;gap:6px}
.ph svg{width:46px;height:46px;opacity:.5}
.thumb .off{position:absolute;top:6px;right:6px;background:var(--accent);color:#fff;font-size:10.5px;
  font-weight:900;padding:2.5px 6px;border-radius:6px;letter-spacing:-.2px}
.body{padding:8px 9px 10px;display:flex;flex-direction:column;flex:1;min-width:0}
.src{align-self:flex-start;font-size:9.5px;font-weight:800;color:var(--accent-d);background:#FFF1E9;
  border:1px solid #F6DCCA;border-radius:5px;padding:1px 5px;margin-bottom:4px;letter-spacing:-.1px}
.card h3{font-size:13px;font-weight:800;line-height:1.33;margin:0 0 3px;letter-spacing:-.35px;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all}
.card .d{font-size:11px;color:var(--muted);line-height:1.4;margin:0 0 6px;letter-spacing:-.15px;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all}
.card .price{display:flex;align-items:baseline;gap:4px;margin:0 0 7px;min-height:18px;overflow:hidden;white-space:nowrap}
.card .price b{font-size:15px;letter-spacing:-.5px}
.card .price s{font-size:10.5px;color:#A6ACB8}
.card .price i{font-style:normal;font-size:10.5px;color:var(--muted);font-weight:700}
.card[hidden],.empty[hidden],.clr[hidden]{display:none!important}
.buy{margin-top:auto;display:flex;align-items:center;justify-content:center;height:38px;border-radius:10px;
  background:linear-gradient(180deg,var(--accent),var(--accent-d));color:#fff;font-size:13px;font-weight:800;
  letter-spacing:-.3px;box-shadow:0 6px 14px -9px rgba(0,0,0,.5)}
.tag{display:block;text-align:center;font-size:9px;color:#A9AFBA;margin-top:4px;letter-spacing:-.1px}
.where{display:block;text-align:center;font-size:9px;color:#B9BEC8;margin-top:1px}

/* KDP 도서 */
.bookgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:13px}
@media(min-width:560px){.bookgrid{grid-template-columns:repeat(3,minmax(0,1fr));gap:13px}}
@media(min-width:900px){.bookgrid{grid-template-columns:repeat(4,minmax(0,1fr));gap:15px}}
.book{background:#fff;border:1px solid var(--line);border-radius:var(--r);overflow:hidden;
  display:flex;flex-direction:column;box-shadow:var(--shadow)}
.bcover{display:block;aspect-ratio:400/530;background:#F3ECE1;overflow:hidden}
.bcover img{width:100%;height:100%;object-fit:cover}
.bbody{padding:9px 10px 11px;display:flex;flex-direction:column;flex:1;gap:3px;min-width:0}
.bbody .bf{font-size:10px;font-weight:800;letter-spacing:-.2px;margin:0}
.bbody .bf.pub{color:#2F7A55}
.bbody .bf.soon{color:#9AA0AB}
.bbody h3{font-size:12.5px;font-weight:800;line-height:1.3;margin:0;letter-spacing:-.3px;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all}
.bbody .ko{font-size:11px;color:var(--muted);line-height:1.42;margin:0;letter-spacing:-.15px;
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all}
.bbody .spec{font-size:10.5px;color:#8A91A0;margin:0;letter-spacing:-.2px}
.bbody .bprice{font-size:11.5px;font-weight:800;color:var(--ink2);margin:2px 0 4px}
.buy.off{background:#EFE7D9;color:#8A91A0;box-shadow:none;height:34px;font-size:12px}

/* 게임·미니앱 */
.sec{font-size:15px;margin:20px 0 9px;letter-spacing:-.3px}
.sec small{font-size:11px;font-weight:700;color:var(--muted);margin-left:5px}

/* 🔥 자취·고시생 공통 코너 */
.starter{margin-top:24px;padding-top:16px;border-top:2px dashed #E3D6C0}
.starter-lead{margin:-2px 0 11px;font-size:12px;color:var(--ink2);line-height:1.6;letter-spacing:-.15px}
.starter-note{margin:12px 0 0;padding:9px 11px;background:#FFF7EA;border:1px solid #F0DBB8;border-radius:10px;
  font-size:10.5px;color:#5D4A2C;line-height:1.5;letter-spacing:-.2px}
.game{background:#fff;border:1px solid var(--line);border-radius:var(--r);overflow:hidden;
  box-shadow:var(--shadow);display:flex;flex-direction:column}
.game .shot{position:relative;display:block;aspect-ratio:16/10;background:#1B2130;overflow:hidden}
.game .shot img{width:100%;height:100%;object-fit:cover}
.game .bd{position:absolute;left:7px;top:7px;background:rgba(22,28,43,.82);color:#FFD79B;font-size:10px;
  font-weight:800;padding:2.5px 7px;border-radius:6px}
.game .gb{padding:9px 10px 11px;display:flex;flex-direction:column;flex:1}
.game h3{font-size:13.5px;margin:0 0 3px;font-weight:800;letter-spacing:-.4px}
.game p{font-size:11.5px;color:var(--muted);margin:0 0 9px;line-height:1.42;letter-spacing:-.15px}
.play{margin-top:auto;display:flex;align-items:center;justify-content:center;height:36px;border-radius:10px;
  background:var(--ink);color:#fff;font-size:12.5px;font-weight:800}
.app{background:#fff;border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--shadow);
  padding:11px;display:flex;flex-direction:column;gap:6px}
.app .icon{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;font-size:20px;font-weight:800}
.app h3{font-size:13px;margin:0;font-weight:800;letter-spacing:-.35px}
.app p{font-size:11.5px;color:var(--muted);margin:0;line-height:1.42}
.app .go{margin-top:auto;display:flex;align-items:center;justify-content:center;height:34px;border-radius:10px;
  background:linear-gradient(180deg,#3182F6,#1B64DA);color:#fff;font-size:12.5px;font-weight:800}
.app .guide{margin-top:auto;font-size:10.5px;color:#8A919F;line-height:1.35;background:#F6F2EA;
  border-radius:8px;padding:6px 8px;text-align:center;font-weight:600}

/* 허브 타일 */
.tiles{display:grid;grid-template-columns:repeat(1,minmax(0,1fr));gap:9px;margin:13px 0 0}
@media(min-width:560px){.tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}}
.tile{background:#fff;border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:13px;
  padding:11px 13px;display:grid;grid-template-columns:1fr auto;gap:2px 8px;box-shadow:var(--shadow)}
.tile .tn{font-size:14.5px;font-weight:800;letter-spacing:-.4px}
.tile .tc{font-size:11.5px;font-weight:800;color:var(--accent-d);background:#FFF4EC;border-radius:999px;
  padding:2px 8px;align-self:start}
.tile .tl{grid-column:1/-1;font-size:11.5px;color:var(--muted);line-height:1.45;letter-spacing:-.15px}
.tile .tb{grid-column:1/-1;font-size:11.5px;font-weight:800;color:var(--accent-d);margin-top:3px}

/* 안내 박스 */
.rel b{display:block;font-size:12.5px;margin:16px 0 6px;letter-spacing:-.2px}
.relrow{display:flex;flex-wrap:wrap;gap:6px}
.relrow a{font-size:11.5px;font-weight:700;color:var(--accent-d);background:#fff;border:1px solid var(--line);
  border-radius:9px;padding:6px 10px}
.tip{margin:16px 0 0;border:1px solid #E7DCC8;background:#FFFDF8;border-radius:13px;padding:12px 13px}
.tip b{display:block;font-size:13px;margin-bottom:4px;letter-spacing:-.3px}
.tip p{margin:0;font-size:12px;color:var(--ink2);line-height:1.6;letter-spacing:-.15px}
.tip-btn{display:inline-flex;align-items:center;margin-top:8px;font-size:12px;font-weight:800;
  background:var(--accent);color:#fff;border-radius:9px;padding:8px 12px}
.tip small{display:block;margin-top:6px;font-size:10.5px;color:#9AA0AB;line-height:1.4}
.empty{margin-top:14px;border:1px dashed #DFD3BF;background:#FFFDF8;border-radius:13px;padding:22px 18px;text-align:center}
.empty b{display:block;font-size:13.5px;margin-bottom:4px}
.empty p{margin:0;font-size:12px;color:var(--muted)}

/* 푸터 */
footer{margin-top:26px;background:#fff;border-top:1px solid var(--line);padding:16px 0 30px}
.f-in{max-width:var(--maxw);margin:0 auto;padding:0 12px;font-size:12px;color:var(--ink2);line-height:1.7;letter-spacing:-.15px}
.f-cats h2{font-size:12.5px;margin:0 0 7px;letter-spacing:-.2px}
.f-cats ul{list-style:none;display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px;padding:0}
.f-cats li a{display:block;font-size:11.5px;font-weight:700;color:var(--ink2);background:#F7F1E6;
  border:1px solid var(--line);border-radius:8px;padding:5px 9px}
.f-note p{margin:0;background:#FFF7EA;border:1px solid #F0DBB8;border-radius:10px;padding:8px 10px;
  font-size:10.5px;color:#5D4A2C;line-height:1.5}
.f-note p+p{margin-top:4px}
.f-meta{margin:11px 0 0;font-size:10.5px;color:#9AA0AB;line-height:1.65}
.f-meta a{color:var(--accent-d);font-weight:700}
.totop{position:fixed;right:12px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:30;width:40px;height:40px;
  border-radius:50%;border:1px solid var(--line);background:#fff;color:var(--ink2);display:none;place-items:center;
  box-shadow:0 8px 20px -10px rgba(22,28,43,.6);cursor:pointer;font-size:16px}
.totop.on{display:grid}
"""

if __name__ == "__main__":
    main()
