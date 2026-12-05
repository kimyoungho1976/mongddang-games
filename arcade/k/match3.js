/* 코어 42 · 3매치 — 인접한 보석을 바꿔 3개 이상을 맞춰 터뜨린다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var N = 6, CELL = 52, OX = 84, OY = 44;
  var HUE = ['#ff6f7f', '#7fe0a0', '#6aa8ff', '#ffd166', '#a48bff'];

  function px(c) { return OX + c * CELL; }
  function py(c) { return OY + c * CELL; }

  function reset() {
    OBJ = M.objective(MODS.base || 850, 1);
    S = { cx: 2, cy: 2, grid: [], held: null, score: 0, ev: 0, moves: MODS.moves || 25,
      matched: 0, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    fillGrid();
    SK = M.skillbar(S, [
      { key: 'S1', name: '폭탄 보석', cd: 8, run: function () { bomb(); } },
      { key: 'S2', name: '한 줄 제거', cd: 9, run: function () { clearRow(S.cy); } },
      { key: 'S3', name: '이동 +3', cd: 8, run: function () { S.moves += 3; } },
      { key: 'S4', name: '전체 셔플', cd: 12, run: function () { fillGrid(); S.ev++; S.score += 20; OBJ.add(20); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function fillGrid() {
    do {
      S.grid = [];
      for (var i = 0; i < N * N; i++) S.grid.push(Math.floor(Math.random() * 4));
    } while (findMatches().length > 0);
  }

  function at(x, y) { return (x < 0 || y < 0 || x >= N || y >= N) ? -1 : S.grid[y * N + x]; }

  function findMatches() {
    var hits = {};
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N - 2; x++) {
        var v = at(x, y);
        if (v >= 0 && v === at(x + 1, y) && v === at(x + 2, y)) { hits[y * N + x] = 1; hits[y * N + x + 1] = 1; hits[y * N + x + 2] = 1; }
      }
    }
    for (x = 0; x < N; x++) {
      for (y = 0; y < N - 2; y++) {
        v = at(x, y);
        if (v >= 0 && v === at(x, y + 1) && v === at(x, y + 2)) { hits[y * N + x] = 1; hits[(y + 1) * N + x] = 1; hits[(y + 2) * N + x] = 1; }
      }
    }
    var out = [];
    for (var k in hits) out.push(+k);
    return out;
  }

  function clearRow(y) {
    for (var x = 0; x < N; x++) S.grid[y * N + x] = -1;
    resolve();
  }

  function bomb() {
    var i = S.cy * N + S.cx;
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      var x = S.cx + dx, y = S.cy + dy;
      if (x >= 0 && y >= 0 && x < N && y < N) S.grid[y * N + x] = -1;
    }
    S.ev++; S.score += 20; OBJ.add(20);
    resolve();
  }

  function resolve() {
    var hits = findMatches();
    var loop = 0;
    while (hits.length && loop < 8) {
      loop++;
      for (var i = 0; i < hits.length; i++) S.grid[hits[i]] = -1;
      S.matched += hits.length; S.ev++; S.score += hits.length * 12; OBJ.add(hits.length * 12);
      FX.burst(E.W / 2, E.H / 2, '#7fe0ff', Math.min(10, hits.length));
      collapse();
      hits = findMatches();
    }
    if (loop > 1) FX.text(E.W / 2, 172, '연쇄 x' + loop, '#ffe066');
  }

  function collapse() {
    for (var x = 0; x < N; x++) {
      var col = [];
      for (var y = N - 1; y >= 0; y--) { var v = S.grid[y * N + x]; if (v >= 0) col.push(v); }
      for (y = N - 1; y >= 0; y--) {
        var idx = N - 1 - y;
        S.grid[y * N + x] = idx < col.length ? col[idx] : Math.floor(Math.random() * 4);
      }
    }
  }

  function swapped(dx, dy) {
    var i = S.cy * N + S.cx, j = (S.cy + dy) * N + (S.cx + dx);
    if (S.cx + dx < 0 || S.cx + dx >= N || S.cy + dy < 0 || S.cy + dy >= N) return;
    var tmp = S.grid[i]; S.grid[i] = S.grid[j]; S.grid[j] = tmp;
    S.moves--; S.cx += dx; S.cy += dy;
    if (findMatches().length) { A.play('coin'); resolve(); }
    else { A.play('hurt'); FX.text(E.W / 2, 150, '매치 없음', '#8fa0c8'); }
    if (S.moves <= 0) finish(false, '이동 횟수를 다 썼어요.');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.msgT > 0) S.msgT -= dt;
    var sx = M.stepX(), sy = M.stepY();
    if (I.pressed('ACT')) {
      S.acts++;
      S.held = S.held ? null : { x: S.cx, y: S.cy };
    }
    if (sx || sy) {
      if (S.held) { swapped(sx, sy); S.held = null; }
      else {
        if (sx) S.cx = Math.max(0, Math.min(N - 1, S.cx + sx));
        if (sy) S.cy = Math.max(0, Math.min(N - 1, S.cy + sy));
      }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '보드를 모두 정리했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '터뜨림', v: S.matched + '개' }, { k: '이동', v: S.moves + '회' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0c1018', '#05070c');
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        var v = S.grid[y * N + x], gx = px(x), gy = py(y);
        ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fillRect(gx + 2, gy + 2, CELL - 4, CELL - 4);
        if (v < 0) continue;
        ctx.save(); ctx.translate(gx + CELL / 2, gy + CELL / 2);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = HUE[v % HUE.length];
        ctx.fillRect(-15, -15, 30, 30);
        ctx.restore();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(gx + CELL / 2 - 6, gy + CELL / 2 - 10, 8, 4);
      }
    }
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2.5;
    ctx.strokeRect(px(S.cx) + 1, py(S.cy) + 1, CELL - 2, CELL - 2);
    if (S.held) { ctx.strokeStyle = 'rgba(255,224,102,0.5)'; ctx.setLineDash([4, 4]); ctx.strokeRect(px(S.held.x) + 4, py(S.held.y) + 4, CELL - 8, CELL - 8); ctx.setLineDash([]); }
    E.txt(ctx, '이동 ' + S.moves + ' · 터뜨림 ' + S.matched, 12, 34, 10, '#7fe0ff', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '3매치', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: px(S.cx), y: py(S.cy), score: S.score, ev: S.ev, moves: S.moves, matched: S.matched,
      held: !!S.held, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [S.cx, S.cy, S.moves, S.matched, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '터뜨림', v: S.matched }, { k: '이동', v: S.moves },
      { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.moves += 10; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 보드를 다시 봐요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.grid[0] = 0; S.grid[1] = 0; S.grid[2] = 0;
        resolve();
        return { ok: true, detail: '3개 일렬로 터뜨림' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
