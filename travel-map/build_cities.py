# -*- coding: utf-8 -*-
"""
전국 위성지도 30도시 HTML 생성기
- cities_spec_a.py / cities_spec_b.py 의 도시·코스·지점 정의를 읽어
- maps geocode 로 실제 좌표를 받아(캐시 geo_cache.json) 채우고
- travel-map/cities/<slug>.html 30장 + cities/index.html 를 만든다.
실행: python3 build_cities.py   (PYTHONUTF8=1 권장)
"""
import json, os, subprocess, sys, html

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from cities_spec_a import REGIONS, CITIES_A
from cities_spec_b import CITIES_B

CITIES = CITIES_A + CITIES_B
CACHE_PATH = os.path.join(HERE, "geo_cache.json")
OUT_DIR = os.path.join(HERE, "cities")

AFF_TRIP = "https://bitl.bz/UqdwVI"
AFF_TOUR = "https://bitl.bz/OILkJM"
SITE = "https://kimyoungho1976.github.io/mongddang-games"

TYPE_WORD = {"sight": "관광", "food": "맛집", "stay": "숙소·온천", "night": "야경",
             "cafe": "카페", "nature": "자연", "exp": "체험"}


def load_cache():
    if os.path.exists(CACHE_PATH):
        return json.load(open(CACHE_PATH, encoding="utf-8"))
    return {}


def geocode(q):
    try:
        out = subprocess.run(["maps", "geocode", q, "--country", "KR"],
                             capture_output=True, text=True, timeout=25)
        d = json.loads(out.stdout)
        if d.get("ok") and d.get("data", {}).get("latitude"):
            return float(d["data"]["latitude"]), float(d["data"]["longitude"])
    except Exception as e:
        print("  ! geocode fail", q, e, file=sys.stderr)
    return None


def resolve_coords():
    cache = load_cache()
    todo = []
    for c in CITIES:
        for s in c["spots"]:
            q = s.get("q") or s["n"]
            key = f'{c["name"]}|{s["n"]}'
            if key not in cache:
                todo.append((key, q, s["n"]))
    print(f"지오코딩 필요: {len(todo)}건 / 캐시 {len(cache)}건")
    for i, (key, q, n) in enumerate(todo, 1):
        r = geocode(q)
        if r:
            cache[key] = [round(r[0], 6), round(r[1], 6)]
            print(f"  [{i}/{len(todo)}] {q} -> {cache[key]}")
        else:
            print(f"  [{i}/{len(todo)}] {q} -> 실패")
        if i % 20 == 0:
            json.dump(cache, open(CACHE_PATH, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(cache, open(CACHE_PATH, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return cache


def build_data(cache):
    out = []
    problems = []
    for c in CITIES:
        spots = {}
        for s in c["spots"]:
            key = f'{c["name"]}|{s["n"]}'
            ll = cache.get(key)
            if not ll:
                problems.append(f'{c["slug"]}: 좌표 없음 {s["n"]}')
                ll = [36.0, 127.0]
            spots[s["n"]] = {"n": s["n"], "t": s["t"], "k": s["k"], "d": s["d"],
                             "lat": ll[0], "lng": ll[1]}
        courses = []
        for co in c["courses"]:
            seq = []
            for name in co["seq"]:
                if name not in spots:
                    problems.append(f'{c["slug"]}: 코스 "{co["t"]}" 에 없는 지점 "{name}"')
                    continue
                s = spots[name]
                if not seq or seq[-1]["n"] != name:
                    seq.append({"n": s["n"], "lat": s["lat"], "lng": s["lng"], "t": s["t"]})
            if len(seq) >= 3:
                courses.append({"t": co["t"], "k": co["k"], "d": co["d"], "seq": seq})
        if not 3 <= len(courses) <= 5:
            problems.append(f'{c["slug"]}: 코스 {len(courses)}개')
        r = REGIONS[c["region"]]
        out.append({
            "slug": c["slug"], "name": c["name"], "short": c["short"], "sub": c["sub"],
            "intro": c["intro"], "region": c["region"], "regionName": r["name"],
            "color": r["color"], "ink": r["ink"],
            "spots": list(spots.values()), "courses": courses,
        })
    return out, problems


PAGE = r"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
<title>__NAME__ 위성지도 · 추천 코스 __NCOURSE__개 | 몽땅 컴퍼니</title>
<meta name="description" content="__NAME__(__SUB__) 실제 위성사진 위에 그린 추천 코스 __NCOURSE__개. 지점을 누르면 번호 순서대로 경로가 그려지고, 촬영 모드로 바로 녹화할 수 있습니다." />
<meta name="theme-color" content="__BG__" />
<link rel="canonical" href="__SITE__/travel-map/cities/__SLUG__.html" />
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='__COLOR__'/%3E%3Ctext x='32' y='45' font-size='34' text-anchor='middle' fill='__INK__' font-family='sans-serif'%3E%E2%97%8F%3C/text%3E%3C/svg%3E" />
<meta property="og:type" content="website" />
<meta property="og:title" content="__NAME__ 위성지도 · 추천 코스 __NCOURSE__개" />
<meta property="og:description" content="실제 위성사진 위에 1→2→3 코스 경로. 촬영 모드로 쇼츠·롱폼 녹화에 바로 씁니다." />
<meta property="og:url" content="__SITE__/travel-map/cities/__SLUG__.html" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
:root{
  --accent:__COLOR__; --ink:__INK__; --bg:#070d16; --panel:#0c1420; --panel2:#111c2b;
  --line:#1d2b3e; --txt:#e9f1fb; --dim:#93a7c1; --r:14px;
}
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;background:var(--bg);color:var(--txt);
  font-family:"Pretendard Variable",Pretendard,"Noto Sans KR",-apple-system,BlinkMacSystemFont,system-ui,sans-serif;
  -webkit-font-smoothing:antialiased;overflow:hidden}
button{font-family:inherit;color:inherit;background:none;border:0;cursor:pointer}
a{color:inherit}
::-webkit-scrollbar{width:8px;height:8px}::-webkit-scrollbar-thumb{background:#25374e;border-radius:8px}
.app{display:flex;flex-direction:column;height:100%}
.top{display:flex;align-items:center;gap:14px;padding:11px 18px;flex:0 0 auto;
  background:linear-gradient(180deg,#0b1421,#080f18);border-bottom:1px solid var(--line);z-index:1100}
.brand{display:grid;place-items:center;width:36px;height:36px;border-radius:11px;font-weight:900;font-size:13px;
  background:linear-gradient(140deg,var(--accent),#ffffff22);color:var(--ink);text-decoration:none;flex:0 0 auto}
.ttl{flex:1;min-width:0}
.ttl h1{margin:0;font-size:19px;font-weight:800;letter-spacing:-.3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ttl h1 em{font-style:normal;color:var(--accent)}
.ttl p{margin:2px 0 0;font-size:11.5px;color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chip{display:inline-block;padding:3px 9px;border-radius:99px;font-size:10.5px;font-weight:800;letter-spacing:.04em;
  background:color-mix(in srgb,var(--accent) 18%,transparent);color:var(--accent);border:1px solid color-mix(in srgb,var(--accent) 38%,transparent);vertical-align:2px}
.acts{display:flex;gap:7px;flex:0 0 auto}
.btn{display:inline-flex;align-items:center;gap:6px;padding:9px 13px;border-radius:11px;font-size:12.5px;font-weight:700;
  border:1px solid var(--line);background:#101c2b;transition:.15s}
.btn:hover{background:#16253a;border-color:#2c425e}
.btn.on{background:color-mix(in srgb,var(--accent) 20%,#101c2b);border-color:var(--accent);color:#fff}
.btn.acc{background:var(--accent);color:var(--ink);border:0}
main{display:flex;flex:1;min-height:0}
aside{width:378px;flex:0 0 378px;display:flex;flex-direction:column;min-height:0;background:var(--panel);border-right:1px solid var(--line)}
.lead{padding:14px 16px 10px;border-bottom:1px solid var(--line)}
.lead .intro{margin:0 0 10px;font-size:12.8px;line-height:1.65;color:#c7d6e8}
.lead .meta{display:flex;gap:12px;font-size:11px;color:var(--dim)}
.lead .meta b{color:var(--accent);font-size:12.5px}
.ck{display:flex;align-items:center;justify-content:space-between;padding:10px 16px 6px}
.ck b{font-size:11px;letter-spacing:.1em;color:var(--accent);text-transform:uppercase}
.ck span{font-size:11px;color:var(--dim)}
.courses{display:flex;flex-wrap:wrap;gap:6px;padding:0 16px 10px}
.cbtn{display:inline-flex;align-items:center;gap:6px;padding:8px 11px;border-radius:10px;font-size:12.3px;font-weight:700;
  border:1px solid var(--line);background:#0a1320;color:#b7c8dd;transition:.14s}
.cbtn:hover{border-color:#35506f}
.cbtn.on{background:color-mix(in srgb,var(--accent) 16%,#0a1320);border-color:var(--accent);color:#fff}
.cbtn .kx{font-size:10px;color:var(--dim)}
.cbtn.on .kx{color:color-mix(in srgb,var(--accent) 75%,#fff)}
.stops{flex:1;overflow-y:auto;padding:0 12px 10px}
.stop{display:flex;gap:11px;width:100%;text-align:left;padding:10px;border-radius:12px;border:1px solid transparent;margin-bottom:4px;transition:.14s}
.stop:hover{background:#101c2b}
.stop.on{background:#122033;border-color:#33506f}
.stop .num{flex:0 0 26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:12.5px;font-weight:900;
  background:var(--accent);color:var(--ink);margin-top:1px}
.stop .txt{min-width:0}
.stop .nm{font-size:13.5px;font-weight:800;letter-spacing:-.2px}
.stop .k{font-size:11.5px;color:var(--accent);margin-top:1px}
.stop .d{font-size:11.5px;color:#9fb2c9;line-height:1.5;margin-top:3px}
.aff{flex:0 0 auto;padding:10px 12px 11px;border-top:1px solid var(--line);background:#0a1220}
.aff .two{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.aff a{display:flex;align-items:center;justify-content:center;gap:5px;padding:11px 8px;border-radius:11px;font-size:12.2px;font-weight:800;
  text-decoration:none;border:1px solid transparent;text-align:center;line-height:1.25}
.aff a.trip{background:linear-gradient(135deg,#2f6df6,#1b4fd1);color:#fff}
.aff a.tour{background:linear-gradient(135deg,#ff7a3d,#ef4f2b);color:#fff}
.aff a:hover{filter:brightness(1.07)}
.aff .disc{margin:7px 0 0;font-size:10px;color:#7d90a8;line-height:1.45;text-align:center}
.aff .go{display:flex;justify-content:space-between;margin-top:8px;font-size:11px;color:var(--dim)}
.aff .go a{background:none;padding:0;border:0;color:var(--dim);font-weight:600;text-decoration:underline;text-underline-offset:2px;justify-content:flex-start;font-size:11px}
.mapwrap{flex:1;position:relative;min-width:0}
#map{position:absolute;inset:0;background:#0a1119}
.leaflet-container{font-family:inherit;background:#0a1119}
.leaflet-control-attribution{background:#000000aa!important;color:#93a7c1!important;font-size:9.5px!important}
.leaflet-control-attribution a{color:#b9cbe0!important}
.leaflet-bar a{background:#0e1a29!important;color:#dbe7f6!important;border-color:#20304a!important}
.legend{position:absolute;left:12px;bottom:22px;z-index:600;background:#0b1524dd;border:1px solid #22344d;border-radius:10px;
  padding:7px 10px;font-size:10.5px;color:#9fb4cd;backdrop-filter:blur(6px);max-width:min(62%,360px)}
.legend b{color:var(--accent);font-size:11px}
.pin{background:none;border:0}
.pin i{display:grid;place-items:center;width:27px;height:27px;border-radius:50%;font-style:normal;font-size:12.5px;font-weight:900;
  background:var(--accent);color:var(--ink);border:2px solid #ffffffcc;box-shadow:0 4px 12px #000a;transition:transform .15s}
.pin.on i{transform:scale(1.24);box-shadow:0 0 0 6px color-mix(in srgb,var(--accent) 30%,transparent),0 6px 16px #000b}
.pin.done i{opacity:.9}
/* ── 촬영 모드 ── */
.shootbar{position:fixed;left:0;right:0;bottom:0;z-index:1200;display:none;padding:0 0 22px;
  pointer-events:none;background:linear-gradient(0deg,#000b 0%,#0000 100%)}
body.shoot .shootbar{display:block}
body.shoot .top,body.shoot aside,body.shoot .legend{display:none}
body.shoot .mapwrap{position:fixed;inset:0}
body.shoot .leaflet-control-zoom,body.shoot .leaflet-control-attribution{display:none}
body.shoot .watermark{display:flex}
.l3{pointer-events:auto;margin:0 auto;max-width:760px;padding:0 20px;text-align:center}
.l3 .city{font-size:13px;font-weight:800;letter-spacing:.16em;color:var(--accent);text-transform:uppercase;
  text-shadow:0 2px 10px #000}
.l3 .big{font-size:clamp(26px,5.4vw,44px);font-weight:900;letter-spacing:-1px;line-height:1.12;margin:6px 0 4px;
  text-shadow:0 3px 18px #000,0 0 2px #000}
.l3 .sub{font-size:clamp(12px,2.2vw,15px);color:#dbe7f6;text-shadow:0 2px 10px #000}
.l3 .bar{display:flex;gap:6px;justify-content:center;margin-top:12px;pointer-events:auto}
.l3 .bar button{pointer-events:auto;padding:7px 12px;border-radius:999px;font-size:11.5px;font-weight:700;
  background:#0b1524cc;border:1px solid #ffffff2e;color:#e9f1fb;backdrop-filter:blur(6px)}
.l3 .bar button:hover{background:#16253acc}
.watermark{position:fixed;top:16px;left:18px;z-index:1200;display:none;align-items:center;gap:7px;
  font-size:11.5px;font-weight:800;letter-spacing:.06em;color:#ffffffd9;text-shadow:0 2px 8px #000}
.watermark .dot{width:22px;height:22px;border-radius:7px;background:var(--accent);color:var(--ink);display:grid;place-items:center;font-size:11px}
.guide{position:fixed;inset:0;z-index:1100;display:none;pointer-events:none}
.guide::before,.guide::after{content:"";position:absolute;top:0;bottom:0;width:1px;background:#ffffff26}
.guide::before{left:calc(50% - 28.125vh)}.guide::after{left:calc(50% + 28.125vh)}
body.guideOn .guide{display:block}
.toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:1300;background:#0b1524ee;border:1px solid #2a3f5c;
  color:#e9f1fb;font-size:12px;padding:9px 14px;border-radius:10px;opacity:0;transition:.25s;pointer-events:none}
.toast.show{opacity:1}
@media (max-width:880px){
  .top{padding:9px 12px;gap:9px}
  .ttl h1{font-size:16px}.ttl p{font-size:10.5px}
  .btn{padding:8px 10px;font-size:11.5px}
  main{display:block;position:relative}
  aside{position:fixed;left:0;right:0;bottom:0;width:auto;height:46vh;border-right:0;border-top:1px solid var(--line);
    border-radius:18px 18px 0 0;z-index:900;box-shadow:0 -12px 32px #0008;padding-bottom:env(safe-area-inset-bottom)}
  aside.collapsed{height:auto}
  aside.collapsed .stops,aside.collapsed .ck,aside.collapsed .courses,aside.collapsed .aff .disc,aside.collapsed .aff .go{display:none}
  .lead{padding:10px 14px 8px}
  .lead .intro{font-size:12px;margin-bottom:6px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  .aff{padding:8px 12px 10px}
  .mapwrap{position:absolute;inset:0;bottom:46vh}
  .legend{left:10px;bottom:calc(46vh + 12px);font-size:10px}
  body.collapsedMap .mapwrap{bottom:96px}
  .grab{display:block}
}
@media (min-width:881px){.grab{display:none}}
.grab{width:100%;padding:6px 0 2px;text-align:center}
.grab span{display:inline-block;width:42px;height:4px;border-radius:4px;background:#2b405c}
body.shoot aside{display:none!important}
</style>
</head>
<body>
<div class="app">
  <header class="top">
    <a class="brand" href="../../" aria-label="몽땅 컴퍼니 홈">몽땅</a>
    <div class="ttl">
      <h1>__NAME__ <span class="chip">__REGION__</span></h1>
      <p>__SUB__ · 코스 __NCOURSE__개 · 지점 __NSPOT__곳</p>
    </div>
    <div class="acts">
      <button class="btn" id="btnBase" type="button" aria-pressed="true">🛰 위성</button>
      <button class="btn acc" id="btnShoot" type="button">🎬 촬영 모드</button>
    </div>
  </header>
  <main>
    <aside id="aside">
      <button class="grab" id="grab" type="button" aria-label="목록 접기·펼치기"><span></span></button>
      <div class="lead">
        <p class="intro">__INTRO__</p>
        <div class="meta"><span><b>__NCOURSE__</b>개 코스</span><span><b>__NSPOT__</b>곳 지점</span><span>사진 출처 · Esri 위성</span></div>
      </div>
      <div class="ck"><b>추천 코스</b><span>누르면 지도에 순서대로 그립니다</span></div>
      <div class="courses" id="courses"></div>
      <div class="stops" id="stops"></div>
      <div class="aff">
        <div class="two">
          <a class="trip" href="__AFF_TRIP__" target="_blank" rel="noopener sponsored">🏨 트립닷컴<br>최저가·예약</a>
          <a class="tour" href="__AFF_TOUR__" target="_blank" rel="noopener sponsored">🎫 마이리얼트립<br>투어·티켓</a>
        </div>
        <p class="disc">제휴 링크를 통해 예약이 이루어지면 일정액의 수수료를 받습니다. 가격은 예약 시점에 확인하세요.</p>
        <div class="go"><a href="__SITE__/travel-map/">← 전국 30도시 지도</a><a id="affShorts" href="../shorts/?city=__SLUG__">이 코스로 쇼츠 대본 →</a></div>
      </div>
    </aside>
    <div class="mapwrap">
      <div id="map"></div>
      <div class="legend" id="legend"></div>
    </div>
  </main>
</div>
<div class="watermark"><span class="dot">M</span> 몽땅 컴퍼니 · <span id="wmCity">__NAME__</span></div>
<div class="shootbar">
  <div class="l3">
    <div class="city" id="l3City">__NAME__ · __REGION__</div>
    <div class="big" id="l3Title">코스를 고르세요</div>
    <div class="sub" id="l3Sub">__SUB__</div>
    <div class="bar">
      <button id="btnPlay" type="button">▶ 코스 재생</button>
      <button id="btnPrev" type="button">◀ 이전</button>
      <button id="btnNext" type="button">다음 ▶</button>
      <button id="btnGuide" type="button">9:16 가이드</button>
      <button id="btnExit" type="button">✕ 나가기</button>
    </div>
  </div>
</div>
<div class="guide"></div>
<div class="toast" id="toast"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
const CITY = __CITY_JSON__;
const AFF = {trip:"__AFF_TRIP__", tour:"__AFF_TOUR__"};
let map, active = 0, activeStop = -1, layers = [], playing = false, timer = null, base = "sat";
const $ = (s) => document.querySelector(s);

function toast(msg){ const t=$("#toast"); t.textContent=msg; t.classList.add("show"); clearTimeout(t._t); t._t=setTimeout(()=>t.classList.remove("show"),1900); }

/* ── 지도 ── */
const start = CITY.courses[0].seq[0];
map = L.map("map", {center:[start.lat, start.lng], zoom:12, zoomControl:true, scrollWheelZoom:true, worldCopyJump:false});
const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {maxZoom:19, maxNativeZoom:19, attribution:"위성사진 © Esri, Maxar, Earthstar Geographics"});
const lab = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
  {maxZoom:13, maxNativeZoom:13, opacity:.95, attribution:"지명 © Esri"});
const road = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
  {maxZoom:13, maxNativeZoom:13, opacity:.9, attribution:"도로 © Esri"});
const labels = L.layerGroup([lab, road]);
sat.addTo(map); labels.addTo(map);
/* 타일 한 장이 실패하면 잠깐 뒤 한 번만 다시 받는다(검은 사각형 방지) */
[sat, lab, road].forEach(l => l.on("tileerror", (e) => {
  const t = e.tile; if (!t || t.dataset.retry) return;
  t.dataset.retry = "1";
  setTimeout(() => { t.src = t.src.split("?")[0] + "?r=" + Date.now(); }, 900);
}));
const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",
  {maxZoom:19, attribution:"© OpenStreetMap contributors"});

function setBase(mode){
  base = mode;
  const on = mode === "sat";
  map.removeLayer(on ? osm : sat);
  if (on) { sat.addTo(map); labels.addTo(map);
/* 타일 한 장이 실패하면 잠깐 뒤 한 번만 다시 받는다(검은 사각형 방지) */
[sat, lab, road].forEach(l => l.on("tileerror", (e) => {
  const t = e.tile; if (!t || t.dataset.retry) return;
  t.dataset.retry = "1";
  setTimeout(() => { t.src = t.src.split("?")[0] + "?r=" + Date.now(); }, 900);
})); } else { map.removeLayer(labels); osm.addTo(map); }
  $("#btnBase").textContent = on ? "🛰 위성" : "🗺 지도";
  $("#btnBase").setAttribute("aria-pressed", String(on));
  $("#legend").style.color = on ? "#9fb4cd" : "#33475f";
}
$("#btnBase").onclick = () => setBase(base === "sat" ? "street" : "sat");

/* ── 마커 ── */
/* 두 지점 사이를 살짝 휘는 곡선으로 잇는다(직선이 겹쳐 보이지 않게) */
function arc(a, b){
  const [la1, ln1] = a, [la2, ln2] = b;
  const dx = ln2 - ln1, dy = la2 - la1;
  const mx = (ln1 + ln2) / 2, my = (la1 + la2) / 2;
  const bend = 0.14;
  const cx = mx - dy * bend, cy = my + dx * bend;
  const out = [];
  for (let i = 0; i <= 18; i++){
    const t = i / 18, u = 1 - t;
    out.push([u*u*la1 + 2*u*t*cy + t*t*la2, u*u*ln1 + 2*u*t*cx + t*t*ln2]);
  }
  return out;
}

function numIcon(n, extra){
  return L.divIcon({className:"pin "+(extra||""), html:`<i>${n}</i>`, iconSize:[27,27], iconAnchor:[13,13]});
}

function clearLayers(){
  layers.forEach(l => map.removeLayer(l));
  layers = [];
  playing = false; if (timer) { clearInterval(timer); timer = null; }
  $("#btnPlay").textContent = "▶ 코스 재생";
}

function drawCourse(i, opts={}){
  clearLayers();
  active = i; activeStop = -1;
  const c = CITY.courses[i];
  document.querySelectorAll(".cbtn").forEach((b, k) => { b.classList.toggle("on", k === i); b.setAttribute("aria-pressed", String(k===i)); });
  const pts = c.seq.map(s => [s.lat, s.lng]);
  const curve = [];
  for (let k = 0; k < pts.length - 1; k++) curve.push(...arc(pts[k], pts[k+1]));
  L.polyline(curve, {color:"#000000", weight:12, opacity:.3, lineCap:"round", lineJoin:"round", interactive:false}).addTo(map);
  L.polyline(curve, {color:CITY.color, weight:5.5, opacity:.95, lineCap:"round", lineJoin:"round", interactive:false}).addTo(map);
  L.polyline(curve, {color:"#ffffff", weight:1.8, opacity:.7, dashArray:"2 9", lineCap:"round", interactive:false}).addTo(map);
  c.seq.forEach((s, k) => {
    const m = L.marker([s.lat, s.lng], {icon:numIcon(k+1), riseOnHover:true, title:`${k+1}. ${s.n}`, zIndexOffset: k}).addTo(map);
    m.on("click", () => focusStop(k));
    layers.push(m);
  });
  map.flyToBounds(L.latLngBounds(pts).pad(.24), {duration:.85, maxZoom:15});
  renderStops();
  const sh = $("#affShorts");
  if (sh) sh.href = "../shorts/?city=" + CITY.slug + "&course=" + i;
  $("#l3Title").textContent = c.t;
  $("#l3Sub").textContent = c.d;
  if (!opts.silent) toast(`코스 ${i+1} · ${c.t} — ${c.seq.length}곳`);
}

function focusStop(k){
  activeStop = k;
  const c = CITY.courses[active], s = c.seq[k];
  map.flyTo([s.lat, s.lng], Math.max(map.getZoom(), 16), {duration:.8});
  renderStops();
  document.querySelectorAll(".pin").forEach((el, idx) => el.classList.toggle("on", idx === k));
  const sp = CITY.spots.find(x => x.n === s.n) || s;
  $("#l3Title").textContent = `${k+1}. ${s.n}`;
  $("#l3Sub").textContent = (sp.k ? sp.k + " · " : "") + c.t;
}

/* ── 목록 ── */
function renderStops(){
  const c = CITY.courses[active];
  $("#stops").innerHTML = c.seq.map((s, k) => {
    const sp = CITY.spots.find(x => x.n === s.n) || s;
    return `<button class="stop${k===activeStop?" on":""}" type="button" data-k="${k}">
      <span class="num">${k+1}</span>
      <span class="txt"><span class="nm">${s.n}</span>
      <span class="k">${sp.k || ""}</span>
      <span class="d">${sp.d || ""}</span></span></button>`;
  }).join("");
  $("#stops").querySelectorAll(".stop").forEach(b => b.onclick = () => focusStop(+b.dataset.k));
  $("#legend").innerHTML = `<b>${c.t}</b> · ${c.k} — 1번부터 순서대로`;
}

/* ── 코스 버튼 ── */
$("#courses").innerHTML = CITY.courses.map((c, i) =>
  `<button class="cbtn" type="button" data-i="${i}" aria-pressed="false">${i+1}. ${c.t} <span class="kx">${c.k}</span></button>`).join("");
$("#courses").querySelectorAll(".cbtn").forEach(b => b.onclick = () => drawCourse(+b.dataset.i));

/* ── 재생(녹화용) ── */
function play(){
  if (playing) { playing = false; clearInterval(timer); timer = null; $("#btnPlay").textContent = "▶ 코스 재생"; return; }
  playing = true; $("#btnPlay").textContent = "⏸ 멈춤";
  let k = activeStop < 0 ? 0 : activeStop;
  focusStop(k);
  timer = setInterval(() => {
    k = (k + 1) % CITY.courses[active].seq.length;
    focusStop(k);
  }, 4200);
}
$("#btnPlay").onclick = play;
$("#btnNext").onclick = () => focusStop((activeStop + 1 + CITY.courses[active].seq.length) % CITY.courses[active].seq.length);
$("#btnPrev").onclick = () => focusStop((activeStop - 1 + CITY.courses[active].seq.length) % CITY.courses[active].seq.length);

/* ── 촬영 모드 ── */
function enterShoot(){
  document.body.classList.add("shoot");
  if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(()=>{});
  setTimeout(() => map.invalidateSize(), 260);
  map.flyToBounds(L.latLngBounds(CITY.courses[active].seq.map(s=>[s.lat,s.lng])).pad(.18), {duration:.8, maxZoom:14.6});
  toast("촬영 모드 — 화면 녹화를 시작하세요");
}
function exitShoot(){
  document.body.classList.remove("shoot"); document.body.classList.remove("guideOn");
  if (document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  setTimeout(() => map.invalidateSize(), 260);
}
$("#btnShoot").onclick = enterShoot;
$("#btnExit").onclick = exitShoot;
$("#btnGuide").onclick = () => { document.body.classList.toggle("guideOn"); $("#btnGuide").textContent = document.body.classList.contains("guideOn") ? "가이드 끄기" : "9:16 가이드"; };
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") exitShoot();
  if (document.body.classList.contains("shoot")) {
    if (e.key === " ") { e.preventDefault(); play(); }
    if (e.key === "ArrowRight") $("#btnNext").click();
    if (e.key === "ArrowLeft") $("#btnPrev").click();
  }
});

/* ── 모바일 시트 ── */
$("#grab").onclick = () => { $("#aside").classList.toggle("collapsed"); document.body.classList.toggle("collapsedMap"); setTimeout(()=>map.invalidateSize(),240); };

/* ── 시작 ── */
map.whenReady(() => setTimeout(() => map.invalidateSize(), 120));
const qs = new URLSearchParams(location.search);
const startCourse = Math.max(0, Math.min(CITY.courses.length - 1, (+qs.get("course") || 0)));
setBase("sat");
drawCourse(startCourse, {silent:true});
if (location.hash === "#shoot") setTimeout(enterShoot, 800);
</script>
</body>
</html>
"""


def render_city(c):
    body = PAGE
    reps = {
        "__NAME__": html.escape(c["name"]),
        "__REGION__": html.escape(REGIONS[c["region"]]["short"]),
        "__SUB__": html.escape(c["sub"]),
        "__INTRO__": html.escape(c["intro"]),
        "__SLUG__": c["slug"],
        "__COLOR__": c["color"],
        "__INK__": c["ink"],
        "__BG__": "#070d16",
        "__NCOURSE__": str(len(c["courses"])),
        "__NSPOT__": str(len(c["spots"])),
        "__AFF_TRIP__": AFF_TRIP,
        "__AFF_TOUR__": AFF_TOUR,
        "__SITE__": SITE,
        "__CITY_JSON__": json.dumps(c, ensure_ascii=False, separators=(",", ":")),
    }
    for k, v in reps.items():
        body = body.replace(k, v)
    return body


INDEX = r"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />
<title>전국 30도시 위성지도 · 권역별 추천 코스 | 몽땅 컴퍼니</title>
<meta name="description" content="서울·수도권, 강원, 충청, 전라, 경상, 제주 30곳을 실제 위성사진 위에 코스로 그렸습니다. 도시를 고르면 3~5개 코스가 번호 순서로 그려집니다." />
<meta name="theme-color" content="#070d16" />
<link rel="canonical" href="__SITE__/travel-map/cities/" />
<style>
:root{--bg:#070d16;--panel:#0c1420;--line:#1d2b3e;--txt:#e9f1fb;--dim:#93a7c1}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--txt);font-family:"Pretendard Variable",Pretendard,"Noto Sans KR",-apple-system,system-ui,sans-serif}
a{color:inherit;text-decoration:none}
.wrap{max-width:1080px;margin:0 auto;padding:26px 18px 60px}
.top{display:flex;align-items:center;gap:12px;margin-bottom:10px}
.logo{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;font-weight:900;font-size:13px;background:linear-gradient(140deg,#f0c98a,#d99b45);color:#231607}
h1{margin:0;font-size:22px;letter-spacing:-.4px}
p.sub{margin:4px 0 22px;color:var(--dim);font-size:13px;line-height:1.6}
.reg{margin:26px 0 10px;display:flex;align-items:center;gap:9px}
.reg b{font-size:15px}
.reg .dot{width:10px;height:10px;border-radius:50%}
.reg span{font-size:11.5px;color:var(--dim)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
.card{position:relative;display:block;padding:14px 15px 13px;border-radius:15px;background:var(--panel);border:1px solid var(--line);overflow:hidden;transition:.15s}
.card:hover{border-color:#3a5a7d;transform:translateY(-2px)}
.card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c)}
.card .nm{font-size:16px;font-weight:800;letter-spacing:-.3px}
.card .sb{font-size:11.5px;color:var(--dim);margin-top:3px}
.card .mt{display:flex;gap:10px;margin-top:9px;font-size:10.5px;color:var(--c)}
.card .mt b{font-weight:800}
.foot{margin-top:34px;padding-top:16px;border-top:1px solid var(--line);display:flex;flex-wrap:wrap;gap:14px;font-size:12px;color:var(--dim)}
.foot a{text-decoration:underline;text-underline-offset:2px}
.btn{display:inline-flex;align-items:center;gap:7px;padding:10px 14px;border-radius:11px;font-size:12.5px;font-weight:700;background:#101c2b;border:1px solid var(--line)}
</style>
</head>
<body>
<div class="wrap">
  <div class="top"><span class="logo">몽땅</span><h1>전국 30도시 위성지도</h1></div>
  <p class="sub">권역마다 색을 달리해 30개 도시를 만들었습니다. 도시를 누르면 실제 위성사진 위에 추천 코스 3~5개가 번호 순서대로 그려지고, 촬영 모드로 바로 녹화할 수 있습니다.</p>
  <div class="foot" style="margin:0 0 8px;border:0;padding:0">
    <a class="btn" href="../">← 호텔·사우나·먹방 지도</a>
    <a class="btn" href="../shorts/">🎬 여행 사연·코스 쇼츠 생성기</a>
  </div>
__GROUPS__
  <div class="foot"><a href="__SITE__/">몽땅 컴퍼니</a><a href="__SITE__/travel-map/">전국 지도</a><a href="https://litt.ly/habasa" target="_blank" rel="noopener">문의</a><span>사진 출처 · Esri World Imagery</span></div>
</div>
</body>
</html>
"""


def render_index(cities):
    order = ["seoul", "gangwon", "chung", "jeolla", "gsng", "jeju"]
    groups = []
    for rid in order:
        r = REGIONS[rid]
        items = [c for c in cities if c["region"] == rid]
        if not items:
            continue
        cards = []
        for c in items:
            cards.append(f'''<a class="card" style="--c:{r['color']}" href="./{c['slug']}.html">
      <div class="nm">{html.escape(c['name'])}</div>
      <div class="sb">{html.escape(c['sub'])}</div>
      <div class="mt"><span><b>{len(c['courses'])}</b>개 코스</span><span><b>{len(c['spots'])}</b>곳 지점</span><span>위성지도 →</span></div>
    </a>''')
        groups.append(f'''  <div class="reg"><span class="dot" style="background:{r['color']}"></span><b style="color:{r['color']}">{r['name']}</b><span>{len(items)}개 도시</span></div>
  <div class="grid">
    {''.join(cards)}
  </div>''')
    out = INDEX.replace("__SITE__", SITE).replace("__GROUPS__", "\n".join(groups))
    return out


def main():
    only_render = "--render" in sys.argv
    cache = json.load(open(CACHE_PATH, encoding="utf-8")) if only_render else resolve_coords()
    cities, problems = build_data(cache)
    if problems:
        print("문제:")
        for p in problems:
            print("  -", p)
    os.makedirs(OUT_DIR, exist_ok=True)
    for c in cities:
        open(os.path.join(OUT_DIR, c["slug"] + ".html"), "w", encoding="utf-8").write(render_city(c))
    open(os.path.join(OUT_DIR, "index.html"), "w", encoding="utf-8").write(render_index(cities))
    shorts_dir = os.path.join(HERE, "shorts")
    os.makedirs(shorts_dir, exist_ok=True)
    js = "/* 30도시 위성지도 데이터 — build_cities.py 가 자동 생성. 손으로 고치지 마세요. */\nwindow.TRAVEL_CITIES=" + \
         json.dumps(cities, ensure_ascii=False, separators=(",", ":")) + ";\n"
    open(os.path.join(shorts_dir, "city-data.js"), "w", encoding="utf-8").write(js)
    total_courses = sum(len(c["courses"]) for c in cities)
    total_stops = sum(len(c["spots"]) for c in cities)
    print(f"완료: {len(cities)}도시 · 코스 {total_courses}개 · 지점 {total_stops}곳 → {OUT_DIR}")


if __name__ == "__main__":
    main()
