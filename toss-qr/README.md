# 토스 인앱 바로가기 QR (`toss-qr/`)

메인 화면(`index.html`)의 「📱 토스 앱에서 열기」 버튼을 **PC에서 누르면** 뜨는 QR 이미지입니다.
QR에는 이 사이트 주소 + `?app=앱이름` 이 들어 있어서, 휴대폰 카메라로 스캔하면 같은 페이지가 열리고
곧바로 토스 앱이 실행됩니다.

## 앱 이름(appName) = 파일 이름

| 파일 | 토스에 보이는 이름 | 딥링크 |
| --- | --- | --- |
| `today-fortune-tarot.png` | 오늘 한 장 운세 | `intoss://today-fortune-tarot` |
| `mind-coloring-book.png` | 마음 케어 | `intoss://mind-coloring-book` |
| `kegel-core-routine.png` | 건강 루틴 | `intoss://kegel-core-routine` |
| `monthly-saving-challenge.png` | 한 달 살기 절약왕 | `intoss://monthly-saving-challenge` |
| `parent-massage-checklist.png` | 가족 수첩 | `intoss://parent-massage-checklist` |
| `laundry-fold-helper.png` | 살림 루틴 | `intoss://laundry-fold-helper` |
| `upcycle-toy-studio.png` | 힐링 토이 | `intoss://upcycle-toy-studio` |

`intoss://{appName}` 은 앱인토스 공식 딥링크 규격입니다. **토스에 정식 출시된 앱만** 열립니다.
앱 이름을 바꾸면 `index.html` 의 `APPS` 목록과 이 표, 그리고 QR을 함께 고쳐야 합니다.

## QR 다시 만들기 (0원 · 파이썬 segno)

```
pip install segno          # 이미 설치되어 있으면 생략
python3 - <<'PY'
import segno
apps = ["today-fortune-tarot","mind-coloring-book","kegel-core-routine",
        "monthly-saving-challenge","parent-massage-checklist",
        "laundry-fold-helper","upcycle-toy-studio"]
base = "https://kimyoungho1976.github.io/mongddang-games/?app="
for a in apps:
    segno.make(base + a, error='m').save(f"toss-qr/{a}.png", scale=9, border=3,
                                         dark='#0B0F1C', light='#FFFFFF')
PY
```

만든 뒤에는 QR이 맞게 찍히는지 확인하세요 (OpenCV):

```
python3 -c "import cv2;print(cv2.QRCodeDetector().detectAndDecode(cv2.imread('toss-qr/today-fortune-tarot.png'))[0])"
```

## 동작 방식

- **휴대폰**: 버튼을 누르면 `intoss://앱이름` 으로 토스 앱이 바로 열립니다.
  앱이 없거나 안 열리면 화면에 안내 창(설치·검색 방법)이 뜹니다.
- **PC**: QR 창이 뜹니다. 휴대폰 카메라로 스캔하거나 딥링크를 복사해 쓸 수 있습니다.
- **QR로 들어온 경우**: `?app=앱이름` 을 읽어 그 앱을 자동으로 엽니다.
