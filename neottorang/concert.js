/* ═════════════════════════════════════════════════════════════════════
   너또랑 「전국 순회공연 콘서트방」 — concert.js
   · 개막 : 커튼 → 조명 스윕 → 크루 5인 상승 → 라이브
   · 곡 구간(인트로→벌스→후렴→클라이맥스→앵콜)에 맞춰 조명·빛봉·EQ·마스코트 반응
   · 전국 8개 도시 순회 회차 선택(공개 도시만) · 50명 크루 객석 · 객석 라이브
   · 무대 위 라이브 쇼 : 1️⃣ 훅 → 2️⃣ 메인·상품 → 3️⃣ CTA 선빵(자동 순환/수동)
   · ?obs=1 OBS 풀프레임 · ?embed=1 메인 커튼 안 · ?city=N · ?show=hook|main|cta · ?skipintro=1
   ═════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var params = new URLSearchParams(location.search);
  var OBS = params.get('obs') === '1';
  var EMBED = params.get('embed') === '1';
  var app = $('#app');
  if (!app) return;
  if (OBS) document.body.classList.add('obs');
  document.body.classList.add(EMBED ? 'embed' : 'standalone');
  var pad = function (n) { return n < 10 ? '0' + n : String(n); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ── ① 전국 순회공연 8개 도시 (공개 지역만 — 개인 주소·사적 정보 없음) ── */
  var TOURS = [
    { tag: 'TOUR #01', city: '서울', spot: '광화문', desc: '도심 한복판, 별빛이 쏟아지는 광화문 무대', c1: '#ffd166', c2: '#3f6fd8', glow: 'rgba(255,209,102,.55)', cheer: '서울 광화문!' },
    { tag: 'TOUR #02', city: '부산', spot: '해운대', desc: '파도 소리와 함께 터지는 해운대 밤바다 무대', c1: '#5ee0d6', c2: '#2a6fe0', glow: 'rgba(94,224,214,.55)', cheer: '부산 해운대!' },
    { tag: 'TOUR #03', city: '강릉', spot: '경포', desc: '호수 위 달빛이 번지는 경포 호수 무대', c1: '#9fd8ff', c2: '#3f9c8f', glow: 'rgba(159,216,255,.55)', cheer: '강릉 경포!' },
    { tag: 'TOUR #04', city: '제주', spot: '애월', desc: '노을빛 바다가 무대가 되는 애월 해안 무대', c1: '#ff9a6b', c2: '#7a4fd8', glow: 'rgba(255,154,107,.55)', cheer: '제주 애월!' },
    { tag: 'TOUR #05', city: '전주', spot: '한옥마을', desc: '기와지붕 아래 울려 퍼지는 한옥마을 무대', c1: '#f3c26b', c2: '#b4453a', glow: 'rgba(243,194,107,.55)', cheer: '전주 한옥마을!' },
    { tag: 'TOUR #06', city: '대구', spot: '수성못', desc: '수성못 분수쇼 위로 빛이 오르는 호수 무대', c1: '#7fe3ff', c2: '#8a5cf0', glow: 'rgba(127,227,255,.55)', cheer: '대구 수성못!' },
    { tag: 'TOUR #07', city: '대전', spot: '엑스포', desc: '한빛탑 불빛처럼 퍼지는 엑스포 광장 무대', c1: '#8ab4ff', c2: '#e05fd0', glow: 'rgba(138,180,255,.55)', cheer: '대전 엑스포!' },
    { tag: 'TOUR #08', city: '광주', spot: '충장로', desc: '충장로 밤거리, 흥이 넘치는 광주 무대', c1: '#9ff08a', c2: '#e0a030', glow: 'rgba(159,240,138,.55)', cheer: '광주 충장로!' }
  ];

  /* ── ② 곡 구간 (30초 MV 기준 · 비율 0~1) ── */
  var SECTIONS = [
    { key: 'intro', label: '인트로', from: 0, to: 0.17, c1: '#8fd8ff', c2: '#3a6df0', cg: '#bfe8ff', call: ['bell', '무대의 불이 켜진다! 다 같이 손 흔들어요!'] },
    { key: 'verse', label: '벌스', from: 0.17, to: 0.40, c1: '#7ff0d0', c2: '#2f8f8f', cg: '#a8ffe6', call: ['bear', '따뜻한 목소리로 천천히 시작해 볼까요?'] },
    { key: 'chorus', label: '후렴', from: 0.40, to: 0.60, c1: '#ffd166', c2: '#ff7a59', cg: '#ffe6a0', call: ['bird', '후렴이다! 다 같이 따라 불러요! 🎶'] },
    { key: 'climax', label: '클라이맥스', from: 0.60, to: 0.84, c1: '#ff7ab8', c2: '#ff5a3c', cg: '#ffb0d6', call: ['bell', '절정! 객석 50명, 빛봉을 힘껏 흔들어요!'] },
    { key: 'encore', label: '앵콜', from: 0.84, to: 1.01, c1: '#c59bff', c2: '#4fb8ff', cg: '#e0ccff', call: ['bear', '앵콜! 앵콜! 우리 크루가 최고예요!'] }
  ];

  /* ── ③ 크리에이터 50인 (index.html 과 같은 이름·역할) ── */
  var NAMES = ['한시온', '윤다온', '서지후', '김라온', '이하린', '박도윤', '정미소', '최해솔', '강태오', '윤서연',
    '한지안', '오채원', '문준서', '배소율', '신예린', '조현우', '임가온', '남지호', '권민재', '홍다인',
    '서윤슬', '김나래', '이도현', '박서윤', '최지민', '정우진', '한봄이', '오하준', '윤채아', '김태린',
    '이시우', '장유나', '박건우', '최아린', '정다은', '서민준', '김효린', '이로운', '박지아', '한서준',
    '윤하윤', '김도아', '이준혁', '정세린', '오민서', '강지훈', '배은채', '문태양', '신채린', '홍서후'];
  var ROLE_CYCLE = ['쇼츠 훅', '쇼핑쇼츠', '현장영상', '스레드 홍보', 'KDP 홍보', '프로그램 소개', '시니어 콘텐츠', '지역 홍보', '라이브·발표', '브랜드 스토리'];
  var ROLE_SUB = {
    '쇼츠 훅': '첫 3초에 시선을 잡아', '쇼핑쇼츠': '쓰기 전과 후가 달라져요', '현장영상': '사진이 아니라 살아있는 장면',
    '스레드 홍보': '한 줄이 퍼져 나가요', 'KDP 홍보': '책 한 권을 소개합니다', '프로그램 소개': '누르면 바로 됩니다',
    '시니어 콘텐츠': '천천히, 오래 쓰는 것', '지역 홍보': '우리 동네를 영상으로', '라이브·발표': '오늘 이 자리에서', '브랜드 스토리': '이야기가 브랜드가 됩니다'
  };
  var CREATORS = [null];
  for (var ci = 1; ci <= 50; ci++) {
    var i0 = ci - 1;
    var role = ROLE_CYCLE[i0 % 10];
    var img = 'img/creator_' + pad(ci) + '.jpg?v=30';
    /* #01~#37 은 마스코트를 안고 있는 화보 컷(별빛 종·구름 곰·아기 노래새)이 이미 있음 → 객석 얼굴로 우선 사용 */
    var hug = ci <= 37 ? 'img/gal_' + pad(ci) + '_0' + (2 + (i0 % 3)) + '.jpg?v=30' : img;
    CREATORS.push({ no: ci, name: NAMES[i0], role: role, sub: role + ' · ' + ROLE_SUB[role], img: img, hug: hug });
  }
  function creator(no) { return CREATORS[no]; }

  /* ── ④ DOM 캐시 ── */
  var stage = $('#stage'), lcFeed = $('#lcFeed'), lcCount = $('#lcCount'), seatsWrap = $('#seats'), bursts = $('#bursts');
  var tbNo = $('#tbNo'), tbCity = $('#tbCity'), tbDesc = $('#tbDesc');
  var secBadgeTxt = $('#secBadgeTxt'), audSec = $('#audSec'), tourChips = $('#tourChips');
  var shop = $('#shop'), cAuto = $('#cAuto');

  /* ── ⑤ 순회 도시 선택 ── */
  var tourI = 0;
  var chipEls = [];
  TOURS.forEach(function (t, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'chip-tour'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false');
    b.setAttribute('aria-label', t.tag + ' ' + t.city + ' ' + t.spot);
    b.innerHTML = '<small>' + esc(t.tag.replace('TOUR ', '')) + '</small>' + esc(t.city) + ' <small>' + esc(t.spot) + '</small>';
    b.addEventListener('click', function () { applyTour(i, true); });
    tourChips.appendChild(b); chipEls.push(b);
  });
  function applyTour(i, announce) {
    tourI = (i + TOURS.length) % TOURS.length;
    var t = TOURS[tourI];
    app.style.setProperty('--t1', t.c1);
    app.style.setProperty('--t2', t.c2);
    app.style.setProperty('--tg', t.glow);
    tbNo.textContent = t.tag;
    tbCity.textContent = t.city + ' · ' + t.spot;
    tbDesc.textContent = t.desc;
    chipEls.forEach(function (b, k) { var on = k === tourI; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    document.title = t.tag + ' ' + t.city + ' ' + t.spot + ' — 🎤 너또랑 전국 순회공연 콘서트방';
    if (announce) {
      mascotCall('bird', t.cheer + ' 반갑습니다! 이번 회차 시작!', 3600);
      pushCityCheers(t);
      crowd.cheer(0.66);
    }
  }

  /* ── ⑥ EQ 비트 바 ── */
  var eq = $('#eq');
  for (var ei = 0; ei < 24; ei++) {
    var bar = document.createElement('i'); bar.style.setProperty('--i', ei); eq.appendChild(bar);
  }

  /* ── ⑦ 50명 객석 ── */
  var seatEls = [];
  (function buildSeats() {
    var frag = document.createDocumentFragment();
    for (var no = 1; no <= 50; no++) {
      var c = creator(no);
      var a = document.createElement('a');
      a.className = 'seat'; a.href = 'ambassador.html?id=' + no; a.target = '_blank'; a.rel = 'noopener';
      a.dataset.no = String(no);
      a.setAttribute('aria-label', c.name + ' 크리에이터 · ' + c.role + ' — 개인 페이지 새 창');
      a.innerHTML = '<img class="seat-img" src="' + c.hug + '" alt="' + esc(c.name) + '" ' + (no <= 10 ? '' : 'loading="lazy" ') + 'decoding="async">' +
        '<span class="seat-shade" aria-hidden="true"></span>' +
        '<span class="seat-no">#' + pad(no) + '</span>' +
        '<span class="seat-stick" aria-hidden="true"><i></i></span>' +
        '<span class="seat-cap"><b>' + esc(c.name) + '</b><em>' + esc(c.role) + '</em></span>';
      frag.appendChild(a); seatEls.push(a);
    }
    seatsWrap.appendChild(frag);
  })();
  if (lcCount) lcCount.textContent = '50명 크루';

  /* ── ⑧ 크루 5인 LED 좌우 스크린 슬라이드쇼 ── */
  var HEROES = []; for (var hi = 1; hi <= 10; hi++) HEROES.push('img/crew_hero_' + pad(hi) + '.jpg?v=31');
  function setupLed(a, b, list, start) {
    var i = start % list.length, front = a, back = b;
    a.src = list[i]; a.classList.add('on'); b.classList.remove('on');
    return function next() {
      i = (i + 1) % list.length;
      var src = list[i];
      back.src = src;
      var done = function () { if (!back.classList.contains('on')) { front.classList.remove('on'); back.classList.add('on'); var t = front; front = back; back = t; } };
      if (back.complete && back.naturalWidth) done(); else { back.onload = done; back.onerror = done; }
    };
  }
  var ledLNext = setupLed($('#ledL1'), $('#ledL2'), HEROES, 0);
  var ledRNext = setupLed($('#ledR1'), $('#ledR2'), [9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(function (k) { return HEROES[k]; }), 0);
  setInterval(function () { ledLNext(); ledRNext(); }, 4200);

  /* ── ⑨ 마스코트 감독 3인방 ── */
  var mascots = {};
  $$('.st-mascot').forEach(function (m) { mascots[m.dataset.m] = m; });
  var callT = null;
  function mascotCall(key, text, ms) {
    $$('.st-mascot').forEach(function (m) { m.classList.remove('saying', 'is-call'); });
    var m = mascots[key]; if (!m) return;
    var b = m.querySelector('.m-bubble'); if (!b) return;
    b.textContent = text; m.classList.add('saying', 'is-call');
    clearTimeout(callT);
    callT = setTimeout(function () { m.classList.remove('saying', 'is-call'); }, ms || 3600);
  }

  /* ── ⑩ 객석 라이브 한마디 ── */
  var CHAT_TPL = [
    '{cheer} 너또랑 콘서트 최고예요! 🔥',
    '{cheer} 무대 소리 진짜 살아있어요 🎶',
    '{cheer} 콘서트방 대박!! 👏',
    '{name} {role} 오늘 무대 미쳤다!! ✨',
    '크루 5인 등장에 소리 질렀어요 😭',
    '마스코트 감독님 흥에 겨우셨네요 ㅋㅋ',
    '빛봉 색이 바뀐다 — 지금 {sec} 구간!',
    '{cheer} 이 무대 진짜 좋다 💛',
    '{name} 빛봉 흔드는 거 귀여워요 🪄',
    '다음 곡도 기대돼요! 앵콜 가자~ 🎤',
    '{city} 환호 소리 들려요! 📣'
  ];
  var SEC_CHAT = {
    intro: '인트로 시작! 무대 불이 켜졌어요 ✨', verse: '벌스 들어간다~ 조용히 감상 중 🎧',
    chorus: '후렴이다!! 다 같이 불러요 🎶', climax: '클라이맥스!! 빛봉 최대로 흔들어요 🔥', encore: '앵콜! 한 곡 더! 앵콜! 👏'
  };
  function pushLine(c, text) {
    if (!lcFeed) return;
    var d = document.createElement('div'); d.className = 'lc-item';
    d.innerHTML = '<img class="lc-ava" src="' + c.img + '" alt="" loading="lazy"><span class="lc-txt"><b>' + esc(c.name) + '</b>' + esc(text) + '</span>';
    lcFeed.appendChild(d);
    var items = $$('.lc-item', lcFeed);
    while (items.length > 3) {
      (function (x) { x.classList.add('is-out'); setTimeout(function () { if (x.parentNode) x.parentNode.removeChild(x); }, 300); })(items.shift());
    }
    lcFeed.scrollTop = lcFeed.scrollHeight;
  }
  function pushRandomChat() {
    var c = creator(1 + Math.floor(Math.random() * 50));
    var t = TOURS[tourI];
    var sec = SECTIONS[curSec < 0 ? 0 : curSec];
    var tpl = CHAT_TPL[Math.floor(Math.random() * CHAT_TPL.length)];
    var text = tpl.replace('{cheer}', t.cheer).replace('{city}', t.city).replace('{name}', c.name)
      .replace('{role}', c.role).replace('{sec}', sec.label);
    pushLine(c, text);
  }
  function pushCityCheers(t) {
    var picks = [pickByRole('지역 홍보'), pickByRole('라이브·발표'), pickByRole('쇼츠 훅')];
    var lines = [t.cheer + ' 왔다!! 콘서트 시작합니다 🔥', t.city + ' ' + t.spot + ' 무대 너무 설레요 💛', t.cheer + ' 공연 최고! 다 같이 소리 질러요 📣'];
    picks.forEach(function (c, k) { if (c) pushLine(c, lines[k]); });
  }
  function pickByRole(role) {
    for (var n = 1; n <= 50; n++) if (CREATORS[n].role === role && CREATORS[n].name) return CREATORS[n];
    return CREATORS[1];
  }
  setInterval(pushRandomChat, 1900);

  /* ── ⑪ 라이브 쇼 : 1️⃣ 훅 → 2️⃣ 메인·상품 → 3️⃣ CTA 선빵 ── */
  var ITEMS = [
    { ico: '📚', nm: '너또랑 이야기 책장 1호 테스트 킷', nt: '처음 만나는 동화 오디오북' },
    { ico: '📖', nm: 'KDP 정식 출간 12권', nt: '종이책·전자책으로 만나는 이야기' },
    { ico: '🛍️', nm: '몽땅몰 추천템', nt: '생활에 바로 쓰는 추천 상품' },
    { ico: '📊', nm: '상권분석 360 PRO', nt: '16탭 상권 분석 프로그램' }
  ];
  (function buildItems() {
    var ul = $('#spItems'); if (!ul) return;
    ul.innerHTML = ITEMS.map(function (it) {
      return '<li class="sp-item"><span class="ico" aria-hidden="true">' + it.ico + '</span><div><span class="nm">' + esc(it.nm) + '</span><span class="nt">' + esc(it.nt) + '</span></div></li>';
    }).join('');
  })();
  var SHOW = [{ key: 'hook', ms: 6500 }, { key: 'main', ms: 9000 }, { key: 'cta', ms: 8000 }];
  var showI = 0, showAuto = true, showT = null;
  function setStep(i) {
    showI = (i + SHOW.length) % SHOW.length;
    var key = SHOW[showI].key;
    shop.dataset.step = key;
    $$('.st-stepbtn').forEach(function (b) {
      var on = b.dataset.step === key; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    });
    clearTimeout(showT);
    if (showAuto) showT = setTimeout(function () { setStep(showI + 1); }, SHOW[showI].ms);
  }
  $$('.st-stepbtn').forEach(function (b, k) {
    b.addEventListener('click', function () { setStep(k); });
  });
  if (cAuto) cAuto.addEventListener('click', function () {
    showAuto = !showAuto;
    cAuto.setAttribute('aria-pressed', String(showAuto));
    cAuto.textContent = showAuto ? '⏸ 자동' : '▶ 자동';
    if (showAuto) setStep(showI); else clearTimeout(showT);
  });
  var fixedShow = params.get('show');
  if (fixedShow && ['hook', 'main', 'cta'].indexOf(fixedShow) >= 0) {
    showAuto = false;
    if (cAuto) { cAuto.setAttribute('aria-pressed', 'false'); cAuto.textContent = '▶ 자동'; }
    setStep(SHOW.map(function (s) { return s.key; }).indexOf(fixedShow));
  }

  /* ── ⑫ 소리 버튼 · 영상 ── */
  var video = $('#crewVideo'), soundBtn = $('#cSound');
  function syncSound() {
    if (!soundBtn || !video) return;
    soundBtn.textContent = video.muted ? '🔊 소리 켜기' : '🔇 소리 끄기';
    soundBtn.setAttribute('aria-pressed', String(!video.muted));
    soundBtn.classList.toggle('is-on', !video.muted);
  }
  if (video) {
    video.muted = true; syncSound();
    var tryPlay = function () { try { var p = video.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { } };
    tryPlay();
    video.addEventListener('loadeddata', tryPlay);
    video.addEventListener('volumechange', syncSound);
  }
  if (soundBtn) soundBtn.addEventListener('click', function () {
    if (!video) return;
    video.muted = !video.muted;
    if (!video.muted) {
      try { var p = video.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { }
      crowd.start();
    } else {
      crowd.stop();
    }
    syncSound();
  });

  /* ── ⑫-b 🎉 Web Audio 함성·박수·객석 웅성거림 엔진 (0원 · 오디오 파일 0개) ──
     · 🔊 소리 켜기를 누를 때만 AudioContext 생성(자동재생 정책 준수 — 음소거 중에는 아무 노드도 만들지 않음)
     · bed  : 브라운 노이즈 → 밴드패스 620Hz → 저역통과 1900Hz, 0.08~0.13로 느린 LFO(0.055Hz) 호흡 +
              공기층 '쉬~' 노이즈(2.6kHz 밴드패스, 0.02~0.045)
     · 박수  : 노이즈 스웰(밴드패스 1.5kHz) + 짧은 clap 타격 버퍼 여러 개(시간·음높이·좌우 랜덤)
     · 환호  : '우~'·'예~' 합창 — 톱니파 성대 → 피치 슬라이드 + 포먼트 밴드패스 2개(F1·F2) + 비브라토
     · 이벤트: 개막 커튼 공개 · 후렴/클라이맥스/앵콜 구간 · 도시 회차 전환 · 객석 함성 급등 · 좌석 클릭 · 잔잔한 랜덤 환호 */
  var crowd = (function () {
    var AC = window.AudioContext || window.webkitAudioContext;
    var ctx = null, bus = null, master = null, bedGain = null, airGain = null, noiseBuf = null, clapBuf = null;
    var enabled = true, active = false, started = false, cheers = 0;
    var BED = 0.105, AIR = 0.032, LFO_BED = 0.022, LFO_AIR = 0.012;

    function makeNoise(sec, brown) {
      var sr = ctx.sampleRate, len = Math.floor(sr * sec);
      var buf = ctx.createBuffer(2, len, sr);
      for (var ch = 0; ch < 2; ch++) {
        var d = buf.getChannelData(ch), last = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (var i = 0; i < len; i++) {
          var w = Math.random() * 2 - 1;
          if (brown) { last = (last + 0.028 * w) / 1.028; d[i] = last * 3.4; }
          else {
            b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
            b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
            d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
          }
        }
      }
      return buf;
    }
    function makeClap() {
      var sr = ctx.sampleRate, len = Math.floor(sr * 0.22), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
      var hits = [0, 0.014 + Math.random() * 0.01, 0.034 + Math.random() * 0.012];
      for (var h = 0; h < hits.length; h++) {
        var st = Math.floor(hits[h] * sr), n = Math.floor(sr * 0.05);
        for (var i = 0; i < n && st + i < len; i++) d[st + i] += (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.011));
      }
      for (var j = 0; j < len; j++) d[j] *= 0.55;
      return buf;
    }
    function panNode(v) {
      if (ctx.createStereoPanner) {
        var p = ctx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, (typeof v === 'number' && isFinite(v)) ? v : 0));
        return p;
      }
      return ctx.createGain();
    }
    function init() {
      if (!AC) return false;
      if (ctx) return true;
      try { ctx = new AC(); } catch (e) { ctx = null; return false; }
      try {
        var comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -18; comp.knee.value = 24; comp.ratio.value = 6; comp.attack.value = 0.006; comp.release.value = 0.24;
        master = ctx.createGain(); master.gain.value = 0.9;
        master.connect(comp); comp.connect(ctx.destination);
        bus = ctx.createGain(); bus.gain.value = 0;
        bus.connect(master);
        noiseBuf = makeNoise(4, true);
        clapBuf = makeClap();

        /* ① 객석 웅성거림 bed */
        var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
        var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 0.55;
        var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1900;
        bedGain = ctx.createGain(); bedGain.gain.value = 0.0001;
        src.connect(bp); bp.connect(lp); lp.connect(bedGain); bedGain.connect(bus);
        src.start();

        /* ①-b 공기층 — '쉬~' */
        var src2 = ctx.createBufferSource(); src2.buffer = noiseBuf; src2.loop = true; src2.playbackRate.value = 1.31;
        var bp2 = ctx.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 2600; bp2.Q.value = 0.5;
        airGain = ctx.createGain(); airGain.gain.value = 0.0001;
        src2.connect(bp2); bp2.connect(airGain); airGain.connect(bus);
        src2.start();

        /* 느린 호흡 LFO */
        var lfo = ctx.createOscillator(); lfo.frequency.value = 0.055;
        var lfoG = ctx.createGain(); lfoG.gain.value = LFO_BED;
        lfo.connect(lfoG); lfoG.connect(bedGain.gain); lfo.start();
        var lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.09;
        var lfo2G = ctx.createGain(); lfo2G.gain.value = LFO_AIR;
        lfo2.connect(lfo2G); lfo2G.connect(airGain.gain); lfo2.start();

        var t = ctx.currentTime;
        bedGain.gain.setValueAtTime(0.0001, t); bedGain.gain.linearRampToValueAtTime(BED, t + 2.2);
        airGain.gain.setValueAtTime(0.0001, t); airGain.gain.linearRampToValueAtTime(AIR, t + 2.2);
        started = true;
      } catch (e) { ctx = null; started = false; bus = null; return false; }
      return true;
    }
    function applyGain() {
      if (!ctx || !bus) return;
      try {
        var t = ctx.currentTime;
        bus.gain.cancelScheduledValues(t);
        bus.gain.setTargetAtTime((enabled && active) ? 1 : 0, t, 0.12);
      } catch (e) { }
    }
    function start() {
      if (!init()) return;
      active = true;
      try { if (ctx.state === 'suspended' && ctx.resume) { var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () { }); } } catch (e) { }
      applyGain();
    }
    function stop() { active = false; applyGain(); }
    function setEnabled(on) { enabled = !!on; applyGain(); }
    function toggle() { setEnabled(!enabled); return enabled; }

    /* 환호 목소리 1명 — '우~'(F1 380 / F2 860) 또는 '예~'(F1 520 / F2 1850) */
    function voice(kind, t, power, pan, durMul) {
      var isWoo = kind === 'woo';
      var f0 = isWoo ? 330 + Math.random() * 170 : 280 + Math.random() * 150;
      var dur = (isWoo ? 1.05 : 0.7) * durMul;
      var osc = ctx.createOscillator(); osc.type = 'sawtooth';
      if (isWoo) {
        osc.frequency.setValueAtTime(f0 * 0.86, t);
        osc.frequency.exponentialRampToValueAtTime(f0 * 1.07, t + 0.2 + Math.random() * 0.08);
        osc.frequency.setValueAtTime(f0 * 1.07, t + dur * 0.62);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.82, t + dur);
      } else {
        osc.frequency.setValueAtTime(f0 * 1.15, t);
        osc.frequency.exponentialRampToValueAtTime(f0, t + 0.085);
        osc.frequency.setValueAtTime(f0, t + dur * 0.55);
        osc.frequency.exponentialRampToValueAtTime(f0 * 0.88, t + dur);
      }
      var vib = ctx.createOscillator(); vib.frequency.value = 4.6 + Math.random() * 1.8;
      var vibG = ctx.createGain(); vibG.gain.value = 4 + Math.random() * 4;
      vib.connect(vibG); vibG.connect(osc.frequency);
      vib.start(t); vib.stop(t + dur + 0.05);
      var f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = isWoo ? 380 + Math.random() * 60 : 520 + Math.random() * 80; f1.Q.value = 4.2;
      var f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = isWoo ? 860 + Math.random() * 120 : 1850 + Math.random() * 300; f2.Q.value = 6.5;
      var g1 = ctx.createGain(); g1.gain.value = 1.0;
      var g2 = ctx.createGain(); g2.gain.value = 0.5;
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600;
      var env = ctx.createGain();
      var peak = 0.04 * power;
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(peak, t + 0.09 + Math.random() * 0.05);
      env.gain.setValueAtTime(peak, t + Math.max(0.12, dur * 0.5));
      env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(f1); f1.connect(g1); g1.connect(lp);
      osc.connect(f2); f2.connect(g2); g2.connect(lp);
      lp.connect(env);
      var pn = panNode(pan); env.connect(pn); pn.connect(bus);
      osc.start(t); osc.stop(t + dur + 0.06);
    }

    /* 함성·박수 한 물결 — power 0.08(작게) ~ 1.15(클라이맥스) */
    function cheer(power, opts) {
      if (!ctx || !started || !active || !enabled || ctx.state !== 'running') return;
      power = Math.max(0.08, Math.min(1.15, +power || 0.5));
      var o = opts || {};
      var basePan = typeof o.pan === 'number' ? o.pan : 0;
      var t0 = ctx.currentTime + 0.02;
      cheers++;

      /* ② 박수 물결 — 노이즈 스웰 */
      var dur = 1.6 + power * 1.9;
      var src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      src.playbackRate.value = 0.85 + Math.random() * 0.3;
      var hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 420;
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500 + Math.random() * 500; bp.Q.value = 0.42;
      var g = ctx.createGain();
      var peak = 0.085 * power;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.22 + 0.1 * power);
      g.gain.exponentialRampToValueAtTime(peak * 0.72, t0 + dur * 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      var pn = panNode(basePan * 0.5);
      src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(pn); pn.connect(bus);
      src.start(t0); src.stop(t0 + dur + 0.08);

      /* ②-b 박수 타격 — 짧은 clap 버퍼 여러 개 */
      var n = Math.round(8 + power * 22);
      for (var i = 0; i < n; i++) {
        var ct = t0 + 0.04 + Math.random() * dur * 0.68;
        var att = (ct - t0) / dur;
        var cs = ctx.createBufferSource(); cs.buffer = clapBuf;
        cs.playbackRate.value = 0.8 + Math.random() * 0.6;
        var cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 1300 + Math.random() * 2400; cf.Q.value = 1.3;
        var cg = ctx.createGain(); cg.gain.value = (0.05 + Math.random() * 0.07) * power * (1 - att * 0.45);
        var cp = panNode(basePan + (Math.random() * 1.5 - 0.75));
        cs.connect(cf); cf.connect(cg); cg.connect(cp); cp.connect(bus);
        cs.start(ct); cs.stop(ct + 0.3);
      }

      /* ③ 환호성 — '우~'·'예~' 합창 여러 목소리 */
      var vn = Math.round(2 + power * 3);
      for (var v = 0; v < vn; v++) {
        var kind = Math.random() < 0.58 ? 'woo' : 'hey';
        var vt = t0 + 0.03 + Math.random() * 0.55;
        voice(kind, vt, power * (0.7 + Math.random() * 0.3), basePan + (Math.random() * 1.5 - 0.75), 0.55 + Math.random() * 0.75);
      }
    }
    function debug() {
      return { started: started, running: !!(ctx && ctx.state === 'running'), state: ctx ? ctx.state : 'none', enabled: enabled, active: active,
        cheers: cheers, bed: BED, air: AIR, sampleRate: ctx ? ctx.sampleRate : 0 };
    }
    return { start: start, stop: stop, cheer: cheer, setEnabled: setEnabled, toggle: toggle,
      isEnabled: function () { return enabled; }, debug: debug };
  })();
  window.__ntCrowd = crowd;

  /* 🎉 함성 켜짐/끔 칩 (소리 켜기 옆 · 기본 켜짐) */
  var crowdBtn = $('#cCrowd');
  function syncCrowdBtn() {
    if (!crowdBtn) return;
    var on = crowd.isEnabled();
    crowdBtn.setAttribute('aria-pressed', String(on));
    crowdBtn.textContent = on ? '🎉 함성 켜짐' : '🎉 함성 끔';
  }
  if (crowdBtn) crowdBtn.addEventListener('click', function () { crowd.toggle(); syncCrowdBtn(); });
  syncCrowdBtn();

  /* 잔잔한 랜덤 환호 — 소리가 켜져 있을 때만, 7초마다 45% 확률로 아주 작게 */
  setInterval(function () {
    if (!crowd.debug().running) return;
    if (Math.random() < 0.45) crowd.cheer(0.2, { pan: Math.random() * 1.5 - 0.75 });
  }, 7000);

  /* ── ⑬ 구간 · 비트 · 함성 ── */
  var curSec = -1, lastBeat = -1, cheerAcc = 0, nextCheer = 500;
  function sectionAt(ratio) {
    for (var i = 0; i < SECTIONS.length; i++) { if (ratio < SECTIONS[i].to) return i; }
    return SECTIONS.length - 1;
  }
  function applySection(idx) {
    if (idx === curSec) return;
    curSec = idx;
    var s = SECTIONS[idx];
    app.dataset.section = s.key;
    app.style.setProperty('--s1', s.c1);
    app.style.setProperty('--s2', s.c2);
    app.style.setProperty('--sg', s.cg);
    if (secBadgeTxt) secBadgeTxt.textContent = '♪ ' + s.label;
    if (audSec) audSec.textContent = '♪ ' + s.label;
    mascotCall(s.call[0], s.call[1], 3400);
    if (s.key === 'chorus') crowd.cheer(0.62);
    if (s.key === 'climax') { burst(46); crowd.cheer(1.0); }
    if (s.key === 'encore') { burst(26); crowd.cheer(0.72); }
    pushLine(creator(1 + Math.floor(Math.random() * 50)), SEC_CHAT[s.key]);
  }
  function burst(n) {
    if (reduce || !bursts) return;
    var cols = ['#ffd166', '#ff7ab8', '#7fe3ff', '#a8ffb4', '#f3d28e', '#ff8a5c', '#c59bff'];
    for (var i = 0; i < n; i++) {
      var s = document.createElement('i');
      s.style.left = (Math.random() * 100) + '%';
      s.style.background = cols[i % cols.length];
      s.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
      s.style.animationDelay = (Math.random() * 0.25) + 's';
      s.style.setProperty('--dx', (Math.random() * 140 - 70) + 'px');
      s.style.setProperty('--fall', (180 + Math.random() * 240) + 'px');
      s.style.setProperty('--rot', (Math.random() * 900 - 450) + 'deg');
      bursts.appendChild(s);
      (function (x) { setTimeout(function () { if (x.parentNode) x.parentNode.removeChild(x); }, 3400); })(s);
    }
  }
  var POPS = ['💛', '✨', '🎶', '👏', '🔥', '💖', '🎤'];
  var lastSpikeT = 0;
  function cheerSeats(n) {
    for (var k = 0; k < n; k++) {
      var seat = seatEls[Math.floor(Math.random() * seatEls.length)];
      if (!seat || seat.classList.contains('cheer')) continue;
      seat.classList.add('cheer');
      var pop = document.createElement('span'); pop.className = 'seat-pop'; pop.textContent = POPS[Math.floor(Math.random() * POPS.length)];
      seat.appendChild(pop);
      (function (s, p) { setTimeout(function () { s.classList.remove('cheer'); if (p.parentNode) p.parentNode.removeChild(p); }, 1100 + Math.random() * 600); })(seat, pop);
    }
    /* 객석 함성 급등(한꺼번에 3석 이상) → 작은 환호 물결 (4.2초에 한 번만) */
    if (n >= 3) {
      var now = (window.performance && performance.now) ? performance.now() : Date.now();
      if (now - lastSpikeT > 4200) { lastSpikeT = now; crowd.cheer(0.34, { pan: Math.random() * 1.2 - 0.6 }); }
    }
  }

  /* 좌석 클릭 → 그 자리 쪽에서 작게 환호 */
  if (seatsWrap) seatsWrap.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('.seat') : null;
    if (!a) return;
    var r = a.getBoundingClientRect();
    var pan = r.left + r.width / 2;
    var vw = window.innerWidth || 1280;
    crowd.cheer(0.3, { pan: ((pan / vw) * 2 - 1) * 0.7 });
  });
  function tick() {
    var dur = 30, t;
    if (video && isFinite(video.duration) && video.duration > 0) dur = video.duration;
    if (video && !video.paused && video.readyState >= 2) t = video.currentTime;
    else t = (performance.now() / 1000) % dur;
    var ratio = Math.min(0.9999, Math.max(0, t / dur));
    applySection(sectionAt(ratio));
    var bi = Math.floor(t / 0.48);
    if (bi !== lastBeat) { lastBeat = bi; app.dataset.beat = (bi % 2 === 0) ? '1' : '0'; }
    cheerAcc += 90;
    if (cheerAcc >= nextCheer) {
      cheerAcc = 0;
      var s = SECTIONS[curSec < 0 ? 0 : curSec];
      if (s.key === 'climax') { cheerSeats(5); nextCheer = 260 + Math.random() * 180; }
      else if (s.key === 'chorus' || s.key === 'encore') { cheerSeats(3); nextCheer = 420 + Math.random() * 260; }
      else { cheerSeats(2); nextCheer = 620 + Math.random() * 380; }
    }
  }

  /* ── ⑭ 개막 : 커튼 → 조명 스윕 → 크루 상승 → 라이브 ── */
  function goLive() {
    stage.classList.add('curtain-open', 'crew-up', 'curtain-done', 'is-live');
    setStep(showI);
  }
  function intro() {
    if (reduce || params.get('skipintro') === '1') { goLive(); return; }
    setTimeout(function () { stage.classList.add('curtain-open'); }, 480);
    setTimeout(function () { stage.classList.add('crew-up'); }, 1120);
    setTimeout(function () { stage.classList.add('curtain-done', 'is-live'); burst(40); mascotCall('bell', '짜잔! 무대가 열렸어요! 다 같이 즐겨요! 🎉', 3200); crowd.cheer(0.9); }, 2080);
    setTimeout(function () { setStep(showI); }, 2200);
  }

  /* ── ⑮ 뒤로가기 — embed(메인 커튼 안)면 부모에게 커튼 닫기 요청 ── */
  var back = $('#cBack');
  if (back) back.addEventListener('click', function (e) {
    if (window.parent && window.parent !== window) {
      e.preventDefault();
      var origin = location.protocol === 'file:' ? '*' : location.origin;
      window.parent.postMessage({ type: 'neottorang-concert-close' }, origin);
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && window.parent && window.parent !== window && back) back.click();
  });

  /* ── ⑯ 시작 ── */
  var startCity = parseInt(params.get('city') || '1', 10);
  applyTour(isFinite(startCity) && startCity >= 1 && startCity <= TOURS.length ? startCity - 1 : 0, false);
  applySection(sectionAt(0.01));
  pushLine(creator(1), TOURS[tourI].cheer + ' 왔어요! 콘서트방 열렸습니다 🔥');
  pushLine(creator(5), '크루 5인 무대 준비 중… 두근두근 💛');
  tick();
  setInterval(tick, 90);
  intro();
})();
