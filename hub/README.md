# 몽땅 라이프 · 통합 링크 허브

`hub/` 폴더는 `https://kimyoungho1976.github.io/mongddang-games/hub/` 로 열리는 링크 허브입니다.
게임·토스 미니앱·쿠팡 추천템·토스 특가를 한 페이지에 모아 두고, **`data.json` 한 파일만 고치면** 카드가 자동으로 늘어납니다.

## 파일

| 파일 | 하는 일 |
| --- | --- |
| `index.html` | 페이지 뼈대(헤더·검색·탭·푸터). 거의 건드릴 일 없음 |
| `styles.css` | 색·간격·카드 디자인 |
| `app.js` | `data.json`을 읽어 카드·탭·검색을 그림 |
| `data.json` | **실제 내용 전부** — 사이트 소개, 섹션, 상품/앱 목록 |
| `img/` | 게임 카드 썸네일, 공유 미리보기 이미지(og.jpg) |

## 새 상품·앱 추가하는 법

`data.json` 의 `items` 배열에 한 덩어리만 추가하면 됩니다. (`section` 은 `sections` 의 `id` 중 하나)

```json
{
  "id": "cp-0000000000",
  "section": "coupang",
  "title": "상품 이름",
  "sub": "생활",
  "emoji": "🧺",
  "price": 12900,
  "originalPrice": 19900,
  "discount": 35,
  "url": "https://link.coupang.com/a/XXXXXXX",
  "tags": ["검색에 걸릴 낱말", "예: 빨래"],
  "featured": false
}
```

- `url` 이 없으면 링크 없는 카드가 됩니다(`searchOnly: true` 를 주면 "토스 앱에서 검색" 카드).
- 게임 카드는 `"image": "img/game-xxxx.jpg"` 로 썸네일을 넣습니다.
- 쿠팡 링크는 **쿠팡 파트너스에서 발급받은 `link.coupang.com/a/...` 주소만** 넣으세요. 지어낸 주소는 절대 안 됩니다.
- 상품을 넣으면 아래 고지 문구는 그대로 두세요(쿠팡 파트너스 필수 문구). `notices` 안에 있습니다.

## 토스쇼핑 쉐어링크 특가 올리는 법

`items` 에 `"section": "tossdeal"` 로 한 덩어리 넣으면 “토스 특가” 탭에 바로 카드가 생깁니다.
(지금은 0개라서 “쉐어링크 상품을 고르는 대로 이 자리에 카드로 올라갑니다” 안내만 보입니다.)

```json
{
  "id": "td-0001",
  "section": "tossdeal",
  "title": "상품 이름",
  "desc": "한 줄 소개",
  "emoji": "🧴",
  "price": 9900,
  "originalPrice": 15900,
  "discount": 38,
  "url": "쉐어링크에서 복사한 URL",
  "tags": ["검색어"],
  "featured": true
}
```

## 로컬에서 미리 보기

`hub` 폴더에서 아래를 실행하고 브라우저에서 `http://localhost:8000/` 을 엽니다.
(`data.json` 을 읽는 구조라 `index.html` 을 더블클릭해서 열면 목록이 안 보입니다.)

```bash
python3 -m http.server 8000
```

## 배포

`main` 브랜치에 올리면 1~2분 안에 GitHub Pages에 반영됩니다.

```bash
git add hub && git commit -m "hub: 상품 추가" && git push origin main
```
