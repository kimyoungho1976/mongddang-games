/* 코어 10 · 얼음 미끄럼 — 벽에 부딪힐 때까지 미끄러지며 보석을 모은다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var CELL = 24, COLS = 18, ROWS = 12;
  var F, S = null, OBJ = null, SK = null, FX = M.fx();

  function px(c) { return M.BX + 12 + c * CELL; }
  function py(c) { return M.BY + 12 + c * CELL; }
  function key(cx, cy) { return cx + ',' + cy; }

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 800, 1);
    S = { cx: 2, cy: 6, x: px(2), y: py(6), slide: null, stepT: 0, gems: [], holes: [],
      exit: { cx: COLS - 3, cy: ROWS - 3 }, hp: 3, score: 0, ev: 0, level: 1, icer: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0 };
    buildLevel();
    SK = M.skillbar(S, [
      { key: 'S1', name: '방향 고정', cd: 10, run: function () { S.icer = 5; } },
      { key: 'S2', name: '얼음 녹이기', cd: 8, run: function () { if (S.holes.length) S.holes.splice(Math.floor(Math.random() * S.holes.length), 1); } },
      { key: 'S3', name: '보석 끌기', cd: 9, run: function () { magnet(); } },
      { key: 'S4', name: '순간 이동', cd: 13, run: function () { S.cx = S.exit.cx; S.cy = S.exit.cy; S.slide = null; S.x = px(S.cx); S.y = py(S.cy); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function buildLevel() {
    S.gems.length = 0; S.holes.length = 0;
    var i, c;
    for (i = 0; i < (MODS.gems || 6); i++) {
      c = F.freeCell();
      S.gems.push({ cx: Math.floor((c.x - M.BX) / CELL), cy: Math.floor((c.y - M.BY) / CELL) });
    }
    for (i = 0; i < (MODS.holes || 4); i++) {
      c = F.freeCell();
      var h = { cx: Math.floor((c.x - M.BX) / CELL), cy: Math.floor((c.y - M.BY) / CELL) };
      if (h.cx < 5 && h.cy > 4) continue;
      S.holes.push(h);
    }
  }

  function blocked(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return true;
    return F.isWall(px(cx), py(cy), 6);
  }

  function gemAt(cx, cy) {
    for (var i = 0; i < S.gems.length; i++) if (S.gems[i].cx === cx && S.gems[i].cy === cy) return i;
    return -1;
  }

  function holeAt(cx, cy) {
    for (var i = 0; i < S.holes.length; i++) if (S.holes[i].cx === cx && S.holes[i].cy === cy) return true;
    return false;
  }

  function collectAt(cx, cy) {
    var gi = gemAt(cx, cy);
    if (gi >= 0) {
      S.gems.splice(gi, 1); S.ev++; S.score += 25; OBJ.add(25);
      FX.burst(px(cx), py(cy), '#7fe0ff', 6); A.play('coin');
    }
  }

  function magnet() {
    for (var i = S.gems.length - 1; i >= 0; i--) {
      if (Math.abs(S.gems[i].cx - S.cx) + Math.abs(S.gems[i].cy - S.cy) < 3) {
        S.gems.splice(i, 1); S.ev++; S.score += 25; OBJ.add(25);
      }
    }
  }

  function fall() {
    S.hp--; A.play('hurt'); FX.burst(S.x, S.y, '#6aa8ff', 14);
    S.cx = 2; S.cy = 6; S.slide = null; S.x = px(2); S.y = py(6);
    if (S.hp <= 0) finish(false, '얼음 구멍에 빠졌어요.');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.icer > 0) S.icer -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    if (I.pressed('ACT')) { S.acts++; S.slide = null; S.msg = '미끄럼 정지'; S.msgT = 0.6; }

    if (!S.slide) {
      var dx = M.dirX(), dy = M.dirY();
      if (dx || dy) { S.tries = (S.tries || 0) + 1; S.slide = { x: dx, y: dx ? 0 : dy }; }
    } else {
      S.stepT -= dt;
      if (S.stepT <= 0) {
        S.stepT = 0.07;
        var nx = S.cx + S.slide.x, ny = S.cy + S.slide.y;
        if (blocked(nx, ny)) { S.slide = null; }
        else {
          S.cx = nx; S.cy = ny; collectAt(nx, ny);
          if (holeAt(nx, ny) && S.icer <= 0) { fall(); if (S.done) return; }
          if (S.cx === S.exit.cx && S.cy === S.exit.cy) {
            if (S.gems.length === 0) {
              S.level++; S.score += 150; OBJ.add(150);
              FX.say('출구 도착! 다음 얼음판', 1.5); A.play('win');
              buildLevel(); S.cx = 2; S.cy = 6; S.slide = null;
            }
          }
        }
      }
    }
    /* 부드러운 이동 */
    S.x += (px(S.cx) - S.x) * Math.min(1, dt * 16);
    S.y += (py(S.cy) - S.y) * Math.min(1, dt * 16);
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '모든 보석을 모았어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '보석', v: S.ev + '개' }, { k: '판', v: S.level }, { k: '체력', v: S.hp + '/3' }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#081422', '#03080e');
    /* 얼음판 */
    for (var cx = 0; cx < COLS; cx++) {
      for (var cy = 0; cy < ROWS; cy++) {
        if (blocked(cx, cy)) continue;
        ctx.fillStyle = (cx + cy) % 2 ? 'rgba(127,224,255,0.055)' : 'rgba(127,224,255,0.025)';
        ctx.fillRect(px(cx) - 11, py(cy) - 11, 22, 22);
      }
    }
    F.draw(ctx);
    var i;
    for (i = 0; i < S.holes.length; i++) {
      var h = S.holes[i];
      ctx.fillStyle = '#02060c'; ctx.beginPath(); ctx.arc(px(h.cx), py(h.cy), 9, 0, 6.3); ctx.fill();
      ctx.strokeStyle = 'rgba(127,224,255,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    }
    /* 출구 */
    var ex = S.exit;
    ctx.strokeStyle = '#7fe0a0'; ctx.lineWidth = 2;
    ctx.strokeRect(px(ex.cx) - 10, py(ex.cy) - 10, 20, 20);
    E.txt(ctx, '출구', px(ex.cx), py(ex.cy) + 4, 8, '#9ff5e6', 'center', 800);
    for (i = 0; i < S.gems.length; i++) {
      var g = S.gems[i];
      M.glowDot(ctx, px(g.cx), py(g.cy), 5, '#7fe0ff', 0.35);
    }
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = S.icer > 0 ? '#ffe066' : '#dff4ff';
    E.rr(ctx, -9, -9, 18, 18, 5); ctx.fill();
    ctx.fillStyle = '#0a2030'; ctx.fillRect(-4, -3, 2.5, 2.5); ctx.fillRect(2, -3, 2.5, 2.5);
    ctx.restore();
    if (S.icer > 0) E.txt(ctx, '구멍 무시 ' + S.icer.toFixed(1) + 's', 12, 34, 9, '#ffd166', 'left', 700);
    FX.draw(ctx);
    M.chrome(ctx, '얼음 미끄럼', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(px(S.cx)), y: Math.round(py(S.cy)), score: S.score, ev: S.ev,
      gems: S.gems.length, hp: S.hp, level: S.level, sliding: !!S.slide,
      acts: S.acts, skills: S.skills, tries: S.tries || 0, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [S.cx, S.cy, S.tries || 0, S.ev, S.gems.length, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '보석', v: S.gems.length + '개 남음' },
      { k: '판', v: S.level }, { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.slide = null; S.icer = 3; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 얼음판을 다시 건너요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.gems.push({ cx: S.cx, cy: S.cy });
        collectAt(S.cx, S.cy);
        return { ok: true, detail: '발밑 보석 획득' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
