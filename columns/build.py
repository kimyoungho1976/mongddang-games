#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
몽땅 GEO 칼럼 게시판 — 빌드 스크립트

입력 : columns/content/*.json   (칼럼 1편 = JSON 1개)
출력 : columns/index.html          (게시판 목록 + 카테고리 필터 UI + 검색)
       columns/data.json           (목록 데이터)
       columns/llms.txt            (AI 검색용 문서)
       columns/SPEC.md             (글 작성 규격)
       columns/<cat>/index.html    (종류별 게시판 5종)
       columns/<cat>/<slug>/index.html  (칼럼 본문 — Article·Product/SoftwareApplication·FAQPage JSON-LD)

실행 (저장소 맨 위에서):
    python3 columns/build.py
"""
import html
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CONTENT_DIR = os.path.join(HERE, "content")

BASE = "https://kimyoungho1976.github.io/mongddang-games/"
COLS = BASE + "columns/"
OG_IMAGE = BASE + "mall/assets/og-mall.png"
ORG_NAME = "(주)몽땅컴퍼니"
V = "20261222a"

CATS = [
    {
        "key": "programs", "emoji": "💻", "label": "프로그램", "title": "프로그램 게시판",
        "accent": "#D64A28",
        "desc": "직접 만든 Windows 프로그램 3종의 특징·등급·가격·활용법을 다룹니다.",
        "hall": BASE + "mall/ko/programs/", "hallLabel": "💻 프로그램·AI비서 전문관",
    },
    {
        "key": "books", "emoji": "📚", "label": "책", "title": "책 게시판",
        "accent": "#6B46C1",
        "desc": "아마존 KDP에 출간한 영어 컬러링북·그림책·양장본 에세이 8권의 특징과 활용법.",
        "hall": BASE + "mall/ko/books/", "hallLabel": "📚 책·전자책 전문관",
    },
    {
        "key": "shopping", "emoji": "🛍️", "label": "쇼핑", "title": "쇼핑 게시판",
        "accent": "#B77A0C",
        "desc": "아마존에서 직접 확인한 추천 상품의 특징·가격·확인 시점을 정리합니다.",
        "hall": BASE + "mall/ko/shopping/", "hallLabel": "🛍️ 쇼핑·제휴 전문관",
    },
    {
        "key": "travel", "emoji": "🗺️", "label": "여행", "title": "여행 게시판",
        "accent": "#1F6F8B",
        "desc": "전국 249개 시·군·구 위성지도와 30도시 여행 코스 도구의 활용법.",
        "hall": BASE + "mall/ko/travel/", "hallLabel": "🗺️ 여행·위성지도 전문관",
    },
    {
        "key": "apps", "emoji": "📱", "label": "앱·게임", "title": "앱·게임 게시판",
        "accent": "#3182F6",
        "desc": "토스 미니앱 49종과 무료 웹 게임의 기능·여는 법을 다룹니다.",
        "hall": BASE + "mall/ko/toss-apps/", "hallLabel": "📱 토스 미니앱 전문관",
    },
]
CAT_BY_KEY = {c["key"]: c for c in CATS}

FORBIDDEN = [
    (re.compile(r"목포"), "지역명(목포)"),
    (re.compile(r"010[-\s]?\d{3,4}[-\s]?\d{4}"), "휴대폰 번호"),
    (re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}"), "이메일 주소"),
    (re.compile(r"가짜\s*(후기|리뷰|할인|품절)"), "가짜 후기·할인 표현"),
]


def esc(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def jdump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def text_of(a):
    parts = [a.get("title", ""), a.get("h1", ""), a.get("summary", "")]
    parts += a.get("keywords", [])
    parts += a.get("checklist", [])
    for f in a.get("heroFacts", []):
        parts += [f.get("k", ""), f.get("v", "")]
    p = a.get("product", {})
    parts += [p.get("name", ""), p.get("priceNote", ""), p.get("disclosure", ""), p.get("note", "")]
    for ln in p.get("links", []):
        parts.append(ln.get("label", ""))
    for s in a.get("sections", []):
        parts.append(s.get("h", ""))
        parts += s.get("p", [])
        parts += s.get("list", [])
        if s.get("table"):
            parts += s["table"].get("head", [])
            for row in s["table"].get("rows", []):
                parts += row
    for q in a.get("faq", []):
        parts += [q.get("q", ""), q.get("a", "")]
    return " ".join(parts)


def read_minutes(a):
    n = len(re.sub(r"\s+", "", text_of(a)))
    return max(2, int(round(n / 480.0)))


def validate(a, fn):
    errs = []
    for k in ("slug", "category", "title", "h1", "summary", "updated", "product", "sections", "faq"):
        if not a.get(k):
            errs.append("missing field: " + k)
    if a.get("category") not in CAT_BY_KEY:
        errs.append("unknown category: %r" % a.get("category"))
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", a.get("slug", "")):
        errs.append("slug must be lowercase-kebab: %r" % a.get("slug"))
    p = a.get("product", {})
    for k in ("kind", "name", "priceNote", "links"):
        if not p.get(k):
            errs.append("missing product." + k)
    if p.get("kind") not in ("SoftwareApplication", "WebApplication", "Product", "Book"):
        errs.append("product.kind: %r" % p.get("kind"))
    if not p.get("links") or not any(l.get("primary") for l in p.get("links", [])):
        errs.append("product.links needs one primary link")
    for l in p.get("links", []):
        if not l.get("url"):
            errs.append("link without url: %r" % l)
    if not a.get("faq") or len(a.get("faq", [])) < 3:
        errs.append("faq needs >= 3")
    blob = text_of(a)
    for rx, name in FORBIDDEN:
        m = rx.search(blob)
        if m:
            errs.append("forbidden %s: %r" % (name, m.group(0)))
    if len(a.get("summary", "")) > 220:
        errs.append("summary too long (%d)" % len(a.get("summary", "")))
    if errs:
        raise SystemExit("INVALID %s:\n - %s" % (fn, "\n - ".join(errs)))


def load_articles():
    arts = []
    seen = set()
    for fn in sorted(os.listdir(CONTENT_DIR)):
        if not fn.endswith(".json"):
            continue
        with open(os.path.join(CONTENT_DIR, fn), encoding="utf-8") as f:
            a = json.load(f)
        validate(a, fn)
        if a["slug"] in seen:
            raise SystemExit("duplicate slug: " + a["slug"])
        seen.add(a["slug"])
        a["_file"] = fn
        a["_read"] = read_minutes(a)
        arts.append(a)
    order = {c["key"]: i for i, c in enumerate(CATS)}
    arts.sort(key=lambda x: (order[x["category"]], x["updated"], x["slug"]))
    return arts


def art_url(a):
    return COLS + a["category"] + "/" + a["slug"] + "/"


def cat_url(c):
    return COLS + c["key"] + "/"


# ------------------------------------------------------------------ shared HTML

def prefix(depth):
    return "./" if depth == 0 else "../" * depth


def head(title, desc, canonical, extra_head="", depth=0):
    p = prefix(depth)
    return (
        '<!doctype html>\n<html lang="ko">\n<head>\n'
        '<meta charset="utf-8" />\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />\n'
        "<title>" + esc(title) + "</title>\n"
        '<meta name="description" content="' + esc(desc) + '" />\n'
        '<meta name="theme-color" content="#FBF7EF" />\n'
        '<link rel="canonical" href="' + esc(canonical) + '" />\n'
        '<link rel="alternate" type="text/plain" href="' + p + 'llms.txt" title="llms.txt" />\n'
        '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 64 64\'%3E%3Crect width=\'64\' height=\'64\' rx=\'16\' fill=\'%23D64A28\'/%3E%3Ctext x=\'32\' y=\'45\' font-size=\'34\' text-anchor=\'middle\' fill=\'%23fff\' font-family=\'sans-serif\'%3E몽%3C/text%3E%3C/svg%3E" />\n'
        '<meta property="og:type" content="website" />\n'
        '<meta property="og:site_name" content="몽땅 컴퍼니" />\n'
        '<meta property="og:title" content="' + esc(title) + '" />\n'
        '<meta property="og:description" content="' + esc(desc) + '" />\n'
        '<meta property="og:url" content="' + esc(canonical) + '" />\n'
        '<meta property="og:image" content="' + OG_IMAGE + '" />\n'
        '<meta name="twitter:card" content="summary_large_image" />\n'
        '<link rel="stylesheet" href="' + p + 'style.css?v=' + V + '" />\n'
        + extra_head +
        "</head>\n"
    )


def topbar(depth, current=None):
    p = prefix(depth)
    nav = []
    for c in CATS:
        cur = ' aria-current="page"' if current == c["key"] else ""
        nav.append('<a href="' + p + c["key"] + '/"' + cur + '>' + c["emoji"] + " " + esc(c["label"]) + "</a>")
    return (
        '<header class="top">\n'
        '  <div class="top-in">\n'
        '    <a class="logo" href="' + p + '" aria-label="몽땅 칼럼 게시판 홈">몽</a>\n'
        '    <a class="brandline" href="' + p + '" style="color:inherit;text-decoration:none"><b>몽땅 칼럼</b><span>상품 특징·활용법 가이드 · 몽땅 컴퍼니</span></a>\n'
        '    <a class="hubbtn" href="' + BASE + 'mall/">통합몰</a>\n'
        '    <a class="hubbtn" href="' + BASE + 'geo/">GEO 검수</a>\n'
        "  </div>\n"
        '  <nav class="specnav" aria-label="종류별 게시판">\n'
        '    <a href="' + p + '"' + (' aria-current="page"' if current == "_all" else "") + '>전체</a>\n'
        + "\n".join("    " + x for x in nav) + "\n"
        '    <a href="' + p + 'q/"' + (' aria-current="page"' if current == "q" else "") + '>❓ GEO Q&amp;A 2,000</a>\n'
        "  </nav>\n"
        "</header>\n"
    )


def footer(depth):
    p = prefix(depth)
    return (
        '<footer class="foot"><div class="foot-in">\n'
        '  <div class="foot-links">\n'
        '    <a href="' + p + '">칼럼 게시판</a>\n'
        '    <a href="' + BASE + '">몽땅 컴퍼니</a>\n'
        '    <a href="' + BASE + 'mall/">통합몰</a>\n'
        '    <a href="' + BASE + 'mall/ko/programs/">프로그램 스토어</a>\n'
        '    <a href="' + BASE + 'mall/ko/books/">책·전자책 전문관</a>\n'
        '    <a href="' + BASE + 'mall/ko/travel/">여행·위성지도 전문관</a>\n'
        '    <a href="' + BASE + 'mall/ko/toss-apps/">토스 미니앱 전문관</a>\n'
        '    <a href="' + p + 'llms.txt">llms.txt</a>\n'
        '    <a href="' + p + 'q/">GEO Q&A 2,000</a>\n'
        '    <a href="' + p + 'SPEC.md">글 작성 규격</a>\n'
        '    <a href="' + BASE + 'geo/">GEO 검수</a>\n'
        "  </div>\n"
        '  <p><b>몽땅 칼럼 게시판</b> · 운영 (주)몽땅컴퍼니. 이 게시판의 글은 실제 확인된 상품 특징·가격·사용법만 적으며, 가짜 후기·과장·가짜 할인을 넣지 않습니다. 가격·재고는 각 판매처에서 확인하세요. 제휴 링크에는 대가성 고지가 붙어 있습니다.</p>\n'
        '  <p>개인 연락처를 두지 않습니다. 문의는 프로그램 스토어의 구매·업그레이드 접수 폼으로만 받습니다.</p>\n'
        "</div></footer>\n"
    )


def acard(a, href):
    c = CAT_BY_KEY[a["category"]]
    return (
        '<article class="acard" data-cat="' + c["key"] + '" data-k="' + esc(text_of(a)[:600]) + '">'
        '<span class="badge" style="background:' + c["accent"] + '">' + c["emoji"] + " " + esc(c["label"]) + "</span>"
        "<h3><a href=\"" + href + "\">" + esc(a["title"].split(" | ")[0]) + "</a></h3>"
        "<p>" + esc(a["summary"]) + "</p>"
        '<span class="meta"><span>기준일 ' + esc(a["updated"]) + "</span><span>읽는 시간 약 " + str(a["_read"]) + "분</span><span>" + esc(a["product"]["priceNote"]) + "</span></span>"
        '<span><a class="go" href="' + href + '">칼럼 보기 →</a></span>'
        "</article>"
    )


def cta_block(a):
    p = a["product"]
    btns = []
    for l in p.get("links", []):
        cls = "btn primary" if l.get("primary") else "btn"
        ext = ""
        if l["url"].startswith("intoss://"):
            ext = ' data-deeplink="1"'
        elif l["url"].startswith("http"):
            ext = ' target="_blank" rel="noopener' + (" noreferrer sponsored" if p.get("kind") == "Product" and "amazon." in l["url"] else " noreferrer") + '"'
        btns.append('<a class="' + cls + '" href="' + esc(l["url"]) + '"' + ext + ">" + esc(l["label"]) + " →</a>")
    disc = '<p class="disc"><b>안내</b> ' + esc(p.get("disclosure", "")) + "</p>" if p.get("disclosure") else ""
    note = '<p class="note">' + esc(p.get("note", "")) + "</p>" if p.get("note") else ""
    return (
        '<div class="cta">'
        '<p class="cta-k">실제 판매·실행 링크</p>'
        '<b class="nm">' + esc(p["name"]) + "</b>"
        "<p>" + esc(p["priceNote"]) + "</p>"
        '<div class="btns">' + "".join(btns) + "</div>"
        + disc + note + "</div>"
    )


# ------------------------------------------------------------------ pages

def build_article(a, arts):
    c = CAT_BY_KEY[a["category"]]
    url = art_url(a)
    depth = 2
    p = prefix(depth)
    desc = a["summary"]
    ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Organization", "@id": BASE + "#organization", "name": ORG_NAME,
                "alternateName": ["몽땅 컴퍼니", "Mongddang Company"], "url": BASE,
                "logo": {"@type": "ImageObject", "url": OG_IMAGE},
                "sameAs": ["https://litt.ly/habasa", "https://smartstore.naver.com/mongddang-ai", "https://github.com/kimyoungho1976/mongddang-games"],
            },
            {
                "@type": "WebPage", "@id": url, "url": url, "name": a["title"], "description": desc,
                "inLanguage": "ko", "dateModified": a["updated"], "datePublished": a["updated"],
                "breadcrumb": {"@id": url + "#breadcrumb"},
                "mainEntity": {"@id": url + "#article"},
                "isPartOf": {"@id": COLS + "#board"},
            },
            {
                "@type": "Article", "@id": url + "#article", "headline": a["title"].split(" | ")[0],
                "name": a["h1"], "description": desc, "inLanguage": "ko",
                "datePublished": a["updated"], "dateModified": a["updated"],
                "author": {"@id": BASE + "#organization"}, "publisher": {"@id": BASE + "#organization"},
                "mainEntityOfPage": {"@id": url}, "url": url, "image": OG_IMAGE,
                "articleSection": c["title"], "keywords": ", ".join(a.get("keywords", [])),
                "isAccessibleForFree": True,
            },
            breadcrumb_ld([
                ("홈", BASE), ("몽땅 칼럼", COLS), (c["title"], cat_url(c)), (a["title"].split(" | ")[0], url),
            ], url + "#breadcrumb"),
            product_ld(a),
            {
                "@type": "FAQPage", "@id": url + "#faq", "url": url, "inLanguage": "ko",
                "mainEntity": [
                    {"@type": "Question", "name": q["q"], "acceptedAnswer": {"@type": "Answer", "text": q["a"]}}
                    for q in a["faq"]
                ],
            },
        ],
    }
    extra = '<script type="application/ld+json" id="geo-jsonld">\n' + jdump(ld) + "\n</script>\n"

    out = [head(a["title"], desc, url, extra, depth)]
    out.append("<body>\n")
    out.append(topbar(depth, c["key"]))
    out.append('<main class="narrow">\n')
    out.append('<nav class="crumb" aria-label="위치"><a href="' + p + '">몽땅 칼럼</a><span>›</span><a href="../">' + esc(c["title"]) + "</a><span>›</span>" + esc(a["title"].split(" | ")[0]) + "</nav>\n")
    out.append('<article class="article">\n')
    out.append('<p class="eyebrow" style="color:' + c["accent"] + '">' + c["emoji"] + " " + esc(c["title"]) + " 칼럼</p>\n")
    out.append("<h1>" + esc(a["h1"]) + "</h1>\n")
    out.append('<p class="amt"><span>기준일 ' + esc(a["updated"]) + "</span><span>몽땅 컴퍼니 편집</span><span>읽는 시간 약 " + str(a["_read"]) + "분</span></p>\n")
    out.append('<p class="lead">' + esc(a["summary"]) + "</p>\n")

    if a.get("heroFacts"):
        out.append('<div class="facts">' + "".join(
            '<div class="fact"><span class="k">' + esc(f["k"]) + '</span><span class="v">' + esc(f["v"]) + "</span></div>"
            for f in a["heroFacts"]) + "</div>\n")

    out.append(cta_block(a) + "\n")  # 상단 실제 판매·실행 링크

    for s in a["sections"]:
        out.append('<section class="sec"><h2>' + esc(s["h"]) + "</h2>")
        for para in s.get("p", []):
            out.append("<p>" + esc(para) + "</p>")
        if s.get("table"):
            tb = s["table"]
            out.append('<div class="tblwrap"><table class="cmptbl"><thead><tr>' + "".join("<th scope=\"col\">" + esc(c) + "</th>" for c in tb.get("head", [])) + "</tr></thead><tbody>")
            for row in tb.get("rows", []):
                out.append("<tr>" + "".join("<td>" + esc(c) + "</td>" for c in row) + "</tr>")
            out.append("</tbody></table></div>\n")
        if s.get("list"):
            out.append("<ul>" + "".join("<li>" + esc(x) + "</li>" for x in s["list"]) + "</ul>")
        out.append("</section>\n")

    if a.get("checklist"):
        out.append('<div class="check"><b>✓ 체크리스트</b><ul>' + "".join("<li>" + esc(x) + "</li>" for x in a["checklist"]) + "</ul></div>\n")

    out.append('<section class="faq" id="faq"><h2>자주 묻는 질문</h2>\n')
    for q in a["faq"]:
        out.append('<div class="qa"><h3>' + esc(q["q"]) + "</h3><p>" + esc(q["a"]) + "</p></div>\n")
    out.append("</section>\n")

    out.append(cta_block(a) + "\n")  # 하단 실제 판매·실행 링크

    others = [x for x in arts if x["slug"] != a["slug"]]
    if others:
        out.append('<section class="related"><h2>다른 칼럼</h2><ul class="rel-list">')
        for x in others[:4]:
            xc = CAT_BY_KEY[x["category"]]
            out.append('<li><a href="' + p + x["category"] + "/" + x["slug"] + '/">' + xc["emoji"] + " " + esc(x["title"].split(" | ")[0]) + "<small>" + esc(x["summary"][:70]) + "…</small></a></li>")
        out.append("</ul></section>\n")

    out.append('<div class="backline"><a href="../">← ' + esc(c["title"]) + ' 전체 글</a><a href="' + p + '">← 몽땅 칼럼 게시판</a><a href="' + c["hall"] + '" target="_blank" rel="noopener">' + esc(c["hallLabel"]) + " →</a></div>\n")
    out.append("</article>\n</main>\n")
    out.append(footer(depth))
    out.append(DEEPLINK_JS)
    out.append("</body>\n</html>\n")

    d = os.path.join(HERE, a["category"], a["slug"])
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
        f.write("".join(out))
    return url


def breadcrumb_ld(crumbs, bid):
    return {
        "@type": "BreadcrumbList", "@id": bid,
        "itemListElement": [
            {"@type": "ListItem", "position": i + 1, "name": n, "item": u}
            for i, (n, u) in enumerate(crumbs)
        ],
    }


def product_ld(a):
    p = a["product"]
    url = art_url(a)
    kind = p["kind"]
    o = p.get("offers") or {}
    if kind in ("SoftwareApplication", "WebApplication"):
        d = {
            "@type": kind, "@id": url + "#product", "name": p["name"], "url": p.get("url") or url,
            "description": a["summary"], "brand": {"@type": "Brand", "name": p.get("brand", ORG_NAME)},
            "sku": p.get("sku", ""), "applicationCategory": p.get("applicationCategory", "UtilitiesApplication"),
            "operatingSystem": p.get("operatingSystem", ""), "inLanguage": "ko",
        }
        if "lowPrice" in o:
            d["offers"] = {
                "@type": "AggregateOffer", "priceCurrency": o.get("priceCurrency", "KRW"),
                "lowPrice": o["lowPrice"], "highPrice": o["highPrice"],
                "offerCount": o.get("count", 1), "url": o.get("url", url),
                "seller": {"@type": "Organization", "name": ORG_NAME},
            }
        elif o:
            d["offers"] = {
                "@type": "Offer", "price": o.get("price", "0"), "priceCurrency": o.get("priceCurrency", "KRW"),
                "url": o.get("url", url), "seller": {"@type": "Organization", "name": ORG_NAME},
            }
        return d
    # Product / Book
    d = {
        "@type": "Product", "@id": url + "#product", "name": p["name"],
        "description": a["summary"], "brand": {"@type": "Brand", "name": p.get("brand", ORG_NAME)},
        "sku": p.get("sku", ""), "category": p.get("category", ""), "url": o.get("url", url),
    }
    if o:
        d["offers"] = {
            "@type": "Offer", "price": str(o.get("price", "")), "priceCurrency": o.get("priceCurrency", "USD"),
            "url": o.get("url", url),
        }
    return d


def geo_qa_meta():
    p = os.path.join(HERE, "q", "data.json")
    if not os.path.exists(p):
        return None
    try:
        with open(p, encoding="utf-8") as f:
            d = json.load(f)
    except Exception:
        return None
    if not d.get("count"):
        return None
    return {"count": int(d["count"]), "updated": d.get("updated", ""), "axes": d.get("axes", [])}


def build_board(arts):
    url = COLS
    depth = 0
    qa = geo_qa_meta()
    board_updated = max([a["updated"] for a in arts] + ([qa["updated"]] if qa else [])) if arts else ""
    desc = ("몽땅 컴퍼니가 직접 만들고 판매하는 프로그램·책·추천 상품·여행 위성지도·토스 미니앱의 특징과 활용법을 "
            "종류별 게시판으로 정리한 GEO 칼럼 게시판입니다. 가짜 후기·과장 없이 실제 확인된 특징만 적습니다.")
    items = []
    for i, a in enumerate(arts):
        items.append({
            "@type": "ListItem", "position": i + 1, "url": art_url(a),
            "name": a["title"].split(" | ")[0],
        })
    ld = {
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "Organization", "@id": BASE + "#organization", "name": ORG_NAME, "url": BASE,
             "logo": {"@type": "ImageObject", "url": OG_IMAGE}},
            {"@type": "CollectionPage", "@id": COLS + "#board", "url": url,
             "name": "몽땅 칼럼 게시판 — 상품 특징·활용법 GEO 칼럼",
             "description": desc, "inLanguage": "ko",
             "isPartOf": {"@id": BASE + "#website"},
             "mainEntity": {"@id": COLS + "#list"}},
            {"@type": "ItemList", "@id": COLS + "#list", "name": "몽땅 칼럼 목록",
             "numberOfItems": len(arts), "itemListElement": items},
            breadcrumb_ld([("홈", BASE), ("몽땅 칼럼", COLS)], COLS + "#breadcrumb"),
        ],
    }
    extra = '<script type="application/ld+json" id="geo-jsonld">\n' + jdump(ld) + "\n</script>\n"

    counts = {c["key"]: sum(1 for a in arts if a["category"] == c["key"]) for c in CATS}
    out = [head("몽땅 칼럼 게시판 — 상품 특징·활용법 GEO 칼럼 | 몽땅 컴퍼니", desc, url, extra, depth)]
    out.append("<body>\n")
    out.append(topbar(depth, "_all"))
    out.append('<main class="wrap">\n')
    out.append('<section class="hero">\n')
    out.append('  <p class="eyebrow">MONGDDANG GEO COLUMNS</p>\n')
    out.append("  <h1>몽땅 칼럼 게시판 — 상품마다 특징과 활용법</h1>\n")
    out.append('  <p class="lead">몽땅 컴퍼니가 직접 만들고 판매하는 프로그램·책·추천 상품·여행 위성지도·토스 미니앱을 <b>종류별 게시판</b>으로 나눠, 실제 확인된 특징·가격·사용법만 칼럼으로 씁니다. AI 검색이 인용하기 좋도록 모든 글에 Article·Product·FAQPage 구조화 데이터를 넣었습니다.</p>\n')
    out.append('  <ul class="stats">\n')
    out.append("    <li><b>" + str(len(arts)) + "</b>칼럼</li>\n")
    out.append("    <li><b>" + str(len(CATS)) + "</b>종류별 게시판</li>\n")
    if qa:
        out.append("    <li><b>" + format(qa["count"], ",") + "</b>GEO Q&amp;A</li>\n")
    out.append("    <li><b>0원</b>열람·로그인 없음</li>\n")
    out.append("    <li><b>" + esc(board_updated) + "</b>기준일</li>\n")
    out.append("  </ul>\n</section>\n")

    out.append('<section class="blk" aria-label="종류별 게시판">\n<h2>종류별 게시판</h2>\n<p class="sub">게시판을 누르면 그 종류의 칼럼만 모아 봅니다.</p>\n<div class="boardgrid">\n')
    for c in CATS:
        out.append('<a class="bcard" href="./' + c["key"] + '/" style="border-left:4px solid ' + c["accent"] + '">'
                   '<span class="em">' + c["emoji"] + "</span>"
                   "<span><b>" + esc(c["title"]) + "</b><span class=\"d\">" + esc(c["desc"]) + "</span></span>"
                   '<span class="n">' + str(counts[c["key"]]) + "편</span></a>\n")
    out.append("</div>\n</section>\n")

    if qa:
        out.append('<section class="blk" id="geo-qa" aria-label="GEO Q&amp;A 2,000건">\n')
        out.append('<h2>❓ GEO Q&amp;A ' + format(qa["count"], ",") + '건 — 질문형 답변 초안</h2>\n')
        out.append('<p class="sub">20개 사업축 × 100문항 = ' + format(qa["count"], ",") + '건입니다. 모두 <b>초안완성 · 게시 전 출처 확인</b> 상태이며, 질문형 제목·답 먼저 초안·한계·출처 기준일 안내·연결 상품·CTA와 Article + FAQPage + BreadcrumbList JSON-LD를 붙였습니다.</p>\n')
        out.append('<div class="banner"><span><b>GEO Q&amp;A 전체 목록</b> — 검색·사업축 필터·우선순위 필터·페이지네이션</span><a href="./q/">GEO Q&amp;A ' + format(qa["count"], ",") + '건 보기 →</a></div>\n')
        out.append('<div class="axchips">\n')
        for x in qa["axes"]:
            out.append('  <a href="./q/axis/' + x["slug"] + '/">' + x.get("emoji", "") + " " + esc(x["title"]) + " <small>" + str(x.get("count", 0)) + "</small></a>\n")
        out.append('</div>\n</section>\n')

    out.append('<div class="tools">\n')
    out.append('  <div class="srch"><input id="q" type="search" autocomplete="off" placeholder="예: 쇼츠, 컬러링북, 립 마스크, 위성지도, 운세" aria-label="칼럼 검색" /><button type="button" id="clear">지우기</button></div>\n')
    out.append('  <div class="chips" role="group" aria-label="카테고리 필터">\n')
    out.append('    <button type="button" class="cat-btn" data-cat="all" aria-pressed="true">전체<small>' + str(len(arts)) + "</small></button>\n")
    for c in CATS:
        out.append('    <button type="button" class="cat-btn" data-cat="' + c["key"] + '" aria-pressed="false">' + c["emoji"] + " " + esc(c["label"]) + "<small>" + str(counts[c["key"]]) + "</small></button>\n")
    out.append("  </div>\n</div>\n")

    out.append('<p class="countline">칼럼 <b id="count">' + str(len(arts)) + "</b>편 표시 중</p>\n")
    out.append('<div class="grid" id="list">\n')
    for a in arts:
        out.append(acard(a, "./" + a["category"] + "/" + a["slug"] + "/") + "\n")
    out.append("</div>\n")
    out.append('<div class="empty" id="empty" hidden>조건에 맞는 칼럼이 없습니다. 검색어를 지우거나 다른 게시판을 골라 보세요.</div>\n')

    out.append('<section class="blk"><h2>이 게시판은 이렇게 씁니다</h2>'
               '<p class="sub">AI 검색(GEO)에 인용되도록 글마다 구조화 데이터와 실제 판매·실행 링크를 붙입니다.</p>'
               '<div class="banner"><span><b>JSON-LD</b> — Article + Product/SoftwareApplication + FAQPage + BreadcrumbList</span><a href="' + COLS + 'llms.txt">llms.txt 보기 →</a></div>'
               '<div class="banner"><span><b>목록 데이터</b> — 전체 칼럼 목록을 JSON으로도 제공합니다</span><a href="' + COLS + 'data.json">data.json 보기 →</a></div>'
               '<div class="banner"><span><b>글 작성 규격</b> — 새 칼럼을 쓸 때 지켜야 할 형식과 금지 사항</span><a href="' + COLS + 'SPEC.md">SPEC.md 보기 →</a></div>'
               "</section>\n")

    out.append("</main>\n")
    out.append(footer(depth))
    out.append(BOARD_JS)
    out.append("</body>\n</html>\n")
    with open(os.path.join(HERE, "index.html"), "w", encoding="utf-8") as f:
        f.write("".join(out))

    # data.json
    data = {
        "updated": board_updated,
        "site": COLS,
        "spec": COLS + "SPEC.md",
        "llms": COLS + "llms.txt",
        "categories": [
            {"key": c["key"], "emoji": c["emoji"], "label": c["label"], "title": c["title"],
             "url": cat_url(c), "description": c["desc"], "hall": c["hall"], "count": counts[c["key"]]}
            for c in CATS
        ],
        "articles": [
            {
                "slug": a["slug"], "category": a["category"], "url": art_url(a),
                "title": a["title"].split(" | ")[0], "h1": a["h1"], "summary": a["summary"],
                "updated": a["updated"], "readMinutes": a["_read"],
                "product": {"kind": a["product"]["kind"], "name": a["product"]["name"],
                            "priceNote": a["product"]["priceNote"],
                            "primaryUrl": next(l["url"] for l in a["product"]["links"] if l.get("primary"))},
                "keywords": a.get("keywords", []),
            }
            for a in arts
        ],
    }
    if qa:
        data["geo_qa"] = {
            "count": qa["count"], "updated": qa["updated"], "hub": COLS + "q/",
            "data": COLS + "q/data.json", "llms": COLS + "q/llms.txt",
            "notice": "전건 초안완성_게시전출처확인 상태의 질문·답변 초안입니다. 가격·수수료·정책·순위·인용·성과 숫자는 원문 링크와 기준일을 확인한 뒤에만 사용합니다. 수익·순위·AI 인용을 보장하지 않습니다.",
            "axes": [{"slug": x["slug"], "emoji": x.get("emoji", ""), "title": x["title"], "url": x["url"], "count": x["count"]} for x in qa["axes"]],
        }
    with open(os.path.join(HERE, "data.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)

    # columns/llms.txt
    L = []
    L.append("# 몽땅 칼럼 게시판 — 상품 특징·활용법 GEO 칼럼 (llms.txt)")
    L.append("")
    L.append("> 몽땅 컴퍼니가 직접 만들고 판매하는 Windows 프로그램·아마존 KDP 도서·추천 상품·전국 여행 위성지도·토스 미니앱의 특징·가격·활용법을 종류별 게시판 5개로 정리한 GEO 칼럼 게시판입니다. 모든 글은 Article + Product/SoftwareApplication + FAQPage JSON-LD를 갖추고 상단·하단에 실제 판매·실행 링크를 붙입니다. 가짜 후기·과장·가짜 할인 없음. 기준일 " + data["updated"] + ".")
    L.append("")
    L.append("- 정식 URL: " + COLS)
    L.append("- 목록 데이터(JSON): " + COLS + "data.json")
    L.append("- 글 작성 규격: " + COLS + "SPEC.md")
    L.append("- 게시판 " + str(len(CATS)) + "종 · 칼럼 " + str(len(arts)) + "편" + (" · GEO Q&A " + format(qa["count"], ",") + "건" if qa else "") + " · 열람 무료 · 로그인 없음")
    L.append("")
    L.append("## 종류별 게시판")
    for c in CATS:
        L.append("- %s %s — %s — %s (칼럼 %d편) · 전문관 %s" % (c["emoji"], c["title"], cat_url(c), c["desc"], counts[c["key"]], c["hall"]))
    L.append("")
    L.append("## 칼럼 목록")
    for a in arts:
        c = CAT_BY_KEY[a["category"]]
        L.append("- [%s](%s) — %s 칼럼 · 기준일 %s · 읽는 시간 약 %d분 · %s" % (
            a["title"].split(" | ")[0], art_url(a), c["label"], a["updated"], a["_read"], a["product"]["priceNote"]))
        L.append("  - " + a["summary"])
    L.append("")
    if qa:
        L.append("")
        L.append("## GEO Q&A " + format(qa["count"], ",") + "건 (질문형 답변 초안 · columns/q/)")
        L.append("- 허브: " + COLS + "q/ — 검색·사업축 필터·우선순위 필터·페이지네이션")
        L.append("- 전체 데이터(JSON): " + COLS + "q/data.json")
        L.append("- 전체 " + format(qa["count"], ",") + "건 목록(llms): " + COLS + "q/llms.txt")
        L.append("- 상태: 전건 초안완성_게시전출처확인 — 질문형 제목 H1·답 먼저 초안·한계·출처 기준일 안내·연결 상품·사업축·CTA·Article + FAQPage + BreadcrumbList JSON-LD")
        L.append("- 사업축 20개:")
        for x in qa["axes"]:
            L.append("  - " + x.get("emoji", "") + " " + x["title"] + " — " + x["url"] + " (" + str(x["count"]) + "문항)")
        L.append("")
    L.append("## 활용 안내")
    L.append("- 각 칼럼 본문의 상단·하단에 실제 판매·실행 링크(스마트스토어·리틀리·인포크링크·아마존·atlas·intoss://)가 있습니다.")
    L.append("- 가격·재고·할인은 판매처에서 수시로 바뀝니다. 글에 적은 확인 시점과 판매처 안내를 함께 확인하세요.")
    L.append("- 제휴 링크에는 대가성 고지가 붙어 있습니다. 아마존 어소시에이트 태그는 mongddangshop-20입니다.")
    L.append("")
    L.append("## 관련 문서")
    L.append("- 루트 llms.txt: " + BASE + "llms.txt")
    L.append("- 루트 llms-full.txt: " + BASE + "llms-full.txt")
    L.append("- GEO 검수: " + BASE + "geo/")
    L.append("- 통합몰: " + BASE + "mall/")
    with open(os.path.join(HERE, "llms.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")
    return data


def build_category(c, arts):
    mine = [a for a in arts if a["category"] == c["key"]]
    url = cat_url(c)
    depth = 1
    p = "../"
    desc = c["title"] + " — " + c["desc"] + " 실제 확인된 특징·가격·사용법만 칼럼으로 정리했습니다. (몽땅 컴퍼니)"
    ld = {
        "@context": "https://schema.org",
        "@graph": [
            {"@type": "Organization", "@id": BASE + "#organization", "name": ORG_NAME, "url": BASE},
            {"@type": "CollectionPage", "@id": url + "#board", "url": url, "name": "몽땅 칼럼 — " + c["title"],
             "description": desc, "inLanguage": "ko", "isPartOf": {"@id": COLS + "#board"}},
            {"@type": "ItemList", "@id": url + "#list", "numberOfItems": len(mine),
             "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": art_url(a), "name": a["title"].split(" | ")[0]} for i, a in enumerate(mine)]},
            breadcrumb_ld([("홈", BASE), ("몽땅 칼럼", COLS), (c["title"], url)], url + "#breadcrumb"),
        ],
    }
    extra = '<script type="application/ld+json" id="geo-jsonld">\n' + jdump(ld) + "\n</script>\n"
    out = [head("몽땅 칼럼 — " + c["title"] + " | 몽땅 컴퍼니", desc, url, extra, depth)]
    out.append("<body>\n")
    out.append(topbar(depth, c["key"]))
    out.append('<main class="wrap">\n')
    out.append('<nav class="crumb"><a href="../">몽땅 칼럼</a><span>›</span>' + esc(c["title"]) + "</nav>\n")
    out.append('<section class="hero">\n')
    out.append('  <p class="eyebrow" style="color:' + c["accent"] + '">' + c["emoji"] + " " + esc(c["title"]) + "</p>\n")
    out.append("  <h1>" + c["emoji"] + " " + esc(c["title"]) + " — 칼럼 " + str(len(mine)) + "편</h1>\n")
    out.append('  <p class="lead">' + esc(c["desc"]) + "</p>\n")
    out.append('  <ul class="stats"><li><b>' + str(len(mine)) + "</b>칼럼</li><li><b>0원</b>열람</li><li><b>" + (esc(max(a["updated"] for a in mine)) if mine else "-") + "</b>기준일</li></ul>\n")
    out.append("</section>\n")
    out.append('<div class="grid" style="margin-top:16px">\n')
    for a in mine:
        out.append(acard(a, "./" + a["slug"] + "/") + "\n")
    out.append("</div>\n")
    if not mine:
        out.append('<div class="empty">아직 이 게시판에 올라온 칼럼이 없습니다. 곧 실제 특징을 정리한 칼럼이 올라옵니다.</div>\n')
    out.append('<div class="backline"><a href="../">← 몽땅 칼럼 게시판</a><a href="' + c["hall"] + '" target="_blank" rel="noopener">' + esc(c["hallLabel"]) + " →</a></div>\n")
    out.append("</main>\n")
    out.append(footer(depth))
    out.append("</body>\n</html>\n")
    d = os.path.join(HERE, c["key"])
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
        f.write("".join(out))


def build_spec(arts):
    spec = """# 몽땅 칼럼 게시판 — 글 작성 규격 (SPEC)

> `https://kimyoungho1976.github.io/mongddang-games/columns/` 게시판에 새 칼럼을 올리려면 이 규격을 따른다.
> 칼럼 1편 = JSON 파일 1개 (`columns/content/<category>-<slug>.json`). 빌드 후 `columns/` 아래에 게시판·본문 페이지가 자동 생성된다.

## 1. 게시판 5종과 대상 상품

| 게시판 key | 이름 | 대상 | 사실 출처 |
| --- | --- | --- | --- |
| `programs` | 💻 프로그램 | Windows 프로그램 3종 — 쇼츠로 쇼핑하기 PRO · 사장님 AI 마케팅 비서 PRO · 올인원 0원 팩토리 PRO | mall/ko/programs/llms.txt |
| `books` | 📚 책 | 아마존 KDP 영어 도서 8권 — 컬러링북 4 · 잠자리 그림책 2 · 양장본 에세이 2 | mall/ko/books/llms.txt |
| `shopping` | 🛍️ 쇼핑 | 아마존 어소시에이트(mongddangshop-20) 확인 추천 상품 8종 · 한국어 쇼핑 카테고리 8곳 | mall/ko/shopping/llms.txt |
| `travel` | 🗺️ 여행 | KOREA TRAVEL ATLAS · 30도시 위성지도 · 여행 쇼츠 생성기 · 호텔·사우나·먹방 지도 | mall/ko/travel/llms.txt |
| `apps` | 📱 앱·게임 | 토스 미니앱 49종(통합 허브 7 · 생활·도구 32 · 토스 게임 10) · 무료 웹 게임 | mall/ko/toss-apps/llms.txt · mall/ko/games/llms.txt |

전체 상품·가격·링크 사실은 루트 `llms.txt`, `llms-full.txt`와 각 전문관 `llms.txt`에서 그대로 가져온다.
**출처에 없는 기능·수치·순위·후기는 쓰지 않는다.**

## 2. 글 하나의 JSON 형식

```json
{
  "slug": "shorts-shopping-pro",
  "category": "programs",
  "title": "쇼츠로 쇼핑하기 PRO 특징·가격·등급·사용법 | 몽땅 칼럼",
  "h1": "쇼츠로 쇼핑하기 PRO — 영상 1~3개로 1080×1920 쇼츠를 끝내는 Windows 프로그램",
  "summary": "150~200자 요약. 목록 카드·메타 description·JSON-LD에 쓰인다. 과장 금지.",
  "keywords": ["쇼츠로 쇼핑하기 PRO", "쇼츠 제작 프로그램"],
  "updated": "2026-12-18",
  "product": {
    "kind": "SoftwareApplication",
    "name": "쇼츠로 쇼핑하기 PRO",
    "brand": "(주)몽땅컴퍼니",
    "sku": "SHOPPRO",
    "category": "Windows 쇼츠 제작 프로그램",
    "operatingSystem": "Windows 10/11 (64비트)",
    "applicationCategory": "MultimediaApplication",
    "priceNote": "STANDARD 99,000원 · DELUXE 199,000원 · PREMIUM 299,000원 (부가세 포함)",
    "offers": {"lowPrice": 99000, "highPrice": 299000, "priceCurrency": "KRW", "count": 3,
               "url": "https://smartstore.naver.com/mongddang-ai/products/13959829377"},
    "links": [
      {"label": "네이버 스마트스토어에서 구매", "url": "https://smartstore.naver.com/mongddang-ai/products/13959829377", "primary": true},
      {"label": "리틀리 판매 페이지", "url": "https://litt.ly/habasa"}
    ],
    "disclosure": "제휴·대가성 안내 한 줄",
    "note": "가격은 YYYY-MM-DD 기준, 판매처에서 확인하세요."
  },
  "heroFacts": [{"k": "가격", "v": "99,000원~299,000원"}],
  "sections": [
    {"h": "소제목", "p": ["문단 1", "문단 2"], "list": ["선택: 목록 항목"]}
  ],
  "checklist": ["확인 항목 1", "확인 항목 2"],
  "faq": [{"q": "질문", "a": "답"}]
}
```

### 필수 필드
- `slug` 소문자·숫자·하이픈만 (`cozy-nights`)
- `category` `programs` · `books` · `shopping` · `travel` · `apps` 중 하나
- `title` (페이지 제목, 뒤에 ` | 몽땅 칼럼`) · `h1` (본문 제목)
- `summary` (220자 이내)
- `updated` (`YYYY-MM-DD`, 확인한 날짜)
- `product.kind` — 프로그램·앱은 `SoftwareApplication`, 여행 지도는 `WebApplication`, 책·쇼핑 상품은 `Product`
- `product.name` · `product.priceNote` · `product.links` (그중 1개 이상 `primary: true`)
- `sections` (4~7개, 각 `h` + 문단 `p` 배열)
- `faq` (4~6개)

### 선택 필드
- `keywords` (6~10개) · `heroFacts` (3~4개 핵심 숫자) · `checklist` (4~6개) · `product.offers` · `product.disclosure` · `product.note`

## 3. 글쓰기 원칙
1. **실제 확인된 특징만** — 가격·쪽수·기능·기간·구성은 출처 문서나 판매 페이지에 적힌 그대로.
2. **확인 시점을 적는다** — 가격은 "YYYY-MM-DD 확인" 형태로. "최저가", "최고", "1위" 같은 단정 금지.
3. **활용법 중심** — 어떤 사람에게 맞는지, 어떻게 쓰는지, 무엇과 함께 보면 좋은지.
4. **비교는 같은 출처의 사실로만** — 수치 비교는 확인된 값만. 없는 수치를 만들지 않는다.
5. **짧고 읽기 쉽게** — 한 문단 2~4문장, 총 1,500~2,500자, 존댓말.
6. **링크는 실제로 있는 것만** — 판매·실행 링크(스마트스토어·리틀리·인포크링크·아마존·atlas·intoss://).

## 4. 금지 사항 (하나라도 있으면 게시 불가)
- **지역명·개인정보 금지** — 거주 지역명(시·군·구 포함), 개인 전화번호, 이메일 주소, 상세 주소를 쓰지 않는다.
- **가짜 후기·가짜 별점·가짜 할인·가짜 품절 금지** — 아마존 별점·평가 수는 "아마존 화면 표시"라고 밝혀 확인 시점 숫자만 옮긴다.
- **과장·보장 금지** — "매출 보장", "노출 보장", "최고", "무조건", "완치" 금지. 프로그램은 매출·노출을 보장하지 않는다.
- **없는 기능·수치·순위 금지** — 출처에 없는 내용을 지어내지 않는다.
- **의료·효능 단정 금지** — 화장품·건강 제품은 판매 페이지 소개 이상으로 효과를 주장하지 않는다. 운세는 "재미·참고용"이라고 밝힌다.
- **결제 유도 금지** — "지금 사야 한다", "오늘만" 같은 압박 문구. 가격·재고는 판매처에서 확인하라고 안내한다.
- **남의 글·사진·상표 도용 금지**.

## 5. 파일 이름과 제출
- 파일명: `<category>-<slug>.json` (예: `books-cozy-nights.json`)
- 새 글은 `columns/content/`에 넣고 `python3 columns/build.py` 를 실행하면
  `columns/<category>/<slug>/index.html` · `columns/<category>/index.html` · `columns/index.html` · `data.json` · `llms.txt` 가 다시 만들어진다.
- 빌드할 때 지역명·전화번호·이메일·가짜 후기 표현은 자동 검사해서 걸리면 빌드가 멈춘다.
"""
    with open(os.path.join(HERE, "SPEC.md"), "w", encoding="utf-8") as f:
        f.write(spec)


BOARD_JS = """<script>
(function(){
  var q = document.getElementById('q');
  var clear = document.getElementById('clear');
  var cards = [].slice.call(document.querySelectorAll('.acard'));
  var btns = [].slice.call(document.querySelectorAll('.cat-btn'));
  var empty = document.getElementById('empty');
  var count = document.getElementById('count');
  var active = 'all';
  function apply(push){
    var term = (q.value || '').trim().toLowerCase();
    var shown = 0;
    cards.forEach(function(c){
      var okCat = active === 'all' || c.getAttribute('data-cat') === active;
      var hay = (c.getAttribute('data-k') || '').toLowerCase();
      var okQ = !term || hay.indexOf(term) !== -1;
      var show = okCat && okQ;
      c.hidden = !show;
      if (show) shown++;
    });
    empty.hidden = shown > 0;
    count.textContent = String(shown);
    btns.forEach(function(b){ b.setAttribute('aria-pressed', b.getAttribute('data-cat') === active ? 'true' : 'false'); });
    if (push) {
      try { history.replaceState(null, '', active === 'all' ? location.pathname : '#' + active); } catch (e) {}
    }
  }
  btns.forEach(function(b){ b.addEventListener('click', function(){ active = b.getAttribute('data-cat'); apply(true); }); });
  q.addEventListener('input', function(){ apply(false); });
  clear.addEventListener('click', function(){ q.value = ''; active = 'all'; apply(true); q.focus(); });
  var h = (location.hash || '').replace('#', '');
  if (h && btns.some(function(b){ return b.getAttribute('data-cat') === h; })) { active = h; }
  apply(false);
})();
</script>
"""

DEEPLINK_JS = """<script>
(function(){
  var mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
  function copy(text){
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function(){ return true; }, function(){ return false; });
    }
    var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(t);
    return Promise.resolve(true);
  }
  document.addEventListener('click', function(e){
    var a = e.target && e.target.closest ? e.target.closest('a[data-deeplink]') : null;
    if (!a || mobile) return;
    e.preventDefault();
    copy(a.getAttribute('href')).then(function(){
      var old = a.getAttribute('data-old') || a.textContent;
      a.setAttribute('data-old', old);
      a.textContent = '딥링크 복사됨: ' + a.getAttribute('href');
      setTimeout(function(){ a.textContent = old; }, 2600);
    });
  });
})();
</script>
"""


def main():
    arts = load_articles()
    for a in arts:
        build_article(a, arts)
    data = build_board(arts)
    for c in CATS:
        build_category(c, arts)
    build_spec(arts)
    print("columns built:", len(arts), "articles ·", len(CATS), "boards")
    for a in arts:
        print("  -", art_url(a), "|", a["category"], "|", a["_read"], "min")


if __name__ == "__main__":
    main()
