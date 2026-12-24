# -*- coding: utf-8 -*-
"""SXO·CRO·LLMO 적용 (2026-12-24) — 핵심 페이지 문구·CTA·브랜드 엔티티 통일. 멱등(이미 적용되면 건너뜀)."""
import io, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def rd(p):
    return io.open(os.path.join(ROOT, p), encoding='utf-8', newline='').read()

def wr(p, s):
    io.open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='').write(s)

def sub(s, old, new, name, count=1):
    n = s.count(old)
    if new in s:
        return s  # already applied
    assert n == count, '%s: expected %d got %d' % (name, count, n)
    return s.replace(old, new)

ORG_OLD = '''   "name": "(주)몽땅컴퍼니",
   "alternateName": [
    "몽땅 컴퍼니",
    "Mongddang",
    "Mongddang Company"
   ],'''
ORG_NEW = '''   "name": "몽땅 컴퍼니",
   "legalName": "(주)몽땅컴퍼니",
   "alternateName": [
    "Mongddang Company",
    "(주)몽땅컴퍼니",
    "Mongddang"
   ],
   "description": "무료 웹 게임·토스 미니앱·Windows 프로그램·KDP 도서를 직접 만드는 몽땅 컴퍼니 (Mongddang Company)입니다.",'''

# ---------------- 1) 홈 ----------------
HOME_T = "몽땅 게임 — 설치 없이 바로 하는 무료 웹 게임 5종 · 토스 미니앱 7종"
HOME_D = "토스 앱에서 바로 여는 무료 미니앱 7종과 설치 없이 브라우저에서 즐기는 무료 웹 게임 5종을 모았습니다. 설치·회원가입·결제 없이 바로 시작하고 개인정보를 수집하지 않습니다."
HOME_OG = '''<meta property="og:type" content="website" />
<meta property="og:site_name" content="몽땅 게임 — 몽땅 컴퍼니 (Mongddang Company)" />
<meta property="og:title" content="%s" />
<meta property="og:description" content="%s" />
<meta property="og:url" content="https://kimyoungho1976.github.io/mongddang-games/" />
<meta property="og:image" content="https://kimyoungho1976.github.io/mongddang-games/mall/assets/og-mall.png" />
<meta name="twitter:card" content="summary_large_image" />
''' % (HOME_T, HOME_D)
HOME_CSS = '''
  /* ── SXO·CRO (2026-12-24): 첫 화면 CTA 1개 + 신뢰 문구 ── */
  .cta-row { display: flex; flex-wrap: wrap; gap: 10px; margin: 16px 0 0; }
  .cta-btn { display: inline-flex; align-items: center; gap: 8px; padding: 14px 22px; border-radius: 14px; font-weight: 800; font-size: 16px; text-decoration: none; letter-spacing: -0.2px; background: linear-gradient(180deg, #FFD27A, #FFB43C); color: #1B1403; border: 1px solid #FFCB6B; transition: transform .15s ease, filter .15s ease; }
  .cta-btn:hover { transform: translateY(-1px); filter: brightness(1.05); }
  .cta-btn.ghost { background: #141B2E; color: #EAF0FF; border: 1px solid #3C5A96; }
  .trust-line { margin: 10px 0 0; font-size: 12.5px; color: #9AA7C7; }
</style>'''
HOME_CTA = '''    <div class="cta-row">
      <a class="cta-btn" href="mall/ko/toss-apps/">📱 토스 미니앱 49종 보러가기 →</a>
      <a class="cta-btn ghost" href="#games">🎮 무료 웹 게임 5종 바로 시작</a>
    </div>
    <p class="trust-line">무료 · 설치 없이 바로 · 회원가입·결제 없음 · 계정·개인정보 수집 없음 — 웹 게임 5종 + 토스 미니앱 49종</p>
  </header>

  <div class="grid" id="games">'''

s = rd('index.html')
s = sub(s, '<title>몽땅 게임 — 설치형 웹 게임 5종 · 토스 미니앱 7종</title>', '<title>%s</title>' % HOME_T, 'home title')
s = sub(s, 'content="토스 앱 안에서 바로 열리는 미니앱 7종과, 설치 없이 브라우저에서 즐기는 웹 게임 5종을 한곳에 모았습니다." />',
        'content="%s" />\n%s' % (HOME_D, HOME_OG.rstrip('\n')), 'home desc+og')
if '.cta-btn {' not in s:
    assert s.count('</style>') >= 1
    s = s.replace('</style>', HOME_CSS, 1)
s = sub(s, '    <h1>몽땅 게임</h1>', '    <h1>몽땅 게임 — 무료 웹 게임 5종 · 토스 미니앱 7종</h1>', 'home h1')
s = sub(s, '  </header>\n\n  <div class="grid">', HOME_CTA, 'home cta')
s = sub(s, ORG_OLD, ORG_NEW, 'home org')
s = sub(s, '   "name": "몽땅 게임 — 설치형 웹 게임 5종 · 토스 미니앱 7종",\n   "description": "토스 앱 안에서 바로 열리는 미니앱 7종과, 설치 없이 브라우저에서 즐기는 웹 게임 5종을 한곳에 모았습니다.",',
        '   "name": "%s",\n   "description": "%s",' % (HOME_T, HOME_D), 'home webpage')
s = sub(s, '<footer>\n    <p><a href="hub/">몽땅 라이프 통합 허브</a>',
        '<footer>\n    <p><b>몽땅 컴퍼니 (Mongddang Company)</b> — 직접 만든 무료 웹 게임·토스 미니앱·Windows 프로그램·KDP 도서를 모은 곳입니다.</p>\n    <p><a href="hub/">몽땅 라이프 통합 허브</a>', 'home footer')
wr('index.html', s)

# ---------------- 2) 몰 한국어 허브 ----------------
MALL_T = "몽땅 컴퍼니몰 한국어 카테고리 — 11개 사이트 · 상품 183개"
MALL_D = "몽땅 컴퍼니몰 한국어 카테고리는 한국 상품 183개를 패션·뷰티·식품·건강·생활·가전·토스특가·KDP 도서·무료게임까지 11개 사이트로 나눈 쇼핑 허브입니다. 가격·재고는 쿠팡·토스에서 확인하세요."
MALL_OG = '''<meta property="og:type" content="website" />
<meta property="og:site_name" content="몽땅 컴퍼니몰 — 몽땅 컴퍼니 (Mongddang Company)" />
<meta property="og:title" content="%s" />
<meta property="og:description" content="%s" />
<meta property="og:url" content="https://kimyoungho1976.github.io/mongddang-games/mall/ko/" />
<meta property="og:image" content="https://kimyoungho1976.github.io/mongddang-games/mall/assets/og-mall.png" />
<meta name="twitter:card" content="summary_large_image" />
''' % (MALL_T, MALL_D)
MALL_CSS = '''
/* ── SXO·CRO (2026-12-24): 첫 화면 CTA 1개 + 신뢰 문구 ── */
.cta-row{display:flex;flex-wrap:wrap;gap:9px;margin:12px 0 0}
.cta-btn{display:inline-flex;align-items:center;gap:7px;padding:11px 18px;border-radius:12px;font-weight:800;font-size:14px;letter-spacing:-.2px;background:linear-gradient(180deg,#E5663F,#C2411F);color:#fff;border:1px solid #A93314;box-shadow:var(--shadow)}
.cta-btn:hover{filter:brightness(1.06)}
.cta-btn.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}
.trust-line{margin:8px 0 0;font-size:11.5px;color:var(--muted)}
</style>'''
MALL_CTA = '''<p class="aeo-direct" id="direct-answer"><span class="aeo-k">직답</span> 한국 상품 183개를 11개 주제별 사이트와 5대 분야 전문관으로 나눈 몽땅 컴퍼니몰 한국어 카테고리입니다.</p>
    <div class="cta-row">
      <a class="cta-btn" href="./toss-apps/">📱 토스 미니앱 49종 보러가기 →</a>
      <a class="cta-btn ghost" href="../">🛍️ 통합몰 전체 상품 보기</a>
    </div>
    <p class="trust-line">한국 상품 183개 · 11개 사이트 · 5대 분야 전문관 · 대가성 고지는 페이지에 표기합니다</p>'''

s = rd('mall/ko/index.html')
s = sub(s, '<title>몽땅 컴퍼니몰 한국어 카테고리 — 11개 사이트</title>', '<title>%s</title>' % MALL_T, 'mall title')
s = sub(s, 'content="몽땅 컴퍼니몰 한국어 카테고리 11개. 패션·뷰티·식품·건강·생활·가전·IT·토스특가·KDP도서·무료게임·장기렌트 안내를 주제별 사이트로 나눠 담았습니다." />',
        'content="%s" />' % MALL_D, 'mall desc')
s = sub(s, '<link rel="canonical" href="https://kimyoungho1976.github.io/mongddang-games/mall/ko/" />',
        '<link rel="canonical" href="https://kimyoungho1976.github.io/mongddang-games/mall/ko/" />\n' + MALL_OG.rstrip('\n'), 'mall og')
if '.cta-btn{' not in s:
    s = s.replace('</style>', MALL_CSS, 1)
s = sub(s, '    <h1>한국어 카테고리 · 5대 분야 전문관</h1>', '    <h1>몽땅 컴퍼니몰 한국어 카테고리 — 상품 183개 · 11개 사이트</h1>', 'mall h1')
s = sub(s, '<p class="aeo-direct" id="direct-answer"><span class="aeo-k">직답</span> 한국 상품 183개를 11개 주제별 사이트와 5대 분야 전문관으로 나눈 몽땅 컴퍼니몰 한국어 카테고리입니다.</p>', MALL_CTA, 'mall cta')
s = sub(s, ORG_OLD, ORG_NEW, 'mall org')
s = sub(s, '   "name": "몽땅 컴퍼니몰 한국어 카테고리 — 11개 사이트",\n   "description": "몽땅 컴퍼니몰 한국어 카테고리 11개. 패션·뷰티·식품·건강·생활·가전·IT·토스특가·KDP도서·무료게임·장기렌트 안내를 주제별 사이트로 나눠 담았습니다.",',
        '   "name": "%s",\n   "description": "%s",' % (MALL_T, MALL_D), 'mall collectionpage')
s = sub(s, '<b>몽땅 컴퍼니몰</b> — 운영 (주)몽땅컴퍼니 · 문의', '<b>몽땅 컴퍼니몰</b> — 운영 (주)몽땅컴퍼니 (Mongddang Company) · 문의', 'mall footer')
wr('mall/ko/index.html', s)

# ---------------- 3) 토스 미니앱 전문관 ----------------
TOSS_T = "무료 토스 미니앱 49종 — 토스에서 바로 열기 (앱인토스) | 몽땅 컴퍼니몰"
TOSS_D = "토스 앱에서 바로 여는 (주)몽땅컴퍼니의 무료 토스 미니앱 49종을 한곳에 모았습니다. 통합 허브 7종, 생활·도구 32종, 토스 게임 10종 — 설치·회원가입·결제 없이 무료입니다."
TOSS_CSS = '''
/* ── SXO·CRO (2026-12-24): 첫 화면 CTA 1개 + 신뢰 문구 ── */
.cta-row{display:flex;flex-wrap:wrap;gap:9px;margin:14px 0 0}
.cta-btn{display:inline-flex;align-items:center;gap:7px;padding:12px 19px;border-radius:12px;font-weight:800;font-size:14.5px;letter-spacing:-.2px;background:linear-gradient(180deg,#4090FF,#1B64DA);color:#fff;border:1px solid #1B64DA;box-shadow:var(--shadow)}
.cta-btn:hover{filter:brightness(1.06)}
.cta-btn.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}
.trust-line{margin:8px 0 0;font-size:11.5px;color:var(--muted)}
</style>'''
TOSS_CTA = '''  <div class="cta-row">
    <a class="cta-btn" href="#picks">🔥 주력 3종 바로 열기 →</a>
    <a class="cta-btn ghost" href="#howto">토스 앱에서 여는 방법</a>
  </div>
  <p class="trust-line">2026-12-18 기준 출시 확인 49종 · 설치·회원가입·결제 없이 무료 · 별도 개인정보 입력 없음</p>
  <ul class="stats">'''

s = rd('mall/ko/toss-apps/index.html')
s = sub(s, '<title>📱 토스 미니앱 전문관 — 무료 토스 미니앱 49종 (앱인토스) | 몽땅 컴퍼니몰</title>', '<title>%s</title>' % TOSS_T, 'toss title')
s = s.replace('📱 토스 미니앱 전문관 — 무료 토스 미니앱 49종 (앱인토스) | 몽땅 컴퍼니몰', TOSS_T)
s = sub(s, '<h1>📱 토스 미니앱 전문관</h1>', '<h1>📱 토스 미니앱 전문관 — 무료 49종</h1>', 'toss h1')
if '.cta-btn{' not in s:
    s = s.replace('</style>', TOSS_CSS, 1)
s = sub(s, '  <ul class="stats">', TOSS_CTA, 'toss cta')
s = sub(s, ORG_OLD, ORG_NEW, 'toss org')
s = sub(s, '   "name": "토스 미니앱 전문관 — 몽땅 컴퍼니몰",', '   "name": "무료 토스 미니앱 49종 — 토스 미니앱 전문관 | 몽땅 컴퍼니몰",', 'toss collectionpage')
s = sub(s, '운영 (주)몽땅컴퍼니 · 사업자등록번호 708-24-01977', '운영 (주)몽땅컴퍼니 (Mongddang Company) · 사업자등록번호 708-24-01977', 'toss footer')
wr('mall/ko/toss-apps/index.html', s)

# ---------------- 4) HOLO TRAVEL ATLAS ----------------
HOLO_T = "HOLO TRAVEL ATLAS — 위성비경 홀로그램 여행상품 지도 | 몽땅 컴퍼니"
HOLO_D = "KOREA TRAVEL ATLAS 위성지도 위에 희귀 지형 항공사진과 홀로그램 가이드를 띄우는 사장님 제휴 시연용 여행상품 지도 시제품입니다. 시범 기간 입점료 0원, 남도 위성비경 1박 2일과 전국 위성비경 5선 코스를 봅니다."
HOLO_OG = '''<link rel="canonical" href="https://kimyoungho1976.github.io/mongddang-games/hologram-travel/" />
<meta property="og:type" content="website" />
<meta property="og:site_name" content="HOLO TRAVEL ATLAS — 몽땅 컴퍼니 (Mongddang Company)" />
<meta property="og:title" content="%s" />
<meta property="og:description" content="%s" />
<meta property="og:url" content="https://kimyoungho1976.github.io/mongddang-games/hologram-travel/" />
<meta property="og:image" content="https://kimyoungho1976.github.io/mongddang-games/mall/assets/og-mall.png" />
<meta name="twitter:card" content="summary_large_image" />
<style>.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}.cta-trust{margin:8px 0 0;font-size:11.5px;line-height:1.5;color:#9fc0d6;letter-spacing:.01em}</style>
''' % (HOLO_T, HOLO_D)
HOLO_OLD_DESC = 'content="KOREA TRAVEL ATLAS 위성지도 위에 희귀 지형 실사 항공사진과 홀로그램 가이드를 띄우는 지역 사장님 제휴 시연용 홀로그램 여행상품 지도 시제품.">'

s = rd('hologram-travel/index.html')
s = sub(s, '<title>HOLO TRAVEL ATLAS — 위성비경 홀로그램 여행상품 지도</title>', '<title>%s</title>' % HOLO_T, 'holo title')
s = sub(s, '<meta name="description" ' + HOLO_OLD_DESC, '<meta name="description" content="%s">\n%s' % (HOLO_D, HOLO_OG.rstrip('\n')), 'holo desc+og')
s = sub(s, '"name": "HOLO TRAVEL ATLAS — 위성비경 홀로그램 여행상품 지도", "description": "KOREA TRAVEL ATLAS 위성지도 위에 희귀 지형 실사 항공사진과 홀로그램 가이드를 띄우는 지역 사장님 제휴 시연용 홀로그램 여행상품 지도 시제품."',
        '"name": "%s", "description": "%s"' % (HOLO_T, HOLO_D), 'holo jsonld page')
s = sub(s, '"publisher": {"@type": "Organization", "@id": "https://kimyoungho1976.github.io/mongddang-games/#organization", "name": "(주)몽땅컴퍼니", "url": "https://kimyoungho1976.github.io/mongddang-games/"}',
        '"publisher": {"@type": "Organization", "@id": "https://kimyoungho1976.github.io/mongddang-games/#organization", "name": "몽땅 컴퍼니", "alternateName": "Mongddang Company", "url": "https://kimyoungho1976.github.io/mongddang-games/"}', 'holo publisher')
s = sub(s, '<h1>HOLO TRAVEL ATLAS</h1>', '<h1>HOLO TRAVEL ATLAS<span class="sr-only"> — 위성비경 홀로그램 여행상품 지도</span></h1>', 'holo h1')
s = sub(s, '''      <button class="btn primary" id="btnBookCourse" type="button">제휴 예약 연결</button>
    </div>''', '''      <button class="btn primary" id="btnBookCourse" type="button">제휴 예약 연결</button>
    </div>
    <p class="cta-trust">브라우저에서 바로 보는 시연용 시제품 · 시범 기간 입점료 0원 · 사진은 AI 생성 항공뷰(실제 촬영 아님)</p>''', 'holo trust')
wr('hologram-travel/index.html', s)

# ---------------- 5) 칼럼 게시판 (Organization 표기만 통일) ----------------
s = rd('columns/index.html')
s = sub(s, '"name":"(주)몽땅컴퍼니","url":"https://kimyoungho1976.github.io/mongddang-games/"',
        '"name":"몽땅 컴퍼니","legalName":"(주)몽땅컴퍼니","alternateName":["Mongddang Company","(주)몽땅컴퍼니","Mongddang"],"url":"https://kimyoungho1976.github.io/mongddang-games/"', 'columns org')
wr('columns/index.html', s)

print('applied OK')
