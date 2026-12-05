/* 몽땅 오락실 — 웹 게임 부트 (앱스토어 껍데기 대신 웹용 최소 셸)
 * 게임 모듈 계약: W.Game = {start(), stop(), frame(dt), hud(), revive?}
 * 게임이 끝나면 W.UI.gameOver({score, clear, title, stats}) 를 부릅니다.
 */
(function () {
  'use strict';
  var W = (window.WASD = window.WASD || {});
  var CFG = W.CFG || {};
  var E = W.E;
  var $ = function (s) { return document.querySelector(s); };

  var canvas = $('#cv'), stage = $('#stage');
  var G = null, ctx = null, raf = 0, last = 0, hudAcc = 0, hudSig = '';
  var over = true, paused = false, started = false, fitTimer = 0;
  var errors = [];

  function lsGet(k, d) {
    try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); }
    catch (e) { return d; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 무시 */ }
  }
  function fmt(n) { return E ? E.fmt(n || 0) : String(n || 0); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function noteError(e) {
    var msg = String((e && e.message) || e);
    if (errors.indexOf(msg) === -1) { errors.push(msg); try { console.error('[game]', msg); } catch (x) { /* 무시 */ } }
  }

  var KEY_BEST = 'arcade.best.' + CFG.slug;
  var KEY_PLAYS = 'arcade.plays';
  var KEY_FAV = 'arcade.fav';
  var best = Number(lsGet(KEY_BEST, 0)) || 0;

  function bumpPlays() {
    var m = lsGet(KEY_PLAYS, {}) || {};
    m[CFG.slug] = (Number(m[CFG.slug]) || 0) + 1;
    lsSet(KEY_PLAYS, m);
    var r = lsGet('arcade.recent', []) || [];
    var i = r.indexOf(CFG.slug);
    if (i >= 0) r.splice(i, 1);
    r.unshift(CFG.slug);
    lsSet('arcade.recent', r.slice(0, 20));
  }
  function isFav() {
    var a = lsGet(KEY_FAV, []) || [];
    return a.indexOf(CFG.slug) >= 0;
  }
  function toggleFav() {
    var a = lsGet(KEY_FAV, []) || [];
    var i = a.indexOf(CFG.slug);
    if (i >= 0) a.splice(i, 1); else a.push(CFG.slug);
    lsSet(KEY_FAV, a);
    paintFav();
  }
  function paintFav() {
    var b = $('#btn-fav');
    if (!b) return;
    b.textContent = isFav() ? '★' : '☆';
    b.style.color = isFav() ? '#ffc45e' : '#93a1c9';
    b.setAttribute('aria-pressed', isFav() ? 'true' : 'false');
  }

  /* ── 화면 맞춤 ─────────────────────────────────── */
  function fit() {
    if (!canvas || !stage || !E) return;
    try {
      ctx = E.fit(canvas, stage);
      W.ctx = ctx;
      if (G && G.onResize) G.onResize(ctx);
    } catch (e) { noteError(e); }
  }

  /* ── HUD ──────────────────────────────────────── */
  function updateHud(force) {
    if (!G || !G.hud) return;
    var list;
    try { list = G.hud() || []; } catch (e) { noteError(e); return; }
    var sig = JSON.stringify(list);
    if (!force && sig === hudSig) return;
    hudSig = sig;
    var bar = $('#hudbar');
    if (!bar) return;
    var html = '';
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      html += '<span class="chip' + (c.hot ? ' hot' : '') + '"><i>' + esc(c.k) + '</i><b>' + esc(c.v) + '</b></span>';
    }
    html += '<span class="chip"><i>최고</i><b>' + fmt(best) + '</b></span>';
    bar.innerHTML = html;
  }

  /* ── 루프 ─────────────────────────────────────── */
  function tick(ts) {
    raf = requestAnimationFrame(tick);
    if (!last) last = ts;
    var dt = Math.min(0.05, Math.max(0, (ts - last) / 1000));
    last = ts;
    if (started && !over && !paused && G) {
      try { G.frame(dt); } catch (e) { noteError(e); }
    }
    if (W.Input) {
      try { W.Input.endFrame(); } catch (e) { noteError(e); }
    }
    hudAcc += dt;
    if (hudAcc > 0.2) { hudAcc = 0; updateHud(false); }
  }

  /* ── 오버레이 ─────────────────────────────────── */
  function hideOver() {
    var o = $('#over');
    if (o) { o.classList.add('is-hidden'); o.innerHTML = ''; }
  }
  function showPanel(html) {
    var o = $('#over');
    if (!o) return;
    o.innerHTML = '<div class="panel">' + html + '</div>';
    o.classList.remove('is-hidden');
  }

  function startRun() {
    hideOver();
    paused = false; over = false;
    bumpPlays();
    try { if (G && G.start) G.start(); } catch (e) { noteError(e); }
    started = true;
    last = 0; hudSig = '';
    fit();
    updateHud(true);
    document.body.classList.add('is-playing');
    try { if (W.Audio) W.Audio.play('click'); } catch (e) { /* 무시 */ }
  }

  function gameOver(info) {
    if (over) return;
    over = true; started = false; paused = false;
    info = info || {};
    var score = Math.max(0, Math.round(Number(info.score) || 0));
    var newBest = score > best;
    if (newBest) { best = score; lsSet(KEY_BEST, best); }
    updateHud(true);
    var stats = (info.stats || []).map(function (s) {
      return '<span><i>' + esc(s.k) + '</i><b>' + esc(s.v) + '</b></span>';
    }).join('');
    var gap = best - score;
    var hookLine = newBest ? '🏆 방금 이 기기 1위' : (gap > 0 && gap <= 9 ? '😤 딱 ' + gap + '점 차이' : '');
    var html = '<h2>' + (info.clear ? '🎉 클리어!' : '한 판 끝') + '</h2>' +
      '<p class="sub">' + esc(info.title || (info.clear ? '이번 판을 완료했어요.' : '다시 하면 더 잘할 수 있어요.')) + '</p>' +
      '<div class="bigscore">' + fmt(score) + '<span>점</span></div>' +
      (newBest ? '<p class="newbest">🏆 내 최고 기록!</p>'
              : '<p class="newbest" style="color:#93a1c9">최고 ' + fmt(best) + '점' + (hookLine ? ' · ' + hookLine : '') + '</p>') +
      (stats ? '<div class="stats">' + stats + '</div>' : '') +
      '<div class="adslot" data-ad="gameOver"></div>' +
      '<div class="btns"><button class="btn gold" data-act="retry">' + (CFG.grow ? '계속 키우기' : '다시하기') + '</button>' +
      '<div class="row"><a class="btn" href="' + nextHref() + '">다른 게임</a>' +
      '<a class="btn ghost" href="../index.html">오락실로</a></div></div>' +
      '<p class="note">' + esc((CFG.controls && CFG.controls.move) || 'WASD') + ' 이동 · Space 실행 · 1~4 스킬</p>';
    showPanel(html);
    try { if (W.Audio) W.Audio.play(info.clear ? 'win' : 'lose'); } catch (e) { /* 무시 */ }
  }

  function nextHref() {
    return (CFG.next || '') + '.html';
  }

  function pauseGame() {
    if (over || paused || !started) return;
    paused = true;
    var extra = CFG.grow ? '<button class="btn ghost" data-act="reset">성장 기록 지우기</button>' : '';
    showPanel('<h2>일시정지</h2><p class="sub">' +
      (CFG.grow ? '이 게임은 자리를 비워도 자동으로 쌓여요.' : '잠깐 쉬어 갈까요?') + '</p>' +
      '<div class="btns"><button class="btn gold" data-act="resume">계속하기</button>' +
      '<div class="row"><button class="btn" data-act="retry">' + (CFG.grow ? '계속 키우기' : '다시하기') + '</button>' +
      '<a class="btn ghost" href="../index.html">오락실로</a></div>' + extra + '</div>');
  }

  function resumeGame() {
    if (!paused) return;
    paused = false;
    hideOver();
    last = 0;
  }

  /* ── 부트 ─────────────────────────────────────── */
  function boot() {
    G = W.Game || null;
    document.body.classList.add('is-playing');
    paintFav();

    if (!G) {
      showPanel('<h2>게임을 불러오지 못했어요</h2><p class="sub">새로고침하거나 오락실에서 다시 골라 주세요.</p>' +
        '<div class="btns"><a class="btn gold" href="../index.html">오락실로</a></div>');
      return;
    }

    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
      if (!t) return;
      var act = t.getAttribute('data-act');
      if (act === 'retry') startRun();
      else if (act === 'resume') resumeGame();
      else if (act === 'reset') {
        if (window.confirm && window.confirm('이 게임의 성장 기록을 지울까요? 되돌릴 수 없어요.')) {
          if (W.Game && W.Game.reset) W.Game.reset();
          startRun();
        }
      }
    });

    var snd = $('#btn-sound');
    if (snd) {
      snd.textContent = (W.Audio && W.Audio.isOn && W.Audio.isOn()) ? '🔊' : '🔇';
      snd.addEventListener('click', function () {
        var on = W.Audio ? W.Audio.toggle() : false;
        snd.textContent = on ? '🔊' : '🔇';
      });
    }
    var fav = $('#btn-fav');
    if (fav) fav.addEventListener('click', toggleFav);

    window.addEventListener('keydown', function (e) {
      if (e.code === 'Escape') { e.preventDefault(); if (paused) resumeGame(); else pauseGame(); }
    });
    window.addEventListener('resize', function () {
      clearTimeout(fitTimer);
      fitTimer = setTimeout(fit, 120);
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && started && !over) pauseGame();
    });

    if (W.Input) W.Input.bindPad();
    fit();
    setTimeout(fit, 60);
    setTimeout(fit, 350);
    startRun();
    raf = requestAnimationFrame(tick);

    /* 자동 검증용 (사용자 동작에는 영향 없음) */
    W.__test = window.__test = {
      screen: function () { return over ? 'result' : paused ? 'pause' : 'play'; },
      playing: function () { return started && !over && !paused; },
      score: function () { return best; },
      probe: function () { try { return G && G.probe ? G.probe() : null; } catch (e) { return null; } },
      info: function () { return { slug: CFG.slug, title: CFG.title, errors: errors.slice() }; },
      start: startRun,
      over: gameOver
    };
  }

  W.UI = { gameOver: gameOver, toast: function () { } };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
