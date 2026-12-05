# 로블록스 3배속 탈출 · 30화 자동 생성기 (0원)

브라우저에서 **버튼 몇 번**으로 1화~30화를 **0원**에 뽑아 내려받는 파이프라인입니다.
피클 크레딧, 유료 API, 유료 음성 합성, 외부 음악·폰트 구매를 **하나도 쓰지 않습니다.**

- 그림: 전부 파이썬 코드(Pillow)로 그립니다. 이미지 소스 없음.
- 목소리: `edge-tts` (마이크로소프트의 무료 읽기용 음성, 키·결제 없음) 2인 더빙.
- 음악: 152BPM 아케이드 BGM을 코드로 합성(외부 음원 없음) + 효과음 코드 합성.
- 실행: GitHub Actions. **공개 저장소는 Actions 시간이 무제한 무료**입니다.

## 만든 영상의 규격 (기존 합격본과 동일)

| 항목 | 값 |
|---|---|
| 해상도 | 1080 × 1920 (세로) |
| 프레임 | 30fps · 1500프레임 · 정확히 50.0초 |
| 화면 구성 | 2초 컷 25개 = 5막 (도입 → 방해물 → 탈출 수단 → 추격 → 반전) |
| 더빙 | 영어 2인(Jenny · Guy) 또는 한국어 2인(SunHi · InJoon) |
| 자막 | **SRT 선확정**: 목소리의 첫 샘플이 자막 시작 시각에 정확히 놓이도록 배치 (측정 오차 ≤ 30ms) |
| 음악 | 152BPM, 화마다 조성이 조금씩 달라짐 |
| PPL | 화당 3종 (2.25~5.95s / 10.25~13.95s / 24.25~27.95s) |
| 파일 | epNN.mp4 · epNN.srt · epNN_thumb.png |


## 최초 1회만: 워크플로 파일 등록

GitHub 연결 권한에 `workflows` 쓰기 권한이 없으면 이 파일은 자동으로 올릴 수 없습니다.
아래 둘 중 하나만 하면 됩니다.

**A. 브라우저에서 1분 (권장)**
1. https://github.com/kimyoungho1976/mongddang-games/new/main/.github/workflows
2. 파일 이름에 `generate-30-episodes.yml` 입력
3. 아래 원본을 복사해 붙여넣기 → `Commit changes`
   - https://github.com/kimyoungho1976/mongddang-games/blob/main/shorts-studio/workflow/generate-30-episodes.yml
   - (또는 `shorts-studio/workflow/generate-30-episodes.yml` 파일 내용 전체)

**B. 피클 GitHub 앱 권한에 Workflows 추가**
https://github.com/apps/pickle/installations/new → 저장소 선택에서 `mongddang-games` +
`Workflows: Read and write` 허용 → 그 뒤 알려주면 자동으로 올리고 실행까지 해 둡니다.

## 3단계 사용법 (웹에서 버튼만)

1. **저장소의 Actions 탭 열기** → https://github.com/kimyoungho1976/mongddang-games/actions/workflows/generate-30-episodes.yml
2. 오른쪽 **`Run workflow`** 누르고
   - `start_ep` = `1`, `end_ep` = `30` (한 화만 뽑을 때는 둘 다 같은 숫자, 예: `3`, `3`)
   - `lang` = `en` 또는 `kr`
   - `release` = 체크(결과를 Releases에도 올림)
   → 초록색 **`Run workflow`** 버튼
3. 20~30분 뒤 (30편 동시 실행 시 10편씩 병렬)
   - **Releases** 탭 → `episodes-pack` → `ep01.mp4` … `ep30.mp4`, `epNN.srt`, `epNN_thumb.png`, ZIP
   - 또는 실행 결과 페이지 맨 아래 **Artifacts** → `episode-1` … `episode-30`

> 한 화만 먼저 확인하려면 `start_ep=1, end_ep=1`로 실행하세요. 약 6~8분 걸립니다.

## 30개 테마

| 화 | 장소 | 화 | 장소 | 화 | 장소 |
|---|---|---|---|---|---|
| 1 | 감옥 | 11 | 사탕 공장 | 21 | 마법 도서관 |
| 2 | 은행 금고 | 12 | 유령 저택 | 22 | 지하 광산 |
| 3 | 우주 정거장 | 13 | 폭주 기차 | 23 | 놀이공원 |
| 4 | 용암 화산 | 14 | 박물관 | 24 | 해적선 |
| 5 | 해저 기지 | 15 | 하수도 | 25 | 폐병원 |
| 6 | 사이버 타워 | 16 | 비밀 연구소 | 26 | 미로 정원 |
| 7 | 사막 피라미드 | 17 | 카지노 금고 | 27 | 비행선 |
| 8 | 얼음 요새 | 18 | 격납고 | 28 | 지하 벙커 |
| 9 | 정글 신전 | 19 | 시계탑 | 29 | 번개 탑 |
| 10 | 하늘 섬 | 20 | 로봇 공장 | 30 | 달 기지 |

화마다 **장소·배경·소품·탈출 수단·함정·대사 25줄·PPL 3종·썸네일·반전**이 전부 다릅니다.
(예: 2화는 금고 문·금괴, 5화는 유리 돔과 잠수정, 22화는 광산 카트와 유령 광부)


## 실측 검증 결과 (2026-12-05, 로컬에서 실제 생성)

| 항목 | 2화 (은행 금고) | 3화 (우주 정거장) |
|---|---|---|
| 파일 | ep02.mp4 22.2MB | ep03.mp4 23.0MB |
| 규격 | 1080×1920 · 30fps · 1500프레임 · 50.000초 | 동일 |
| 코덱 | H.264 + AAC 48kHz | 동일 |
| 디코드 오류 | 0 | 0 |
| 자막 싱크 (목소리 첫 샘플 vs SRT) | 최대 0.08ms | 최대 0.08ms |
| mp4 오디오 vs 믹스 상관 | 0.992 | 0.992 |
| 음량 | −14.8 LUFS / 트루피크 −2.1dBFS | −14.8 LUFS / 트루피크 −2.7dBFS |
| 250ms 무음 구간 | 0 | 0 |

30화 대본·오디오 전수 검증(`python3 tools/validate_all.py --from 1 --to 30`):
**750줄 전부 2초 컷 안착 · 최장 1.63초(한도 1.86초) · 초과 0건 · SRT 25블록 · 마지막 자막 49.61초**.

안내 페이지(GitHub Pages): https://kimyoungho1976.github.io/mongddang-games/shorts-studio/


**저장소 클론 재현 테스트(6화)**: GitHub에서 새로 클론한 `shorts-studio/`에서 위 명령 그대로 실행해
`ep06.mp4` (23.2MB, 1080×1920·50.000초, 싱크 0.08ms, −14.8 LUFS, 트루피크 −2.1dBFS) 를 생성·검증했습니다.
(= 워크플로가 하는 일과 같은 명령이 깨끗한 체크아웃에서도 그대로 돕니다.)


### 한국어 더빙 모드
`lang: kr` 로 실행하면 배지·자막·썸네일·엔드카드까지 한국어로 나오고, 목소리는
SunHi/InJoon 2인으로 바뀝니다(4화 스모크 테스트 완료, 25줄 컷 안착).

## 내 컴퓨터에서 돌리기

```bash
python3 -m pip install edge-tts pillow numpy
# ffmpeg 이 PATH 에 있거나, FFMPEG_BIN=/ffmpeg/가/있는/폴더 로 지정
python3 generate_episode.py --ep 3 --workers 4     # 3화 한 편 생성
python3 verify_ep.py --ep 3                        # 규격·싱크·손상 검증
```

결과는 `out/ep03/` 에 생깁니다.

## 내용 바꾸기

| 바꾸고 싶은 것 | 파일 |
|---|---|
| 대사 25줄, 제목, 다음화 예고, PPL 구성 | `episodes_30.json` |
| 배경 벽·바닥·하늘·소품·색 | `themes_30.json` |
| 컷 연출(카메라·자세·효과) | `gen_scenes.py` |
| 자막·PPL 카드·엔드카드 | `engine/hud.py` |
| 목소리·속도·음높이 | `audio_ep.py` 의 `VOICE` |

`themes_30.json` / `episodes_30.json` 은 `tools/make_data.py` 로 다시 만들 수 있습니다(원본 표 편집).

## 비용

- GitHub Actions: 공개 저장소 = 무료·무제한 (30화 동시 실행도 과금 없음)
- edge-tts: 무료 (API 키 없음)
- 그림·음악·효과음: 코드 생성 = 0원
- 저장소 용량: 코드 + 폰트 약 12MB

## 검증 결과 (로컬 실측)

`verify_ep.py` 는 다음을 실제로 측정합니다.

1. 컨테이너: 1080×1920, 30/1, 1500프레임, 50.000초, H.264 + AAC 48kHz
2. 디코드: 전 프레임 오류 0
3. 싱크: 목소리 트랙의 첫 샘플 위치 vs SRT 시작 시각 (25줄 전부)
4. 자막: 25블록, 겹침 없음, 대본과 일치
5. 오디오: LUFS·트루피크·250ms 무음 구간 없음
6. 썸네일: 1080×1920

## 라이선스

- 코드: 자유롭게 사용 (사용자 본인 소유)
- 폰트: Black Han Sans, Noto Sans KR — SIL Open Font License 1.1 (`fonts/OFL.txt`)
- 음성: Microsoft Edge 읽기용 음성 (edge-tts). 상업적 사용 전 각 서비스 약관 확인 권장.
