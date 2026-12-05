/* 코어 34 · 용암 바닥 — 밟으면 무너지는 발판 위에서 오래 버틴다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var COLS = 12, ROWS = 9, TS = 36, OX = 24, OY = 56;

  function px(c) { return OX + c * TS; }
  function py(c) { return OY + c * TS; }

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { cx: 5, cy: 7, tiles: [], score: 0, ev: 0, visited: {}, hp: 3, inv: 0,
      freeze: 0, shield: 0, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    for (var i = 0; i < COLS * ROWS; i++) S.tiles.push({ t: 0, gone: false });
    SK = M.skillbar(S, [
      { key: 'S1', name: '발판 고정', cd: 9, run: function () { S.freeze = 5; } },
      { key: 'S2', name: '무적', cd: 11, run: function () { S.shield = 5; } },
      { key: 'S3', name: '새 발판', cd: 10, run: function () { for (var i = 0; i < 6; i++) { var k = Math.floor(Math.random() * S.tiles.length); S.tiles[k].gone = false; S.tiles[k].t = 0; } } },
      { key: 'S4', name: '용암 냉각', cd: 14, run: function () { S.tiles.forEach(function (t) { t.gone = false; t.t = 0; }); S.freeze = 4; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function tile(cx, cy) { return S.tiles[cy * COLS + cx]; }

  function fall() {
    if (S.shield > 0) return;
    S.hp--; S.inv = 1.5; A.play('hurt'); FX.burst(px(S.cx) + TS / 2, py(S.cy) + TS / 2, '#ff6a45', 14);
    if (S.hp <= 0) { finish(false, '용암에 빠졌어요.'); return; }
    S.cx = 5; S.cy = 7;
    for (var i = 0; i < S.tiles.length; i++) { S.tiles[i].gone = false; S.tiles[i].t = 0; }
    FX.say('다시! 목숨 ' + S.hp + '개', 1.4);
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.inv > 0) S.inv -= dt;
    if (S.freeze > 0) S.freeze -= dt;
    if (S.shield > 0) S.shield -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var sx = M.stepX(), sy = M.stepY();
    var nx = S.cx, ny = S.cy;
    if (sx) nx = Math.max(0, Math.min(COLS - 1, S.cx + sx));
    if (sy) ny = Math.max(0, Math.min(ROWS - 1, S.cy + sy));
    if ((sx || sy) && !tile(nx, ny).gone) {
      S.cx = nx; S.cy = ny;
      var key = nx + ',' + ny;
      if (!S.visited[key]) { S.visited[key] = 1; S.score += 20; OBJ.add(20); S.ev++; }
    } else if ((sx || sy) && tile(nx, ny).gone) {
      S.msg = '발판이 없어요'; S.msgT = 0.8;
    }
    if (tile(S.cx, S.cy).gone && S.inv <= 0) fall();
    if (I.pressed('ACT')) { S.acts++; S.freeze = Math.max(S.freeze, 1.2); }

    var here = tile(S.cx, S.cy);
    if (S.freeze <= 0) {
      here.t += dt * C.pace;
      if (here.t > 1.5) { here.gone = true; here.t = 2; }
    }
    for (var i = 0; i < S.tiles.length; i++) {
      var tt = S.tiles[i];
      if (tt.gone && Math.random() < dt * 0.08) { tt.gone = false; tt.t = 0; }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '용암 위에서 버텼어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '발판', v: S.ev + '칸' }, { k: '체력', v: S.hp + '/3' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#180a08', '#0a0303');
    /* 용암 */
    var g = ctx.createLinearGradient(0, OY, 0, E.H);
    g.addColorStop(0, 'rgba(255,90,40,0.25)'); g.addColorStop(1, 'rgba(255,60,20,0.65)');
    ctx.fillStyle = g; ctx.fillRect(0, OY, E.W, E.H - OY);
    ctx.strokeStyle = 'rgba(255,180,80,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var x = 0; x <= E.W; x += 12) ctx.lineTo(x, OY + 4 + Math.sin(x * 0.05 + S.t * 3) * 3);
    ctx.stroke();
    for (var cy = 0; cy < ROWS; cy++) {
      for (var cx = 0; cx < COLS; cx++) {
        var t = tile(cx, cy);
        if (t.gone) continue;
        var x0 = px(cx), y0 = py(cy);
        var crack = t.t / 1.5;
        E.rr(ctx, x0 + 2, y0 + 2, TS - 4, TS - 4, 5);
        ctx.fillStyle = 'rgba(' + Math.round(120 + crack * 100) + ',' + Math.round(100 - crack * 50) + ',70,0.85)';
        ctx.fill();
        ctx.strokeStyle = crack > 0.5 ? 'rgba(255,120,60,0.8)' : 'rgba(200,170,120,0.35)';
        ctx.stroke();
      }
    }
    ctx.save(); ctx.translate(px(S.cx) + TS / 2, py(S.cy) + TS / 2);
    ctx.fillStyle = S.inv > 0 ? 'rgba(255,255,255,0.6)' : '#ffe066';
    E.rr(ctx, -10, -12, 20, 24, 6); ctx.fill();
    ctx.fillStyle = '#2a1608'; ctx.fillRect(-5, -3, 3, 3); ctx.fillRect(2, -3, 3, 3);
    ctx.restore();
    E.txt(ctx, '발판 ' + S.ev + ' · 체력 ' + S.hp, 12, 34, 10, '#ff9f45', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '용암 바닥', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: px(S.cx), y: py(S.cy), score: S.score, ev: S.ev, hp: S.hp, cx: S.cx, cy: S.cy,
      acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [S.cx, S.cy, S.ev, S.hp, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '발판', v: S.ev }, { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 },
      { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.shield = 3; S.inv = 2; OBJ.win = false; OBJ.lose = false;
    for (var i = 0; i < S.tiles.length; i++) { S.tiles[i].gone = false; S.tiles[i].t = 0; }
    FX.say('부활! 발판을 다시 밟아요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var cx = (S.cx + 1) % COLS;
        S.cx = cx; S.visited[cx + ',' + S.cy] = 1; S.ev++; S.score += 20; OBJ.add(20);
        return { ok: true, detail: '옆 발판으로 이동' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
