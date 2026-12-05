/* 몽땅 오락실 — 테마 허브 공용 (전체 허브 + 테마 앱 공용)
 * 데이터: data/index.json (코어 54 + 슬롯 200 + 게임 10,800)
 * window.APP = {id, name, cats:[...]} 이 있으면 그 테마만 보여줍니다(테마 앱).
 */
(function () {
  'use strict';
  var MODE = { score: '목표 점수', survive: '시간 생존', stages: '5구간', sprint: '60초 스프린트', elite: '강화 목표', reverse: '역방향 감쇠' };
  var MAP = { open: '개방', corridor: '복도', islands: '섬', maze: '미로', ring: '고리' };
  var INPUT = { free: '연속 이동', step: '격자 스텝' };
  var GOAL = { coin: '누적 코인', level: '레벨', prestige: '명성' };
  var PAGE = 48;
  /* 실제 사실 기반 유머만 — 없는 돈·보상을 약속하는 문구는 쓰지 않습니다 */
  var HOOKS = [
    '3초만 눌러도 손가락이 아픕니다',
    '이 게임 하다가 폰 던진 사람은 아직 0명',
    '여기서 나가도 손해는 없습니다. 아마도',
    '옆집 아저씨가 아직 못 깬 기록입니다',
    '이름은 이상한데 게임은 진짜입니다',
    '1점 차이로 지면 하루 종일 생각납니다',
    '설명 읽는 시간이 한 판보다 깁니다',
    '밤에 하면 더 재미있다는 소문이 있습니다',
    '난이도는 당신 손가락이 정합니다',
    '시작하면 3분이 사라집니다',
    '잘 만든 척은 안 했습니다',
    '이 화면에서 3초 멈춘 당신, 이미 절반 성공'
  ];
  var APP = window.APP || null;

  var CORE = [], SLOT = [], GSLOT = [], ALL = [];
  var state = { q: '', cat: 'all', genre: 'all', sort: 'rec', shown: 0, vars: false };
  var FEAT = [], VARIANTS = [];
  var view = [];
  var $ = function (s) { return document.querySelector(s); };

  function lsGet(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ } }
  var FAV = new Set(lsGet('arcade.fav', []) || []);
  var PLAYS = lsGet('arcade.plays', {}) || {};
  var BEST = {};

  function slugOf(g) {
    var n = g.i < 10 ? '0' + g.i : String(g.i);
    return (g.fam ? 'g1-' : 'w2-') + CORE[g.ci].id + '-v' + n;
  }
  function bestOf(slug) {
    if (!(slug in BEST)) BEST[slug] = Number(lsGet('arcade.best.' + slug, 0)) || 0;
    return BEST[slug];
  }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function hookFor(g) {
    if (g.fam === 2) return '한 판 3분, 손끝으로 하는 퍼즐';
    return HOOKS[Math.abs(g.ci * 7 + g.i * 3) % HOOKS.length];
  }
  function meta(g) {
    var s = g.s;
    if (g.fam === 2) return '한 판 퍼즐 · WASD';
    return g.fam ? (GOAL[s.goal] + ' · ' + s.l.split(' ')[0]) : (MODE[s.m] + ' · ' + MAP[s.map]);
  }

  function init(data) {
    CORE = data.cores; SLOT = data.slots; GSLOT = data.gslots;
    var idx = data.idx;
    for (var k = 0; k < idx.length; k++) {
      var ci = idx[k][0], fam = idx[k][1], si = idx[k][2];
      var s = fam ? GSLOT[si] : SLOT[si];
      var g = { ci: ci, fam: fam, i: s.i, s: s, c: CORE[ci] };
      g.slug = slugOf(g);
      if (APP && APP.cats && APP.cats.indexOf(g.c.cat) < 0) continue;
      ALL.push(g);
    }
    (data.special || []).forEach(function (sp) {
      if (APP && APP.cats && APP.cats.indexOf(sp.cat) < 0) return;
      ALL.unshift({ ci: -1, fam: 2, i: 0, slug: sp.slug, c: sp, s: { i: 0, l: sp.genre, goal: 0 } });
    });
    FEAT = ALL.filter(function (g) { return g.fam === 2 || (g.fam === 1 && g.i === 1); });
    VARIANTS = ALL.filter(function (g) { return FEAT.indexOf(g) < 0; });
    $('#total').textContent = ALL.length.toLocaleString('ko-KR');
    var usedCores = {};
    ALL.forEach(function (g) { usedCores[g.c.id] = 1; });
    var nc = Object.keys(usedCores).length;
    $('#corecnt').textContent = String(nc);
    buildChips(data.cats);
    buildGenres();
    bind();
    apply();
    renderRecent();
    renderRivals();
    renderApps();
  }

  function buildChips(cats) {
    var box = $('#cats');
    var counts = {};
    ALL.forEach(function (g) { counts[g.c.cat] = (counts[g.c.cat] || 0) + 1; });
    var html = '<button class="chip on" data-cat="all">전체<span class="n">' + ALL.length + '</span></button>';
    cats.forEach(function (c) {
      if (APP && APP.cats && APP.cats.indexOf(c.id) < 0) return;
      if (!counts[c.id]) return;
      html += '<button class="chip" data-cat="' + c.id + '">' + c.emoji + ' ' + c.name +
        '<span class="n">' + (counts[c.id] || 0) + '</span></button>';
    });
    html += '<button class="chip" data-cat="fav">★ 즐겨찾기<span class="n" id="favn">' + FAV.size + '</span></button>';
    box.innerHTML = html;
  }

  function buildGenres() {
    var sel = $('#genre');
    var seen = {}, html = '<option value="all">모든 장르</option>';
    CORE.forEach(function (c) {
      if (APP && APP.cats && APP.cats.indexOf(c.cat) < 0) return;
      if (seen[c.genre]) return;
      seen[c.genre] = 1;
      html += '<option value="' + c.genre + '">' + c.genre + '</option>';
    });
    sel.innerHTML = html;
  }

  function bind() {
    var input = $('#q'), t = 0;
    input.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () {
        state.q = input.value.trim().toLowerCase().replace(/\s+/g, '');
        $('#search').classList.toggle('has', !!input.value);
        apply();
      }, 140);
    });
    $('#clearq').addEventListener('click', function () {
      input.value = ''; state.q = ''; $('#search').classList.remove('has'); apply();
    });
    $('#cats').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      state.cat = b.getAttribute('data-cat');
      for (var i = 0; i < this.children.length; i++) this.children[i].classList.toggle('on', this.children[i] === b);
      apply();
    });
    $('#genre').addEventListener('change', function () { state.genre = this.value; apply(); });
    $('#sort').addEventListener('change', function () { state.sort = this.value; apply(); });
    var fb = $('#fatebtn');
    if (fb) fb.addEventListener('click', fate);
    $('#random').addEventListener('click', function () {
      var list = view.length ? view : ALL;
      location.href = 'p/' + list[Math.floor(Math.random() * list.length)].slug + '.html';
    });
    $('#more').addEventListener('click', function () { renderMore(); });
    var vb = $('#varsbtn');
    if (vb) vb.addEventListener('click', function () { state.vars = !state.vars; state.shown = 0; apply(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) renderMore();
      }, { rootMargin: '900px 0px' }).observe($('#sentinel'));
    }
  }

  function fate() {
    var list = view.length ? view : ALL;
    if (!list.length) return;
    var pick = list[Math.floor(Math.random() * list.length)];
    var box = document.createElement('div');
    box.className = 'fatebox';
    box.innerHTML = '<div class="fatebox-in"><p>두구두구…</p><b id="fate-name">' + escAttr(pick.slug) + '</b><span>운명은 바꿀 수 없습니다 (새로고침하면 바뀜)</span></div>';
    document.body.appendChild(box);
    var name = box.querySelector('#fate-name');
    var n = 0, total = 12;
    var tick = setInterval(function () {
      n++;
      var g = list[Math.floor(Math.random() * list.length)];
      name.textContent = g.c.name + ' · ' + g.s.l;
      if (n >= total) {
        clearInterval(tick);
        name.textContent = pick.c.name + ' · ' + pick.s.l;
        box.querySelector('span').textContent = '당첨. 3초 뒤 시작합니다.';
        setTimeout(function () { location.href = 'p/' + pick.slug + '.html'; }, 900);
      }
    }, 110);
  }

  function renderRivals() {
    var box = $('#rivals');
    if (!box) return;
    var rows = [];
    ALL.forEach(function (g) { var b = bestOf(g.slug); if (b) rows.push({ g: g, b: b }); });
    rows.sort(function (a, b) { return b.b - a.b; });
    if (!rows.length) {
      box.innerHTML = '<span class="rv-note">아직 기록이 없습니다. 한 판만 하면 여기에 내 기록이 뜹니다.</span>';
      return;
    }
    var me = rows[0];
    var fake = [['옆집 아저씨', 1.35], ['퇴근길 용사', 1.18], ['새벽반', 0.92], ['주말의 달인', 0.7]];
    var html = '<b>🏆 이 기기 기록실</b>';
    fake.forEach(function (f) {
      html += '<span class="rv' + (f[1] < 1 ? ' win' : '') + '">' + f[0] + ' <i>' + fmt(Math.round(me.b * f[1])) + '</i></span>';
    });
    html += '<span class="rv me">나 <i>' + fmt(me.b) + '</i></span>';
    html += '<em>가상 라이벌 · 이 기기 최고 기록 기준</em>';
    box.innerHTML = html;
  }

  function match(g) {
    if (state.cat === 'fav' && !FAV.has(g.slug)) return false;
    if (state.cat !== 'all' && state.cat !== 'fav' && g.c.cat !== state.cat) return false;
    if (state.genre !== 'all' && g.c.genre !== state.genre) return false;
    if (state.q) {
      var hay = (g.c.name + g.s.l + g.c.genre + g.c.tag + meta(g) + g.slug).toLowerCase().replace(/\s+/g, '');
      if (hay.indexOf(state.q) < 0) return false;
    }
    return true;
  }

  function apply() {
    var isDefault = !state.q && state.cat === 'all' && state.genre === 'all' && state.sort === 'rec';
    var list = (isDefault && !state.vars) ? FEAT.slice() : ALL.filter(match);
    if (state.sort === 'name') {
      list.sort(function (a, b) { return (a.c.name + a.s.l).localeCompare(b.c.name + b.s.l, 'ko'); });
    } else if (state.sort === 'genre') {
      list.sort(function (a, b) { return (a.c.genre + a.c.name).localeCompare(b.c.genre + b.c.name, 'ko') || (a.i - b.i); });
    } else if (state.sort === 'plays') {
      list.sort(function (a, b) { return (PLAYS[b.slug] || 0) - (PLAYS[a.slug] || 0); });
    } else if (state.sort === 'best') {
      list.sort(function (a, b) { return bestOf(b.slug) - bestOf(a.slug); });
    }
    view = list;
    state.shown = 0;
    $('#grid').innerHTML = '';
    $('#stat').textContent = list.length.toLocaleString('ko-KR') + '종';
    $('#empty').style.display = list.length ? 'none' : 'block';
    $('#more').style.display = 'none';
    if (list.length) renderMore();
    paintVarsBar(isDefault);
  }

  function paintVarsBar(isDefault) {
    var bar = $('#varsbar');
    if (!bar) return;
    if (!isDefault || !VARIANTS.length) { bar.style.display = 'none'; return; }
    bar.style.display = 'flex';
    bar.innerHTML = state.vars
      ? '<span>변주까지 전부 보는 중 · ' + ALL.length.toLocaleString('ko-KR') + '종</span><button id="varsbtn">대표만 보기</button>'
      : '<span>대표 ' + FEAT.length + '종만 보여드립니다. 같은 방식의 변주가 <b>' + VARIANTS.length.toLocaleString('ko-KR') + '종</b> 더 있습니다.</span><button id="varsbtn">변주 보기</button>';
    var b = $('#varsbtn');
    if (b) b.addEventListener('click', function () {
      state.vars = !state.vars;
      state.shown = 0;
      apply();
    });
  }

  function renderMore() {
    var from = state.shown, to = Math.min(view.length, from + PAGE);
    if (from >= to) { $('#more').style.display = 'none'; return; }
    var frag = document.createDocumentFragment();
    for (var i = from; i < to; i++) frag.appendChild(card(view[i]));
    $('#grid').appendChild(frag);
    state.shown = to;
    $('#more').style.display = to < view.length ? 'flex' : 'none';
    var b = $('#morebtn');
    if (b) b.textContent = '더 보기 (' + (view.length - to).toLocaleString('ko-KR') + ')';
  }

  function card(g) {
    var a = document.createElement('a');
    a.className = 'card';
    a.href = 'p/' + g.slug + '.html';
    var fav = FAV.has(g.slug);
    var plays = PLAYS[g.slug] || 0;
    var best = bestOf(g.slug);
    var foot = best ? '최고 <b>' + fmt(best) + '</b>점'
      : plays ? '플레이 <b>' + plays + '</b>회' : escAttr(hookFor(g));
    var badge = '';
    if (best) badge = '<span class="badge best">★ ' + fmt(best) + '</span>';
    else if (g.fam === 2) badge = '<span class="badge new">✨ 신작</span>';
    else if (g.fam) badge = '<span class="badge">🌱 키우기</span>';
    else if (g.i <= 10) badge = '<span class="badge">추천</span>';

    var thumb = document.createElement('div');
    thumb.className = 'thumb';
    var cv = document.createElement('canvas');
    cv.width = 192; cv.height = 108;
    thumb.appendChild(cv);
    a.appendChild(thumb);
    a.insertAdjacentHTML('beforeend', badge +
      '<button class="fav' + (fav ? ' on' : '') + '" data-fav="' + g.slug + '" aria-label="즐겨찾기">' + (fav ? '★' : '☆') + '</button>' +
      '<div class="body"><b>' + escAttr(g.c.name + ' · ' + g.s.l) + '</b>' +
      '<span>' + escAttr(g.c.genre) + '</span><em>' + foot + '</em></div>');
    drawThumb(cv, g);
    var fb = a.querySelector('[data-fav]');
    fb.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (FAV.has(g.slug)) FAV.delete(g.slug); else FAV.add(g.slug);
      lsSet('arcade.fav', Array.from(FAV));
      fb.classList.toggle('on', FAV.has(g.slug));
      fb.textContent = FAV.has(g.slug) ? '★' : '☆';
      var fn = $('#favn'); if (fn) fn.textContent = FAV.size;
    });
    return a;
  }

  function escAttr(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function drawThumb(cv, g) {
    var ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    var acc = g.c.accent || '#ffc45e';
    var gd = ctx.createLinearGradient(0, 0, W, H);
    gd.addColorStop(0, shade(acc, -0.72));
    gd.addColorStop(1, '#070c16');
    ctx.fillStyle = gd; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = acc; ctx.fillStyle = acc; ctx.lineWidth = 1.2;
    var cid = g.c.id || g.slug || 'x';
    var kind = (cid.charCodeAt(0) + cid.length) % 6, i;
    if (kind === 0) {
      for (i = 0; i < 5; i++) { ctx.globalAlpha = 0.18 + i * 0.06; ctx.beginPath(); ctx.arc(W * 0.2, H * 0.5, 8 + i * 12, 0, 6.3); ctx.stroke(); }
    } else if (kind === 1) {
      for (var x = 0; x < W; x += 12) { ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 22, H); ctx.stroke(); }
    } else if (kind === 2) {
      for (i = 0; i < 6; i++) { ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.moveTo(W * 0.7, H * (i / 6)); ctx.lineTo(W, H * (i / 6) + 9); ctx.stroke(); }
    } else if (kind === 3) {
      for (i = 0; i < 4; i++) { ctx.globalAlpha = 0.16; ctx.fillRect(10 + i * 26, H - 14, 16, -(10 + i * 8)); }
    } else if (kind === 4) {
      ctx.globalAlpha = 0.2;
      for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(W * 0.78, H * 0.26, 10 + i * 14, 0, 6.3); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(0, H * 0.72); ctx.lineTo(W, H * 0.44); ctx.stroke();
    } else {
      ctx.globalAlpha = 0.22;
      for (i = 0; i < 12; i++) ctx.fillRect(8 + (i % 6) * 30, 12 + Math.floor(i / 6) * 40, 4, 4);
    }
    ctx.globalAlpha = 0.95;
    ctx.font = '44px -apple-system,"Apple Color Emoji","Segoe UI Emoji",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(g.c.emoji || '🎮', W * 0.24, H * 0.52);
    ctx.globalAlpha = 1;
  }

  function shade(hex, amt) {
    var h = String(hex || '#ffc45e').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.substr(0, 2), 16), g2 = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16);
    var f = function (v) { return Math.max(0, Math.min(255, Math.round(v + 255 * amt))); };
    return 'rgb(' + f(r) + ',' + f(g2) + ',' + f(b) + ')';
  }

  function renderRecent() {
    var recent = lsGet('arcade.recent', []) || [];
    var box = $('#recent');
    if (!box) return;
    var g = null;
    for (var i = 0; i < recent.length && !g; i++) {
      g = ALL.find(function (x) { return x.slug === recent[i]; }) || null;
    }
    if (!g) { box.style.display = 'none'; return; }
    box.style.display = 'flex';
    box.innerHTML = '<span>▶ <b>이어서 하기</b> · ' + escAttr(g.c.name + ' · ' + g.s.l) + '</span>' +
      '<a href="p/' + g.slug + '.html">플레이 →</a>';
  }

  function renderApps() {
    var box = $('#apps');
    if (!box || !window.APPS) return;
    box.innerHTML = '<h3>테마별 앱으로 받기</h3><div class="approw">' +
      window.APPS.map(function (a) {
        return '<a class="appcard" href="' + a.href + '"><b>' + a.emoji + ' ' + a.name + '</b>' +
          '<span>' + a.desc + '</span><i>' + a.n.toLocaleString('ko-KR') + '종</i></a>';
      }).join('') + '</div>';
  }

  /* ── PWA 설치·오프라인 저장 ───────────────────────────── */
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    var b = $('#install');
    if (b) b.style.display = 'inline-flex';
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('#install') : null;
    if (t && deferred) { deferred.prompt(); deferred = null; t.style.display = 'none'; }
  });
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* 무시 */ });
    });
  }
  function offlineSave() {
    var btn = $('#offlineSave');
    if (!navigator.serviceWorker || !navigator.serviceWorker.controller) {
      if (btn) btn.textContent = '설치는 잠시 후 다시 시도해 주세요';
      return;
    }
    var urls = ALL.map(function (g) { return 'p/' + g.slug + '.html'; });
    navigator.serviceWorker.controller.postMessage({ type: 'cache-all', urls: urls });
    var done = 0;
    navigator.serviceWorker.addEventListener('message', function (e) {
      if (e.data && e.data.type === 'cache-progress') {
        done = e.data.done;
        if (btn) btn.textContent = '저장 중… ' + Math.round(done / urls.length * 100) + '%';
        if (done >= urls.length && btn) btn.textContent = '✓ 오프라인 저장 완료 (' + urls.length + '종)';
      }
    });
    if (btn) btn.textContent = '저장 시작…';
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('#offlineSave') : null;
    if (t) offlineSave();
  });

  fetch('data/index.json')
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(init)
    .catch(function (err) {
      $('#grid').innerHTML = '';
      $('#empty').style.display = 'block';
      $('#empty').textContent = '게임 목록을 불러오지 못했어요. 새로고침해 주세요. (' + err.message + ')';
    });
})();
