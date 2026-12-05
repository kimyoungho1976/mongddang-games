# 몽땅 오락실 (arcade)

정적 웹 게임 허브 + PWA. 빌드 산출물만 올라갑니다.

- `/arcade/` — 전체 허브 (지금은 성장형 800종 단계)
- `/arcade/apps/growth/` — 1호 테마 앱 「몽땅 키우기」 (800종, 독립 manifest·SW·오프라인 캐시)
- `/arcade/p/<slug>.html` — 개별 게임 페이지 (각 2~3KB, 공용 엔진·코어 스크립트 공유)
- `/arcade/data/index.json` — 게임 목록(코어 54 × 슬롯 200 + 게임 idx)
- `/arcade/privacy.html` — 개인정보처리방침 (수집 없음)

생성기: `work/arcade-build/build_arcade.py` (표준 라이브러리 + 기존 WASD 팩토리 v2 코드, 0크레딧)
광고 자리 스위치: `core/ads.js` 의 `window.AD_CONFIG.enabled` (기본 false — 실제 광고 SDK 없음)
