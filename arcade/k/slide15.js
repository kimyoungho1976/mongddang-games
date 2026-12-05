/* 코어 47 · 15퍼즐 — 타일을 밀어 숫자를 순서대로 정렬한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var N = 4, CELL = 68, OX = 104, OY = 62;

  function px(c) { return OX + c * CELL; }
  function py(c) { return OY + c * CELL; }

  function reset() {
    OBJ = M.objective(MODS.base || 800, 1);
    S = { cx: 3, cy: 3, tiles: [], blank: 15, score: 0, ev: 0, solved: 0, moves: 0,
      maxMoves: MODS.moves || 80, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    S.tiles = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0];
    for (var i = 0; i < 60; i++) randomMove();
    S.blank = S.tiles.indexOf(0);
    S.cx = S.blank % N; S.cy = Math.floor(S.blank / N);
    S.moves = 0;
    SK = M.skillbar(S, [
      { key: 'S1', name: '자동 한 수', cd: 6, run: function () { autoOne(); } },
      { key: 'S2', name: '이동 +10', cd: 8, run: function () { S.maxMoves += 10; } },
      { key: 'S3', name: '정답 힌트', cd: 9, run: function () { hint(); } },
      { key: 'S4', name: '전체 정렬', cd: 16, run: function () { S.tiles = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0]; checkSolved(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function blankRC() {
    var b = S.tiles.indexOf(0);
    return { c: b % N, r: Math.floor(b / N) };
  }

  function randomMove() {
    var b = blankRC(), opts = [];
    if (b.c > 0) opts.push([-1, 0]);
    if (b.c < N - 1) opts.push([1, 0]);
    if (b.r > 0) opts.push([0, -1]);
    if (b.r < N - 1) opts.push([0, 1]);
    var mv = opts[Math.floor(Math.random() * opts.length)];
    swapWithBlank(b.c + mv[0], b.r + mv[1]);
  }

  function swapWithBlank(c, r) {
    if (c < 0 || r < 0 || c >= N || r >= N) return false;
    var b = blankRC();
    if (Math.abs(b.c - c) + Math.abs(b.r - r) !== 1) return false;
    var i = r * N + c, j = b.r * N + b.c;
    var t = S.tiles[i]; S.tiles[i] = S.tiles[j]; S.tiles[j] = t;
    return true;
  }

  function checkSolved() {
    for (var i = 0; i < 15; i++) if (S.tiles[i] !== i + 1) return false;
    S.solved++; S.ev++; S.score += 200; OBJ.add(200);
    FX.say('정렬 완료! 새 퍼즐', 1.6); A.play('win');
    S.tiles = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0];
    for (var k = 0; k < 40; k++) randomMove();
    S.blank = S.tiles.indexOf(0); S.moves = 0;
    return true;
  }

  function autoOne() {
    var target = S.tiles[0] === 1 ? 1 : 0;
    for (var i = 0; i < S.tiles.length; i++) { if (S.tiles[i] !== i + 1 && S.tiles[i] !== 0) break; }
    randomMove();
    S.moves++;
  }

  function hint() {
    var b = blankRC();
    var want = b.r * N + b.c + 1;
    for (var d = 0; d < 4; d++) {
      var c = b.c + [1, -1, 0, 0][d], r = b.r + [0, 0, 1, -1][d];
      if (c < 0 || r < 0 || c >= N || r >= N) continue;
      if (S.tiles[r * N + c] === want) { S.cx = c; S.cy = r; S.msg = '이 타일을 미세요'; S.msgT = 1.5; return; }
    }
    S.msg = '빈칸 옆 타일을 미세요'; S.msgT = 1.5;
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.msgT > 0) S.msgT -= dt;
    var sx = M.stepX(), sy = M.stepY();
    if (sx) S.cx = Math.max(0, Math.min(N - 1, S.cx + sx));
    if (sy) S.cy = Math.max(0, Math.min(N - 1, S.cy + sy));
    if (I.pressed('ACT')) {
      S.acts++;
      if (swapWithBlank(S.cx, S.cy)) {
        S.moves++; A.play('click');
        var b = blankRC(); S.cx = b.c; S.cy = b.r;
        checkSolved();
      }
    }
    if (S.moves > S.maxMoves) { finish(false, '이동 횟수를 다 썼어요.'); return; }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '퍼즐을 모두 풀었어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '완성', v: S.solved + '회' }, { k: '이동', v: S.moves + '회' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0e1218', '#06080c');
    ctx.fillStyle = 'rgba(60,76,110,0.4)'; E.rr(ctx, OX - 8, OY - 8, N * CELL + 16, N * CELL + 16, 10); ctx.fill();
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        var v = S.tiles[r * N + c];
        var x = px(c), y = py(r);
        if (!v) { ctx.strokeStyle = 'rgba(120,150,220,0.25)'; ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6); continue; }
        var ok = v === r * N + c + 1;
        E.rr(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 8);
        ctx.fillStyle = ok ? 'rgba(127,224,160,0.35)' : 'rgba(106,168,255,0.28)'; ctx.fill();
        ctx.strokeStyle = ok ? 'rgba(127,224,160,0.8)' : 'rgba(150,190,255,0.5)'; ctx.stroke();
        E.txt(ctx, String(v), x + CELL / 2, y + CELL / 2 + 8, 20, ok ? '#c9ffd9' : '#e8f4ff', 'center', 800);
      }
    }
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2.5;
    ctx.strokeRect(px(S.cx) + 1, py(S.cy) + 1, CELL - 2, CELL - 2);
    E.txt(ctx, '이동 ' + S.moves + '/' + S.maxMoves + ' · 완성 ' + S.solved, 12, 34, 10, '#ffd166', 'left', 800);
    if (S.msgT > 0) E.txt(ctx, S.msg, E.W / 2, 48, 10, '#9ff5e6', 'center', 800);
    FX.draw(ctx);
    M.chrome(ctx, '15퍼즐', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: px(S.cx), y: py(S.cy), score: S.score, ev: S.ev, moves: S.moves,
      solved: S.solved, tiles: S.tiles.join(','), acts: S.acts, skills: S.skills, mode: C.mode,
      map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.cx, S.cy, S.moves, S.solved, S.tiles.join(','), S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '완성', v: S.solved },
      { k: '이동', v: S.moves + '/' + S.maxMoves }, { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.maxMoves += 15; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 퍼즐을 이어서 풀어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.tiles = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 0];
        S.moves = 0;
        checkSolved();
        return { ok: true, detail: '정렬 완료 처리' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
