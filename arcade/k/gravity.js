/* 코어 01 · 중력 우물 — 떨어지는 구슬을 중력장으로 빨아들여 수집구로 유도
 * WASD 로 우물을 움직이고, Space 로 밀어낸다. 구슬이 바닥에 떨어지면 실패.
 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var F, S = null, FX = M.fx(), OBJ = null, SK = null;
  var GRAV = 58 * C.pace, SPAWN = (MODS.spawn || 1.15) / C.pace;
  var R = MODS.radius || 74;

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 1000, 1);
    S = {
      x: E.W / 2, y: E.H - 74, vx: 0, vy: 0, r: 9,
      portal: { x: E.W / 2, y: E.H - 26, r: 18, dir: 1, sp: 42 * C.pace },
      orbs: [], t: 0, spawnT: 0.5, score: 0, collected: 0, missed: 0, lives: MODS.lives || 3,
      acts: 0, skills: 0, ev: 0, lastSkill: '', msg: '', msgT: 0, done: false, pulse: 0,
      wide: 0, slow: 0, inv: 0, banner: 0
    };
    SK = M.skillbar(S, [
      { key: 'S1', name: '넓은 자기장', cd: 9, run: function () { S.wide = 6; } },
      { key: 'S2', name: '시간 감속', cd: 11, run: function () { S.slow = 4; } },
      { key: 'S3', name: '구슬 회수', cd: 14, run: function () { S.inv = 6; } },
      { key: 'S4', name: '수집 폭발', cd: 16, run: function () { collectAll(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.2);
  }

  function spawn() {
    var x = 30 + Math.random() * (E.W - 60);
    S.orbs.push({ x: x, y: 40, vx: (Math.random() - 0.5) * 26, vy: 10, r: 6 + Math.random() * 3, hue: Math.random() < 0.25 ? '#ffd166' : '#7fe0ff' });
  }

  function getR() { return S.wide > 0 ? R * 1.9 : R; }

  function collectAll() {
    for (var i = S.orbs.length - 1; i >= 0; i--) {
      var o = S.orbs[i];
      S.orbs.splice(i, 1);
      S.collected++; S.score += 40; OBJ.add(40);
      FX.burst(o.x, o.y, '#7fe0ff', 8);
    }
    FX.text(E.W / 2, E.H / 2, '전부 수집!', '#ffe9b8');
  }

  function update(dt) {
    if (S.done) return;
    var i;
    SK.update(dt);
    SK.tryKeys();
    if (S.wide > 0) S.wide -= dt;
    if (S.slow > 0) S.slow -= dt;
    if (S.inv > 0) S.inv -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var slow = S.slow > 0 ? 0.45 : 1;

    /* 우물 이동 */
    M.move(S, dt, { speed: 168, r: 9, walls: F.walls });
    if (I.pressed('ACT')) {
      S.acts++;
      S.pulse = 0.35;
      for (i = 0; i < S.orbs.length; i++) {
        var o = S.orbs[i];
        var dx = o.x - S.x, dy = o.y - S.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        if (d < getR() * 1.4) { o.vx += (dx / d) * 120; o.vy += (dy / d) * 120; }
      }
      FX.burst(S.x, S.y, '#a48bff', 10);
    }
    if (S.pulse > 0) S.pulse -= dt;

    /* 수집구 왕복 */
    S.portal.x += S.portal.dir * S.portal.sp * dt;
    if (S.portal.x > E.W - 30) { S.portal.x = E.W - 30; S.portal.dir = -1; }
    if (S.portal.x < 30) { S.portal.x = 30; S.portal.dir = 1; }

    S.t += dt;
    S.spawnT -= dt * slow;
    if (S.spawnT <= 0) {
      spawn();
      S.spawnT = SPAWN * (0.7 + Math.random() * 0.6);
    }

    var R0 = getR();
    for (i = S.orbs.length - 1; i >= 0; i--) {
      var orb = S.orbs[i];
      var dx = S.x - orb.x, dy = S.y - orb.y;
      var d2 = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d2 < R0) {
        var pull = 240 * (1 - d2 / R0) * (S.wide > 0 ? 1.5 : 1);
        orb.vx += (dx / d2) * pull * dt * slow;
        orb.vy += (dy / d2) * pull * dt * slow;
      }
      orb.vx *= 0.995;
      orb.vy += GRAV * dt * slow * (S.slow > 0 ? 0.4 : 1);
      orb.x += orb.vx * dt * slow;
      orb.y += orb.vy * dt * slow;

      /* 벽 반사 */
      if (F.isWall(orb.x, orb.y, 0)) {
        if (F.isWall(orb.x - orb.vx * dt, orb.y, 0)) orb.vy = -orb.vy * 0.7;
        else orb.vx = -orb.vx * 0.7;
        orb.x += orb.vx * dt; orb.y += orb.vy * dt;
      }
      if (orb.x < 16) { orb.x = 16; orb.vx = Math.abs(orb.vx) * 0.7; }
      if (orb.x > E.W - 16) { orb.x = E.W - 16; orb.vx = -Math.abs(orb.vx) * 0.7; }

      /* 수집구 */
      if (E.dist(orb.x, orb.y, S.portal.x, S.portal.y) < S.portal.r + orb.r) {
        S.orbs.splice(i, 1);
        S.collected++; S.ev = (S.ev || 0) + 1; S.score += 40; OBJ.add(40);
        FX.burst(orb.x, orb.y, '#7fe0ff', 9);
        A.play('coin');
        continue;
      }
      /* 바닥 */
      if (orb.y > E.H - 8) {
        S.orbs.splice(i, 1);
        if (S.inv > 0) continue;
        S.missed++; S.lives--;
        FX.burst(orb.x, E.H - 10, '#ff6f7f', 10);
        FX.text(orb.x, E.H - 30, '놓침!', '#ff8f9f');
        A.play('hurt');
        if (S.lives <= 0) { finish(false, '구슬을 너무 많이 놓쳤어요.'); return; }
      }
    }

    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '수집 목표 달성!'); return; }
    if (OBJ.lose) { finish(false, '잔여 점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true;
    A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({
      score: OBJ.score + S.collected * 10, clear: clear, title: title,
      stats: [{ k: '수집', v: S.collected + '개' }, { k: '놓침', v: S.missed + '개' }, { k: '모드', v: OBJ.modeName() }]
    });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0a1424', '#060a14');
    F.draw(ctx);

    /* 수집구 */
    var p = S.portal;
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.12 * Math.sin(S.t * 4);
    ctx.fillStyle = '#48e3c3'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#48e3c3'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
    M.pill(ctx, p.x - 17, p.y - 5, 34, 10, 'rgba(72,227,195,0.22)', '수집', '#9ff5e6');

    /* 우물 */
    var rr = getR();
    ctx.save();
    ctx.globalAlpha = 0.10 + (S.pulse > 0 ? 0.18 : 0);
    ctx.fillStyle = '#a48bff'; ctx.beginPath(); ctx.arc(S.x, S.y, rr, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#a48bff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(S.x, S.y, rr, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
    M.glowDot(ctx, S.x, S.y, 9, '#b9a6ff', 0.5);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(S.x, S.y, 13 + Math.sin(S.t * 5) * 2, 0, Math.PI * 2); ctx.stroke();

    /* 구슬 */
    for (var i = 0; i < S.orbs.length; i++) {
      var o = S.orbs[i];
      M.glowDot(ctx, o.x, o.y, o.r, o.hue, 0.3);
    }

    FX.draw(ctx);

    /* HUD */
    E.hudStrip(ctx, 0.6);
    E.txt(ctx, '중력 우물', 12, 18, 12, '#dfe8ff', 'left', 800);
    E.txt(ctx, OBJ.label(), E.W - 12, 18, 11, '#ffe9b8', 'right', 700);
    E.bar(ctx, 12, E.H - 12, 120, 5, OBJ.progress(), '#48e3c3');
    for (var k = 0; k < 4; k++) {
      var key = 'S' + (k + 1);
      var ready = SK.ready(key);
      var cd = SK.cds[key];
      E.rr(ctx, 150 + k * 34, E.H - 16, 30, 12, 6);
      ctx.fillStyle = ready ? 'rgba(255,209,102,0.9)' : 'rgba(255,255,255,0.12)';
      ctx.fill();
      E.txt(ctx, String(k + 1), 165 + k * 34, E.H - 7, 9, ready ? '#1a1206' : '#8fa0c8', 'center', 900);
      if (!ready) E.txt(ctx, cd.toFixed(0), 165 + k * 34, E.H - 19, 8, '#93a1c9', 'center', 700);
    }
    if (S.msgT > 0) E.txt(ctx, S.msg, 12, 34, 10, '#9ff5e6', 'left', 700);
    if (S.wide > 0) E.txt(ctx, '자기장 ' + S.wide.toFixed(1) + 's', 300, 34, 9, '#a48bff', 'left', 700);
    if (S.slow > 0) E.txt(ctx, '감속 ' + S.slow.toFixed(1) + 's', 370, 34, 9, '#7fe0ff', 'left', 700);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return {
      x: Math.round(S.x), y: Math.round(S.y), score: S.score, collected: S.collected,
      missed: S.missed, lives: S.lives, acts: S.acts, skills: S.skills, ev: S.ev || 0,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill,
      over: S.done, hash: [Math.round(S.x), Math.round(S.y), S.collected, S.missed, S.score, S.orbs.length, S.acts, S.skills].join('|')
    };
  }

  function hud() {
    if (!S) return [];
    return [
      { k: '점수', v: E.fmt(S.score) },
      { k: '수집', v: S.collected + '개' },
      { k: '놓침', v: S.missed + '/3', hot: S.lives <= 1 },
      { k: '모드', v: OBJ ? OBJ.modeName() : '' }
    ];
  }

  function revive() {
    S.done = false; S.lives = MODS.lives || 3; S.orbs.length = 0; S.inv = 5;
    OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 구슬을 다시 모아요', 1.6);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title,
    init: function () { },
    start: reset, stop: function () { }, frame: function (dt) { if (!S) reset(); update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      addScore: function (n) { OBJ.add(n || 500); S.score += n || 500; },
      core: function () {
        S.orbs.push({ x: S.portal.x, y: S.portal.y, vx: 0, vy: 0, r: 6, hue: '#7fe0ff' });
        return { ok: true, detail: '수집구에 구슬 투입' };
      },
      set: function (o) { Object.assign(S, o || {}); },
      orbs: function () { return S.orbs.length; },
      spawn: function () { spawn(); }
    }
  };
})();
