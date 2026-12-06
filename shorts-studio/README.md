# 로블록스 쇼츠 스튜디오 · 두 채널 × 1,000화 (0원)

브라우저에서 **버튼 몇 번**으로 두 유튜브 채널의 쇼츠를 **0원**에 만들고, 매일 자동 업로드까지
돌리는 파이프라인입니다. 피클 크레딧, 유료 API, 유료 음성 합성, 외부 음악·폰트 구매를 **하나도 쓰지 않습니다.**

- 그림: 전부 파이썬 코드(Pillow)로 그립니다. 이미지 소스 없음.
- 목소리: `edge-tts` (마이크로소프트의 무료 읽기용 음성, 키·결제 없음) 2인 더빙. **배경보다 14dB 크게**.
- 음악: 152BPM 아케이드 BGM을 코드로 합성 + 효과음 코드 합성.
- 실행: GitHub Actions. **공개 저장소는 Actions 시간이 무제한 무료**입니다.
- 업로드: YouTube Data API v3 (무료 하루 10,000 units).

## 두 채널

| 채널 | 시리즈 | 주인공 | 역할 | 화수 |
|---|---|---|---|---|
| 모수연님 (B) · `@twisttrapblox` · `UCww_dtKx14k2OZkSk56GChA` | **TWIST TRAP BLOX** 트위스트 트랩 블록스 | 미소 · 봉 | **유튜브 광고 수익·조회수·쇼핑 제휴 메인 채널** | 1~1000 |
| 영호님 (A) · `@noobescapeclub` · `UCVM82F4AJLfGaXfORk9TbPQ` | **NOOB ESCAPE CLUB** 뉴비 탈출 클럽 | 자라 · 코브 | 조회수 유입 + 쿠팡 파트너스(AF1365167) 쇼핑 채널 | 1~1000 |

- 각 채널 = **시즌 20개 × 50화 = 1,000화**. 시즌마다 세계(배경 팔레트·소품)·악당·목표·개그·의상이 다릅니다.
- 두 채널은 **대본·제목·세계 순서·캐릭터 팔레트·해시태그가 전부 다릅니다.**
  검증 스크립트가 2,000화(50,000줄)를 전수 확인해 `공유 제목 0 · 공유 대본 0`을 보장합니다.
- 영어 대본은 미국 쇼츠 구어체("Bro really tried that", "Skill issue", "Hold my Bloxy Cola",
  "Certified noob moment", "Rip my Robux", "Wait—WHY?!")로 쓰고, 한국어는 같은 상황의 한국식 드립으로 따로 씁니다.

## 만든 영상의 규격

| 항목 | 값 |
|---|---|
| 해상도 | 1080 × 1920 (세로) |
| 프레임 | 30fps · 1500프레임 · 정확히 50.0초 |
| 화면 | 2초 컷 25개 = 5막 (도입 → 방해물 → 탈출 수단 → 추격 → 반전) × 1.45배속 모션 |
| 더빙 | 영어 2인(JARA/COB · MISO/BONG) 또는 한국어 2인 |
| 목소리 | 발화 구간에서 배경 대비 **+14dB** (이전 +6dB) |
| 자막 | SRT 선확정 (목소리 첫 샘플 = 자막 시작, 오차 ≤ 30ms) |
| 음악 | 152BPM, 화마다 조성 다름, 발화 중 자동 덕킹 |
| PPL | 화당 3종 (2.25~5.95s / 10.25~13.95s / 24.25~27.95s), 미국 가격($) 표기 |
| 파일 | `epNNN.mp4` · `epNNN.srt` · `epNNN_thumb.png` · `epNNN_meta.json` · `upload_manifest.csv` |

## 화마다 함께 나오는 업로드 메타 (`epNNN_meta.json`)

- **제목**: 훅 + 이모지 + 화수, 60자 이내 (`CERTIFIED NOOB MOMENT 👀 EP.500 #shorts`)
- **설명 첫 2줄**: 훅 + 악당 한 줄 + 참여 유도 질문(`Would you survive this? Comment 1-10 👇`)
- **해시태그 15개**: 고트래픽(`#shorts #roblox #robloxshorts #robloxfunny #robloxmemes #noob #obby #plottwist`) + 시즌 테마 태그
- **재생목록**: `TWIST TRAP BLOX · S07 Mart Madness` 처럼 시즌별 자동 생성
- **고정댓글 초안**: 쇼핑 링크 + 대가성 문구
- **쇼핑 슬롯**: `[SHOPPING_LINK]` 가 영호님 쿠팡 파트너스 단축링크로 자동 치환, 대가성 안내 포함
- **`upload_manifest.csv`**: 채널·화수·제목·재생목록·예약 시각·쇼핑 링크·상태

## 영상 만들기 (웹에서 버튼만)

1. https://github.com/kimyoungho1976/mongddang-games/actions/workflows/generate-30-episodes.yml
2. `Run workflow` → `channel` = `a` 또는 `b`, `start_ep`~`end_ep` = 1~1000, `lang` = `en`/`kr`, `release` 체크
3. 10화씩 병렬 생성 → Releases 에 `ch-a-s01` / `ch-b-s07` 같은 시즌 태그로 업로드
   (자산 이름은 `a_ep001_en.mp4`, `a_ep001_thumb.png` 처럼 화수·채널·언어별 고유 → **덮어쓰기·충돌 0**)

## 자동 업로드 (1회 설정 후 완전 무인)

1. 채널 2개는 개설되어 있습니다 — `@twisttrapblox`(모수연님 · 메인 수익), `@noobescapeclub`(영호님 · 유입·쇼핑).
2. Google Cloud Console → YouTube Data API v3 사용 설정 → OAuth 클라이언트(데스크톱 앱) 생성
3. 두 계정으로 각각 `python3 tools/yt_oauth_helper.py --channel a|b --client-id ... --client-secret ...`
4. 저장소 Secrets 4개 등록: `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN_A`, `YT_REFRESH_TOKEN_B`
5. `.github/workflows/auto-upload-youtube.yml` 이 **매일 09:00·18:00 KST** 에 다음 화를 생성·검증·업로드하고
   `state/upload_a.json`, `state/upload_b.json` 에 진행 상황을 커밋합니다.

- 채널당 하루 2편 제한 (업로드 1편 1,600 units → 두 채널 4편 6,400 units < 10,000 무료 한도)
- 시크릿이 비어 있으면 **실패 없이** 안내만 출력하고 정상 종료(`exit 0`)

## 내 컴퓨터에서 돌리기

```bash
python3 -m pip install edge-tts pillow numpy
python3 generate_episode.py --channel b --ep 37 --workers 4   # B채널 37화
python3 verify_ep.py --channel b --ep 37                      # 규격·싱크·손상·메타 검증
python3 tools/validate_series.py                              # 2,000화 전수 구조 검증
```

결과는 `out/{channel}/epNNN/` 에 생깁니다.

## 실측 검증 (2026-12-06, 이 워크스페이스에서 실제 생성)

| 항목 | A · EP.001 | B · EP.001 | A · EP.500 | A · EP.1000 |
|---|---|---|---|---|
| 파일 | 23.1MB | 23.9MB | 21.6MB | 25.5MB |
| 규격 | 1080×1920·30fps·1500프레임·50.000초 | 동일 | 동일 | 동일 |
| 디코드 오류 | 0 | 0 | 0 | 0 |
| 싱크(최대) | 0.06ms | 1.0ms | 0.02ms | 0.02ms |
| 음량 | −13.1 LUFS / −1.5dBTP | −13.5 / −1.7 | −13.1 / −1.5 | −12.8 / −1.2 |
| 목소리 vs 배경 | **+14.46dB** | +14.4dB | +14.4dB | +14.4dB |
| verify | `ok: true` | `ok: true` | `ok: true` | `ok: true` |

전수 구조 검증 `python3 tools/validate_series.py`:
**2,000화 · 50,000줄 · 문제 0** · 영어 최장 추정 1.49초(한도 1.86초) · 한국어 최장 1.58초 ·
채널 간 공유 제목 0 · 공유 대본 0.

실제 목소리(edge-tts) 표본 검증 `tools/validate_audio_sample.py` — **시즌마다 1화씩 40편**:

| 표본 | 편수 | 실측 최장 발화 | 2초 컷 초과 |
|---|---|---|---|
| A · 영어 (시즌 1~20) | 20 | 1.44초 | 0 |
| B · 영어 (시즌 1~20) | 20 | 1.43초 | 0 |
| A · 한국어 (시즌 1~10) | 10 | 1.56초 | 0 |
| B · 한국어 (시즌 1~10) | 10 | 1.60초 | 0 |

## 내용 바꾸기

| 바꾸고 싶은 것 | 파일 |
|---|---|
| 시즌(세계·악당·목표·의상·PPL) | `series.py` 의 `SEASONS` |
| 배경 팔레트·소품 | `series.py` 의 `WORLDS`, `worlds.py` 의 `PROPS` |
| 25줄 대사 (영/한) | `series.py` 의 `BANK_A_EN` … `BANK_B_KR` |
| 제목 훅·해시태그·설명 | `series.py` 의 `HOOKS_*`, `WORLD_TAGS`, `meta()` |
| 목소리·속도·음량 | `audio_ep.py` 의 `VOICE`, `VOICE_GAIN`, `BED_*` |
| 쇼핑 링크 | `data/shopping_links.json` |

## 비용

- GitHub Actions: 공개 저장소 = 무료·무제한
- edge-tts: 무료 (키 없음)
- 그림·음악·효과음·자막·썸네일: 코드 생성 = 0원
- YouTube 업로드: 무료 일일 쿼터
- 데이터·크레딧: 0 (외부 유료 데이터 없음)

## 라이선스

- 코드: 사용자 본인 소유
- 폰트: Black Han Sans, Noto Sans KR — SIL Open Font License 1.1 (`fonts/OFL.txt`)
- 음성: Microsoft Edge 읽기용 음성 (edge-tts). 상업적 사용 전 각 서비스 약관 확인 권장
