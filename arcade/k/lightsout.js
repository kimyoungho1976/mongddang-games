/* 코어 48 · 전등 끄기 — 전등을 눌러 십자 모양을 뒤집으며 모두 끈다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var N = 5, CELL = 54, OX = 104, OY = 62;

  function px(c) { return OX + c * CELL; }
  function py(c) { return OY + c * CELL; }

  function reset() {
    OBJ = M.objective(MODS.base || 800, 1);
    S = { cx: 2, cy: 2, grid: [], score: 0, ev: 0, clears: 0, moves: 0, history: [],
      maxMoves: MODS.moves || 20, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    newBoard();
    SK = M.skillbar(S, [
      { key: 'S1', name: '한 줄 끄기', cd: 9, run: function () { for (var c = 0; c < N; c++) S.grid[S.cy * N + c] = 0; check(); } },
      { key: 'S2', name: '되돌리기', cd: 5, run: function () { undo(); } },
      { key: 'S3', name: '힌트', cd: 8, run: function () { hint(); } },
      { key: 'S4', name: '전체 끄기', cd: 16, run: function () { for (var i = 0; i < N * N; i++) S.grid[i] = 0; check(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function newBoard() {
    S.grid = [];
    for (var i = 0; i < N * N; i++) S.grid.push(0);
    for (var k = 0; k < 7 + Math.floor(MODS.scramble || 1) * 3; k++) toggle(Math.floor(Math.random() * N), Math.floor(Math.random() * N), true);
    S.moves = 0; S.history.length = 0;
  }

  function toggle(c, r, silent) {
    for (var d = 0; d < 5; d++) {
      var cc = c + [0, 1, -1, 0, 0][d], rr = r + [0, 0, 0, 1, -1][d];
      if (cc < 0 || rr < 0 || cc >= N || rr >= N) continue;
      S.grid[rr * N + cc] = S.grid[rr * N + cc] ? 0 : 1;
    }
    if (!silent) A.play('click');
  }

  function lit() { return S.grid.reduce(function (a, b) { return a + b; }, 0); }

  function check() {
    if (lit() === 0) {
      S.clears++; S.ev++; S.score += 160; OBJ.add(160);
      FX.say('모두 껐어요! 새 보드', 1.6); A.play('win');
      newBoard();
    }
  }

  function undo() {
    var h = S.history.pop();
    if (h) { toggle(h.c, h.r, true); S.moves = Math.max(0, S.moves - 1); }
  }

  function hint() {
    var best = null, bestLit = 99;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var copy = S.grid.slice();
      for (var d = 0; d < 5; d++) {
        var cc = c + [0, 1, -1, 0, 0][d], rr = r + [0, 0, 0, 1, -1][d];
        if (cc < 0 || rr < 0 || cc >= N || rr >= N) continue;
        copy[rr * N + cc] = copy[rr * N + cc] ? 0 : 1;
      }
      var n = copy.reduce(function (a, b) { return a + b; }, 0);
      if (n < bestLit) { bestLit = n; best = { c: c, r: r }; }
    }
    if (best) { S.cx = best.c; S.cy = best.r; S.msg = '이 전등을 눌러 보세요'; S.msgT = 1.6; }
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.msgT > 0) S.msgT -= dt;
    var sx = M.stepX(), sy = M.stepY();
    if (sx) S.cx = Math.max(0, Math.min(N - 1, S.cx + sx));
    if (sy) S.cy = Math.max(0, Math.min(N - 1, S.cy + sy));
    if (I.pressed('ACT')) {
      S.acts++; S.history.push({ c: S.cx, r: S.cy });
      toggle(S.cx, S.cy); S.moves++; check();
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '전등을 모두 껐어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '완료', v: S.clears + '판' }, { k: '이동', v: S.moves + '회' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#12100a', '#070603');
    ctx.fillStyle = 'rgba(50,44,30,0.5)'; E.rr(ctx, OX - 10, OY - 10, N * CELL + 20, N * CELL + 20, 12); ctx.fill();
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        var on = S.grid[r * N + c], x = px(c), y = py(r);
        if (on) {
          ctx.save(); ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 18;
          E.rr(ctx, x + 4, y + 4, CELL - 8, CELL - 8, 8); ctx.fillStyle = '#ffd166'; ctx.fill();
          ctx.restore();
        } else {
          E.rr(ctx, x + 4, y + 4, CELL - 8, CELL - 8, 8); ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fill();
          ctx.strokeStyle = 'rgba(255,224,102,0.15)'; ctx.stroke();
        }
      }
    }
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2.5;
    ctx.strokeRect(px(S.cx) + 1, py(S.cy) + 1, CELL - 2, CELL - 2);
    E.txt(ctx, '켜진 전등 ' + lit() + ' · 완료 ' + S.clears, 12, 34, 10, '#ffd166', 'left', 800);
    if (S.msgT > 0) E.txt(ctx, S.msg, E.W / 2, 50, 10, '#9ff5e6', 'center', 800);
    FX.draw(ctx);
    M.chrome(ctx, '전등 끄기', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: px(S.cx), y: py(S.cy), score: S.score, ev: S.ev, lit: lit(), moves: S.moves,
      clears: S.clears, grid: S.grid.join(''), acts: S.acts, skills: S.skills, mode: C.mode,
      map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.cx, S.cy, S.grid.join(''), S.moves, S.clears, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '켜짐', v: lit(), hot: lit() <= 2 }, { k: '완료', v: S.clears },
      { k: '이동', v: S.moves }];
  }

  function revive() {
    S.done = false; S.grid = S.grid.map(function (v, i) { return 0; }); S.clears += 0;
    OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 전등을 다시 봐요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        for (var i = 0; i < N * N; i++) S.grid[i] = 0;
        S.grid[0] = 1; S.grid[1] = 1; S.grid[N] = 1;
        toggle(0, 0);
        check();
        return { ok: true, detail: '십자 토글로 마지막 전등 끄기' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
