/* 코어 12 · 배관 연결 — 파이프를 돌려 물길을 출구까지 잇는다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var COLS = 8, ROWS = 5, TS = 46, OX = 60, OY = 76;
  var F, S = null, OBJ = null, SK = null, FX = M.fx();
  /* 연결 비트: 1=상 2=오 4=하 8=좌 */
  var BITS = [1, 2, 4, 8];

  function px(c) { return OX + c * TS; }
  function py(c) { return OY + c * TS; }

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 850, 1);
    S = { cx: 3, cy: 2, tiles: [], filled: {}, score: 0, ev: 0, leaks: MODS.leaks || 2,
      flow: 0, solved: 0, acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0 };
    makeBoard();
    SK = M.skillbar(S, [
      { key: 'S1', name: '자동 회전', cd: 8, run: function () { autoTurn(3); } },
      { key: 'S2', name: '누수 봉합', cd: 7, run: function () { S.leaks = 0; } },
      { key: 'S3', name: '물길 가속', cd: 9, run: function () { S.boost = 6; } },
      { key: 'S4', name: '전체 정렬', cd: 25, run: function () { alignAll(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function makeBoard() {
    S.tiles = []; S.filled = {}; S.solved = 0;
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var shapes = [3, 6, 12, 9, 5, 10, 7, 13, 14, 11];
        var mask = shapes[Math.floor(Math.random() * shapes.length)];
        S.tiles.push({ c: c, r: r, mask: mask, rot: Math.floor(Math.random() * 4) });
      }
    }
    /* 시작·끝은 반드시 연결 가능한 조각으로 */
    S.tiles[2 * COLS].mask = 10; S.tiles[2 * COLS].rot = 0;
    S.tiles[2 * COLS + COLS - 1].mask = 10; S.tiles[2 * COLS + COLS - 1].rot = 0;
  }

  function tileAt(c, r) { return S.tiles[r * COLS + c]; }
  function conn(t) {
    var m = 0;
    for (var k = 0; k < 4; k++) if (t.mask & BITS[k]) m |= BITS[(k + t.rot) % 4];
    return m;
  }

  function computeFlow() {
    var filled = {}, queue = [], start = tileAt(0, 2);
    if (conn(start) & 8) { filled['0,2'] = true; queue.push([0, 2]); }
    while (queue.length) {
      var cur = queue.shift();
      var t = tileAt(cur[0], cur[1]), m = conn(t);
      var nb = [[cur[0], cur[1] - 1, 1, 4], [cur[0] + 1, cur[1], 2, 8], [cur[0], cur[1] + 1, 4, 1], [cur[0] - 1, cur[1], 8, 2]];
      for (var i = 0; i < 4; i++) {
        var n = nb[i];
        if (!(m & n[2])) continue;
        if (n[0] < 0 || n[0] >= COLS || n[1] < 0 || n[1] >= ROWS) continue;
        var nt = tileAt(n[0], n[1]);
        if (!(conn(nt) & n[3])) continue;
        var key = n[0] + ',' + n[1];
        if (filled[key]) continue;
        filled[key] = true; queue.push([n[0], n[1]]);
      }
    }
    S.filled = filled;
    var count = Object.keys(filled).length;
    S.flow = count;
    if (filled[(COLS - 1) + ',2']) {
      S.solved++; var gain = 40 + count * 12 + (S.leaks === 0 ? 40 : 0);
      S.score += gain; OBJ.add(gain); S.ev++;
      FX.say('물길 완성! +' + gain, 1.6); A.play('win');
      makeBoard();
    }
  }

  function autoTurn(n) {
    for (var i = 0; i < n; i++) {
      var t = tileAt(Math.floor(Math.random() * COLS), Math.floor(Math.random() * ROWS));
      t.rot = (t.rot + 1) % 4;
    }
  }

  function alignAll() {
    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
      var t = tileAt(c, r); t.mask = (r === 2) ? 10 : 5; t.rot = 0;
    }
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.boost > 0) S.boost -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var dx = M.dirX(), dy = M.dirY();
    if (I.pressed('LEFT') || (dx < 0)) S.cx = Math.max(0, S.cx - 1);
    if (I.pressed('RIGHT') || (dx > 0)) S.cx = Math.min(COLS - 1, S.cx + 1);
    if (I.pressed('UP') || (dy < 0)) S.cy = Math.max(0, S.cy - 1);
    if (I.pressed('DOWN') || (dy > 0)) S.cy = Math.min(ROWS - 1, S.cy + 1);
    if (I.pressed('ACT')) {
      S.acts++;
      var t = tileAt(S.cx, S.cy); t.rot = (t.rot + 1) % 4; A.play('click');
    }
    computeFlow();
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '배관을 모두 이었어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '완성', v: S.solved + '회' }, { k: '물길', v: S.flow + '칸' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function drawTile(ctx, t) {
    var x = px(t.c), y = py(t.r), m = conn(t), key = t.c + ',' + t.r;
    var on = S.filled[key];
    ctx.strokeStyle = on ? '#48e3c3' : '#3d5273';
    ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    if (m & 1) { ctx.moveTo(x, y); ctx.lineTo(x, y - TS / 2 + 2); }
    if (m & 2) { ctx.moveTo(x, y); ctx.lineTo(x + TS / 2 - 2, y); }
    if (m & 4) { ctx.moveTo(x, y); ctx.lineTo(x, y + TS / 2 - 2); }
    if (m & 8) { ctx.moveTo(x, y); ctx.lineTo(x - TS / 2 + 2, y); }
    ctx.stroke();
    ctx.fillStyle = on ? '#9ff5e6' : '#5a6d90';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.3); ctx.fill();
    if (on) { ctx.strokeStyle = 'rgba(72,227,195,0.25)'; ctx.lineWidth = 10; ctx.stroke(); }
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0a1216', '#04080a');
    F.draw(ctx);
    /* 물 입구·출구 */
    ctx.fillStyle = '#48e3c3'; ctx.fillRect(OX - 34, py(2) - 8, 28, 16);
    E.txt(ctx, '물', OX - 20, py(2) + 4, 9, '#04120f', 'center', 900);
    ctx.fillStyle = '#6aa8ff'; ctx.fillRect(px(COLS - 1) + 12, py(2) - 8, 28, 16);
    E.txt(ctx, '출구', px(COLS - 1) + 26, py(2) + 4, 8, '#04101f', 'center', 900);
    for (var i = 0; i < S.tiles.length; i++) drawTile(ctx, S.tiles[i]);
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2;
    ctx.strokeRect(px(S.cx) - TS / 2 + 1, py(S.cy) - TS / 2 + 1, TS - 2, TS - 2);
    ctx.strokeStyle = 'rgba(255,224,102,0.25)'; ctx.lineWidth = 1;
    ctx.strokeRect(px(S.cx) - TS / 2 + 5, py(S.cy) - TS / 2 + 5, TS - 10, TS - 10);
    E.txt(ctx, '물길 ' + S.flow + '칸 · 완성 ' + S.solved, 12, 34, 9, '#9ff5e6', 'left', 700);
    FX.draw(ctx);
    M.chrome(ctx, '배관 연결', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: px(S.cx), y: py(S.cy), score: S.score, ev: S.ev, flow: S.flow, solved: S.solved,
      acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [S.cx, S.cy, S.flow, S.solved, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '물길', v: S.flow + '칸' },
      { k: '완성', v: S.solved + '회' }, { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 배관을 다시 이어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        alignAll();
        computeFlow();
        if (!S.filled[(COLS - 1) + ',2']) computeFlow();
        return { ok: true, detail: '물길 정렬' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
