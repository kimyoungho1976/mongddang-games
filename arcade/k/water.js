/* 코어 31 · 물길 파기 — 흙을 파 물길을 내 밭까지 물을 보낸다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var COLS = 14, ROWS = 9, TS = 30, OX = 30, OY = 58;

  function px(c) { return OX + c * TS; }
  function py(c) { return OY + c * TS; }

  function reset() {
    OBJ = M.objective(MODS.base || 850, 1);
    S = { cx: 1, cy: 1, grid: [], water: {}, farms: [], wet: 0, score: 0, ev: 0, flowT: 0,
      t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    var i, c;
    for (i = 0; i < COLS * ROWS; i++) S.grid.push(0);
    for (i = 0; i < (MODS.plots || 5); i++) {
      c = { cx: 3 + i * 2, cy: ROWS - 2, grow: 0, done: false };
      S.farms.push(c);
    }
    S.grid[1 * COLS + 1] = 2;
    SK = M.skillbar(S, [
      { key: 'S1', name: '물길 고정', cd: 8, run: function () { S.boost = 8; } },
      { key: 'S2', name: '물살 강화', cd: 9, run: function () { S.flowT = 0; spread(); } },
      { key: 'S3', name: '샘 추가', cd: 10, run: function () { S.grid[S.cy * COLS + S.cx] = 2; } },
      { key: 'S4', name: '전체 관개', cd: 16, run: function () { for (var i = 0; i < S.farms.length; i++) if (!S.farms[i].done) { S.farms[i].grow = 3; } } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function dug(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= COLS || cy >= ROWS) return false;
    return S.grid[cy * COLS + cx] > 0;
  }

  function spread() {
    var changed = false, i, x, y;
    var add = [];
    for (var k in S.water) {
      var pr = k.split(','); x = +pr[0]; y = +pr[1];
      var nb = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
      for (i = 0; i < nb.length; i++) {
        if (dug(nb[i][0], nb[i][1]) && !S.water[nb[i][0] + ',' + nb[i][1]]) add.push(nb[i][0] + ',' + nb[i][1]);
      }
    }
    for (i = 0; i < add.length; i++) { S.water[add[i]] = true; changed = true; }
    /* 밭에 물이 닿으면 성장 */
    for (i = 0; i < S.farms.length; i++) {
      var f = S.farms[i];
      if (f.done) continue;
      if (S.water[f.cx + ',' + (f.cy + 1)] || S.water[f.cx + ',' + f.cy] || S.water[(f.cx - 1) + ',' + f.cy]) {
        f.grow += 1;
        S.wet++;
        if (f.grow >= 3) {
          f.done = true; S.ev++; S.score += 60; OBJ.add(60);
          FX.burst(px(f.cx) + 15, py(f.cy) + 15, '#9ee06a', 10);
        }
      }
    }
    return changed;
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.msgT > 0) S.msgT -= dt;
    var sx = M.stepX(), sy = M.stepY();
    if (sx) S.cx = Math.max(0, Math.min(COLS - 1, S.cx + sx));
    if (sy) S.cy = Math.max(0, Math.min(ROWS - 1, S.cy + sy));
    if (I.pressed('ACT')) {
      S.acts++;
      var idx = S.cy * COLS + S.cx;
      if (S.grid[idx] === 0) { S.grid[idx] = 1; A.play('click'); S.msg = '물길을 팠어요'; S.msgT = 0.8; }
    }
    S.grid[1 * COLS + 1] = 2;
    S.water['1,1'] = true;
    S.flowT -= dt;
    if (S.flowT <= 0) { S.flowT = S.boost > 0 ? 0.12 : 0.35; spread(); }
    if (S.boost > 0) S.boost -= dt;
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '밭에 물이 다 닿았어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '관개', v: S.ev + '밭' }, { k: '물길', v: Object.keys(S.water).length + '칸' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#08161c', '#03080c');
    for (var cy = 0; cy < ROWS; cy++) {
      for (var cx = 0; cx < COLS; cx++) {
        var v = S.grid[cy * COLS + cx], x = px(cx), y = py(cy);
        ctx.fillStyle = v === 0 ? 'rgba(96,74,48,0.8)' : (v === 2 ? 'rgba(30,110,160,0.9)' : 'rgba(60,50,34,0.5)');
        ctx.fillRect(x + 1, y + 1, TS - 2, TS - 2);
        if (S.water[cx + ',' + cy] && v !== 0) {
          ctx.fillStyle = 'rgba(106,216,255,0.45)';
          ctx.fillRect(x + 2, y + 2, TS - 4, TS - 4);
        }
      }
    }
    for (var i = 0; i < S.farms.length; i++) {
      var f = S.farms[i], fx = px(f.cx), fy0 = py(f.cy);
      ctx.fillStyle = f.done ? '#9ee06a' : 'rgba(140,200,90,0.5)';
      ctx.beginPath(); ctx.arc(fx + TS / 2, fy0 + TS / 2, 8 + Math.min(6, f.grow * 3), 0, 6.3); ctx.fill();
      if (f.done) E.txt(ctx, '🌾', fx + TS / 2, fy0 + TS / 2 + 5, 12, '#1a2a08', 'center', 700);
    }
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2;
    ctx.strokeRect(px(S.cx) + 1, py(S.cy) + 1, TS - 2, TS - 2);
    E.txt(ctx, '관개 ' + S.ev + '/' + S.farms.length, 12, 34, 10, '#6ad8ff', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '물길 파기', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: px(S.cx), y: py(S.cy), score: S.score, ev: S.ev, dug: Object.keys(S.water).length,
      cx: S.cx, cy: S.cy, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [S.cx, S.cy, S.ev, Object.keys(S.water).length, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '관개', v: S.ev + '/' + S.farms.length },
      { k: '물길', v: Object.keys(S.water).length + '칸' }, { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.boost = 5; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 물길을 다시 이어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var f = null;
        for (var i = 0; i < S.farms.length; i++) if (!S.farms[i].done) { f = S.farms[i]; break; }
        if (!f) return { ok: false, detail: '밭 없음' };
        S.grid[f.cy * COLS + f.cx] = 1; S.water[f.cx + ',' + f.cy] = true;
        f.grow = 2; spread();
        return { ok: true, detail: '밭에 물길 연결' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
