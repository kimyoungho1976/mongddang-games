/* ============================================================
   HOLO TRAVEL ATLAS — 위성비경 홀로그램 여행상품 지도 (시연 시제품)
   Leaflet + Esri World Imagery · 외부 라이브러리 없음
   ============================================================ */
(function () {
  'use strict';

  var ATLAS_BASE = 'https://kimyoungho1976.github.io/mongddang-games/atlas/?city=';

  /* ---------- 희귀 지형 5곳 (실제 좌표: 지도 geocode / Kakao Map 확인값) ---------- */
  var SPOTS = [
    {
      id: 'taepyeong', short: '증도 태평염전', name: '증도 태평염전',
      kicker: '위성비경 01 · 소금밭 격자',
      region: '전라남도 신안군 증도면',
      lat: 34.998356, lng: 126.170158, zoom: 13, city: '36480',
      img: 'assets/rare/rare_01.jpg', shot: 'RARE 01 · SALT PAN GRID',
      tags: ['염전 격자', '천일염', '항공뷰'],
      story: '바다를 수백 칸의 직사각형 소금밭으로 나눈 모눈 지형. 얕은 판에 바닷물을 가두어 햇볕과 바람으로 마르게 하는 천일염 염전이라, 하늘에서 보면 흰 소금 더미가 점점이 박힌 격자판이 펼쳐진다.',
      guide: 'assets/holo/guide_male.png',
      line: '어서 오이소! 신안 증도 태평염전이여. 하늘에서 보면 소금밭이 모눈종이처럼 반짝이지라.',
      dish: { img: 'assets/food/nakji.jpg', name: '신안 낙지볶음', note: '지역 대표 음식 · 샘플 이미지' },
      slots: [
        { type: '숙소', title: '제휴 숙소 자리', desc: '염전 일몰 1박 · 조식' },
        { type: '식당', title: '제휴 식당 자리', desc: '낙지·홍어 남도 한상' },
        { type: '체험', title: '제휴 체험 자리', desc: '천일염·갯벌 체험 90분' }
      ]
    },
    {
      id: 'suncheon', short: '순천만 습지', name: '순천만 습지',
      kicker: '위성비경 02 · S자 갯벌 곡선',
      region: '전라남도 순천시 순천만길',
      lat: 34.885679, lng: 127.50943, zoom: 12, city: '36030',
      img: 'assets/rare/rare_02.jpg', shot: 'RARE 02 · TIDAL S-CURVE',
      tags: ['S자 물길', '갯벌', '갈대밭'],
      story: '썰물 때 드러난 넓은 갯벌을 은빛 물길이 S자로 굽이쳐 흐른다. 갈대밭과 갯벌이 맞닿은 자리마다 작은 물줄기가 뻗어 나와, 카메라를 하늘로 올려야만 온전히 보이는 곡선 지형이다.',
      guide: 'assets/holo/guide_female.png',
      line: '여기가 순천만이여. 썰물이 빠지면 은빛 물길이 S자로 굽이치니, 이 동네 제일 큰 자랑이지요.',
      dish: { img: 'assets/food/galchijorim.jpg', name: '순천 갈치조림', note: '지역 대표 음식 · 샘플 이미지' },
      slots: [
        { type: '숙소', title: '제휴 숙소 자리', desc: '순천만 일몰 전망 민박' },
        { type: '식당', title: '제휴 식당 자리', desc: '갈치조림·낙지 한상' },
        { type: '체험', title: '제휴 체험 자리', desc: '갯벌 생태 해설 투어' }
      ]
    },
    {
      id: 'namhae', short: '가천 다랭이', name: '남해 가천 다랭이마을',
      kicker: '위성비경 03 · 계단식 다랑이논',
      region: '경상남도 남해군 남면 홍현리',
      lat: 34.726809, lng: 127.896597, zoom: 14, city: '38350',
      img: 'assets/rare/rare_04.jpg', shot: 'RARE 03 · TERRACE STEPS',
      tags: ['다랑이논', '계단 지형', '바다 전망'],
      story: '바다를 향해 돌을 쌓아 만든 좁은 논들이 초록 계단처럼 이어진다. 산비탈을 감아 도는 논두렁이 물결무늬를 이루고, 그 끝에서 남해 바다가 한 번에 내려다보인다.',
      guide: 'assets/holo/guide_male.png',
      line: '바다까지 이어진 초록 계단, 가천 다랭이마을이여. 논두렁 따라 걸으면 바다가 절로 따라옵니다.',
      dish: { img: 'assets/food/jeonbok.jpg', name: '남해 해산물 구이', note: '지역 대표 음식 · 샘플 이미지' },
      slots: [
        { type: '숙소', title: '제휴 숙소 자리', desc: '다랭이마을 바다뷰 1박' },
        { type: '식당', title: '제휴 식당 자리', desc: '남해 멸치·해산물 한상' },
        { type: '체험', title: '제휴 체험 자리', desc: '논두렁 트레킹 가이드' }
      ]
    },
    {
      id: 'jeju', short: '제주 용머리해안', name: '제주 용머리해안',
      kicker: '위성비경 04 · 화산재 절벽',
      region: '제주특별자치도 서귀포시 안덕면 사계리',
      lat: 33.231616, lng: 126.314832, zoom: 14, city: '39020',
      img: 'assets/rare/rare_03.jpg', shot: 'RARE 04 · VOLCANIC CLIFF',
      tags: ['수직 절벽', '화산재 층', '해안 산책로'],
      story: '화산재가 수천 겹으로 쌓인 벼랑이 바다로 길게 뻗어 나간다. 층마다 색이 다른 절벽 밑으로 파도가 부서지며, 썰물 때만 발길이 닿는 해안 산책로가 열린다.',
      guide: 'assets/holo/guide_female.png',
      line: '제주 용머리해안이우다. 화산재가 층층이 쌓인 절벽 사이로 바다가 들어오니, 걸어 들어가 보십서.',
      dish: { img: 'assets/food/samgyeopsal.jpg', name: '제주 흑돼지 구이', note: '지역 대표 음식 · 샘플 이미지' },
      slots: [
        { type: '숙소', title: '제휴 숙소 자리', desc: '사계해변 앞 1박' },
        { type: '식당', title: '제휴 식당 자리', desc: '흑돼지·고기국수 한상' },
        { type: '체험', title: '제휴 체험 자리', desc: '용머리 해안 가이드 투어' }
      ]
    },
    {
      id: 'yeongwol', short: '영월 한반도지형', name: '영월 한반도지형',
      kicker: '위성비경 05 · 한반도 모양 강굽이',
      region: '강원특별자치도 영월군 한반도면',
      lat: 37.22045, lng: 128.35385, zoom: 13, city: '32330',
      img: 'assets/rare/rare_05.jpg', shot: 'RARE 05 · PENINSULA BEND',
      tags: ['강굽이', '한반도 지형', '산책로'],
      story: '강물이 산등성이를 한 바퀴 감아 돌면서 한반도 지도와 닮은 모양을 만든다. 하늘에서 내려다보면 지도의 한 장이 그대로 물 위에 떠 있는 듯한 강굽이다.',
      guide: 'assets/holo/guide_male.png',
      line: '여기가 영월 한반도지형이요. 강이 산을 한 바퀴 감아서 한반도 모양이 됐다니, 신기하지 않소?',
      dish: { img: 'assets/food/kalguksu.jpg', name: '영월 감자칼국수', note: '지역 대표 음식 · 샘플 이미지' },
      slots: [
        { type: '숙소', title: '제휴 숙소 자리', desc: '동강 뷰 1박' },
        { type: '식당', title: '제휴 식당 자리', desc: '닭갈비·막국수 한상' },
        { type: '체험', title: '제휴 체험 자리', desc: '한반도지형 해설 산책' }
      ]
    }
  ];

  var COURSES = {
    namdo: {
      title: '남도 위성비경 1박 2일',
      sub: '신안 증도 태평염전 → 순천만 습지 → 남해 가천 다랭이마을',
      price: '1인 189,000원~',
      note: '데모 시연용 예시 상품 · 제휴 숙소 1박·식당 2식·체험 1회 포함',
      stops: ['taepyeong', 'suncheon', 'namhae']
    },
    all5: {
      title: '전국 위성비경 5선 프리미엄 4박 5일',
      sub: '증도 → 순천만 → 가천 다랭이 → 용머리해안 → 영월 한반도지형',
      price: '1인 890,000원~',
      note: '데모 시연용 예시 상품 · 5개 비경 · 제휴 숙소·식당·체험 연계',
      stops: ['taepyeong', 'suncheon', 'namhae', 'jeju', 'yeongwol']
    }
  };

  function spotById(id) {
    for (var i = 0; i < SPOTS.length; i++) if (SPOTS[i].id === id) return SPOTS[i];
    return null;
  }

  /* ---------- 상태 ---------- */
  var state = {
    course: 'namdo',
    spot: null,
    markers: {},
    layer: null,
    tourTimer: null,
    tourIdx: 0
  };

  /* ---------- DOM ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var map, satLayer, lblLayer;

  /* ---------- 지도 초기화 ---------- */
  function initMap() {
    map = L.map('map', {
      zoomControl: false, attributionControl: false,
      minZoom: 6, maxZoom: 18, preferCanvas: true, zoomAnimation: true
    }).setView([35.2, 127.6], 7);

    var SAT = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    var LBL = 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';
    satLayer = L.tileLayer(SAT, { maxZoom: 18, maxNativeZoom: 18 });
    lblLayer = L.tileLayer(LBL, { maxZoom: 18, maxNativeZoom: 18, opacity: 0.85 });
    satLayer.addTo(map);
    lblLayer.addTo(map);

    window.addEventListener('resize', function () { map.invalidateSize(); });
  }

  /* ---------- 핀 ---------- */
  function pinIcon(spot, idx, active) {
    return L.divIcon({
      className: 'holo-pin' + (active ? ' active' : ''),
      html: '<div class="pin-pulse"></div><div class="pin-pulse p2"></div>' +
            '<div class="pin-core">' + (idx + 1) + '</div>' +
            '<div class="pin-name">' + spot.short + '</div>',
      iconSize: [0, 0], iconAnchor: [0, 0]
    });
  }

  function buildCourseLayer() {
    if (state.layer) { map.removeLayer(state.layer); state.layer = null; }
    state.markers = {};
    var course = COURSES[state.course];
    var group = L.layerGroup();
    var latlngs = [];

    course.stops.forEach(function (id, idx) {
      var s = spotById(id);
      latlngs.push([s.lat, s.lng]);
      var m = L.marker([s.lat, s.lng], {
        icon: pinIcon(s, idx, false), keyboard: false, riseOnHover: true, title: s.name
      });
      m.on('click', function () { stopTour(); setSpot(id, { fly: true }); });
      m.addTo(group);
      state.markers[id] = { marker: m, idx: idx };
    });

    if (latlngs.length > 1) {
      L.polyline(latlngs, { color: '#4fe6ff', weight: 8, opacity: 0.16, interactive: false }).addTo(group);
      L.polyline(latlngs, {
        color: '#9ff3ff', weight: 2, opacity: 0.95, dashArray: '1 9', lineCap: 'round', interactive: false
      }).addTo(group);
    }

    group.addTo(map);
    state.layer = group;
  }

  function refreshPins() {
    var course = COURSES[state.course];
    Object.keys(state.markers).forEach(function (id) {
      var ref = state.markers[id];
      var s = spotById(id);
      ref.marker.setIcon(pinIcon(s, ref.idx, id === state.spot));
      if (id === state.spot) ref.marker.setZIndexOffset(1000);
      else ref.marker.setZIndexOffset(0);
    });
    void course;
  }

  function fitCourse() {
    var course = COURSES[state.course];
    var pts = course.stops.map(function (id) { var s = spotById(id); return [s.lat, s.lng]; });
    var bounds = L.latLngBounds(pts);
    var w = window.innerWidth;
    if (w > 960) {
      map.fitBounds(bounds.pad(0.06), {
        animate: false,
        paddingTopLeft: [372, 96], paddingBottomRight: [456, 40]
      });
    } else {
      var rb = document.querySelector('.ribbon');
      var hp = document.getElementById('holo');
      var top = rb ? Math.round(rb.getBoundingClientRect().bottom + 10) : 150;
      var bottom = hp ? Math.round(window.innerHeight - hp.getBoundingClientRect().top + 10) : 420;
      map.fitBounds(bounds.pad(0.06), {
        animate: false,
        paddingTopLeft: [18, top], paddingBottomRight: [18, bottom]
      });
    }
  }

  /* ---------- 코스 UI ---------- */
  function renderCourseUI() {
    var c = COURSES[state.course];
    $('courseTitle').textContent = c.title;
    $('courseSub').textContent = c.sub;
    $('coursePrice').textContent = c.price;
    $('courseNote').textContent = c.note;

    var ol = $('ribbonStops');
    ol.innerHTML = '';
    c.stops.forEach(function (id, i) {
      var s = spotById(id);
      var li = document.createElement('li');
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'stop-chip' + (id === state.spot ? ' on' : '');
      b.setAttribute('data-stop', id);
      b.innerHTML = '<span class="n">' + (i + 1) + '</span>' + s.short;
      b.addEventListener('click', function () { stopTour(); setSpot(id, { fly: true }); });
      li.appendChild(b);
      ol.appendChild(li);
    });
  }

  function refreshStopChips() {
    var chips = document.querySelectorAll('.stop-chip');
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.toggle('on', chips[i].getAttribute('data-stop') === state.spot);
    }
  }

  /* ---------- 스팟 패널 ---------- */
  function setSpot(id, opts) {
    opts = opts || {};
    var s = spotById(id);
    if (!s) return;
    state.spot = id;

    $('spotKicker').textContent = s.kicker;
    $('spotName').textContent = s.name;
    $('spotRegion').textContent = s.region;
    $('spotCoord').textContent = Math.abs(s.lat).toFixed(4) + '°N  ' + Math.abs(s.lng).toFixed(4) + '°E';
    $('spotShot').textContent = s.shot;

    var img = $('spotImg');
    img.src = s.img;
    img.alt = s.name + ' 희귀 지형 실사 항공사진 (AI 생성 실사)';
    $('guideImg').src = s.guide;
    $('guideLine').textContent = s.line;

    var tags = $('spotTags');
    tags.innerHTML = '';
    s.tags.forEach(function (t) {
      var sp = document.createElement('span');
      sp.textContent = '#' + t;
      tags.appendChild(sp);
    });

    $('spotStory').textContent = s.story;
    $('dishImg').src = s.dish.img;
    $('dishImg').alt = s.dish.name;
    $('dishName').textContent = s.dish.name;
    $('dishNote').textContent = s.dish.note;

    var slots = $('slots');
    slots.innerHTML = '';
    s.slots.forEach(function (sl, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot';
      b.setAttribute('data-slot', String(i));
      b.innerHTML = '<span class="t">' + sl.type + '</span><span class="n">' + sl.title + '</span><span class="d">' + sl.desc + '</span>';
      b.addEventListener('click', function () { openSlotModal(s, i); });
      slots.appendChild(b);
    });

    var atlasUrl = ATLAS_BASE + s.city;
    $('linkAtlas').href = atlasUrl;

    refreshPins();
    refreshStopChips();

    if (opts.fly) {
      map.flyTo([s.lat, s.lng], s.zoom || 13, { duration: 1.1 });
    }
  }

  /* ---------- 모달 ---------- */
  var modal = $('modal');
  var modalBody = $('modalBody');

  function openModal(html) {
    modalBody.innerHTML = html;
    modal.hidden = false;
  }
  function closeModal() {
    modal.hidden = true;
    modalBody.innerHTML = '';
  }

  function openQRModal(spot) {
    var url = ATLAS_BASE + spot.city;
    openModal(
      '<div class="m-kick">제휴 예약 연결 · QR</div>' +
      '<h3 id="modalTitle">' + spot.name + ' <span style="color:#9ff3ff">예약 연결</span></h3>' +
      '<div class="qrbox"><img src="assets/qr/qr_' + spot.id + '.svg" alt="' + spot.name + ' QR 코드"></div>' +
      '<span class="m-url">' + url + '</span>' +
      '<p>휴대폰 카메라로 QR을 찍으면 <b>KOREA TRAVEL ATLAS</b>에서 이 지역이 열립니다. 이 시연 화면에서는 실제 결제·예약이 이뤄지지 않습니다.</p>' +
      '<div class="m-actions"><button class="btn cyan" id="mCopy" type="button">주소 복사</button>' +
      '<a class="btn ghost" href="' + url + '" target="_blank" rel="noopener">지도 열기</a></div>' +
      '<p id="mCopyMsg" style="font-size:10.5px;color:#9ff3ff;min-height:14px"></p>'
    );
    var copyBtn = $('mCopy');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var msg = $('mCopyMsg');
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(function () {
              msg.textContent = '주소를 복사했습니다.';
            }, function () {
              msg.textContent = '복사가 막혀 있습니다. 위 주소를 길게 눌러 복사하세요.';
            });
          } else {
            msg.textContent = '위 주소를 길게 눌러 복사하세요.';
          }
        } catch (e) {
          msg.textContent = '위 주소를 길게 눌러 복사하세요.';
        }
      });
    }
  }

  function openSlotModal(spot, i) {
    var sl = spot.slots[i];
    openModal(
      '<div class="m-kick">제휴 슬롯 미리보기 · ' + sl.type + '</div>' +
      '<h3 id="modalTitle">' + sl.title + '</h3>' +
      '<p><b style="color:#eafcff">' + spot.name + '</b> · ' + spot.region + '</p>' +
      '<p>' + sl.desc + '</p>' +
      '<p>이 자리에 사장님 가게가 들어갑니다. AI 버추얼 가이드가 가게 소개를 읽어 주고, 아래 QR이 여행객을 예약 화면으로 연결합니다.</p>' +
      '<div class="m-actions"><button class="btn cyan" id="mSlotQR" type="button">QR 미리보기</button>' +
      '<button class="btn ghost" id="mSlotOwner" type="button">사장님 제안 모드</button></div>'
    );
    $('mSlotQR').addEventListener('click', function () { openQRModal(spot); });
    $('mSlotOwner').addEventListener('click', function () { closeModal(); openOwner(true); });
  }

  function openOwnerModal() {
    openModal(
      '<div class="m-kick">제휴 상담 · DEMO</div>' +
      '<h3 id="modalTitle">제휴 상담 화면은 준비 중입니다</h3>' +
      '<p>이 화면은 <b>홀로그램 여행상품 지도</b> 시연용 시제품입니다. 실제 상담이나 계약을 위한 화면이 아니라, 사장님께 제안 내용을 보여 드리기 위한 예시입니다.</p>' +
      '<p>① 관광객 동선에 제휴 슬롯 노출<br>② AI 버추얼 가이드의 가게·메뉴 소개<br>③ QR 한 번으로 제휴 예약 연결<br>④ 위성지도 위 핀 고정</p>' +
      '<div class="m-actions"><button class="btn cyan" id="mBack" type="button">제안 내용으로 돌아가기</button></div>'
    );
    $('mBack').addEventListener('click', function () { closeModal(); });
  }

  /* ---------- 사장님 드로어 ---------- */
  function openOwner(open) {
    $('owner').classList.toggle('open', !!open);
    $('owner').setAttribute('aria-hidden', open ? 'false' : 'true');
    $('backdrop').classList.toggle('open', !!open);
    $('btnOwner').classList.toggle('on', !!open);
  }

  /* ---------- 홀로그램 투어 ---------- */
  function setTourBtn(on) {
    var b = $('btnTour');
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.textContent = on ? '■ 투어 중지' : '▶ 홀로그램 투어';
  }
  function tourStep() {
    var stops = COURSES[state.course].stops;
    var id = stops[state.tourIdx % stops.length];
    state.tourIdx = (state.tourIdx + 1) % stops.length;
    setSpot(id, { fly: true });
  }
  function startTour() {
    stopTour();
    var stops = COURSES[state.course].stops;
    state.tourIdx = (stops.indexOf(state.spot) + 1) % stops.length;
    setTourBtn(true);
    tourStep();
    state.tourTimer = window.setInterval(tourStep, 3400);
  }
  function stopTour() {
    if (state.tourTimer) { window.clearInterval(state.tourTimer); state.tourTimer = null; }
    setTourBtn(false);
  }

  /* ---------- 코스 전환 ---------- */
  function setCourse(id) {
    if (!COURSES[id]) return;
    stopTour();
    state.course = id;
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-course') === id;
      tabs[i].classList.toggle('on', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    state.spot = null;
    renderCourseUI();
    buildCourseLayer();
    fitCourse();
    setSpot(COURSES[id].stops[0], { fly: false });
    state.tourIdx = 0;
  }

  /* ---------- 이벤트 ---------- */
  function bindEvents() {
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () { setCourse(this.getAttribute('data-course')); });
    }
    $('btnTour').addEventListener('click', function () {
      if (state.tourTimer) stopTour(); else startTour();
    });
    $('btnOwner').addEventListener('click', function () { openOwner(!$('owner').classList.contains('open')); });
    $('ownerClose').addEventListener('click', function () { openOwner(false); });
    $('backdrop').addEventListener('click', function () { openOwner(false); });
    $('btnOwnerCta').addEventListener('click', function () { openOwner(false); openOwnerModal(); });
    $('btnQR').addEventListener('click', function () { var s = spotById(state.spot); if (s) openQRModal(s); });
    $('btnBookCourse').addEventListener('click', function () { var s = spotById(state.spot) || spotById(COURSES[state.course].stops[0]); openQRModal(s); });
    $('modalX').addEventListener('click', closeModal);
    modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!modal.hidden) closeModal();
        else if ($('owner').classList.contains('open')) openOwner(false);
      }
    });
  }

  /* ---------- 시작 ---------- */
  function init() {
    initMap();
    bindEvents();
    setCourse('namdo');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
