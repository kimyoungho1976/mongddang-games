#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AEO(Answer Engine Optimization) 층 — 정적 핵심 페이지 적용 템플릿 (재사용)

GEO 자산(JSON-LD · llms.txt · 5,000 URL) 위에 AEO 층을 얹는 공통 템플릿:
  ① 질문(H1) 바로 아래 40~60자 직답 문단  <p class="aeo-direct" id="direct-answer">
  ② 본문 FAQ(같은 Q&A 쌍을 details/summary 로 노출)  <section class="aeo-faq" id="faq">
  ③ FAQPage JSON-LD  <script type="application/ld+json" id="aeo-faq-jsonld">  (기존 @graph 와 별도 블록 → 충돌 없음)
  ④ 기존 WebPage/CollectionPage/Article 노드의 dateModified 를 AEO 적용일로 갱신
  ⑤ 페이지 스타일시트에 .aeo-direct / .aeo-faq 스타일 1회 추가

geo Q&A 3,226장·사업축 20장·게시판 허브는 columns/build_geo3226.py 가 같은 규칙(직답 40~60자 ·
FAQ 5문항 · 요약 표 · 번호 목록)으로 생성한다. 이 스크립트는 빌더가 없는 정적 핵심 페이지만
"기존 페이지에 이미 적힌 내용"만으로 재배치해 적용한다.

실행 (저장소 맨 위에서):
    python3 tools/aeo_apply.py            # 적용(이미 적용된 페이지는 건너뜀)
    python3 tools/aeo_apply.py --check    # 검증만
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
BASE = "https://kimyoungho1976.github.io/mongddang-games/"
AEO_DATE = "2026-12-24"
FAQLD_ID = "aeo-faq-jsonld"
DIRECT_ID = "direct-answer"
FAQ_HTML_ID = "aeo-faq"
MARK = "AEO-APPLIED"

# ----------------------------------------------------------------------------- 공통 템플릿

AEO_CSS = """
/* AEO 층 (2026-12-24) — 직답 문단 · FAQ */
.aeo-direct{margin:12px 0 4px;padding:12px 14px;border-radius:12px;font-size:16px;font-weight:700;line-height:1.6;letter-spacing:-.3px;background:#F2FBF6;border:1px solid #BFE3D0;border-left:4px solid #1E7A55;color:#123126}
.aeo-direct .aeo-k{display:inline-block;font-size:11px;font-weight:900;letter-spacing:.06em;color:#fff;background:#1E7A55;border-radius:6px;padding:2px 7px;margin-right:6px;vertical-align:2px}
.aeo-faq{margin:26px 0 0;padding:0}
.aeo-faq h2{font-size:20px;letter-spacing:-.5px;margin:0 0 10px;color:#18202F}
.aeo-faq details{border-top:1px solid #E8DFCF;padding:12px 0}
.aeo-faq details:last-child{border-bottom:1px solid #E8DFCF}
.aeo-faq summary{cursor:pointer;font-weight:800;font-size:15px;line-height:1.45;color:#18202F;list-style:none}
.aeo-faq summary::-webkit-details-marker{display:none}
.aeo-faq summary::before{content:"Q. ";color:#D64A28;font-weight:900}
.aeo-faq details p{margin:8px 0 0;font-size:14px;line-height:1.7;color:#3E4756}
.aeo-faq details p::before{content:"A. ";font-weight:900;color:#6B7482}
"""

AEO_CSS_DARK = """
/* AEO 층 (2026-12-24) — 직답 문단 · FAQ (다크 UI) */
.aeo-direct{margin:10px 0 8px;padding:11px 13px;border-radius:12px;font-size:14px;font-weight:700;line-height:1.6;letter-spacing:-.2px;background:rgba(30,122,85,.18);border:1px solid rgba(120,220,170,.35);border-left:4px solid #35c08a;color:#e6fff3}
.aeo-direct .aeo-k{display:inline-block;font-size:11px;font-weight:900;color:#04140d;background:#35c08a;border-radius:6px;padding:2px 7px;margin-right:6px;vertical-align:2px}
.aeo-faq{margin:22px 0 0;padding:0 0 4px}
.aeo-faq h2{font-size:17px;letter-spacing:-.3px;margin:0 0 8px;color:#e8f4ff}
.aeo-faq details{border-top:1px solid rgba(96,220,255,.2);padding:10px 0}
.aeo-faq details:last-child{border-bottom:1px solid rgba(96,220,255,.2)}
.aeo-faq summary{cursor:pointer;font-weight:700;font-size:13px;line-height:1.5;color:#dfefff}
.aeo-faq details p{margin:6px 0 0;font-size:12px;line-height:1.7;color:#a9c2da}
"""

AEO_CSS_HOME = """
/* AEO 층 (2026-12-24) — 직답 문단 · FAQ (홈 다크 UI) */
.aeo-direct{margin:10px 0 6px;padding:11px 14px;border-radius:12px;font-size:15px;font-weight:700;line-height:1.6;background:#12241F;border:1px solid #2A5A48;border-left:4px solid #3BD08F;color:#E6FFF3;letter-spacing:-.2px}
.aeo-direct .aeo-k{display:inline-block;font-size:11px;font-weight:900;letter-spacing:.06em;color:#04140d;background:#3BD08F;border-radius:6px;padding:2px 7px;margin-right:6px;vertical-align:2px}
.aeo-faq{margin:30px 0 0}
.aeo-faq h2{font-size:20px;letter-spacing:-.5px;margin:0 0 10px;color:#EAF0FF}
.aeo-faq details{border-top:1px solid #22304F;padding:12px 0}
.aeo-faq details:last-child{border-bottom:1px solid #22304F}
.aeo-faq summary{cursor:pointer;font-weight:800;font-size:15px;line-height:1.45;color:#EAF0FF;list-style:none}
.aeo-faq summary::-webkit-details-marker{display:none}
.aeo-faq summary::before{content:"Q. ";color:#7fd8ff;font-weight:900}
.aeo-faq details p{margin:8px 0 0;font-size:14px;line-height:1.7;color:#9AA7C7}
.aeo-faq details p::before{content:"A. ";font-weight:900;color:#7fd8ff}
"""

def faq_page_ld(url, faqs):
    return {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "@id": url + "#faq",
        "url": url,
        "inLanguage": "ko",
        "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}}
            for q, a in faqs
        ],
    }


def direct_answer_html(text):
    return ('<p class="aeo-direct" id="%s"><span class="aeo-k">직답</span> %s</p>\n'
            % (DIRECT_ID, text.replace("&", "&amp;").replace("<", "&lt;")))


def faq_section_html(faqs, heading="자주 묻는 질문"):
    out = ['<section class="aeo-faq faq" id="%s" aria-label="%s">\n<h2>%s</h2>\n'
           % (FAQ_HTML_ID, heading, heading)]
    for i, (q, a) in enumerate(faqs):
        qq = q.replace("&", "&amp;").replace("<", "&lt;")
        aa = a.replace("&", "&amp;").replace("<", "&lt;")
        out.append('<details%s><summary>%s</summary><p>%s</p></details>\n'
                   % (" open" if i == 0 else "", qq, aa))
    out.append("</section>\n")
    return "".join(out)


def faq_jsonld_script(url, faqs):
    return ('<script type="application/ld+json" id="%s">\n%s\n</script>\n'
            % (FAQLD_ID, json.dumps(faq_page_ld(url, faqs), ensure_ascii=False)))


def bump_datemodified(html):
    """기존 ld+json 블록의 WebPage·CollectionPage·Article 노드 dateModified 를 AEO_DATE 로 갱신."""
    changed = False

    def repl(m):
        nonlocal changed
        raw = m.group(2)
        try:
            d = json.loads(raw)
        except Exception:
            return m.group(0)
        nodes = d.get("@graph") if isinstance(d, dict) and "@graph" in d else [d]
        hit = False
        for n in nodes:
            if isinstance(n, dict) and n.get("@type") in ("WebPage", "CollectionPage", "Article"):
                if n.get("dateModified") != AEO_DATE:
                    n["dateModified"] = AEO_DATE
                    hit = True
        if not hit:
            return m.group(0)
        changed = True
        return m.group(1) + "\n" + json.dumps(d, ensure_ascii=False, indent=1) + "\n" + m.group(3)

    html = re.sub(r'(<script type="application/ld\+json"[^>]*>)\n(.*?)\n(</script>)', repl, html, flags=re.S)
    return html, changed


def add_css(html, css, anchor="</style>"):
    if "AEO 층 (2026-12-24)" in html:
        return html
    if anchor in html:
        return html.replace(anchor, css + anchor, 1)
    return html


def strip_injected(html):
    """이 스크립트가 이전에 넣은 블록을 먼저 제거해 재실행을 멱등하게 만든다."""
    html = re.sub(r'<script type="application/ld\+json" id="%s">\n.*?\n</script>\n' % FAQLD_ID, '', html, flags=re.S)
    html = re.sub(r'<script type="application/ld\+json" id="aeo-page-jsonld">\n.*?\n</script>\n', '', html, flags=re.S)
    html = re.sub(r'<p class="aeo-direct" id="%s">.*?</p>\n' % DIRECT_ID, '', html, flags=re.S)
    html = re.sub(r'<section class="aeo-faq faq" id="%s".*?</section>\n' % FAQ_HTML_ID, '', html, flags=re.S)
    m = html.find("/* AEO 층 (2026-12-24)")
    if m != -1 and "</style>" in html[m:]:
        html = html[:m] + html[html.index("</style>", m):]
    return html


def apply_page(cfg):
    path = os.path.join(REPO, cfg["path"])
    with open(path, encoding="utf-8") as f:
        html = f.read()
    html = strip_injected(html)

    short = cfg["short"]
    assert 40 <= len(short) <= 60, (cfg["path"], len(short), short)

    # ① 직답 — 지정 앵커(기본 H1 닫힘) 바로 뒤
    anchor = cfg.get("direct_after") or "</h1>"
    if anchor not in html:
        raise SystemExit("direct anchor not found in %s: %r" % (cfg["path"], anchor))
    html = re.sub(re.escape(anchor) + r"\n{2,}", anchor + "\n", html, count=1)   # 이전 실행의 빈 줄 정리
    html = html.replace(anchor, anchor + "\n" + direct_answer_html(short).rstrip("\n"), 1)

    # ② 본문 FAQ — 지정 앵커 앞
    fanchor = cfg["faq_before"]
    if fanchor not in html:
        raise SystemExit("faq anchor not found in %s: %r" % (cfg["path"], fanchor))
    html = html.replace(fanchor, faq_section_html(cfg["faqs"]) + fanchor, 1)

    # ③ FAQPage JSON-LD — </head> 앞 별도 블록 (+ 기존 JSON-LD 가 없는 페이지는 WebPage 노드도)
    head_extra = ""
    if cfg.get("page_ld"):
        head_extra += ('<script type="application/ld+json" id="aeo-page-jsonld">\n%s\n</script>\n'
                       % json.dumps(cfg["page_ld"], ensure_ascii=False))
    head_extra += faq_jsonld_script(cfg["url"], cfg["faqs"])
    html = html.replace("</head>", head_extra + "</head>", 1)

    # ④ dateModified 갱신
    html, _ = bump_datemodified(html)

    # ⑤ CSS
    if cfg.get("css") == "inline":
        html = add_css(html, cfg.get("css_block", AEO_CSS))
    elif cfg.get("css_file"):
        cpath = os.path.join(REPO, cfg["css_file"])
        with open(cpath, encoding="utf-8") as f:
            css = f.read()
        mi = css.find("/* AEO 층 (2026-12-24)")
        if mi != -1:
            css = css[:mi].rstrip() + "\n"
        with open(cpath, "w", encoding="utf-8") as f:
            f.write(css.rstrip() + "\n" + cfg.get("css_block", AEO_CSS))

    with open(path, "w", encoding="utf-8") as f:
        f.write(html)
    return True, "applied"


def check_page(cfg):
    path = os.path.join(REPO, cfg["path"])
    html = open(path, encoding="utf-8").read()
    res = {"path": cfg["path"]}
    res["direct"] = ('id="%s"' % DIRECT_ID) in html
    res["faq_html"] = ('id="%s"' % FAQ_HTML_ID) in html
    res["short_in_body"] = cfg["short"] in html
    ok_ld, n_faq = False, 0
    for m in re.finditer(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', html, re.S):
        try:
            d = json.loads(m.group(1))
        except Exception:
            ok_ld = False
            break
        ok_ld = True
        if d.get("@type") == "FAQPage":
            n_faq = len(d.get("mainEntity", []))
    res["jsonld_parse"] = ok_ld
    res["faq_ld_count"] = n_faq
    res["datemod"] = AEO_DATE in html
    return res


# ----------------------------------------------------------------------------- 정적 핵심 페이지 정의
# 문장·수치는 모두 해당 페이지에 이미 적힌 내용만 사용한다(새 사실을 만들지 않음).

PAGES = [
    {
        "path": "index.html",
        "url": BASE,
        "short": "토스 앱에서 열리는 미니앱 7종과 설치 없이 브라우저로 즐기는 웹 게임 5종을 모은 곳입니다.",
        "faqs": [
            ("몽땅 게임에서는 무엇을 할 수 있나요?",
             "토스 앱 안에서 바로 열리는 토스 미니앱 7종과, 설치 없이 브라우저에서 즐기는 웹 게임 5종을 한곳에서 열 수 있습니다."),
            ("토스 미니앱은 어떻게 여나요?",
             "휴대폰에서는 버튼을 누르면 토스 앱이 바로 열리고, PC에서는 QR이 뜨니 휴대폰 카메라로 스캔하면 됩니다. 토스 앱이 없으면 설치 안내가 나옵니다."),
            ("웹 게임은 설치해야 하나요?",
             "아니요. 설치 파일 없이 브라우저에서 바로 열리고, 한 번 열면 인터넷이 없어도 플레이할 수 있습니다. Windows·모바일에서는 앱처럼 설치해서 즐길 수 있습니다."),
            ("웹 게임은 몇 종인가요?",
             "손끝의 왕국, 차도녀 마음 열기 챌린지, 황금 동전 쌓기, 동물 비행기 임무, 가위왕까지 5종입니다."),
            ("토스 미니앱 7종은 무엇인가요?",
             "오늘 한 장 운세, 마음 케어, 건강 루틴, 한 달 살기 절약왕, 가족 수첩, 살림 루틴, 힐링 토이 7종입니다. 설치도 회원가입도 없이 바로 쓰고, 기록은 토스 계정에 남습니다."),
        ],
        "faq_before": "<footer>",
        "css": "inline",
        "css_block": AEO_CSS_HOME,
    },
    {
        "path": "mall/ko/index.html",
        "url": BASE + "mall/ko/",
        "short": "한국 상품 183개를 11개 주제별 사이트와 5대 분야 전문관으로 나눈 몽땅 컴퍼니몰 한국어 카테고리입니다.",
        "faqs": [
            ("몽땅 컴퍼니몰 한국어 카테고리에는 무엇이 있나요?",
             "패션·잡화, 뷰티·스킨케어, 식품·간식, 건강·영양제, 생활·주방, 가전·IT 주변기기, 만원 이하 알뜰템, 토스특가·인기템, KDP 도서·동화책, 무료게임·미니앱, 자동차·장기렌트 안내까지 11개 사이트에 한국 상품 183개를 주제별로 나눴습니다."),
            ("5대 분야 전문관은 무엇인가요?",
             "쇼핑·제휴, 책·전자책, 프로그램·AI비서, 여행·위성지도, 무료 게임·오락실 5개 전문관과 토스 미니앱 49종 전문관이 따로 있습니다."),
            ("가격과 재고는 어디서 확인하나요?",
             "상품 가격·재고·혜택은 쿠팡·토스에서 확인하세요. 쿠팡 상품은 2026년 11월 30일, 토스쇼핑 특가는 2026년 12월 7일 조회 값입니다."),
            ("쿠팡·토스 링크에는 대가성 고지가 있나요?",
             "이 페이지는 쿠팡 파트너스 활동의 일환으로 일정액의 수수료를 제공받고, 토스쇼핑 쉐어링크 활동의 일환으로 링크를 통한 구매가 발생하면 일정 수수료를 지급받습니다."),
            ("토스 주력 미니앱은 무엇인가요?",
             "「오늘의 돈 정보」·「꿀꿀이 다이어트」·「차도녀 마음 열기」 3종입니다. 토스 앱 검색창에 이름을 입력하거나 전문관에서 바로 열어 볼 수 있습니다."),
        ],
        "direct_after": "</h1>",
        "faq_before": "</main>",
        "css_file": "mall/ko/style.css",
        "css_block": AEO_CSS,
    },
    {
        "path": "hologram-travel/index.html",
        "url": BASE + "hologram-travel/",
        "short": "위성지도 위에 희귀 지형 항공사진과 홀로그램 가이드를 띄우는 사장님 제휴 시연용 여행상품 지도입니다.",
        "faqs": [
            ("HOLO TRAVEL ATLAS는 무엇인가요?",
             "KOREA TRAVEL ATLAS 위성지도 위에 희귀 지형 실사 항공사진과 홀로그램 가이드를 띄우는 지역 사장님 제휴 시연용 홀로그램 여행상품 지도 시제품입니다."),
            ("어떤 여행 코스가 있나요?",
             "남도 위성비경 1박 2일과 전국 위성비경 5선 두 가지 코스를 탭으로 골라 볼 수 있습니다."),
            ("사장님 가게는 어떻게 올리나요?",
             "관광객 동선의 「제휴 슬롯」에 가게가 들어가고, AI 버추얼 가이드가 대표 메뉴와 가게 이야기를 소개하며, QR 한 번으로 제휴 예약 연결과 위성지도 핀 고정까지 이어집니다."),
            ("입점료는 얼마인가요?",
             "시범 기간에는 입점료 0원이고, 예약이 실제로 이뤄지면 제휴 수수료를 협의합니다. 이 화면은 시연용 시제품이며 실제 계약 내용이 아닙니다."),
            ("사진은 실제 촬영 사진인가요?",
             "아니요. 사진은 AI 생성 실사 항공뷰이며 실제 촬영 사진이 아닙니다. 지도 영상은 Esri, Maxar, Earthstar Geographics의 World Imagery를 사용합니다."),
        ],
        "direct_after": '<p class="ribbon-sub" id="courseSub"></p>',
        "faq_before": '<p class="owner-note">',
        "css_file": "hologram-travel/style.css",
        "css_block": AEO_CSS_DARK,
        "page_ld": {
            "@context": "https://schema.org",
            "@type": "WebPage",
            "@id": BASE + "hologram-travel/",
            "url": BASE + "hologram-travel/",
            "name": "HOLO TRAVEL ATLAS — 위성비경 홀로그램 여행상품 지도",
            "description": "KOREA TRAVEL ATLAS 위성지도 위에 희귀 지형 실사 항공사진과 홀로그램 가이드를 띄우는 지역 사장님 제휴 시연용 홀로그램 여행상품 지도 시제품.",
            "inLanguage": "ko",
            "datePublished": AEO_DATE,
            "dateModified": AEO_DATE,
            "publisher": {"@type": "Organization", "@id": BASE + "#organization", "name": "(주)몽땅컴퍼니", "url": BASE},
        },
    },
]


def main():
    check = "--check" in sys.argv
    for cfg in PAGES:
        if check:
            print(check_page(cfg))
        else:
            ok, state = apply_page(cfg)
            print(("[applied] " if ok else "[skip] ") + cfg["path"] + " — " + state)


if __name__ == "__main__":
    main()
