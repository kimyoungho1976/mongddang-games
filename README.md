# 몽땅 게임 — 설치형 웹 게임 5종 · 토스 미니앱 7종

브라우저에서 바로 열리고, Windows·모바일에서는 앱처럼 설치해 오프라인으로도 즐길 수 있는 게임 모음입니다.
계정·회원가입·개인정보 수집이 없고, 최고 기록은 기기에만 저장됩니다.

맨 위 「📱 토스 앱에서 열기」 에서는 토스 앱 안에서 바로 열리는 미니앱 7종으로 연결됩니다
(휴대폰은 누르면 토스 앱 실행, PC는 QR). QR 이미지와 앱 이름은 [toss-qr/README.md](toss-qr/README.md) 참고.

| 게임 | 바로 플레이 | 한 줄 소개 |
| --- | --- | --- |
| 손끝의 왕국 | [열기](https://kimyoungho1976.github.io/mongddang-games/wasd-strategy-arcade/) | WASD 하나로 즐기는 시나리오·전술·전략·아케이드 4종 |
| 차도녀 마음 열기 챌린지 | [열기](https://kimyoungho1976.github.io/mongddang-games/chadonya-heart-rush/) | 30초 안에 진심 하트만 골라 잡는 리액션 아케이드 |
| 황금 동전 쌓기 | [열기](https://kimyoungho1976.github.io/mongddang-games/gold-coin-tower/) | 탭 한 번으로 한 층씩 쌓는 타이밍 타워 |
| 동물 비행기 임무 | [열기](https://kimyoungho1976.github.io/mongddang-games/animal-pilot-mission/) | 동물 파일럿이 되어 별을 모으고 아기를 구조하는 비행 게임 |
| 가위왕 | [열기](https://kimyoungho1976.github.io/mongddang-games/scissors-king-cut/) | 황금 점선에 가위가 닿는 순간 탭하는 정밀 컷 게임 |

## 설치 방법

- **Windows / Chrome·Edge**: 주소창 오른쪽의 설치 아이콘 → "설치"
- **Android Chrome**: 메뉴 → "홈 화면에 추가"
- 한 번 설치하면 인터넷이 없어도 실행됩니다(서비스 워커 캐시).

## 기술

정적 HTML + JavaScript(Vite 빌드), `manifest.webmanifest` + `sw.js` 기반 PWA.
모든 게임 화면은 Canvas/SVG/CSS 로 직접 그렸고 외부 이미지·폰트·추적 도구를 쓰지 않습니다.

## 개인정보

개인정보를 수집하지 않습니다. 자세한 내용은 각 게임의 `privacy.html` 을 참고하세요.

## 영문 컬러링북

- [무료 도안 허브 (English)](https://kimyoungho1976.github.io/mongddang-games/kdp/) — 컬러링북 4권 소개 · 무료 샘플 PDF · 아마존 링크
