/* 몽땅 오락실 — 성장형(키우기·방치형) 게임 엔진
 * 네 가지 놀이: farm(방치 농장) / pet(고양이 키우기) / bakery(힐링 빵집) / planet(별 키우기)
 * 모든 진행은 localStorage 에 저장되고, 자리를 비운 시간만큼 방치 수익이 쌓입니다.
 *
 * CFG.grow = { kind, goal:'coin'|'level'|'prestige', goalN, pace, theme:{bg,panel,accent,accent2,ink} }
 * 게임 계약은 기존 모듈과 같습니다: W.Game = {start, frame, hud, probe}
 */
(function () {
  'use strict';
  var W = (window.WASD = window.WASD || {});
  var CFG = W.CFG || {};
  var E = W.E;
  var G = CFG.grow || { kind: 'farm', goal: 'coin', goalN: 500, pace: 1, theme: {} };
  var KIND = G.kind, GOAL = G.goal, PACE = Math.max(0.7, Math.min(1.8, +G.pace || 1));
  var TH = G.theme || {};
  var KEY = 'growth.' + CFG.slug;
  var WD = 480, HT = 360;

  var S = null, last = 0, hudSig = '', t = 0, saveAcc = 0, toast = '', toastT = 0, fx = [];

  var MODE_KO = { coin: '누적 코인', level: '레벨', prestige: '명성' };
  var KIND_KO = { farm: '방치 농장', pet: '고양이 키우기', bakery: '힐링 빵집', planet: '별 키우기' };

  /* ── 저장/복원 ───────────────────────────────────────── */
  function fresh() {
    return {
      c: 40, total: 0, lv: 1, pres: 0, up: {}, plots: [], pet: { h: 100, m: 100, k: 100, xp: 0 },
      queue: [], mass: 0, moons: 0, last: Date.now(), born: Date.now(), play: 0, done: false
    };
  }
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
    if (!s || typeof s !== 'object') s = fresh();
    var d = fresh();
    for (var k in d) if (!(k in s)) s[k] = d[k];
    return s;
  }
  function save() {
    S.last = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 무시 */ }
  }
  function reset() {
    try { localStorage.removeItem(KEY); } catch (e) { /* 무시 */ }
    S = fresh();
  }

  /* ── 공통 경제 ───────────────────────────────────────── */
  function rate() { /* 초당 자동 수익 */
    var u = S.up;
    if (KIND === 'farm') return (u.auto || 0) * 1.2 * (1 + (u.value || 0) * 0.3);
    if (KIND === 'pet') return (u.bed || 0) * 2.2 * (1 + S.lv * 0.08) + 0.5 + (S.pet ? S.pet.m : 0) / 100 * 1.1;
    if (KIND === 'bakery') return (u.staff || 0) * 1.6 * (1 + (u.recipe || 0) * 0.35);
    return (S.moons * 1.1 + (u.auto || 0) * 0.9) * (1 + (u.grav || 0) * 0.4) * (1 + (u.moon2 || 0) * 0.22);
  }
  function earn(n) {
    n = Math.max(0, Math.round(n));
    S.c += n; S.total += n;
    S.lv = 1 + Math.floor(Math.sqrt(S.total / 60));
    return n;
  }
  function costOf(base, mul, n) { return Math.round(base * Math.pow(mul, n)); }

  /* ── 입력 ────────────────────────────────────────────── */
  var hits = [];
  function hit(x, y, w, h, fn) { hits.push({ x: x, y: y, w: w, h: h, fn: fn }); }
  function tapAt(gx, gy) {
    for (var i = hits.length - 1; i >= 0; i--) {
      var b = hits[i];
      if (gx >= b.x && gx <= b.x + b.w && gy >= b.y && gy <= b.y + b.h) { b.fn(); return; }
    }
    if (KF && KF.tap) KF.tap(gx, gy);
  }
  function bindTap() {
    var cv = document.getElementById('cv');
    if (!cv || cv.__bound) return;
    cv.__bound = true;
    var go = function (e) {
      e.preventDefault();
      var r = cv.getBoundingClientRect();
      var px = (e.clientX !== undefined ? e.clientX : 0) - r.left;
      var py = (e.clientY !== undefined ? e.clientY : 0) - r.top;
      tapAt(px / r.width * WD, py / r.height * HT);
      try { if (W.Audio) W.Audio.play('click'); } catch (err) { /* 무시 */ }
    };
    cv.addEventListener('pointerdown', go);
  }

  /* ── 그리기 도우미 ───────────────────────────────────── */
  function bg() {
    var c = W.ctx;
    var g2 = c.createLinearGradient(0, 0, 0, HT);
    g2.addColorStop(0, TH.bg || '#101a33');
    g2.addColorStop(1, '#070b14');
    c.fillStyle = g2; c.fillRect(0, 0, WD, HT);
  }
  function rr(x, y, w, h, r, fill, stroke) {
    var c = W.ctx;
    E.rr(c, x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.4; c.stroke(); }
  }
  function txt(s, x, y, size, color, align, weight) {
    E.txt(W.ctx, s, x, y, size, color, align || 'left', weight || 700,
      align === 'center' ? 'middle' : 'alphabetic');
  }
  function coin(n) { return E.fmt(Math.round(n)); }
  function bar(x, y, w, h, p, col) { E.bar(W.ctx, x, y, w, h, p, col); }

  function panelTop() {
    rr(10, 8, 460, 30, 10, 'rgba(8,13,24,.66)', 'rgba(120,150,220,.18)');
    txt(KIND_KO[KIND] + ' · ' + MODE_KO[GOAL] + ' ' + coin(S.target || G.goalN || G.target) + ' 목표', 20, 28, 12, '#dfe8ff', 'left', 800);
    txt('💰 ' + coin(S.c), 458, 28, 13, TH.accent2 || '#ffe08a', 'right', 900);
  }
  function upgradeRow(list) {
    /* 하단 업그레이드 4개 */
    var y = 300, w = 108, gap = 8, x0 = 14;
    for (var i = 0; i < list.length; i++) {
      var u = list[i], n = S.up[u.id] || 0, cost = costOf(u.base, u.mul, n);
      var can = S.c >= cost && (!u.max || n < u.max);
      var x = x0 + i * (w + gap);
      rr(x, y, w, 50, 10, can ? 'rgba(38,58,96,.95)' : 'rgba(20,28,46,.9)', can ? 'rgba(255,196,94,.5)' : 'rgba(90,110,150,.25)');
      txt(u.name + ' Lv' + n + (u.max && n >= u.max ? ' (최대)' : ''), x + w / 2, y + 19, 11, '#dfe8ff', 'center', 800);
      txt((can ? '💰' : '🔒') + coin(cost), x + w / 2, y + 37, 11, can ? '#ffe08a' : '#7f8db0', 'center', 800);
      (function (u2, cost2, can2, maxed) {
        hit(x, y, w, 50, function () {
          if (maxed) { say('더 늘릴 수 없어요'); return; }
          if (!can2) { say('코인이 모자라요'); return; }
          S.c -= cost2; S.up[u2.id] = (S.up[u2.id] || 0) + 1; save(); say(u2.name + ' 업그레이드!');
        });
      })(u, cost, can, u.max && n >= u.max);
    }
  }
  function say(msg, sec) { toast = msg; toastT = sec || 1.6; }
  function drawToast() {
    if (toastT <= 0) return;
    var a = Math.min(1, toastT * 2);
    var c = W.ctx;
    c.globalAlpha = a;
    rr(140, 248, 200, 30, 15, 'rgba(8,13,24,.9)', 'rgba(255,196,94,.35)');
    txt(toast, 240, 268, 12, '#ffe9b8', 'center', 800);
    c.globalAlpha = 1;
  }
  function goalBar() {
    var tg = S.target || G.target || 500;
    var p = GOAL === 'coin' ? S.total / tg : GOAL === 'level' ? S.lv / tg : (S.pres + 1) / tg;
    bar(14, 44, 452, 5, Math.min(1, p), TH.accent || '#48e3c3');
  }

  /* ── 목표 판정 ───────────────────────────────────────── */
  function goalReached() {
    if (S.done) return true;
    if (GOAL === 'coin') return S.total >= G.target;
    if (GOAL === 'level') return S.lv >= G.target;
    return S.pres >= G.target;
  }
  function finish() {
    S.done = true; save();
    W.UI.gameOver({
      score: S.total, clear: true,
      title: '목표 달성! ' + MODE_KO[GOAL] + ' ' + coin(S.target || G.target) + ' · Lv' + S.lv,
      stats: [{ k: '누적 수익', v: coin(S.total) + '코인' }, { k: '레벨', v: 'Lv' + S.lv },
              { k: '명성', v: S.pres }, { k: '플레이', v: Math.round(S.play / 60) + '분' }]
    });
  }

  /* ── 종류별: 농장 ────────────────────────────────────── */
  function farmInit() {
    S.target = G.target;
    if (!S.plots.length) S.plots = [{ p: 0, ripe: false }];
    while (S.plots.length < Math.min(9, 1 + (S.up.plots || 0))) S.plots.push({ p: 0, ripe: false });
  }
  function farmTick(dt) {
    while (S.plots.length < Math.min(9, 1 + (S.up.plots || 0))) S.plots.push({ p: 0, ripe: false });
    var growT = 14 / (1 + (S.up.speed || 0) * 0.28) / PACE;
    var val = 9 * (1 + (S.up.value || 0) * 0.42) * (1 + S.lv * 0.05);
    for (var i = 0; i < S.plots.length; i++) {
      var pl = S.plots[i];
      if (pl.ripe) continue;
      pl.p += dt / growT;
      if (pl.p >= 1) {
        pl.p = 1; pl.ripe = true;
        if ((S.up.auto || 0) > 0 && i < (S.up.auto || 0) * 2) { pl.ripe = false; pl.p = 0; earn(val); }
      }
    }
    S.autoVal = val;
  }
  function farmDraw() {
    var cols = 3, cw = 132, ch = 62, x0 = 22, y0 = 62;
    for (var i = 0; i < S.plots.length; i++) {
      var x = x0 + (i % cols) * (cw + 10), y = y0 + Math.floor(i / cols) * (ch + 8);
      var pl = S.plots[i];
      rr(x, y, cw, ch, 12, pl.ripe ? 'rgba(90,140,70,.45)' : 'rgba(43,32,22,.7)', 'rgba(160,200,140,.28)');
      if (pl.ripe) {
        txt('🌾', x + cw / 2, y + 40, 30, '#fff', 'center', 800);
        txt('수확!', x + cw / 2, y + 56, 10, '#ffe9b8', 'center', 800);
      } else {
        bar(x + 14, y + ch - 16, cw - 28, 5, pl.p, '#8bd07a');
        txt(pl.p > 0 ? '자라는 중' : '눌러서 심기', x + cw / 2, y + 34, 11, '#a9b8d8', 'center', 700);
      }
    }
    upgradeRow([{ id: 'plots', name: '밭', base: 45, mul: 2.0, max: 8 },
                { id: 'speed', name: '성장', base: 55, mul: 1.7 },
                { id: 'value', name: '가치', base: 70, mul: 1.85 },
                { id: 'auto', name: '일꾼', base: 240, mul: 2.6, max: 4 }]);
    if (!hits.__farm) { hits.__farm = 1; }
  }
  function farmTap(gx, gy) {
    var cols = 3, cw = 132, ch = 62, x0 = 22, y0 = 62;
    for (var i = 0; i < S.plots.length; i++) {
      var x = x0 + (i % cols) * (cw + 10), y = y0 + Math.floor(i / cols) * (ch + 8);
      if (gx >= x && gx <= x + cw && gy >= y && gy <= y + ch) {
        var pl = S.plots[i];
        if (pl.ripe) {
          var got = earn(S.autoVal || 9);
          pl.ripe = false; pl.p = 0;
          fx.push({ x: x + cw / 2, y: y + 20, t: 1, s: '+' + coin(got) });
        } else if (pl.p === 0) {
          var seed = 2;
          if (S.c < seed) { say('코인이 모자라요'); return; }
          S.c -= seed; pl.p = 0.01;
        }
        save();
        return;
      }
    }
  }

  /* ── 종류별: 고양이 ──────────────────────────────────── */
  function petInit() {
    S.target = G.target;
    S.pet = S.pet || { h: 100, m: 100, k: 100, xp: 0 };
  }
  function petTick(dt) {
    var p = S.pet;
    p.h = Math.max(0, p.h - 1.5 * PACE * dt);
    p.m = Math.max(0, p.m - 1.0 * PACE * dt);
    p.k = Math.max(0, p.k - 0.55 * PACE * dt);
    var mood = (p.h + p.m + p.k) / 3;
    S.mood = mood;
    var inc = rate() * (0.4 + mood / 160);
    S._acc = (S._acc || 0) + inc * dt;
    if (S._acc >= 1) { var g = Math.floor(S._acc); S._acc -= g; S.c += g; S.total += g; }
    S.lv = Math.max(S.lv, 1 + Math.floor(p.xp / 40) + (S.up.bed || 0));
  }
  var PET_BTNS = [
    { k: 'h', name: '간식', icon: '🍖', cost: 12, up: 'food' },
    { k: 'm', name: '놀기', icon: '🎾', cost: 10, up: 'toy' },
    { k: 'k', name: '씻기', icon: '🧼', cost: 14, up: 'soap' }
  ];
  function petAct(idx) {
    var b = PET_BTNS[idx], p = S.pet;
    var cost = Math.round(b.cost * (1 + (S.up[b.up] || 0) * 0.35));
    if (S.c < cost) { say('코인이 모자라요'); return; }
    S.c -= cost;
    p[b.k] = Math.min(100, p[b.k] + 30 + (S.up[b.up] || 0) * 8);
    S.pet.xp += 6 + (S.up[b.up] || 0) * 2;
    save(); say(b.name + ' 좋아해요!');
  }
  function petDraw() {
    var c = W.ctx, p = S.pet;
    var cx = 240, cy = 150;
    /* 방석 */
    c.save();
    c.fillStyle = 'rgba(255,255,255,.07)';
    c.beginPath(); c.ellipse(cx, cy + 52, 78, 22, 0, 0, 6.3); c.fill();
    c.fillStyle = 'rgba(0,0,0,.18)';
    c.beginPath(); c.ellipse(cx, cy + 56, 62, 16, 0, 0, 6.3); c.fill();
    c.restore();
    /* 고양이 — 이모지 한 마리 (기분에 따라 살짝 흔들림) */
    var bounce = Math.sin(t * 2.2) * 3 * (0.4 + (p.m / 100) * 0.6);
    c.save();
    c.font = '92px -apple-system,"Apple Color Emoji","Segoe UI Emoji",sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    if (p.m < 35) c.globalAlpha = 0.72;
    c.fillText('🐱', cx, cy + 6 + bounce);
    c.restore();
    if (p.m < 35) txt('기분이 별로예요…', cx, cy + 78, 10.5, '#ff8fb1', 'center', 700);
    /* 상태 바 */
    var rows = [['밥', p.h, '#ffb86b'], ['기분', p.m, '#ff8fb1'], ['청결', p.k, '#7fd8ff']];
    for (var i = 0; i < rows.length; i++) {
      var y = 74 + i * 24;
      txt(rows[i][0], 96, y + 11, 11, '#a9b8d8', 'left', 700);
      bar(136, y + 4, 210, 12, rows[i][1] / 100, rows[i][2]);
      txt(Math.round(rows[i][1]) + '%', 358, y + 12, 10, '#dfe8ff', 'left', 700);
    }
    /* 레벨 */
    rr(380, 66, 84, 66, 12, 'rgba(20,28,46,.9)', 'rgba(255,196,94,.28)');
    txt('Lv', 422, 88, 11, '#93a1c9', 'center', 700);
    txt(String(S.lv), 422, 116, 22, '#ffe08a', 'center', 900);
    /* 버튼 */
    for (var b = 0; b < 3; b++) {
      var x = 24 + b * 148, y2 = 246, w = 136, h = 44;
      var cost = Math.round(PET_BTNS[b].cost * (1 + (S.up[PET_BTNS[b].up] || 0) * 0.35));
      var can = S.c >= cost;
      rr(x, y2, w, h, 12, can ? 'rgba(38,58,96,.95)' : 'rgba(20,28,46,.9)', can ? 'rgba(255,196,94,.45)' : 'rgba(90,110,150,.22)');
      txt(PET_BTNS[b].icon + ' ' + PET_BTNS[b].name, x + w / 2, y2 + 19, 12, '#dfe8ff', 'center', 800);
      txt('코인 ' + cost, x + w / 2, y2 + 35, 10, can ? '#ffe08a' : '#7f8db0', 'center', 700);
      (function (idx) { hit(x, y2, w, h, function () { petAct(idx); }); })(b);
    }
    upgradeRow([{ id: 'bed', name: '침대', base: 60, mul: 1.8 },
                { id: 'food', name: '간식', base: 50, mul: 1.7 },
                { id: 'toy', name: '장난감', base: 50, mul: 1.7 },
                { id: 'soap', name: '목욕', base: 50, mul: 1.7 }]);
  }

  function petTap(gx, gy) {
    if (gx > 160 && gx < 320 && gy > 70 && gy < 230) {
      S.pet.m = Math.min(100, S.pet.m + 4); S.pet.xp += 1;
      fx.push({ x: gx, y: gy, t: 1, s: '♥' }); save();
    }
  }

  /* ── 종류별: 빵집 ────────────────────────────────────── */
  function bakeryInit() {
    S.target = G.target;
    if (!S.queue) S.queue = [];
  }
  function bakeryTick(dt) {
    var slots = 1 + (S.up.oven || 0);
    var bt = 7 / (1 + (S.up.recipe || 0) * 0.2) / PACE;
    S.bakeT = bt;
    for (var i = 0; i < S.queue.length; i++) {
      if (S.queue[i].p < 1) {
        S.queue[i].p += dt / bt;
        if (S.queue[i].p >= 1) {
          var val = Math.round(11 * (1 + (S.up.recipe || 0) * 0.55) * (1 + (S.up.ads || 0) * 0.25) * (1 + S.lv * 0.04));
          earn(val);
        }
      }
    }
    /* 직원: 자동으로 반죽 투입 */
    S.staffT = (S.staffT || 0) + dt;
    if ((S.up.staff || 0) > 0 && S.staffT > 4 / ((S.up.staff || 0) * PACE) && S.queue.length < slots) {
      S.staffT = 0;
      if (S.c >= 3) { S.c -= 3; S.queue.push({ p: 0 }); }
    }
  }
  function bakeryTap(gx, gy) {
    var slots = 1 + (S.up.oven || 0);
    if (S.queue.length < slots && S.c >= 3) {
      S.c -= 3; S.queue.push({ p: 0 }); save();
      say('반죽을 넣었어요');
    } else if (S.queue.length >= slots) say('오븐이 가득 찼어요');
    else say('코인이 모자라요');
  }
  function bakeryDraw() {
    var c = W.ctx, slots = 1 + (S.up.oven || 0);
    var rows = Math.ceil(slots / 4);
    rr(24, 58, 432, rows * 62 + 14, 14, 'rgba(48,32,22,.35)', 'rgba(255,196,94,.16)');
    for (var i = 0; i < slots; i++) {
      var x = 34 + (i % 4) * 106, y = 68 + Math.floor(i / 4) * 62;
      var q = S.queue[i];
      rr(x, y, 96, 58, 10, q && q.p >= 1 ? 'rgba(120,90,40,.6)' : 'rgba(30,22,16,.8)', 'rgba(255,196,94,.22)');
      if (!q) txt('오븐', x + 48, y + 34, 12, '#7f8db0', 'center', 700);
      else if (q.p >= 1) txt('🍞 완성', x + 48, y + 36, 13, '#ffe9b8', 'center', 800);
      else { bar(x + 14, y + 44, 68, 5, q.p, '#ffb86b'); txt('굽는 중', x + 48, y + 32, 11, '#e6d2b8', 'center', 700); }
    }
    rr(150, 200, 180, 44, 14, 'rgba(255,196,94,.14)', 'rgba(255,196,94,.5)');
    txt('🥖 반죽 넣기 (3)', 240, 227, 13, '#ffe9b8', 'center', 900);
    upgradeRow([{ id: 'oven', name: '오븐', base: 60, mul: 1.9, max: 7 },
                { id: 'recipe', name: '레시피', base: 55, mul: 1.8 },
                { id: 'staff', name: '직원', base: 180, mul: 2.3 },
                { id: 'ads', name: '홍보', base: 90, mul: 1.9 }]);
  }

  /* ── 종류별: 별 ──────────────────────────────────────── */
  function planetInit() { S.target = G.target; }
  function planetTick(dt) {
    S.mass += (S.moons * 0.04 + (S.up.grav || 0) * 0.02) * dt * PACE;
    var inc = rate() * dt * (1 + (S.up.ring || 0) * 0.3);
    S._acc = (S._acc || 0) + inc;
    if (S._acc >= 1) { var g = Math.floor(S._acc); S._acc -= g; S.c += g; S.total += g; }
    S.lv = 1 + Math.floor(Math.sqrt(S.total / 60));
  }
  function planetTap(gx, gy) {
    if (gx > 120 && gx < 360 && gy > 60 && gy < 260) {
      var gain = 1 + (S.up.grav || 0) * 0.6;
      S.mass += gain; earn(gain * 2);
      fx.push({ x: gx, y: gy, t: 1, s: '+' + gain });
    }
  }
  function planetDraw() {
    var c = W.ctx, cx = 240, cy = 160, r = 46 + Math.min(60, Math.sqrt(S.mass) * 2.2);
    c.save();
    var g2 = c.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g2.addColorStop(0, TH.accent || '#7fd8ff');
    g2.addColorStop(1, TH.accent2 || '#3f5fa8');
    c.fillStyle = g2;
    c.beginPath(); c.arc(cx, cy, r, 0, 6.3); c.fill();
    c.fillStyle = 'rgba(0,0,0,.18)';
    c.beginPath(); c.arc(cx + r * 0.3, cy + r * 0.2, r * 0.55, 0, 6.3); c.fill();
    for (var m = 0; m < Math.min(14, S.moons); m++) {
      var a = m * 1.7 + t * 0.6, rr2 = r + 26 + (m % 3) * 20;
      c.fillStyle = 'rgba(255,255,255,.8)';
      c.beginPath(); c.arc(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2 * 0.6, 3 + (m % 2), 0, 6.3); c.fill();
    }
    c.restore();
    txt('질량 ' + Math.round(S.mass) + ' · 위성 ' + S.moons, 240, 64, 12, '#dfe8ff', 'center', 800);
    var moonCost = costOf(50, 1.75, S.moons);
    txt('행성을 눌러 키우세요', 240, 236, 11, '#a9b8d8', 'center', 700);
    rr(24, 246, 200, 42, 12, S.c >= moonCost ? 'rgba(38,58,96,.95)' : 'rgba(20,28,46,.9)', 'rgba(255,196,94,.38)');
    txt('🌙 위성 +1 · 💰' + coin(moonCost), 124, 272, 12, '#dfe8ff', 'center', 800);
    hit(24, 246, 200, 42, function () {
      var cc = costOf(50, 1.75, S.moons);
      if (S.c < cc) { say('코인이 모자라요'); return; }
      S.c -= cc; S.moons++; save(); say('위성이 생겼어요!');
    });
    rr(256, 246, 200, 42, 12, 'rgba(255,196,94,.14)', 'rgba(255,196,94,.5)');
    txt('✨ 명성 올리기 · 💰' + coin(costOf(400, 2.2, S.pres)), 356, 272, 12, '#ffe9b8', 'center', 800);
    hit(256, 246, 200, 42, function () {
      var cc = costOf(400, 2.2, S.pres);
      if (S.c < cc || S.mass < 60) { say(S.mass < 60 ? '질량 60부터 가능해요' : '코인이 모자라요'); return; }
      S.c -= cc; S.pres++; S.mass = 0; S.moons = Math.floor(S.moons / 2); save();
      say('명성 +1 · 별이 새로 태어났어요');
    });
    upgradeRow([{ id: 'grav', name: '중력', base: 70, mul: 1.8 },
                { id: 'ring', name: '고리', base: 120, mul: 2.0 },
                { id: 'auto', name: '관측', base: 150, mul: 2.0 },
                { id: 'moon2', name: '위성강화', base: 90, mul: 1.9 }]);
  }

  /* ── 프레임 ──────────────────────────────────────────── */
  var KIND_FN = {
    farm: { init: farmInit, tick: farmTick, draw: farmDraw, tap: farmTap },
    pet: { init: petInit, tick: petTick, draw: petDraw, tap: petTap },
    bakery: { init: bakeryInit, tick: bakeryTick, draw: bakeryDraw, tap: bakeryTap },
    planet: { init: planetInit, tick: planetTick, draw: planetDraw, tap: planetTap }
  };
  var KF = KIND_FN[KIND] || KIND_FN.farm;

  function start() {
    S = load();
    G.target = G.target || G.goalN || 500;
    S.target = G.target;
    KF.init();
    hits.length = 0;
    bindTap();
    /* 방치 수익 */
    var away = Math.max(0, (Date.now() - (S.last || Date.now())) / 1000);
    if (away > 60) {
      var gain = Math.floor(rate() * Math.min(away, 8 * 3600) * 0.5);
      if (gain > 0) {
        S.c += gain; S.total += gain;
        say('자리를 비운 ' + Math.round(Math.min(away, 28800) / 60) + '분 · 💰' + coin(gain) + ' 자동 수익', 3);
      }
    }
    S.done = false;
    save();
  }

  function frame(dt) {
    if (!S) return;
    hits.length = 0;
    t += dt; S.play += dt;
    KF.tick(dt);
    bg();
    KF.draw();
    goalBar();
    panelTop();
    drawToast();
    if (toastT > 0) toastT -= dt;
    /* fx */
    for (var i = fx.length - 1; i >= 0; i--) {
      var f = fx[i];
      f.t -= dt * 1.2; f.y -= dt * 26;
      if (f.t <= 0) { fx.splice(i, 1); continue; }
      W.ctx.globalAlpha = Math.max(0, f.t);
      txt(f.s, f.x, f.y, 13, '#ffe08a', 'center', 900);
      W.ctx.globalAlpha = 1;
    }
    saveAcc += dt;
    if (saveAcc > 4) { saveAcc = 0; save(); }
    if (goalReached()) finish();
  }

  function hud() {
    if (!S) return [];
    return [{ k: '코인', v: coin(S.c), hot: true }, { k: '초당', v: coin(rate()) },
            { k: '레벨', v: 'Lv' + S.lv }, { k: '누적', v: coin(S.total) }];
  }

  function probe() {
    if (!S) return { score: 0, hash: '' };
    return { score: S.total, c: S.c, lv: S.lv, pres: S.pres, rate: Math.round(rate() * 100) / 100,
             plots: S.plots ? S.plots.length : 0, queue: S.queue ? S.queue.length : 0,
             hash: [S.total, S.c, S.lv, S.pres, Math.round((S.pet && S.pet.m) || 0),
                    (S.plots || []).map(function (q) { return Math.round(q.p * 9) + (q.ripe ? 'r' : ''); }).join(','),
                    (S.queue || []).length, Math.round(S.mass || 0)].join('|') };
  }

  W.Game = {
    id: CFG.slug, name: CFG.title,
    init: function () { },
    start: start,
    stop: function () { if (S) save(); },
    frame: frame, hud: hud, probe: probe,
    reset: reset,
    test: {
      end: function () { finish(); },
      add: function (n) { earn(n || 1000); },
      ripen: function () { (S.plots || []).forEach(function (q) { q.p = 1; q.ripe = true; }); },
      bake: function () { if (S.queue && S.queue.length) S.queue[S.queue.length - 1].p = 1; },
      state: function () { return { c: S.c, total: S.total, lv: S.lv, kind: KIND }; }
    }
  };
})();
