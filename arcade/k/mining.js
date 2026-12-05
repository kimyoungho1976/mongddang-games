/* 코어 50 · 광산 채굴 — 아래로 파 내려가며 광물을 캐고 용암을 피한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var COLS = 9, ROWS = 12, TS = 34, OX = 88, OY = 46;

  function px(c) { return OX + c * TS; }
  function py(c) { return OY + c * TS; }

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { cx: 4, cy: 1, grid: [], depth: 0, score: 0, ev: 0, ore: 0, hp: 3, inv: 0,
      cool: 0, magnet: 0, pick: 0, auto: 0, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    build();
    SK = M.skillbar(S, [
      { key: 'S1', name: '용암 냉각', cd: 9, run: function () { S.cool = 8; for (var i = 0; i < S.grid.length; i++) if (S.grid[i] === 3) S.grid[i] = 1; } },
      { key: 'S2', name: '광물 자석', cd: 8, run: function () { S.magnet = 6; collectNear(); } },
      { key: 'S3', name: '곡괭이 강화', cd: 8, run: function () { S.pick = 6; } },
      { key: 'S4', name: '전체 채굴', cd: 15, run: function () { for (var i = 0; i < S.grid.length; i++) if (S.grid[i] === 2) { S.grid[i] = 0; S.ore++; S.ev++; S.score += 40; OBJ.add(40); } } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function build() {
    S.grid = [];
    for (var i = 0; i < COLS * ROWS; i++) S.grid.push(1);
    S.grid[1 * COLS + 4] = 0;
    var ores = MODS.ore || 8, lavas = MODS.lava || 5;
    for (var k = 0; k < ores; k++) {
      var c = 2 + Math.floor(Math.random() * (ROWS - 3)), x = Math.floor(Math.random() * COLS);
      S.grid[c * COLS + x] = 2;
    }
    for (k = 0; k < lavas; k++) {
      c = 3 + Math.floor(Math.random() * (ROWS - 4)); x = Math.floor(Math.random() * COLS);
      S.grid[c * COLS + x] = 3;
    }
  }

  function collectNear() {
    var n = 0;
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      var x = S.cx + dx, y = S.cy + dy;
      if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
      if (S.grid[y * COLS + x] === 2) { S.grid[y * COLS + x] = 0; S.ore++; S.ev++; S.score += 40; OBJ.add(40); n++; }
    }
    return n;
  }

  function hurt() {
    if (S.inv > 0 || S.cool > 0) return;
    S.hp--; S.inv = 1.4; A.play('hurt'); FX.burst(px(S.cx) + TS / 2, py(S.cy) + TS / 2, '#ff6a45', 14);
    if (S.hp <= 0) finish(false, '용암에 닿았어요.');
  }

  function dig(nx, ny) {
    if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) return;
    var v = S.grid[ny * COLS + nx];
    if (v === 3) { if (S.cool > 0) { S.grid[ny * COLS + nx] = 0; } else { S.cx = nx; S.cy = ny; hurt(); S.grid[ny * COLS + nx] = 0; return; } }
    S.grid[ny * COLS + nx] = 0;
    S.cx = nx; S.cy = ny;
    S.depth = Math.max(S.depth, ny - 1);
    S.score += 12; OBJ.add(12);
    if (ny > S.bestDepth) { S.bestDepth = ny; S.score += 20; OBJ.add(20); S.ev++; }
    A.play('click');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.inv > 0) S.inv -= dt;
    if (S.cool > 0) S.cool -= dt;
    if (S.magnet > 0) S.magnet -= dt;
    if (S.pick > 0) S.pick -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var sx = M.stepX(), sy = M.stepY();
    if (sx || sy) dig(S.cx + sx, S.cy + sy);
    if (I.pressed('ACT')) { S.acts++; dig(S.cx, S.cy + 1); }
    if (S.magnet > 0) collectNear();
    if (S.cy >= ROWS - 1) { S.cx = 4; S.cy = 1; build(); FX.say('지표로 귀환 · 새 광맥', 1.5); }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '광산을 모두 캤어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '광물', v: S.ore + '개' }, { k: '깊이', v: S.depth + 'm' }, { k: '체력', v: S.hp + '/3' }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#141008', '#080502');
    for (var y = 0; y < ROWS; y++) {
      for (var x = 0; x < COLS; x++) {
        var v = S.grid[y * COLS + x], gx = px(x), gy = py(y);
        if (v === 0) { ctx.fillStyle = 'rgba(20,14,8,0.9)'; ctx.fillRect(gx + 1, gy + 1, TS - 2, TS - 2); continue; }
        E.rr(ctx, gx + 1, gy + 1, TS - 2, TS - 2, 4);
        ctx.fillStyle = v === 1 ? '#5a4028' : (v === 2 ? '#7a5a2a' : '#8a2a14'); ctx.fill();
        if (v === 2) { ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(gx + TS / 2, gy + TS / 2, 6, 0, 6.3); ctx.fill(); }
        if (v === 3) { ctx.fillStyle = '#ff6a45'; ctx.beginPath(); ctx.arc(gx + TS / 2, gy + TS / 2, 8, 0, 6.3); ctx.fill(); }
      }
    }
    var mx = px(S.cx) + TS / 2, my = py(S.cy) + TS / 2;
    ctx.save(); ctx.translate(mx, my);
    ctx.fillStyle = S.inv > 0 ? 'rgba(255,255,255,0.6)' : '#ffe066';
    E.rr(ctx, -9, -11, 18, 22, 5); ctx.fill();
    ctx.fillStyle = '#2a1a08'; ctx.fillRect(-4, -3, 2.5, 3); ctx.fillRect(2, -3, 2.5, 3);
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(8, -6); ctx.lineTo(16, -14); ctx.stroke();
    ctx.restore();
    E.txt(ctx, '광물 ' + S.ore + ' · 깊이 ' + S.depth + 'm · 체력 ' + S.hp, 12, 34, 10, '#ffd166', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '광산 채굴', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: px(S.cx), y: py(S.cy), score: S.score, ev: S.ev, ore: S.ore, depth: S.depth,
      hp: S.hp, cx: S.cx, cy: S.cy, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.cx, S.cy, S.ore, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '광물', v: S.ore }, { k: '깊이', v: S.depth + 'm' },
      { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.cool = 5; S.inv = 2; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 곡괭이를 다시 쥐어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        for (var y = 2; y < ROWS; y++) for (var x = 0; x < COLS; x++) {
          if (S.grid[y * COLS + x] === 2) {
            S.grid[y * COLS + x] = 0; S.ore++; S.ev++; S.score += 40; OBJ.add(40);
            return { ok: true, detail: '광물 1개 채굴' };
          }
        }
        var ny = Math.min(ROWS - 1, S.cy + 1), nx = S.cx;
        S.grid[ny * COLS + nx] = 2;
        S.grid[ny * COLS + nx] = 0; S.ore++; S.ev++; S.score += 40; OBJ.add(40);
        return { ok: true, detail: '새 광맥 채굴' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
