# 너또랑 콘서트방 효과음 — CC0 1.0 실제 군중 박수·환호 (출처·라이선스)

Openverse 오디오 API(`https://api.openverse.org/v1/audio/?q=crowd+applause+cheer&license=cc0`)로 검색해
**CC0 1.0(퍼블릭 도메인 헌정 — 출처 표기 의무 없음, 상업 이용 가능)**만 골라 받았습니다.
원본 미리듣기 MP3를 잘라(트림)·페이드·−16 LUFS 정규화 후 80kbps MP3로 다시 인코딩했습니다.

| 파일 | 원본 제목 | 제작자 | Freesound | 라이선스 | 다운로드 원본 | 가공 | 크기 |
|---|---|---|---|---|---|---|---|
| `applause_cc0.mp3` (2.8초) | Crowd.Yay.Applause.25ppl.Short.wav | jessepash | https://freesound.org/people/jessepash/sounds/139972 | CC0 1.0 — https://creativecommons.org/publicdomain/zero/1.0/ | https://cdn.freesound.org/previews/139/139972_968325-hq.mp3 | 0.35–3.15초 트림 · 페이드 인 0.08초/아웃 0.45초 · −16.0 LUFS | 28,779 B |
| `cheer_cc0.mp3` (2.3초) | Cheer 2.wav | jayfrosting | https://freesound.org/people/jayfrosting/sounds/333404 | CC0 1.0 — https://creativecommons.org/publicdomain/zero/1.0/ | https://cdn.freesound.org/previews/333/333404_5884138-hq.mp3 | 0.10–2.40초 트림 · 페이드 인 0.04초/아웃 0.45초 · −16.1 LUFS | 23,815 B |

합계 52,594 B (약 51KB). 두 파일 모두 Openverse 결과의 `license: "cc0"`, `license_version: "1.0"` 필드로 확인했습니다.
- Openverse 항목 ID — applause: `81b43c4e-9686-40b5-917d-46fe7121b10f` / cheer: `546eec8d-9612-4c6e-baf9-da108573a0f3`

## 왜 바꿨나
v3.4의 Web Audio 합성 '객석 웅성거림 bed(브라운 노이즈 620Hz 밴드패스 + 0.055Hz 호흡 LFO) + 공기층 쉬~'가
사용자에게 **「무슨 파도소리가 들리는 것 같다」**로 들렸습니다. v3.5에서 합성 bed·LFO를 완전히 지우고
이 CC0 실제 박수·환호 클립만 이벤트(개막 커튼 공개 · 후렴/클라이맥스/앵콜 · 도시 회차 전환 · 좌석 클릭)에 짧게 터뜨립니다.
