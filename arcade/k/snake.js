/* 코어 03 · 네온 뱀 — 먹이를 먹고 길어지며 벽과 몸을 피한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var CELL = 24, COLS = 18, ROWS = 12;
  var F, S = null, OBJ = null, SK = null, FX = M.fx();

  function px(cx) { return M.BX + 12 + cx * CELL; }
  function py(cy) { return M.BY + 12 + cy * CELL; }
  function rndCell() { return { cx: 2 + Math.floor(Math.random() * (COLS - 4)), cy: 1 + Math.floor(Math.random() * (ROWS - 2)) }; }

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 800, 1);
    S = {
      snake: [{ cx: 6, cy: 6 }, { cx: 6, cy: 7 }, { cx: 6, cy: 8 }],
      dir: { x: 0, y: -1 }, next: null, food: rndCell(), tick: 0, t: 0,
      score: 0, ev: 0, lives: 3, acts: 0, skills: 0, lastSkill: '', done: false,
      burst: 0, ghost: 0, grow: 0, msg: '', msgT: 0
    };
    if (F.isWall(px(S.food.cx), py(S.food.cy), 4)) S.food = rndCell();
    SK = M.skillbar(S, [
      { key: 'S1', name: '몸 줄이기', cd: 9, run: function () { if (S.snake.length > 4) S.snake.splice(4); S.score += 30; } },
      { key: 'S2', name: '벽 통과', cd: 12, run: function () { S.ghost = 5; } },
      { key: 'S3', name: '먹이 유인', cd: 7, run: function () { S.food = { cx: S.snake[0].cx, cy: S.snake[0].cy - 2 }; } },
      { key: 'S4', name: '전체 수집', cd: 15, run: function () { S.ev += 2; S.score += 60; OBJ.add(60); FX.text(px(S.snake[0].cx), py(S.snake[0].cy) - 20, '+60', '#ffe9b8'); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function eat() {
    S.ev++; S.score += 14; OBJ.add(14); S.grow += MODS.grow || 3;
    FX.burst(px(S.food.cx), py(S.food.cy), '#ffd166', 9); A.play('coin');
    for (var i = 0; i < 50; i++) {
      S.food = rndCell();
      var ok = true;
      for (var k = 0; k < S.snake.length; k++) if (S.snake[k].cx === S.food.cx && S.snake[k].cy === S.food.cy) ok = false;
      if (ok && !F.isWall(px(S.food.cx), py(S.food.cy), 4)) break;
    }
  }

  function crash() {
    if (S.ghost > 0) return;
    S.lives--; A.play('hurt'); FX.burst(px(S.snake[0].cx), py(S.snake[0].cy), '#ff6f7f', 14);
    if (S.lives <= 0) { finish(false, '벽에 부딪혔어요.'); return; }
    S.snake = [{ cx: 6, cy: 6 }, { cx: 6, cy: 7 }, { cx: 6, cy: 8 }];
    S.dir = { x: 0, y: -1 }; S.next = null;
    FX.say('다시! 목숨 ' + S.lives + '개 남음', 1.4);
  }

  function step() {
    var d = S.next || S.dir;
    S.next = null;
    var hx = (S.snake[0].cx + d.x + COLS) % COLS, hy = (S.snake[0].cy + d.y + ROWS) % ROWS;
    if (F.isWall(px(hx), py(hy), 5) && S.ghost <= 0) return;
    S.dir = d;
    for (var i = 1; i < S.snake.length; i++) {
      if (S.snake[i].cx === hx && S.snake[i].cy === hy) { crash(); return; }
    }
    S.snake.unshift({ cx: hx, cy: hy });
    if (hx === S.food.cx && hy === S.food.cy) eat();
    if (S.grow > 0) S.grow--; else S.snake.pop();
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.burst > 0) S.burst -= dt;
    if (S.ghost > 0) S.ghost -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var mx = M.dirX(), my = M.dirY();
    if (mx && !S.dir.x && S.dir.x !== -mx) S.next = { x: mx, y: 0 };
    if (my && !S.dir.y && S.dir.y !== -my) S.next = { x: 0, y: my };
    if (I.pressed('ACT')) { S.acts++; S.burst = 3; S.msg = '질주!'; S.msgT = 1; }

    S.tick -= dt * (S.burst > 0 ? 1.9 : 1) * C.pace;
    if (S.tick <= 0) {
      S.tick = (C.step ? 0.185 : 0.145) / C.pace;
      step();
    }
    if (S.done) return;
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '목표 달성! 뱀이 길어졌어요.'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '길이', v: S.snake.length + '칸' }, { k: '먹이', v: S.ev + '개' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#07140f', '#040a08');
    F.draw(ctx);
    /* 먹이 */
    var fx = px(S.food.cx), fy = py(S.food.cy);
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(S.t * 2);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b07d18'; ctx.fillRect(-1.5, -1.5, 3, 3);
    ctx.restore();
    /* 몸통 */
    for (var i = S.snake.length - 1; i >= 0; i--) {
      var c = S.snake[i], k = 1 - i / (S.snake.length + 2);
      ctx.fillStyle = i === 0 ? '#c9ffd9' : 'rgba(127,224,160,' + (0.35 + k * 0.6) + ')';
      E.rr(ctx, px(c.cx) - 10, py(c.cy) - 10, 20, 20, i === 0 ? 7 : 5); ctx.fill();
    }
    /* 머리 눈 */
    var h = S.snake[0];
    ctx.fillStyle = '#0a2015';
    ctx.beginPath(); ctx.arc(px(h.cx) - 4 + S.dir.x * 4, py(h.cy) - 3 + S.dir.y * 4, 2, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(px(h.cx) + 4 + S.dir.x * 4, py(h.cy) + 3 + S.dir.y * 4, 2, 0, 6.3); ctx.fill();
    if (S.ghost > 0) E.txt(ctx, '벽 통과 ' + S.ghost.toFixed(1) + 's', 12, 34, 9, '#7fe0ff', 'left', 700);
    FX.draw(ctx);
    M.chrome(ctx, '네온 뱀', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(px(S.snake[0].cx)), y: Math.round(py(S.snake[0].cy)), score: S.score,
      ev: S.ev, len: S.snake.length, lives: S.lives, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.snake[0].cx, S.snake[0].cy, S.snake.length, S.score, S.ev, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '길이', v: S.snake.length + '칸' },
      { k: '먹이', v: S.ev + '개' }, { k: '목숨', v: S.lives + '/3', hot: S.lives <= 1 }];
  }

  function revive() {
    S.done = false; S.lives = 3; OBJ.win = false; OBJ.lose = false;
    S.snake = [{ cx: 6, cy: 6 }, { cx: 6, cy: 7 }, { cx: 6, cy: 8 }];
    FX.say('부활! 다시 길어져요', 1.4);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var h = S.snake[0], dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
        var placed = null;
        for (var i = 0; i < dirs.length; i++) {
          var nx = h.cx + dirs[i].x, ny = h.cy + dirs[i].y;
          if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || F.isWall(px(nx), py(ny), 5)) continue;
          placed = { cx: nx, cy: ny };
          S.dir = dirs[i]; S.next = null;
          break;
        }
        if (!placed) return { ok: false, detail: '먹이 놓을 칸 없음' };
        S.food = placed; S.dir = { x: dirs[i].x, y: dirs[i].y }; S.next = null;
        step();
        return { ok: true, detail: '머리 앞에 먹이 배치' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
