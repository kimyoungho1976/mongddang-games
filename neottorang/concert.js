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
    if (!video.muted) { try { var p = video.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { } }
    syncSound();
  });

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
    if (s.key === 'climax') burst(46);
    if (s.key === 'encore') burst(26);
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
  function cheerSeats(n) {
    for (var k = 0; k < n; k++) {
      var seat = seatEls[Math.floor(Math.random() * seatEls.length)];
      if (!seat || seat.classList.contains('cheer')) continue;
      seat.classList.add('cheer');
      var pop = document.createElement('span'); pop.className = 'seat-pop'; pop.textContent = POPS[Math.floor(Math.random() * POPS.length)];
      seat.appendChild(pop);
      (function (s, p) { setTimeout(function () { s.classList.remove('cheer'); if (p.parentNode) p.parentNode.removeChild(p); }, 1100 + Math.random() * 600); })(seat, pop);
    }
  }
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
    setTimeout(function () { stage.classList.add('curtain-done', 'is-live'); burst(40); mascotCall('bell', '짜잔! 무대가 열렸어요! 다 같이 즐겨요! 🎉', 3200); }, 2080);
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
