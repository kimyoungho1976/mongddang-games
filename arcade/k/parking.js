/* 코어 30 · 주차 퍼즐 — 차들을 밀어 빨간 차가 출구로 나가게 한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var N = 6, CELL = 42, OX = 114, OY = 78;

  function gx(c) { return OX + c * CELL; }
  function gy(c) { return OY + c * CELL; }

  function reset() {
    OBJ = M.objective(MODS.base || 800, 1);
    S = { cx: 0, cy: 2, cars: [], score: 0, ev: 0, clears: 0, moves: MODS.moves || 40,
      t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0, history: [] };
    build();
    SK = M.skillbar(S, [
      { key: 'S1', name: '한 수 되돌리기', cd: 5, run: function () { undo(); } },
      { key: 'S2', name: '차 위치 힌트', cd: 8, run: function () { hint(); } },
      { key: 'S3', name: '이동 +5', cd: 9, run: function () { S.moves += 5; } },
      { key: 'S4', name: '자동 정리', cd: 16, run: function () { S.cars = S.cars.filter(function (c) { return c.red; }); S.cars[0].x = 4; checkExit(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function build() {
    S.cars = [{ x: 0, y: 2, len: 2, axis: 'h', red: true, color: '#ff6f7f' }];
    S.moves = MODS.moves || 40; S.history.length = 0;
    var spots = [[2, 0, 'v', 2], [4, 0, 'v', 2], [1, 4, 'v', 2], [3, 5, 'h', 2], [2, 2, 'v', 2], [4, 2, 'v', 2], [0, 5, 'h', 2]];
    for (var i = 0; i < spots.length; i++) {
      var sp = spots[i];
      S.cars.push({ x: sp[0], y: sp[1], len: sp[3], axis: sp[2], red: false,
        color: ['#6aa8ff', '#7fe0a0', '#ffd166', '#a48bff', '#ffb86b', '#7fe0ff'][i % 6] });
    }
  }

  function occupied(cx, cy, skip) {
    if (cx < 0 || cy < 0 || cx >= N || cy >= N) return true;
    for (var i = 0; i < S.cars.length; i++) {
      var c = S.cars[i];
      if (c === skip) continue;
      for (var k = 0; k < c.len; k++) {
        var x = c.axis === 'h' ? c.x + k : c.x, y = c.axis === 'v' ? c.y + k : c.y;
        if (x === cx && y === cy) return true;
      }
    }
    return false;
  }

  function carAt(cx, cy) {
    for (var i = 0; i < S.cars.length; i++) {
      var c = S.cars[i];
      for (var k = 0; k < c.len; k++) {
        var x = c.axis === 'h' ? c.x + k : c.x, y = c.axis === 'v' ? c.y + k : c.y;
        if (x === cx && y === cy) return c;
      }
    }
    return null;
  }

  function moveCar(c, dx, dy) {
    var nx = c.x + dx, ny = c.y + dy;
    for (var k = 0; k < c.len; k++) {
      var x = c.axis === 'h' ? nx + k : nx, y = c.axis === 'v' ? ny + k : ny;
      if (occupied(x, y, c)) return false;
    }
    c.x = nx; c.y = ny; S.moves--; S.history.push({ c: c, x: c.x - dx, y: c.y - dy });
    A.play('click');
    checkExit();
    if (S.moves <= 0) finish(false, '이동 횟수를 다 썼어요.');
    return true;
  }

  function checkExit() {
    var red = S.cars[0];
    if (red.x + red.len >= N) {
      S.clears++; S.ev++; S.score += 200; OBJ.add(200);
      FX.burst(gx(N - 1) + 20, gy(red.y) + 20, '#ff6f7f', 16);
      FX.say('빨간 차 탈출! 새 주차장', 1.6); A.play('win');
      build();
    }
  }

  function undo() {
    var h = S.history.pop();
    if (h) { h.c.x = h.x; h.c.y = h.y; S.moves = Math.min(99, S.moves + 1); }
  }

  function hint() {
    var red = S.cars[0];
    for (var x = red.x + red.len; x < N; x++) {
      var c = carAt(x, red.y);
      if (c && c.axis === 'v') {
        S.msg = '세로 차를 위아래로 옮겨 보세요'; S.msgT = 2.5;
        FX.burst(gx(c.x) + 20, gy(c.y) + 20, '#ffe066', 10);
        return;
      }
    }
    S.msg = '빨간 차를 오른쪽으로'; S.msgT = 2;
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.msgT > 0) S.msgT -= dt;
    var dx = M.stepX(), dy = M.stepY();
    if (dx || dy) {
      var c = carAt(S.cx, S.cy);
      var moved = false;
      if (c) {
        if (c.axis === 'h' && dy === 0) moved = moveCar(c, dx, 0);
        else if (c.axis === 'v' && dx === 0) moved = moveCar(c, 0, dy);
      }
      if (moved) { S.cx = Math.max(0, Math.min(N - 1, S.cx + (dx || 0))); S.cy = Math.max(0, Math.min(N - 1, S.cy + (dy || 0))); }
      else { S.cx = Math.max(0, Math.min(N - 1, S.cx + dx)); S.cy = Math.max(0, Math.min(N - 1, S.cy + dy)); }
    }
    if (I.pressed('ACT')) { S.acts++; undo(); }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '주차장을 모두 정리했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '탈출', v: S.clears + '대' }, { k: '이동', v: S.moves + '회' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#101018', '#06060a');
    ctx.fillStyle = 'rgba(60,70,100,0.35)'; ctx.fillRect(OX - 8, OY - 8, N * CELL + 16, N * CELL + 16);
    for (var x = 0; x <= N; x++) {
      ctx.strokeStyle = 'rgba(150,170,220,0.2)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(gx(x), OY); ctx.lineTo(gx(x), OY + N * CELL); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(OX, gy(x)); ctx.lineTo(OX + N * CELL, gy(x)); ctx.stroke();
    }
    /* 출구 */
    ctx.fillStyle = 'rgba(255,111,127,0.3)'; ctx.fillRect(gx(N), gy(2), 10, CELL);
    E.txt(ctx, '출구', gx(N) + 5, gy(2) - 6, 8, '#ff8f9f', 'center', 800);
    for (var i = 0; i < S.cars.length; i++) {
      var c = S.cars[i];
      E.rr(ctx, gx(c.x) + 3, gy(c.y) + 3, (c.axis === 'h' ? c.len : 1) * CELL - 6, (c.axis === 'v' ? c.len : 1) * CELL - 6, 6);
      ctx.fillStyle = c.color; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
      if (c.red) E.txt(ctx, '🚗', gx(c.x) + ((c.axis === 'h' ? c.len : 1) * CELL) / 2, gy(c.y) + (CELL / 2) + 4, 14, '#2a0508', 'center', 700);
    }
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2;
    ctx.strokeRect(gx(S.cx) + 2, gy(S.cy) + 2, CELL - 4, CELL - 4);
    E.txt(ctx, '이동 ' + S.moves + ' · 탈출 ' + S.clears, 12, 34, 10, '#ffd166', 'left', 800);
    if (S.msgT > 0) E.txt(ctx, S.msg, E.W / 2, 46, 10, '#9ff5e6', 'center', 800);
    FX.draw(ctx);
    M.chrome(ctx, '주차 퍼즐', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: gx(S.cx), y: gy(S.cy), score: S.score, ev: S.ev, clears: S.clears, moves: S.moves,
      redx: S.cars[0] ? S.cars[0].x : 0, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.cx, S.cy, S.cars[0] ? S.cars[0].x : 0, S.clears, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '탈출', v: S.clears }, { k: '이동', v: S.moves },
      { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.moves += 10; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 이동 횟수를 채웠어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var red = S.cars[0];
        red.x = N - red.len;
        checkExit();
        return { ok: true, detail: '빨간 차 출구 도착' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
