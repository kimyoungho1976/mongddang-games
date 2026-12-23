#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
몽땅 GEO Q&A 3,226건 게시판 — 빌드 스크립트

입력 : columns/q/source_geo3226.csv   (3,226행 · 16열 · GEO_2000건_완성초안.csv 원본 그대로)
출력 : columns/q/geo-0001/index.html … geo-2000/index.html   (개별 Q&A 3,226페이지)
       columns/q/index.html                                    (허브 — 검색·사업축 필터·우선순위 필터·페이지네이션)
       columns/q/axis/<slug>/index.html                        (사업축 20개 목록 — 각 100문항)
       columns/q/data.json                                     (3,226건 전체 메타·답변 JSON)
       columns/q/llms.txt                                      (3,226건 전체 목록 llms.txt)
       sitemap.xml                                             (columns/q/* 2,021 URL 추가 · lastmod 2026-12-22)

실행 (저장소 맨 위에서):
    python3 columns/build_geo.py && python3 columns/build.py
"""
import csv
import importlib.util
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
QDIR = os.path.join(HERE, "q")
SRC = os.path.join(QDIR, "source_geo3226.csv")
PUBLISHED = "2026-12-22"
UPDATED = "2026-12-24"   # 2026-12-24 AEO 층(직답 40~60자·FAQ 5문항·요약표·번호 목록) 반영

_spec = importlib.util.spec_from_file_location("columns_build", os.path.join(HERE, "build.py"))
CB = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(CB)

BASE = CB.BASE
COLS = CB.COLS
OG_IMAGE = CB.OG_IMAGE
ORG_NAME = CB.ORG_NAME
Q_URL = COLS + "q/"
esc = CB.esc
jdump = CB.jdump

# 사업축 20개 — (원본 이름, URL slug, 이모지)
AXIS_DEFS = [
    ("GEO 전자책", "geo-ebook", "📘"),
    ("AI 검색 인용", "ai-search-citation", "🔎"),
    ("스레드 커머스", "threads-commerce", "🧵"),
    ("쿠팡파트너스 쇼핑쇼츠", "coupang-shorts", "🛒"),
    ("유튜브 롱폼 수익화", "youtube-longform", "▶️"),
    ("KDP 전자책 출판", "kdp-ebook", "📚"),
    ("판매용 프로그램", "software-for-sale", "💻"),
    ("스마트스토어 디지털상품", "smartstore-digital", "🛍️"),
    ("AI 생활 동선 카드", "ai-life-route-card", "🗂️"),
    ("시니어 스마트폰 생활", "senior-smartphone", "📱"),
    ("미니앱 수익화", "mini-app", "🧩"),
    ("크리에이터 홍보 영상", "creator-promo-video", "🎬"),
    ("AI 음악·뮤직비디오", "ai-music-mv", "🎵"),
    ("공모전·체험단", "contest-experience", "🏆"),
    ("설문·좌담회", "survey-focus-group", "📝"),
    ("Adobe Stock 판매", "adobe-stock", "🖼️"),
    ("클라우드 크레딧 활용", "cloud-credit", "☁️"),
    ("주식 기관수급 공개자료", "stock-institutional-flow", "📈"),
    ("단편영화 쇼츠", "short-film-shorts", "🎞️"),
    ("몽땅컴퍼니 서비스", "mongddang-service", "🏢"),
]
AXIS_BY_NAME = {name: (slug, emoji, i) for i, (name, slug, emoji) in enumerate(AXIS_DEFS)}
PRI_COLOR = {"P1": "#B4431F", "P2": "#3C5F8F", "P3": "#5F6B7A"}
PER_PAGE = 24

REQUIRED_COLS = [
    "사업축", "독자", "질문의도", "질문형_제목", "답_먼저_각도", "필수_근거", "연결_상품", "게시_채널",
    "우선순위", "상태", "검수", "답_먼저_초안", "출처_기준일_확인필요", "한계", "CTA",
]


def cut(s, n):
    s = (s or "").strip()
    return s if len(s) <= n else s[:n].rstrip() + "…"


def short_answer(answer, lo=40, hi=60):
    """AEO 직답 — 답_먼저_초안의 기존 문장만 모아 40~60자 직답 문장을 만든다."""
    a = (answer or "").strip()
    sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", a) if s.strip()]
    out = sents[0]
    i = 1
    while len(out) < lo and i < len(sents):
        cand = out + " " + sents[i]
        if len(cand) <= hi:
            out = cand
            i += 1
        else:
            break
    if len(out) < lo and i < len(sents):
        room = hi - len(out) - 1
        tail = sents[i]
        if room >= 8:
            t = tail[:room]
            if len(t) < len(tail):
                t = t.rstrip(" ,·") + "…"
            out = out + " " + t
    if len(out) > hi:
        t = out[:hi]
        idx = max(t.rfind(" "), t.rfind(","), t.rfind("·"))
        if idx >= lo - 8:
            t = t[:idx]
        out = t.rstrip(" ,·") + "…"
    return out


def aeo_desc(short, answer, n=155):
    """meta description — 직답 문장을 맨 앞에 두고 나머지 답변을 이어 붙인다."""
    a = (answer or "").strip()
    if a.startswith(short):
        rest = a[len(short):].strip()
    else:
        parts = re.split(r"(?<=[.!?])\s+", a)
        rest = " ".join(parts[1:]).strip()
    return cut((short + " " + rest).strip(), n)


def faq_ld(url, faq):
    return {
        "@type": "FAQPage", "@id": url + "#faq", "url": url, "inLanguage": "ko",
        "mainEntity": [
            {"@type": "Question", "name": qq, "acceptedAnswer": {"@type": "Answer", "text": aa}}
            for qq, aa in faq
        ],
    }


def faq_html(faq, heading="자주 묻는 질문"):
    out = ['<section class="faq" id="faq"><h2>' + esc(heading) + '</h2>\n']
    for qq, aa in faq:
        out.append('<div class="qa"><h3>' + esc(qq) + '</h3><p>' + esc(aa) + '</p></div>\n')
    out.append('</section>\n')
    return "".join(out)


def org_ld():
    return {
        "@type": "Organization", "@id": BASE + "#organization", "name": ORG_NAME,
        "alternateName": ["몽땅 컴퍼니", "Mongddang Company"], "url": BASE,
        "logo": {"@type": "ImageObject", "url": OG_IMAGE},
        "sameAs": ["https://litt.ly/habasa", "https://smartstore.naver.com/mongddang-ai",
                   "https://github.com/kimyoungho1976/mongddang-games"],
    }


def load_rows():
    with open(SRC, encoding="utf-8-sig", newline="") as f:
        rows = list(csv.DictReader(f))
    if len(rows) != 3226:
        raise SystemExit("expected 2000 rows, got %d" % len(rows))
    seen_ids, titles, answers = set(), set(), set()
    for i, r in enumerate(rows, 1):
        rid = (r.get("id") or "").strip()
        if not re.fullmatch(r"GEO-\d{4}", rid) or rid != "GEO-%04d" % i:
            raise SystemExit("bad or non-sequential id at row %d: %r" % (i, rid))
        if rid in seen_ids:
            raise SystemExit("duplicate id: " + rid)
        seen_ids.add(rid)
        for k in REQUIRED_COLS:
            if not (r.get(k) or "").strip():
                raise SystemExit("empty %s in %s" % (k, rid))
        if r["사업축"] not in AXIS_BY_NAME:
            raise SystemExit("unknown axis in %s: %r" % (rid, r["사업축"]))
        if r["우선순위"] not in PRI_COLOR:
            raise SystemExit("bad priority in %s: %r" % (rid, r["우선순위"]))
        if r["상태"] != "초안완성_게시전출처확인":
            raise SystemExit("unexpected state in %s: %r" % (rid, r["상태"]))
        t = r["질문형_제목"].strip()
        a = r["답_먼저_초안"].strip()
        if t in titles:
            raise SystemExit("duplicate title in " + rid)
        if a in answers:
            raise SystemExit("duplicate answer in " + rid)
        titles.add(t)
        answers.add(a)
        blob = " ".join((r[k] or "") for k in r.keys())
        if re.search(r"<[a-zA-Z/]|https?://", blob):
            raise SystemExit("html tag/url in source row: " + rid)
        for rx, name in CB.FORBIDDEN:
            m = rx.search(blob)
            if m:
                raise SystemExit("forbidden %s in %s: %r" % (name, rid, m.group(0)))
        r["_slug"] = rid.lower()
        r["_url"] = Q_URL + r["_slug"] + "/"
        r["_axis_slug"], r["_axis_emoji"], r["_axis_idx"] = AXIS_BY_NAME[r["사업축"]]
    return rows


def group_axes(rows):
    axes = []
    for i, (name, slug, emoji) in enumerate(AXIS_DEFS):
        mine = [r for r in rows if r["사업축"] == name]
        if not (150 <= len(mine) <= 170):
            raise SystemExit("axis %s has %d rows (expected ~161)" % (name, len(mine)))
        axes.append({
            "index": i, "name": name, "title": name, "slug": slug, "emoji": emoji,
            "url": Q_URL + "axis/" + slug + "/",
            "count": len(mine),
            "p1": sum(1 for r in mine if r["우선순위"] == "P1"),
            "p2": sum(1 for r in mine if r["우선순위"] == "P2"),
            "p3": sum(1 for r in mine if r["우선순위"] == "P3"),
            "rows": mine,
        })
    return axes


# ------------------------------------------------------------------ individual Q&A page

def build_item_page(r, axis_rows):
    slug, url = r["_slug"], r["_url"]
    depth = 2
    p = CB.prefix(depth)                      # "../../"
    ax = r["사업축"]
    ax_slug = r["_axis_slug"]
    q = r["질문형_제목"].strip()
    answer = r["답_먼저_초안"].strip()
    limit = r["한계"].strip()
    source_note = r["출처_기준일_확인필요"].strip()
    cta = r["CTA"].strip()
    product = r["연결_상품"].strip()
    channel = r["게시_채널"].strip()
    pri = r["우선순위"].strip()
    reader = r["독자"].strip()
    intent = r["질문의도"].strip()
    angle = r["답_먼저_각도"].strip()
    evidence = r["필수_근거"].strip()
    state = r["상태"].strip()
    review = r["검수"].strip()
    rid = r["id"]

    title_tag = q + " | 몽땅 GEO Q&A"
    short = short_answer(answer)
    desc = aeo_desc(short, answer)

    # AEO FAQ 5문항 — 본문 표시와 FAQPage JSON-LD 에 같은 쌍을 쓴다
    faq = [
        (q, answer),
        ("이 답변은 어떤 기준과 근거로 정리했나요?",
         "답변 각도 — %s. 필수 근거 — %s." % (angle, evidence)),
        ("게시 전에 출처와 기준일은 어떻게 확인하나요?", source_note),
        ("이 답변에서 단정하지 않는 것은 무엇인가요?", limit),
        ("어떤 사업축·상품과 연결되나요?",
         "사업축은 %s, 연결 상품은 %s, 게시 채널은 %s, 우선순위는 %s, 독자는 %s, 질문 의도는 %s입니다. 상태는 초안완성 · 게시 전 출처 확인입니다."
         % (ax, product, channel, pri, reader, intent)),
    ]

    ld = {
        "@context": "https://schema.org",
        "@graph": [
            org_ld(),
            {
                "@type": "WebPage", "@id": url, "url": url, "name": title_tag, "description": desc,
                "inLanguage": "ko", "dateModified": UPDATED, "datePublished": PUBLISHED,
                "breadcrumb": {"@id": url + "#breadcrumb"},
                "mainEntity": {"@id": url + "#article"},
                "isPartOf": {"@id": Q_URL + "#board"},
            },
            {
                "@type": "Article", "@id": url + "#article", "headline": q, "name": q,
                "description": desc, "abstract": answer, "inLanguage": "ko",
                "datePublished": PUBLISHED, "dateModified": UPDATED,
                "author": {"@id": BASE + "#organization"}, "publisher": {"@id": BASE + "#organization"},
                "mainEntityOfPage": {"@id": url}, "url": url, "image": OG_IMAGE,
                "articleSection": "GEO Q&A — " + ax,
                "keywords": ", ".join(["GEO Q&A", ax, reader, intent, product]),
                "about": [{"@type": "Thing", "name": ax}, {"@type": "Thing", "name": product}],
            },
            CB.breadcrumb_ld([
                ("홈", BASE), ("몽땅 칼럼", COLS), ("GEO Q&A", Q_URL),
                (ax, Q_URL + "axis/" + ax_slug + "/"), (q, url),
            ], url + "#breadcrumb"),
            faq_ld(url, faq),
        ],
    }

    extra = (
        '<link rel="alternate" type="text/plain" href="../llms.txt" title="GEO Q&A llms.txt" />\n'
        '<script type="application/ld+json" id="geo-jsonld">\n' + jdump(ld) + "\n</script>\n"
    )

    out = [CB.head(title_tag, desc, url, extra, depth)]
    out.append("<body>\n")
    out.append(CB.topbar(depth, "q"))
    out.append('<main class="narrow">\n')
    out.append('<nav class="crumb" aria-label="위치"><a href="' + p + '">몽땅 칼럼</a><span>›</span>'
               '<a href="../">GEO Q&amp;A</a><span>›</span>'
               '<a href="../axis/' + ax_slug + '/">' + esc(ax) + '</a><span>›</span>' + esc(rid) + '</nav>\n')
    out.append('<article class="article">\n')
    out.append('<p class="eyebrow" style="color:#B4431F">❓ GEO Q&amp;A · ' + esc(ax) + '</p>\n')
    out.append('<h1>' + esc(q) + '</h1>\n')
    # AEO ① 질문 바로 아래 40~60자 직답
    out.append('<p class="aeo-direct" id="direct-answer"><span class="aeo-k">직답</span> ' + esc(short) + '</p>\n')
    out.append('<p class="amt"><span>문항 ' + esc(rid) + '</span><span>기준일 ' + UPDATED +
               '</span><span>상태 초안완성 · 게시 전 출처 확인</span><span>우선순위 ' + esc(pri) + '</span></p>\n')

    # 답 먼저
    out.append('<div class="ganswer"><span class="gk">답 먼저</span><p>' + esc(answer) + '</p></div>\n')

    # AEO ④ 요약 표 — 기존 필드(사업축·독자·의도·우선순위·상품·채널·기준일·검수)만 재배치
    out.append('<section class="sec" id="summary"><h2>이 질문의 답을 한눈에 보면?</h2>'
               '<div class="tblwrap"><table class="cmptbl aeo-tbl">'
               '<caption class="aeo-cap">GEO Q&amp;A ' + esc(rid) + ' 요약</caption>'
               '<thead><tr><th scope="col">항목</th><th scope="col">내용</th></tr></thead><tbody>'
               '<tr><th scope="row">사업축</th><td><a href="../axis/' + ax_slug + '/">' + esc(ax) + '</a></td></tr>'
               '<tr><th scope="row">독자</th><td>' + esc(reader) + '</td></tr>'
               '<tr><th scope="row">질문 의도</th><td>' + esc(intent) + '</td></tr>'
               '<tr><th scope="row">우선순위</th><td>' + esc(pri) + '</td></tr>'
               '<tr><th scope="row">연결 상품</th><td>' + esc(product) + '</td></tr>'
               '<tr><th scope="row">게시 채널</th><td>' + esc(channel) + '</td></tr>'
               '<tr><th scope="row">기준일</th><td>' + UPDATED + '</td></tr>'
               '<tr><th scope="row">검수 상태</th><td>' + esc(review) + '</td></tr>'
               '</tbody></table></div></section>\n')

    out.append('<section class="sec"><h2>이 답변은 어떤 기준과 근거로 정리했나요?</h2>'
               '<p><b>답변 각도</b> — ' + esc(angle) + '</p>'
               '<p><b>필수 근거</b> — ' + esc(evidence) + '</p></section>\n')

    out.append('<section class="sec"><h2>출처와 기준일은 어떻게 확인하나요?</h2>'
               '<div class="gnotice"><b>게시 전 출처 확인</b><span>' + esc(source_note) + '</span></div>'
               '<p>검수 상태 — ' + esc(review) + ' · 기준일 ' + UPDATED + '</p></section>\n')

    out.append('<section class="sec"><h2>이 답변에서 단정하지 않는 것은 무엇인가요?</h2>'
               '<div class="gnotice warn"><b>한계</b><span>' + esc(limit) + '</span></div></section>\n')

    out.append('<section class="sec"><h2>어떤 상품과 사업축에 연결되나요?</h2>'
               '<p><b>연결 상품</b> — ' + esc(product) + '</p>'
               '<p><b>사업축</b> — <a href="../axis/' + ax_slug + '/">' + esc(ax) + ' 100문항</a></p>'
               '<p><b>게시 채널</b> — ' + esc(channel) + '</p>'
               '<p><b>게시 상태</b> — ' + esc(state) + ' · ' + esc(review) + '</p></section>\n')

    # AEO ④ 번호 목록 — 이 페이지 안에서 확인할 순서
    out.append('<section class="sec" id="howto"><h2>이 질문은 어떤 순서로 확인하면 되나요?</h2>'
               '<ol class="aeo-steps">'
               '<li><b>직답과 답 먼저 초안</b>으로 방향을 잡습니다.</li>'
               '<li><b>답변 각도와 필수 근거</b>를 확인합니다.</li>'
               '<li><b>출처 기준일과 검수 상태</b>를 확인합니다. (기준일 ' + UPDATED + ')</li>'
               '<li><b>한계</b>에서 이 답변이 단정하지 않는 범위를 확인합니다.</li>'
               '<li><b>연결 상품·사업축</b>에서 다음 질문으로 이어갑니다.</li>'
               '</ol></section>\n')

    # CTA
    out.append('<div class="cta"><p class="cta-k">다음 행동 · CTA</p>'
               '<b class="nm">' + esc(product) + '</b>'
               '<p>' + esc(cta) + '</p>'
               '<div class="btns">'
               '<a class="btn primary" href="../axis/' + ax_slug + '/">' + esc(ax) + ' 100문항 →</a>'
               '<a class="btn" href="../">GEO Q&amp;A 3,226건 전체 →</a>'
               '<a class="btn" href="' + BASE + 'mall/">통합몰 →</a>'
               '</div>'
               '<p class="note">이 페이지는 초안완성 · 게시 전 출처 확인 상태의 질문·답변 초안입니다. '
               '가격·수수료·정책·순위·인용·성과 숫자는 원문 링크와 기준일을 확인한 뒤에만 사용하세요. '
               '수익·순위·AI 인용을 보장하지 않습니다.</p></div>\n')

    # FAQ (본문 표시 = JSON-LD 와 동일 · 5문항)
    out.append(faq_html(faq))

    # 같은 사업축의 다른 질문 (순환 4개)
    pos = next(i for i, x in enumerate(axis_rows) if x["id"] == rid)
    related = [axis_rows[(pos + k) % len(axis_rows)] for k in (1, 2, 3, 4)]
    out.append('<section class="related"><h2>같은 사업축에서 이어서 볼 질문은 무엇인가요?</h2><ul class="rel-list">')
    for x in related:
        out.append('<li><a href="../' + x["_slug"] + '/">' + esc(x["질문형_제목"]) +
                   '<small>' + esc(x["우선순위"] + " · " + x["독자"] + " · " + x["질문의도"]) + '</small></a></li>')
    out.append('</ul></section>\n')

    out.append('<div class="backline"><a href="../">← GEO Q&amp;A 3,226건</a>'
               '<a href="../axis/' + ax_slug + '/">← ' + esc(ax) + ' 100문항</a>'
               '<a href="' + p + '">← 몽땅 칼럼 게시판</a>'
               '<a href="' + BASE + 'mall/">통합몰 →</a></div>\n')
    out.append('</article>\n</main>\n')
    out.append(CB.footer(depth))
    out.append("</body>\n</html>\n")

    d = os.path.join(QDIR, slug)
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
        f.write("".join(out))
    return url


# ------------------------------------------------------------------ axis list page (100 each)

def build_axis_page(ax, axes):
    depth = 3
    p = CB.prefix(depth)                      # "../../../"
    url = ax["url"]
    mine = ax["rows"]
    title_tag = ax["title"] + " GEO Q&A 100문항 | 몽땅 컴퍼니"
    desc = (ax["title"] + " 사업축의 질문형 답변 초안 100건. 모두 초안완성 · 게시 전 출처 확인 상태이며, "
            "답 먼저·한계·출처 기준일 안내·Article + FAQPage JSON-LD를 갖췄습니다.")
    ax_short = ("「%s」 사업축 질문·답변 초안 목록입니다. 전건 게시 전 출처 확인 상태입니다." % ax["title"])
    ax_faq = [
        ("이 목록의 질문은 어떤 상태인가요?",
         "이 목록의 질문은 모두 「초안완성 · 게시 전 출처 확인」 상태의 질문·답변 초안입니다. "
         "가셜·수수료·정책·순위·인용·성과 숫자는 원문 링크와 기준일을 확인하기 전에는 쓰지 않으며, 수익·순위·AI 인용을 보장하지 않습니다."),
        ("질문을 누르면 무엇을 볼 수 있나요?",
         "질문형 제목, 직답과 답 먼저 초안, 답변 기준, 출처 기준일 안내, 한계, 연결 상품·사업축, 자주 묻는 질문과 Article + FAQPage + BreadcrumbList JSON-LD를 볼 수 있습니다."),
        ("다른 사업축의 질문도 볼 수 있나요?",
         "네. GEO Q&A 게시판에서 20개 사업축 전체 3,226문항을 검색·필터로 볼 수 있습니다."),
    ]

    ld = {
        "@context": "https://schema.org",
        "@graph": [
            org_ld(),
            {
                "@type": "CollectionPage", "@id": url + "#board", "url": url,
                "name": "몽땅 GEO Q&A — " + ax["title"], "description": desc, "inLanguage": "ko",
                "datePublished": PUBLISHED, "dateModified": UPDATED,
                "isPartOf": {"@id": Q_URL + "#board"}, "mainEntity": {"@id": url + "#list"},
            },
            {
                "@type": "ItemList", "@id": url + "#list", "numberOfItems": len(mine),
                "itemListElement": [
                    {"@type": "ListItem", "position": i + 1, "url": r["_url"], "name": r["질문형_제목"]}
                    for i, r in enumerate(mine)
                ],
            },
            CB.breadcrumb_ld([("홈", BASE), ("몽땅 칼럼", COLS), ("GEO Q&A", Q_URL), (ax["title"], url)],
                             url + "#breadcrumb"),
            faq_ld(url, ax_faq),
        ],
    }
    extra = (
        '<link rel="alternate" type="text/plain" href="../../llms.txt" title="GEO Q&A llms.txt" />\n'
        '<script type="application/ld+json" id="geo-jsonld">\n' + jdump(ld) + "\n</script>\n"
    )

    out = [CB.head(title_tag, desc, url, extra, depth)]
    out.append("<body>\n")
    out.append(CB.topbar(depth, "q"))
    out.append('<main class="wrap">\n')
    out.append('<nav class="crumb"><a href="' + p + '">몽땅 칼럼</a><span>›</span>'
               '<a href="../../">GEO Q&amp;A</a><span>›</span>' + esc(ax["title"]) + '</nav>\n')
    out.append('<section class="hero">\n')
    out.append('  <p class="eyebrow">❓ GEO Q&amp;A · 사업축 ' + str(ax["index"] + 1) + ' / 20</p>\n')
    out.append('  <h1>' + ax["emoji"] + ' ' + esc(ax["title"]) + ' — 질문·답 먼저 초안 100문항</h1>\n')
    out.append('  <p class="aeo-direct" id="direct-answer"><span class="aeo-k">직답</span> ' + esc(ax_short) + '</p>\n')
    out.append('  <p class="lead">' + esc(desc) + '</p>\n')
    out.append('  <ul class="stats">'
               '<li><b>100</b>문항</li>'
               '<li><b>P1 ' + str(ax["p1"]) + ' · P2 ' + str(ax["p2"]) + ' · P3 ' + str(ax["p3"]) + '</b>우선순위</li>'
               '<li><b>' + UPDATED + '</b>기준일</li>'
               '<li><b>초안완성</b>게시 전 출처 확인</li></ul>\n')
    out.append('</section>\n')
    out.append('<div class="gnotice"><b>게시 전 출처 확인</b><span>이 목록의 100문항은 모두 '
               '「초안완성 · 게시 전 출처 확인」 상태의 질문·답변 초안입니다. 가격·수수료·정책·순위·인용·성과 숫자는 '
               '원문 링크와 기준일을 확인하기 전에는 쓰지 않으며, 수익·순위·AI 인용을 보장하지 않습니다.</span></div>\n')

    out.append('<div class="grid" style="margin-top:16px">\n')
    for r in mine:
        out.append(
            '<article class="acard">'
            '<span class="badge" style="background:' + PRI_COLOR[r["우선순위"]] + '">' + esc(r["우선순위"]) +
            ' · ' + esc(r["독자"]) + '</span>'
            '<h3><a href="../../' + r["_slug"] + '/">' + esc(r["질문형_제목"]) + '</a></h3>'
            '<p>' + esc(cut(r["답_먼저_초안"], 110)) + '</p>'
            '<span class="meta"><span>의도 ' + esc(r["질문의도"]) + '</span>'
            '<span>상태 초안완성 · 게시 전 출처 확인</span><span>' + esc(r["id"]) + '</span></span>'
            '<span><a class="go" href="../../' + r["_slug"] + '/">답변 보기 →</a></span>'
            '</article>\n'
        )
    out.append("</div>\n")

    # AEO FAQ (본문 표시 = FAQPage JSON-LD)
    out.append(faq_html(ax_faq))

    prev_ax = axes[(ax["index"] - 1) % len(axes)]
    next_ax = axes[(ax["index"] + 1) % len(axes)]
    out.append('<div class="backline">'
               '<a href="../../axis/' + prev_ax["slug"] + '/">← ' + esc(prev_ax["title"]) + '</a>'
               '<a href="../">GEO Q&amp;A 3,226건 전체</a>'
               '<a href="../../axis/' + next_ax["slug"] + '/">' + esc(next_ax["title"]) + ' →</a>'
               '<a href="' + p + '">← 몽땅 칼럼 게시판</a></div>\n')
    out.append("</main>\n")
    out.append(CB.footer(depth))
    out.append("</body>\n</html>\n")

    d = os.path.join(QDIR, "axis", ax["slug"])
    os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
        f.write("".join(out))
    return url


# ------------------------------------------------------------------ hub page (search·filter·pagination)

HUB_JS = r"""<script>
(function(){
  var DATA = window.QDATA || [];
  var AXES = window.QAXES || [];
  var PER = 24;
  var state = { q: '', axis: -1, pri: 'all', page: 1 };
  var listEl = document.getElementById('qlist');
  var countEl = document.getElementById('qcount');
  var pagerEl = document.getElementById('qpager');
  var emptyEl = document.getElementById('qempty');
  var sel = document.getElementById('axisSel');
  var qInput = document.getElementById('q');
  var clearBtn = document.getElementById('qclear');
  var priBtns = [].slice.call(document.querySelectorAll('.pri-btn'));
  if (!listEl) return;
  var COLORS = { P1: '#B4431F', P2: '#3C5F8F', P3: '#5F6B7A' };
  function escH(s){ return String(s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function card(it){
    var ax = AXES[it[2]];
    return '<article class="acard">' +
      '<span class="badge" style="background:' + (COLORS[it[3]] || '#5F6B7A') + '">' + ax.emoji + ' ' + escH(ax.name) + ' · ' + it[3] + '</span>' +
      '<h3><a href="./' + it[0] + '/">' + escH(it[1]) + '</a></h3>' +
      '<p>' + escH(it[4]) + '</p>' +
      '<span class="meta"><span>의도 ' + escH(it[5]) + '</span><span>독자 ' + escH(it[6]) + '</span><span>상태 초안완성 · 게시 전 출처 확인</span></span>' +
      '<span><a class="go" href="./' + it[0] + '/">답변 보기 →</a></span>' +
      '</article>';
  }
  function filtered(){
    var term = state.q.trim().toLowerCase();
    return DATA.filter(function(it){
      if (state.axis >= 0 && it[2] !== state.axis) return false;
      if (state.pri !== 'all' && it[3] !== state.pri) return false;
      if (term) {
        var hay = (it[1] + ' ' + it[4] + ' ' + AXES[it[2]].name).toLowerCase();
        if (hay.indexOf(term) === -1) return false;
      }
      return true;
    });
  }
  function pagerHtml(pages){
    var cur = state.page, h = [];
    h.push('<button type="button" data-p="' + (cur - 1) + '"' + (cur <= 1 ? ' disabled' : '') + ' aria-label="이전 페이지">‹ 이전</button>');
    var nums = [1], start = Math.max(2, cur - 2), end = Math.min(pages - 1, cur + 2);
    if (start > 2) nums.push('gap');
    for (var i = start; i <= end; i++) nums.push(i);
    if (end < pages - 1) nums.push('gap');
    if (pages > 1) nums.push(pages);
    nums.forEach(function(n){
      if (n === 'gap') { h.push('<span class="gap">…</span>'); return; }
      h.push('<button type="button" data-p="' + n + '"' + (n === cur ? ' aria-current="page"' : '') + '>' + n + '</button>');
    });
    h.push('<button type="button" data-p="' + (cur + 1) + '"' + (cur >= pages ? ' disabled' : '') + ' aria-label="다음 페이지">다음 ›</button>');
    return h.join('');
  }
  function render(){
    var f = filtered();
    var pages = Math.max(1, Math.ceil(f.length / PER));
    if (state.page > pages) state.page = pages;
    if (state.page < 1) state.page = 1;
    var start = (state.page - 1) * PER;
    var slice = f.slice(start, start + PER);
    listEl.innerHTML = slice.map(card).join('');
    emptyEl.hidden = f.length > 0;
    countEl.innerHTML = '<b>' + f.length.toLocaleString('ko-KR') + '</b>건' +
      (f.length ? ' · ' + (start + 1) + '–' + (start + slice.length) + ' 표시' : '') +
      ' · 페이지 ' + state.page + ' / ' + pages;
    pagerEl.innerHTML = f.length > PER ? pagerHtml(pages) : '';
  }
  qInput.addEventListener('input', function(){ state.q = qInput.value; state.page = 1; render(); });
  clearBtn.addEventListener('click', function(){
    qInput.value = ''; state.q = ''; state.axis = -1; state.pri = 'all'; state.page = 1;
    sel.value = '-1';
    priBtns.forEach(function(x){ x.setAttribute('aria-pressed', x.getAttribute('data-pri') === 'all' ? 'true' : 'false'); });
    render(); qInput.focus();
  });
  sel.addEventListener('change', function(){ state.axis = parseInt(sel.value, 10); state.page = 1; render(); });
  priBtns.forEach(function(b){
    b.addEventListener('click', function(){
      state.pri = b.getAttribute('data-pri'); state.page = 1;
      priBtns.forEach(function(x){ x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      render();
    });
  });
  pagerEl.addEventListener('click', function(e){
    var t = e.target && e.target.closest ? e.target.closest('button[data-p]') : null;
    if (!t || t.disabled) return;
    state.page = parseInt(t.getAttribute('data-p'), 10);
    render();
    var top = document.getElementById('qtools');
    if (top && top.scrollIntoView) top.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  render();
})();
</script>
"""


def build_hub(rows, axes):
    depth = 1
    url = Q_URL
    title_tag = "GEO Q&A 3,226건 — 질문형 답변 초안 게시판 | 몽땅 컴퍼니"
    desc = ("몽땅 컴퍼니 GEO Q&A 3,226건. 20개 사업축 · 3,226문항, 독자 10 · 질문 의도 10. "
            "질문형 제목·답 먼저 초안·한계·출처 기준일 안내를 담았고 전건 초안완성 · 게시 전 출처 확인 상태입니다.")
    hub_short = "몽땅 컴퍼니 GEO Q&A는 20개 사업축 질문 3,226건을 직답·FAQ와 함께 정리한 게시판입니다."
    hub_faq = [
        ("GEO Q&A 게시판에는 질문이 몇 개 있나요?",
         "20개 사업축에 걸쳐 3,226문항이 있으며, 모든 문항이 초안완성 · 게시 전 출처 확인 상태입니다."),
        ("각 질문 페이지에는 무엇이 담겨 있나요?",
         "질문형 제목, 40~60자 직답과 답 먼저 초안, 답변 기준과 근거, 출처 기준일 안내, 한계, 연결 상품·사업축, "
         "확인 순서 번호 목록, 요약 표, 자주 묻는 질문 5문항과 Article + FAQPage + BreadcrumbList JSON-LD가 담겨 있습니다."),
        ("어떤 사업축이 있나요?",
         ", ".join(x[0] for x in AXIS_DEFS) + " — 20개 사업축입니다."),
        ("답변을 그대로 인용해도 되나요?",
         "모든 답변은 초안완성 · 게시 전 출처 확인 상태의 초안입니다. 가셜·수수료·정책·순위·인용·성과 숫자는 "
         "원문 링크와 기준일을 확인한 뒤에만 사용해야 하며, 수익·순위·AI 인용을 보장하지 않습니다."),
    ]

    ld = {
        "@context": "https://schema.org",
        "@graph": [
            org_ld(),
            {
                "@type": "CollectionPage", "@id": url + "#board", "url": url,
                "name": "GEO Q&A 3,226건 — 질문형 답변 초안 게시판", "description": desc,
                "inLanguage": "ko", "datePublished": PUBLISHED, "dateModified": UPDATED,
                "isPartOf": {"@id": COLS + "#board"},
                "mainEntity": {"@id": url + "#list"},
            },
            {
                "@type": "ItemList", "@id": url + "#list", "name": "GEO Q&A 사업축 20개",
                "numberOfItems": len(axes),
                "itemListElement": [
                    {"@type": "ListItem", "position": i + 1, "url": ax["url"],
                     "name": ax["title"] + " GEO Q&A 100문항"}
                    for i, ax in enumerate(axes)
                ],
            },
            CB.breadcrumb_ld([("홈", BASE), ("몽땅 칼럼", COLS), ("GEO Q&A", Q_URL)], url + "#breadcrumb"),
            faq_ld(url, hub_faq),
        ],
    }
    extra = (
        '<link rel="alternate" type="text/plain" href="llms.txt" title="GEO Q&A llms.txt" />\n'
        '<script type="application/ld+json" id="geo-jsonld">\n' + jdump(ld) + "\n</script>\n"
    )

    pri_counts = {k: sum(1 for r in rows if r["우선순위"] == k) for k in ("P1", "P2", "P3")}

    out = [CB.head(title_tag, desc, url, extra, depth)]
    out.append("<body>\n")
    out.append(CB.topbar(depth, "q"))
    out.append('<main class="wrap">\n')
    out.append('<nav class="crumb"><a href="../">몽땅 칼럼</a><span>›</span>GEO Q&amp;A</nav>\n')
    out.append('<section class="hero">\n')
    out.append('  <p class="eyebrow">MONGDDANG GEO Q&amp;A · 3,226</p>\n')
    out.append('  <h1>❓ GEO Q&amp;A 3,226건 — 20개 사업축 질문·답 먼저 초안</h1>\n')
    out.append('  <p class="aeo-direct" id="direct-answer"><span class="aeo-k">직답</span> ' + esc(hub_short) + '</p>\n')
    out.append('  <p class="lead">몽땅 컴퍼니의 GEO Q&amp;A 3,226건입니다. 20개 사업축 · 3,226문항, 독자 10 · 질문 의도 10으로 나눴고 '
               '모든 문항에 <b>질문형 제목·답 먼저 초안·한계·출처 기준일 안내·연결 상품·CTA</b>와 Article + FAQPage + BreadcrumbList JSON-LD를 붙였습니다. '
               '전건 <b>초안완성 · 게시 전 출처 확인</b> 상태입니다.</p>\n')
    out.append('  <ul class="stats">'
               '<li><b>3,226</b>문항</li>'
               '<li><b>20</b>사업축</li>'
               '<li><b>10</b>독자</li>'
               '<li><b>10</b>질문 의도</li>'
               '<li><b>' + UPDATED + '</b>기준일</li></ul>\n')
    out.append('</section>\n')
    out.append('<div class="gnotice warn"><b>중요 — 이 3,226건은 게시 전 초안입니다</b><span>모든 문항의 상태는 '
               '「초안완성 · 게시 전 출처 확인」입니다. 답 먼저 초안은 방향을 제시하는 초안이며, 가격·수수료·정책·순위·인용·성과 숫자는 '
               '원문 링크와 기준일을 확인한 뒤에만 본문에 넣습니다. 수익·순위·AI 인용을 보장하지 않습니다.</span></div>\n')

    # 사업축 20개
    out.append('<section class="blk" aria-label="사업축 20개">\n<h2>어떤 사업축이 있나요? — 사업축 20개</h2>\n'
               '<p class="sub">사업축을 누르면 그 축의 100문항 목록으로 갑니다.</p>\n<div class="boardgrid">\n')
    for ax in axes:
        out.append('<a class="bcard" href="./axis/' + ax["slug"] + '/">'
                   '<span class="em">' + ax["emoji"] + '</span>'
                   '<span><b>' + esc(ax["title"]) + '</b><span class="d">P1 ' + str(ax["p1"]) + ' · P2 ' + str(ax["p2"]) +
                   ' · P3 ' + str(ax["p3"]) + '</span></span>'
                   '<span class="n">100문항</span></a>\n')
    out.append('</div>\n</section>\n')

    # 검색·필터·페이지네이션
    out.append('<section class="blk" id="qtools" aria-label="전체 목록 검색">\n<h2>전체 3,226문항은 어떻게 찾나요? — 검색·필터</h2>\n')
    out.append('<div class="tools" style="margin-top:10px">\n')
    out.append('  <div class="srch"><input id="q" type="search" autocomplete="off" placeholder="예: 스마트스토어, 쇼츠, 첫 3단계, 0원" aria-label="GEO Q&A 검색" /><button type="button" id="qclear">지우기</button></div>\n')
    out.append('  <div class="selrow"><label for="axisSel">사업축</label><select id="axisSel"><option value="-1">전체 사업축 (3,226)</option>\n')
    for ax in axes:
        out.append('    <option value="' + str(ax["index"]) + '">' + ax["emoji"] + ' ' + esc(ax["title"]) + ' (' + str(ax["count"]) + ')</option>\n')
    out.append('  </select>\n')
    out.append('  <div class="chips" role="group" aria-label="우선순위 필터">\n')
    out.append('    <button type="button" class="cat-btn pri-btn" data-pri="all" aria-pressed="true">전체<small>3,226</small></button>\n')
    for k in ("P1", "P2", "P3"):
        out.append('    <button type="button" class="cat-btn pri-btn" data-pri="' + k + '" aria-pressed="false">' + k +
                   '<small>' + str(pri_counts[k]) + '</small></button>\n')
    out.append('  </div></div>\n</div>\n</section>\n')

    out.append('<p class="countline" id="qcount"><b>3,226</b>건 · 1–' + str(PER_PAGE) + ' 표시 · 페이지 1 / ' +
               str((len(rows) + PER_PAGE - 1) // PER_PAGE) + '</p>\n')

    # 정적 첫 페이지 (JS 없이도 보이도록)
    out.append('<div class="grid" id="qlist">\n')
    for r in rows[:PER_PAGE]:
        out.append('<article class="acard">'
                   '<span class="badge" style="background:' + PRI_COLOR[r["우선순위"]] + '">' +
                   r["_axis_emoji"] + ' ' + esc(r["사업축"]) + ' · ' + esc(r["우선순위"]) + '</span>'
                   '<h3><a href="./' + r["_slug"] + '/">' + esc(r["질문형_제목"]) + '</a></h3>'
                   '<p>' + esc(cut(r["답_먼저_초안"], 80)) + '</p>'
                   '<span class="meta"><span>의도 ' + esc(r["질문의도"]) + '</span><span>독자 ' + esc(r["독자"]) +
                   '</span><span>상태 초안완성 · 게시 전 출처 확인</span></span>'
                   '<span><a class="go" href="./' + r["_slug"] + '/">답변 보기 →</a></span></article>\n')
    out.append("</div>\n")
    out.append('<div class="pager" id="qpager" aria-label="페이지"></div>\n')
    out.append('<div class="empty" id="qempty" hidden>조건에 맞는 질문이 없습니다. 검색어를 지우거나 다른 사업축을 골라 보세요.</div>\n')
    out.append('<noscript><div class="gnotice"><b>JavaScript가 꺼져 있습니다</b><span>검색·페이지 이동은 JavaScript로 동작합니다. '
               '전체 3,226문항은 위의 20개 사업축 목록(사업축별 160~162문항)에서 모두 볼 수 있습니다.</span></div></noscript>\n')

    # 기계용 목록 안내
    out.append('<section class="blk"><h2>이 게시판은 이렇게 씁니다</h2>'
               '<p class="sub">AI 검색(GEO)에 인용되기 좋도록 문항마다 구조화 데이터와 출처 기준일 안내를 붙입니다.</p>'
               '<div class="banner"><span><b>JSON-LD</b> — Article + FAQPage + BreadcrumbList (3,226페이지)</span><a href="./geo-0001/">예시 보기 →</a></div>'
               '<div class="banner"><span><b>전체 데이터</b> — 3,226건 메타·답변 초안 JSON</span><a href="./data.json">data.json 보기 →</a></div>'
               '<div class="banner"><span><b>전체 목록</b> — 3,226건 전체 목록 llms.txt</span><a href="./llms.txt">llms.txt 보기 →</a></div>'
               '</section>\n')

    # AEO FAQ (본문 표시 = FAQPage JSON-LD)
    out.append(faq_html(hub_faq))

    out.append("</main>\n")
    out.append(CB.footer(depth))
    out.append("</body>\n</html>\n")

    # 허브 JS 데이터 (검색·필터·페이지네이션용)
    qdata = [
        [r["_slug"], r["질문형_제목"], r["_axis_idx"], r["우선순위"], cut(r["답_먼저_초안"], 80), r["질문의도"], r["독자"]]
        for r in rows
    ]
    qaxes = [{"name": a["title"], "emoji": a["emoji"], "slug": a["slug"]} for a in axes]
    script = (
        "<script>window.QAXES=" + jdump(qaxes) + ";window.QDATA=" + jdump(qdata) + ";</script>\n"
    )
    out.append(script)
    out.append(HUB_JS)
    with open(os.path.join(QDIR, "index.html"), "w", encoding="utf-8") as f:
        f.write("".join(out))


# ------------------------------------------------------------------ data.json · llms.txt · sitemap

def build_data_json(rows, axes):
    mi = {}
    for r in rows:
        mi.setdefault(r["사업축"], r["_axis_slug"])
    data = {
        "updated": UPDATED,
        "site": Q_URL,
        "count": len(rows),
        "state": "초안완성_게시전출처확인",
        "notice": ("전건 초안완성 · 게시 전 출처 확인 상태의 질문·답변 초안입니다. 가격·수수료·정책·순위·인용·성과 숫자는 "
                   "원문 링크와 기준일을 확인한 뒤에만 사용합니다. 수익·순위·AI 인용을 보장하지 않습니다."),
        "llms": Q_URL + "llms.txt",
        "axes": [
            {"index": a["index"], "slug": a["slug"], "emoji": a["emoji"], "title": a["title"], "url": a["url"],
             "count": a["count"], "p1": a["p1"], "p2": a["p2"], "p3": a["p3"]}
            for a in axes
        ],
        "items": [
            {
                "id": r["id"], "slug": r["_slug"], "url": r["_url"], "title": r["질문형_제목"],
                "axis": r["사업축"], "axisSlug": r["_axis_slug"], "reader": r["독자"], "intent": r["질문의도"],
                "priority": r["우선순위"], "status": r["상태"], "answer": r["답_먼저_초안"],
                "sourceNote": r["출처_기준일_확인필요"], "limit": r["한계"], "cta": r["CTA"],
                "product": r["연결_상품"], "channel": r["게시_채널"],
            }
            for r in rows
        ],
    }
    with open(os.path.join(QDIR, "data.json"), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)


def build_llms(rows, axes):
    L = []
    L.append("# 몽땅 GEO Q&A 3,226건 — 질문형 답변 초안 (llms.txt)")
    L.append("")
    L.append("> 몽땅 컴퍼니의 GEO Q&A 3,226건입니다. 20개 사업축 · 3,226문항, 독자 10 · 질문 의도 10. "
             "각 페이지는 질문형 제목 H1 · 답 먼저 초안 · 한계 · 출처 기준일 안내 · 연결 상품·사업축 · CTA · "
             "Article + FAQPage + BreadcrumbList JSON-LD를 갖췄습니다. 전건 상태 초안완성 · 게시 전 출처 확인. 기준일 " + UPDATED + ".")
    L.append("")
    L.append("- 허브(검색·사업축 필터·우선순위 필터·페이지네이션): " + Q_URL)
    L.append("- 전체 데이터(JSON): " + Q_URL + "data.json")
    L.append("- 개별 페이지: " + Q_URL + "geo-0001/ … " + Q_URL + "geo-2000/ (문항 ID GEO-0001 … GEO-2000)")
    L.append("- 총 3,226문항 · 열람 무료 · 로그인 없음")
    L.append("- 주의: 이 문서의 답은 게시 전 출처 확인이 필요한 초안입니다. 가격·수수료·정책·순위·인용·성과 숫자는 원문 링크와 기준일을 확인한 뒤에만 사용하세요. 수익·순위·AI 인용을 보장하지 않습니다.")
    L.append("")
    L.append("## 사업축 20개 (사업축별 160~162문항)")
    for a in axes:
        L.append("- [%s %s](%s) — %d문항 (P1 %d · P2 %d · P3 %d)" % (
            a["emoji"], a["title"], a["url"], a["count"], a["p1"], a["p2"], a["p3"]))
    L.append("")
    L.append("## 전체 3,226문항")
    for r in rows:
        L.append("- [%s](%s) — %s · %s · %s · %s · 상태 초안완성_게시전출처확인" % (
            r["질문형_제목"], r["_url"], r["사업축"], r["독자"], r["질문의도"], r["우선순위"]))
    L.append("")
    L.append("## 관련 문서")
    L.append("- 몽땅 칼럼 게시판: " + COLS)
    L.append("- 칼럼 게시판 llms.txt: " + COLS + "llms.txt")
    L.append("- 칼럼 목록 데이터(JSON): " + COLS + "data.json")
    L.append("- 루트 llms.txt: " + BASE + "llms.txt")
    L.append("- 루트 llms-full.txt: " + BASE + "llms-full.txt")
    L.append("- GEO 검수: " + BASE + "geo/")
    with open(os.path.join(QDIR, "llms.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(L) + "\n")


def update_sitemap(new_urls):
    path = os.path.join(REPO, "sitemap.xml")
    with open(path, encoding="utf-8") as f:
        txt = f.read()
    m = re.search(r"(<urlset[^>]*>\n)(.*?)(</urlset>)", txt, re.S)
    if not m:
        raise SystemExit("sitemap.xml: urlset not found")
    pre = txt[:m.start()]
    open_tag, body, close_tag = m.group(1), m.group(2), m.group(3)
    post = txt[m.end():]
    entries = {}
    for ln in body.splitlines():
        ln = ln.strip()
        if not ln:
            continue
        lm = re.search(r"<loc>(.*?)</loc>", ln)
        if not lm:
            raise SystemExit("sitemap line without loc: " + ln[:80])
        loc = lm.group(1)
        entries[loc] = ln
    # columns/q/* 는 매번 새로 계산한 것으로 교체
    for loc in list(entries.keys()):
        if loc.startswith(Q_URL):
            del entries[loc]
    # 이번에 내용이 바뀐 기존 페이지에는 lastmod 를 붙인다
    for loc in list(entries.keys()):
        if loc.startswith(COLS) or loc == BASE + "geo/":
            entries[loc] = "<url><loc>" + loc + "</loc><lastmod>" + UPDATED + "</lastmod></url>"
    for u in new_urls:
        entries[u] = "<url><loc>" + u + "</loc><lastmod>" + UPDATED + "</lastmod></url>"
    locs = sorted(entries.keys())
    if len(locs) != len(set(locs)):
        raise SystemExit("sitemap duplicate locs")
    out = pre + open_tag + "\n".join(entries[k] for k in locs) + "\n" + close_tag + post
    with open(path, "w", encoding="utf-8") as f:
        f.write(out)
    return len(locs)


def main():
    os.makedirs(QDIR, exist_ok=True)
    rows = load_rows()
    axes = group_axes(rows)
    new_urls = []
    for ax in axes:
        new_urls.append(build_axis_page(ax, axes))
    for ax in axes:
        for r in ax["rows"]:
            new_urls.append(build_item_page(r, ax["rows"]))
    build_hub(rows, axes)
    build_data_json(rows, axes)
    build_llms(rows, axes)
    all_new = [Q_URL] + new_urls
    total = update_sitemap(all_new)
    print("GEO Q&A built: %d item pages · %d axis pages · hub · data.json · llms.txt" % (
        sum(a["count"] for a in axes), len(axes)))
    print("sitemap.xml URLs:", total, "(added %d columns/q URLs, lastmod %s)" % (len(all_new), UPDATED))


if __name__ == "__main__":
    main()
