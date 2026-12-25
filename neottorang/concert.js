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
    { tag: 'TOUR #01', city: '서울', spot: '광화문', desc: '도심 한복판, 별빛이 쏟아지는 광화문 무대', c1: '#ffd166', c2: '#3f6fd8', glow: 'rgba(255,209,102,.55)', cheer: '서울 광화문!', atlas: { city: '11010', slug: 'seoul' } },
    { tag: 'TOUR #02', city: '부산', spot: '해운대', desc: '파도 소리와 함께 터지는 해운대 밤바다 무대', c1: '#5ee0d6', c2: '#2a6fe0', glow: 'rgba(94,224,214,.55)', cheer: '부산 해운대!', atlas: { city: '21090', slug: 'busan' } },
    { tag: 'TOUR #03', city: '강릉', spot: '경포', desc: '호수 위 달빛이 번지는 경포 호수 무대', c1: '#9fd8ff', c2: '#3f9c8f', glow: 'rgba(159,216,255,.55)', cheer: '강릉 경포!', atlas: { city: '32030', slug: 'gangneung' } },
    { tag: 'TOUR #04', city: '제주', spot: '애월', desc: '노을빛 바다가 무대가 되는 애월 해안 무대', c1: '#ff9a6b', c2: '#7a4fd8', glow: 'rgba(255,154,107,.55)', cheer: '제주 애월!', atlas: { city: '39010', slug: 'jeju' } },
    { tag: 'TOUR #05', city: '전주', spot: '한옥마을', desc: '기와지붕 아래 울려 퍼지는 한옥마을 무대', c1: '#f3c26b', c2: '#b4453a', glow: 'rgba(243,194,107,.55)', cheer: '전주 한옥마을!', atlas: { city: '35011', slug: 'jeonju' } },
    { tag: 'TOUR #06', city: '대구', spot: '수성못', desc: '수성못 분수쇼 위로 빛이 오르는 호수 무대', c1: '#7fe3ff', c2: '#8a5cf0', glow: 'rgba(127,227,255,.55)', cheer: '대구 수성못!', atlas: { city: '22060', slug: 'daegu' } },
    { tag: 'TOUR #07', city: '대전', spot: '엑스포', desc: '한빛탑 불빛처럼 퍼지는 엑스포 광장 무대', c1: '#8ab4ff', c2: '#e05fd0', glow: 'rgba(138,180,255,.55)', cheer: '대전 엑스포!', atlas: { city: '25040', slug: 'daejeon' } },
    { tag: 'TOUR #08', city: '광주', spot: '충장로', desc: '충장로 밤거리, 흥이 넘치는 광주 무대', c1: '#9ff08a', c2: '#e0a030', glow: 'rgba(159,240,138,.55)', cheer: '광주 충장로!', atlas: { city: '24010', slug: 'gwangju' } }
  ];
  /* v3.6 : 전국 여행 위성지도 도시 잠금 링크 — ?city=11010&lock=1&tour=seoul&label=서울&spot=광화문 */
  function atlasHref(t) {
    return '../atlas/?city=' + t.atlas.city + '&lock=1&tour=' + t.atlas.slug +
      '&label=' + encodeURIComponent(t.city) + '&spot=' + encodeURIComponent(t.spot);
  }

  /* ── ② 곡 구간 (30초 MV 기준 · 비율 0~1) ── */
  var SECTIONS = [
    { key: 'intro', label: '인트로', from: 0, to: 0.17, c1: '#8fd8ff', c2: '#3a6df0', cg: '#bfe8ff', call: ['bell', '안녕하세요! 너또랑에 오신 걸 환영해요! 딸랑딸랑, 별빛 종이에요!'], voice: 'bell_hello' },
    { key: 'verse', label: '벌스', from: 0.17, to: 0.40, c1: '#7ff0d0', c2: '#2f8f8f', cg: '#a8ffe6', call: ['bear', '편안한 공간미학, 따뜻한 소리감성! 함께 있으면 마음이 포근해져요!'], voice: 'bear_axis' },
    { key: 'chorus', label: '후렴', from: 0.40, to: 0.60, c1: '#ffd166', c2: '#ff7a59', cg: '#ffe6a0', call: ['bird', '와아! 다 같이 박수 짝짝짝!'], voice: 'bird_cheer' },
    { key: 'climax', label: '클라이맥스', from: 0.60, to: 0.84, c1: '#ff7ab8', c2: '#ff5a3c', cg: '#ffb0d6', call: ['bell', '오늘 무대 그냥 지나치면 진짜 손해예요!'], voice: 'bell_hook' },
    { key: 'encore', label: '앵콜', from: 0.84, to: 1.01, c1: '#c59bff', c2: '#4fb8ff', cg: '#e0ccff', call: ['bear', '내일 또 만나요! 너또랑~'], voice: 'bear_bye' }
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
  /* v3.6 : 객석 말풍선 세 번째 줄 — 역할별 짧은 활기찬 한마디 */
  var ROLE_LINES = {
    '쇼츠 훅': '첫 3초에 시선 잡아!', '쇼핑쇼츠': '쓰기 전과 후가 달라!', '현장영상': '사진보다 살아있는 장면!',
    '스레드 홍보': '한 줄이면 퍼져 나가!', 'KDP 홍보': '책 한 권의 온기를 전해!', '프로그램 소개': '누르면 바로 돼!',
    '시니어 콘텐츠': '천천히, 오래 듣는 힘!', '지역 홍보': '우리 동네를 영상으로!', '라이브·발표': '오늘 이 자리, 빛나게!', '브랜드 스토리': '이야기가 브랜드가 돼!'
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
  var tbNo = $('#tbNo'), tbCity = $('#tbCity'), tbDesc = $('#tbDesc'), tourAtlas = $('#tourAtlas');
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
    /* v3.6 : 도시가 바뀌면 「🗺️ ○○ 투어 지도 ↗」 링크도 그 도시 잠금 주소로 바뀜 */
    if (tourAtlas) {
      tourAtlas.href = atlasHref(t);
      tourAtlas.textContent = '🗺️ ' + t.city + ' 투어 지도 ↗';
      tourAtlas.setAttribute('aria-label', t.city + ' ' + t.spot + ' 투어 — 전국 여행 위성지도에서 ' + t.city + '만 보기');
    }
    chipEls.forEach(function (b, k) { var on = k === tourI; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
    document.title = t.tag + ' ' + t.city + ' ' + t.spot + ' — 🎤 너또랑 전국 순회공연 콘서트방';
    if (announce) {
      mascotSay('bird', t.cheer + ' 반갑습니다! 이번 회차 시작!', 3600, { voice: 'bird_hello', force: true });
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
      /* v3.5 : 좌석 번호(#01~#50)·네모 카드 제거 — 인물 캐릭터가 둥근 극장 의자에 앉은 미니 피규어.
         이름·역할은 호버/포커스 말풍선(seat-cap)과 title·aria-label 로만 보여 준다. */
      a.style.setProperty('--i', String((no - 1) % 25));
      a.title = c.name + ' · ' + c.role;
      a.innerHTML = '<span class="seat-fig">' +
        '<span class="seat-back" aria-hidden="true"></span>' +
        '<span class="seat-shoulders" aria-hidden="true"></span>' +
        '<span class="seat-head"><img class="seat-img" src="' + c.hug + '" alt="" ' + (no <= 10 ? '' : 'loading="lazy" ') + 'decoding="async"></span>' +
        '<span class="seat-stick" aria-hidden="true"><i></i></span>' +
        '</span>' +
        '<span class="seat-cap"><b>' + esc(c.name) + '</b><em>' + esc(c.role) + '</em><span class="seat-line">' + esc(ROLE_LINES[c.role] || c.sub) + '</span></span>';
      frag.appendChild(a); seatEls.push(a);
    }
    seatsWrap.appendChild(frag);
  })();
  /* v3.6 : 객석 말풍선이 화면 왼쪽·오른쪽 밖으로 잘리지 않게 좌우 보정(--cap-dx) */
  function clampSeatCap(seat) {
    var cap = seat.querySelector('.seat-cap'); if (!cap) return;
    seat.style.setProperty('--cap-dx', '0px');
    var r = seat.getBoundingClientRect();
    var cw = cap.offsetWidth || 0, half = cw / 2 + 8;
    var cx = r.left + r.width / 2, vw = window.innerWidth || 1280, dx = 0;
    if (cx - half < 6) dx = 6 - (cx - half);
    else if (cx + half > vw - 6) dx = (vw - 6) - (cx + half);
    if (dx) seat.style.setProperty('--cap-dx', Math.round(dx) + 'px');
  }
  if (seatsWrap) {
    seatsWrap.addEventListener('mouseover', function (e) { var a = e.target && e.target.closest ? e.target.closest('.seat') : null; if (a) clampSeatCap(a); });
    seatsWrap.addEventListener('focusin', function (e) { var a = e.target && e.target.closest ? e.target.closest('.seat') : null; if (a) clampSeatCap(a); });
  }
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

  /* ── ⑨ 마스코트 감독 3인방 (v3.5 : 말풍선 + 손 흔들기 + 공용 목소리 팩) ── */
  var mascots = {};
  $$('.st-mascot').forEach(function (m) { mascots[m.dataset.m] = m; });
  var callTs = {}, waveTs = {};
  function clearSays() { $$('.st-mascot').forEach(function (m) { m.classList.remove('saying', 'is-call'); clearTimeout(callTs[m.dataset.m]); }); }
  /* mascotSay : 한 마리만 말하게 — 말풍선 + 손 흔들기(is-wave) + (opts.voice 있으면) 목소리 */
  function mascotSay(key, text, ms, opts) {
    var m = mascots[key]; if (!m) return;
    var b = m.querySelector('.m-bubble'); if (b) b.textContent = text;
    m.classList.remove('is-wave');
    void m.offsetWidth;
    m.classList.add('saying', 'is-call', 'is-wave');
    clearTimeout(callTs[key]);
    callTs[key] = setTimeout(function () { m.classList.remove('saying', 'is-call'); }, ms || 3600);
    clearTimeout(waveTs[key]);
    waveTs[key] = setTimeout(function () { m.classList.remove('is-wave'); }, 1000);
    if (opts && opts.voice) {
      if (opts.force) cancelAutoVoice();
      playVoice(opts.voice, opts.vol, opts.force ? { force: true } : { auto: true });
    }
  }
  /* mascotCall : 기존 호출 호환 — 다른 마스코트 말풍선을 닫고 한 마리만 */
  function mascotCall(key, text, ms) {
    clearSays();
    mascotSay(key, text, ms);
  }
  /* v3.5 : 마스코트 공용 목소리 팩(3종 × 6상황 = 18 · audio/mascot/) */
  var VOICE_LINES = {
    bell: {
      name: '별빛 종',
      lines: {
        hello: '안녕하세요! 너또랑에 오신 걸 환영해요! 딸랑딸랑, 별빛 종이에요!',
        axis: '청결한 공간음색! 소음에서 벗어나 마음을 씻어 주는 또 하나의 세상이에요!',
        cheer: '와아! 다 같이 박수 짝짝짝!',
        hook: '오늘 무대 그냥 지나치면 진짜 손해예요!',
        comfort: '오늘 하루도 정말 수고했어요! 너또랑이 응원할게요!',
        bye: '내일 또 만나요! 너또랑~'
      }
    },
    bear: {
      name: '구름 곰',
      lines: {
        hello: '안녕! 구름 곰이야. 너또랑에 온 걸 환영해!',
        axis: '편안한 공간미학, 따뜻한 소리감성! 함께 있으면 마음이 포근해져요!',
        cheer: '와아! 다 같이 박수 짝짝짝!',
        hook: '오늘 무대 그냥 지나치면 진짜 손해예요!',
        comfort: '오늘 하루도 정말 수고했어요! 너또랑이 응원할게요!',
        bye: '내일 또 만나요! 너또랑~'
      }
    },
    bird: {
      name: '아기 노래새',
      lines: {
        hello: '짹짹! 아기 노래새예요! 너또랑에 오신 걸 환영해요!',
        axis: '따뜻한 소리감성, 행복한 힐링필드! 노래하는 세상이에요!',
        cheer: '와아! 다 같이 박수 짝짝짝!',
        hook: '오늘 무대 그냥 지나치면 진짜 손해예요!',
        comfort: '오늘 하루도 정말 수고했어요! 너또랑이 응원할게요!',
        bye: '내일 또 만나요! 너또랑~'
      }
    }
  };
  var SIT_CYCLE = ['hello', 'axis', 'cheer', 'hook', 'comfort', 'bye'];
  var sitIdx = { bell: 0, bear: 0, bird: 0 }, lastTalk = {};
  function mascotTalk(key, force) {            // 호버/클릭 → 다음 상황 멘트 차례로
    var v = VOICE_LINES[key]; if (!v) return;
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (!force && now - (lastTalk[key] || 0) < 700) return;
    lastTalk[key] = now;
    var sit = SIT_CYCLE[sitIdx[key] % SIT_CYCLE.length]; sitIdx[key]++;
    mascotSay(key, v.lines[sit], 3200, { voice: key + '_' + sit, force: force });
  }
  $$('.st-mascot').forEach(function (m) {
    var key = m.dataset.m;
    m.addEventListener('mouseenter', function () { if (!m.classList.contains('is-call')) mascotTalk(key, false); });
    m.addEventListener('click', function () { mascotTalk(key, true); });
    m.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mascotTalk(key, true); } });
  });

  /* ── ⑨-b 너또랑 크루 5인 공용 말풍선 (v3.6) — 무대 구간에 맞춰 멘트 · 누르면 다음 멘트 + ask_crew_trio ── */
  var crewBubble = $('#crewBubble'), crewBubbleLine = $('#crewBubbleLine');
  var CREW_LINES = [
    '안녕하세요! 너또랑 크루예요 ✨',
    '오늘도 청결한 공간음색으로 힐링해요!',
    '가격은? 크루에게 물어보세요!',
    '따뜻한 소리, 살아 숨 쉬는 너또랑 🎶'
  ];
  var CREW_SEC = { intro: 0, verse: 1, chorus: 3, climax: 2, encore: 1 };
  var crewI = 0;
  function crewSay(i, pop) {
    if (!crewBubbleLine) return;
    crewI = ((i % CREW_LINES.length) + CREW_LINES.length) % CREW_LINES.length;
    crewBubbleLine.textContent = CREW_LINES[crewI];
    if (pop && crewBubble) { crewBubble.classList.remove('is-pop'); void crewBubble.offsetWidth; crewBubble.classList.add('is-pop'); }
  }
  if (crewBubble) crewBubble.addEventListener('click', function () {
    cancelAutoVoice();
    crewSay(crewI + 1, true);
    playVoice('ask_crew_trio', 1, { force: true });
  });
  crewSay(0, false);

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
    if (key === 'cta') setTimeout(function () { askCrew(false); }, 150);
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

  /* ── ⑫ 소리 버튼 · 영상 (v3.6 : 들어오면 기본 소리 켜짐 — 무음 아님!) ── */
  var video = $('#crewVideo'), soundBtn = $('#cSound'), sndHint = $('#sndHint');
  var unlocked = false, blockedMuted = false, oneShotBound = false;
  function syncSound() {
    if (!soundBtn || !video) return;
    soundBtn.textContent = video.muted ? '🔊 소리 켜기' : '🔇 소리 끄기';
    soundBtn.setAttribute('aria-pressed', String(!video.muted));
    soundBtn.classList.toggle('is-on', !video.muted);
  }
  function showHint(on) { if (sndHint) sndHint.hidden = !on; }
  function tryPlay() {
    if (!video) return null;
    try { var p = video.play(); if (p && p.catch) p.catch(function () { }); return p; } catch (e) { return null; }
  }
  /* 브라우저가 「소리 있는 자동재생」을 막았을 때만 : 잠깐 무음 재생 + 안내 칩 + 첫 터치에서 즉시 소리 켬 */
  function fallbackMuted() {
    if (!video || unlocked) return;
    blockedMuted = true;
    video.muted = true; syncSound(); tryPlay(); showHint(true);
    bindOneShot();
  }
  function bindOneShot() {
    if (oneShotBound) return; oneShotBound = true;
    document.addEventListener('pointerdown', firstTouch, { capture: true, passive: true });
    document.addEventListener('keydown', firstTouch, true);
  }
  function firstTouch() {
    document.removeEventListener('pointerdown', firstTouch, { capture: true });
    document.removeEventListener('keydown', firstTouch, true);
    oneShotBound = false;
    unlockAll(true);
  }
  /* 첫 터치·클릭 → 음소거 해제 + 영상 재생 + 함성·목소리 잠금 해제 + 안내 칩 숨김 */
  function unlockAll(unmute) {
    unlocked = true; blockedMuted = false;
    if (window.NTVoice) window.NTVoice.unlock();
    showHint(false);
    if (video && unmute) {
      video.muted = false;
      try { var p = video.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { }
    }
    if (unmute) crowd.start();
    syncSound();
  }
  if (video) {
    video.muted = false;              /* v3.6 — 기본부터 소리 켜짐 */
    syncSound();
    var pp0 = tryPlay();
    if (pp0 && pp0.then) {
      pp0.then(function () {
        if (!blockedMuted) { unlocked = true; if (window.NTVoice) window.NTVoice.unlock(); showHint(false); crowd.start(); }
      }).catch(function (err) { if (err && err.name === 'NotAllowedError') fallbackMuted(); });
    }
    video.addEventListener('loadeddata', function () { if (!blockedMuted) tryPlay(); });
    video.addEventListener('volumechange', syncSound);
  }
  if (soundBtn) soundBtn.addEventListener('click', function () {
    if (!video) return;
    if (video.muted) { unlockAll(true); }
    else { video.muted = true; crowd.stop(); showHint(false); syncSound(); }
  });
  if (sndHint) sndHint.addEventListener('click', function () { unlockAll(true); });
  /* ?sound=1 (메인 「🎤 콘서트방 입장」 클릭에서 전달) — 사용자 제스처와 함께 들어오면 곧바로 소리 재생 시도 */
  if (params.get('sound') === '1' && video) {
    video.muted = false; syncSound();
    var ps1 = tryPlay();
    if (ps1 && ps1.catch) ps1.catch(function (err) { if (err && err.name === 'NotAllowedError') fallbackMuted(); });
  }

  /* ── ⑫-b 🎉 실제 CC0 박수·환호 SFX + 공용 단일 목소리 재생기(voice-bus.js) ──
     · v3.6 : 한 번에 한 목소리만 — 새 목소리가 시작되면 이전 목소리를 즉시 pause()+currentTime=0 (겹침 0)
     · 자동 구간 멘트(auto)는 사용자가 누른 목소리가 말하는 중에는 끼어들지 않는다 */
  var voiceBus = window.NTVoice || null;
  var autoVoiceT = null;
  function soundIsOn() { return !!(video && !video.muted); }
  function playVoice(name, vol, opts) {
    var o = opts || {};
    if (!o.force && !soundIsOn()) return false;
    if (!voiceBus) return false;
    if (o.auto && o.delay) {
      clearTimeout(autoVoiceT);
      autoVoiceT = setTimeout(function () { autoVoiceT = null; voiceBus.play(name, { volume: (typeof vol === 'number') ? vol : 1, auto: true }); }, o.delay);
      return true;
    }
    return voiceBus.play(name, { volume: (typeof vol === 'number') ? vol : 1, force: !!o.force, auto: !!o.auto });
  }
  function autoVoice(name, vol, delay) {
    clearTimeout(autoVoiceT);
    autoVoiceT = setTimeout(function () { autoVoiceT = null; playVoice(name, vol, { auto: true }); }, delay || 0);
  }
  function cancelAutoVoice() { clearTimeout(autoVoiceT); autoVoiceT = null; }

  var crowd = (function () {
    var enabled = true, active = false, cheers = 0;
    var SRC = { a: 'audio/sfx/applause_cc0.mp3?v=1', c: 'audio/sfx/cheer_cc0.mp3?v=1' };
    var pool = { a: [], c: [] }, idx = { a: 0, c: 0 };
    function build(k, n) {
      for (var i = 0; i < n; i++) {
        try { var au = new Audio(SRC[k]); au.preload = 'auto'; pool[k].push(au); } catch (e) { }
      }
    }
    function play(key, vol) {
      if (!unlocked || !active || !enabled) return;
      var list = pool[key]; if (!list || !list.length) return;
      var au = list[idx[key] % list.length]; idx[key]++;
      try {
        au.pause(); au.currentTime = 0;
        au.volume = Math.max(0.05, Math.min(1, vol));
        var p = au.play(); if (p && p.catch) p.catch(function () { });
        cheers++;
      } catch (e) { }
    }
    function start() {
      active = true;
      if (!pool.a.length) { build('a', 2); build('c', 2); }
    }
    function stop() { active = false; }
    function setEnabled(on) { enabled = !!on; }
    function toggle() { setEnabled(!enabled); return enabled; }
    /* 함성·박수 한 물결 — power 0.08(작게) ~ 1.15(클라이맥스) → 볼륨 0.35 ~ 1.0 */
    function cheer(power, opts) {
      power = Math.max(0.08, Math.min(1.15, +power || 0.5));
      var vol = Math.min(1, 0.3 + power * 0.62);
      if (power >= 0.95) {                 // 클라이맥스: 환호 → 0.2초 뒤 박수
        play('c', vol);
        setTimeout(function () { play('a', vol * 0.92); }, 210);
        return;
      }
      play(power >= 0.55 || Math.random() < 0.45 ? 'a' : 'c', vol);
    }
    function debug() {
      return { started: pool.a.length > 0, running: !!(enabled && active && unlocked), state: active ? 'running' : 'idle',
        enabled: enabled, active: active, unlocked: unlocked, cheers: cheers,
        clips: ['audio/sfx/applause_cc0.mp3', 'audio/sfx/cheer_cc0.mp3'] };
    }
    return { start: start, stop: stop, cheer: cheer, setEnabled: setEnabled, toggle: toggle,
      isEnabled: function () { return enabled; }, debug: debug };
  })();
  window.__ntCrowd = crowd;

  /* 🎙️ 3️⃣ CTA — 마스코트 3인방 「가격은? 크루에게 물어보세요!」 (sound ON 이면 자동 재생, 버튼 클릭은 항상) */
  var askBtn = $('#ctaAsk'), askPulseT = null;
  function askCrew(force) {
    ['bell', 'bear', 'bird'].forEach(function (k, i) {
      setTimeout(function () { mascotSay(k, '가격은? 크루에게 물어보세요!', 3600); }, i * 90);
    });
    if (askBtn) {
      askBtn.classList.remove('is-speaking'); void askBtn.offsetWidth; askBtn.classList.add('is-speaking');
      clearTimeout(askPulseT); askPulseT = setTimeout(function () { askBtn.classList.remove('is-speaking'); }, 1100);
    }
    if (force) cancelAutoVoice();
    playVoice('ask_crew_trio', 1, force ? { force: true } : { auto: true });
  }
  if (askBtn) askBtn.addEventListener('click', function () { askCrew(true); });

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

  /* 잔잔한 랜덤 환호 — 소리가 켜져 있을 때만, 9초마다 30% 확률로 아주 작게 (실제 CC0 MP3 · 파도소리 bed 없음) */
  setInterval(function () {
    if (!crowd.debug().running) return;
    if (Math.random() < 0.3) crowd.cheer(0.18);
  }, 9000);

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
    if (s.voice) autoVoice(s.voice, 0.95, s.key === 'intro' ? 500 : 150);
    if (CREW_SEC[s.key] != null) crewSay(CREW_SEC[s.key], true);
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
    setTimeout(function () { stage.classList.add('curtain-done', 'is-live'); burst(40); mascotCall('bell', '짜잔! 무대가 열렸어요! 다 같이 박수 짝짝짝! 🎉', 3200); autoVoice('bell_cheer', 0.95, 0); crowd.cheer(0.9); }, 2080);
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
