# 몽땅 칼럼 게시판 — 글 작성 규격 (SPEC)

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
