/* 코어 11 · 상자 밀기 — 상자를 목표 타일에 올려놓는 소코반 퍼즐 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var CELL = 24, COLS = 17, ROWS = 11, OX = 36, OY = 60;
  var F, S = null, OBJ = null, SK = null, FX = M.fx();

  function px(c) { return OX + c * CELL; }
  function py(c) { return OY + c * CELL; }
  function free(cx, cy) {
    if (cx < 1 || cy < 1 || cx >= COLS - 1 || cy >= ROWS - 1) return false;
    return !F.isWall(px(cx), py(cy), 9);
  }
  function boxAt(cx, cy) {
    for (var i = 0; i < S.boxes.length; i++) if (S.boxes[i].cx === cx && S.boxes[i].cy === cy) return S.boxes[i];
    return null;
  }
  function goalAt(cx, cy) {
    for (var i = 0; i < S.goals.length; i++) if (S.goals[i].cx === cx && S.goals[i].cy === cy) return true;
    return false;
  }

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 800, 1);
    S = { px: 8, py: 5, cx: 8, cy: 5, boxes: [], goals: [], history: [], moves: 0,
      pushes: 0, score: 0, ev: 0, t: 0, mx: 0, my: 0, moveT: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    build();
    SK = M.skillbar(S, [
      { key: 'S1', name: '되돌리기', cd: 5, run: function () { undo(); } },
      { key: 'S2', name: '벽 부수기', cd: 9, run: function () { S.wallsOff = (S.wallsOff || 0) + 1; F.walls.pop(); } },
      { key: 'S3', name: '상자 끌기', cd: 8, run: function () { pullBox(); } },
      { key: 'S4', name: '전체 정렬', cd: 15, run: function () { autoPlace(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function build() {
    S.boxes.length = 0; S.goals.length = 0; S.history.length = 0;
    var i, c;
    for (i = 0; i < (MODS.boxes || 3); i++) {
      for (var tries = 0; tries < 60; tries++) {
        c = { cx: 3 + Math.floor(Math.random() * (COLS - 6)), cy: 2 + Math.floor(Math.random() * (ROWS - 4)) };
        if (free(c.cx, c.cy) && !boxAt(c.cx, c.cy) && !goalAt(c.cx, c.cy)) break;
      }
      S.goals.push({ cx: c.cx, cy: c.cy });
      var bx = c.cx, by = c.cy;
      for (var k = 0; k < 8; k++) {
        var dx = [1, -1, 0, 0][k % 4], dy = [0, 0, 1, -1][k % 4];
        if (free(bx + dx, by + dy) && !boxAt(bx + dx, by + dy)) { bx += dx; by += dy; break; }
      }
      S.boxes.push({ cx: bx, cy: by, on: false });
    }
  }

  function onGoal(b) { return goalAt(b.cx, b.cy); }

  function checkBoxes() {
    for (var i = 0; i < S.boxes.length; i++) {
      var b = S.boxes[i], now = onGoal(b);
      if (now && !b.on) { b.on = true; S.score += 100; OBJ.add(100); S.ev++; FX.burst(px(b.cx), py(b.cy), '#ffd166', 10); A.play('coin'); }
      if (!now && b.on) b.on = false;
    }
    if (S.boxes.every(onGoal)) {
      S.score += 300; OBJ.add(300); FX.say('상자 정리 완료! 다음 판', 1.6); build();
    }
  }

  function move(dx, dy) {
    if (S.moveT > 0) return;
    var nx = S.cx + dx, ny = S.cy + dy;
    var b = boxAt(nx, ny);
    if (b) {
      var bx = nx + dx, by = ny + dy;
      if (!free(bx, by) || boxAt(bx, by)) return;
      S.history.push({ box: b, bx: b.cx, by: b.cy, px: S.cx, py: S.cy });
      b.cx = bx; b.cy = by; S.pushes++; S.moves++;
    } else {
      if (!free(nx, ny)) return;
      S.history.push({ px: S.cx, py: S.cy });
      S.moves++;
    }
    S.cx = nx; S.cy = ny; S.moveT = C.step ? 0.02 : 0.085;
    checkBoxes();
    if (S.moves > (MODS.pushes || 60)) { finish(false, '이동 횟수를 다 썼어요.'); }
  }

  function undo() {
    var h = S.history.pop();
    if (!h) return;
    if (h.box) { h.box.cx = h.bx; h.box.cy = h.by; h.pushes--; }
    S.cx = h.px; S.cy = h.py; S.moves = Math.max(0, S.moves - 1);
    checkBoxes();
  }

  function pullBox() {
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var i = 0; i < dirs.length; i++) {
      var b = boxAt(S.cx + dirs[i][0], S.cy + dirs[i][1]);
      if (b && free(S.cx - dirs[i][0], S.cy - dirs[i][1])) {
        b.cx = S.cx; b.cy = S.cy; S.cx -= dirs[i][0]; S.cy -= dirs[i][1];
        checkBoxes(); return;
      }
    }
  }

  function autoPlace() {
    for (var i = 0; i < S.boxes.length; i++) {
      var b = S.boxes[i], g = S.goals[i];
      if (!onGoal(b) && free(g.cx, g.cy)) { b.cx = g.cx; b.cy = g.cy; }
    }
    checkBoxes();
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.moveT > 0) S.moveT -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var dx = M.dirX(), dy = M.dirY();
    if (dx || dy) move(dx, dx ? 0 : dy);
    if (I.pressed('ACT')) { S.acts++; undo(); }
    S.mx += (px(S.cx) - S.mx) * Math.min(1, dt * 18);
    S.my += (py(S.cy) - S.my) * Math.min(1, dt * 18);
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '모든 상자를 정리했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '밀기', v: S.pushes + '회' }, { k: '이동', v: S.moves + '회' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0f0e0a', '#070604');
    F.draw(ctx);
    var i;
    for (i = 0; i < S.goals.length; i++) {
      var g = S.goals[i];
      ctx.strokeStyle = '#7fe0a0'; ctx.lineWidth = 1.5;
      ctx.strokeRect(px(g.cx) - 9, py(g.cy) - 9, 18, 18);
      ctx.fillStyle = 'rgba(127,224,160,0.16)'; ctx.fillRect(px(g.cx) - 9, py(g.cy) - 9, 18, 18);
    }
    for (i = 0; i < S.boxes.length; i++) {
      var b = S.boxes[i];
      E.rr(ctx, px(b.cx) - 10, py(b.cy) - 10, 20, 20, 4);
      ctx.fillStyle = onGoal(b) ? '#ffd166' : '#b98a45'; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px(b.cx) - 10, py(b.cy)); ctx.lineTo(px(b.cx) + 10, py(b.cy)); ctx.stroke();
    }
    ctx.save(); ctx.translate(S.mx, S.my);
    ctx.fillStyle = '#e8f4ff';
    E.rr(ctx, -8, -8, 16, 16, 6); ctx.fill();
    ctx.fillStyle = '#0a1a20'; ctx.fillRect(-4, -3, 2.4, 2.4); ctx.fillRect(2, -3, 2.4, 2.4);
    ctx.restore();
    E.txt(ctx, '이동 ' + S.moves + '/' + (MODS.pushes || 60), 12, 34, 9, '#ffd166', 'left', 700);
    FX.draw(ctx);
    M.chrome(ctx, '상자 밀기', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.mx), y: Math.round(S.my), score: S.score, ev: S.ev, moves: S.moves,
      on: S.boxes.filter(onGoal).length, boxes: S.boxes.length, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.cx, S.cy, S.moves, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '상자', v: S.boxes.filter(onGoal).length + '/' + S.boxes.length },
      { k: '이동', v: S.moves + '/' + (MODS.pushes || 60) }, { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.moves = 0; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 상자를 다시 밀어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var idx = -1;
        for (var i = 0; i < S.boxes.length; i++) if (!onGoal(S.boxes[i])) { idx = i; break; }
        if (idx < 0) { build(); idx = 0; }
        var b = S.boxes[idx], g = S.goals[idx];
        b.cx = g.cx; b.cy = g.cy;
        checkBoxes();
        return { ok: true, detail: '상자를 목표 타일에 놓음' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
