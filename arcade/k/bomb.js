/* 코어 05 · 폭탄 광산 — 폭탄으로 바위를 부수고 적을 처치한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var F, S = null, OBJ = null, SK = null, FX = M.fx();

  function cxOf(x) { return Math.floor((x - M.BX) / 24); }
  function cyOf(y) { return Math.floor((y - M.BY) / 24); }
  function pxOf(cx) { return M.BX + 12 + cx * 24; }
  function pyOf(cy) { return M.BY + 12 + cy * 24; }

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 240, y: 200, hp: 3, rocks: [], enemies: [], bombs: [], blasts: [], gems: [],
      score: 0, ev: 0, cap: MODS.bombs || 3, shield: 0, inv: 0, t: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    var i;
    for (i = 0; i < (MODS.rocks || 14); i++) {
      var c = F.freeCell();
      if (E.dist(c.x, c.y, S.x, S.y) < 60) continue;
      S.rocks.push({ cx: cxOf(c.x), cy: cyOf(c.y) });
    }
    for (i = 0; i < (MODS.enemies || 3); i++) {
      var g = F.freeCell();
      S.enemies.push({ x: g.x, y: g.y, hp: 1, cool: 0 });
    }
    SK = M.skillbar(S, [
      { key: 'S1', name: '연쇄 폭발', cd: 12, run: function () { S.bombs.forEach(function (b) { b.t = 0.01; }); } },
      { key: 'S2', name: '방패', cd: 11, run: function () { S.shield = 5; } },
      { key: 'S3', name: '폭탄 +1', cd: 9, run: function () { S.cap++; } },
      { key: 'S4', name: '지진', cd: 15, run: function () { quake(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function rockAt(cx, cy) {
    for (var i = 0; i < S.rocks.length; i++) if (S.rocks[i].cx === cx && S.rocks[i].cy === cy) return i;
    return -1;
  }

  function quake() {
    for (var i = 0; i < Math.min(6, S.rocks.length); i++) {
      var r = S.rocks.splice(Math.floor(Math.random() * S.rocks.length), 1)[0];
      S.ev++; S.score += 25; OBJ.add(25);
      FX.burst(pxOf(r.cx), pyOf(r.cy), '#ff9f45', 8);
    }
  }

  function placeBomb() {
    if (S.bombs.length >= S.cap) return;
    var cx = cxOf(S.x), cy = cyOf(S.y);
    for (var i = 0; i < S.bombs.length; i++) if (S.bombs[i].cx === cx && S.bombs[i].cy === cy) return;
    S.bombs.push({ cx: cx, cy: cy, t: 1.8 });
    A.play('click');
  }

  function explode(b) {
    var cells = [], r = 2, cx, cy;
    for (var d = -r; d <= r; d++) { cells.push([b.cx + d, b.cy]); cells.push([b.cx, b.cy + d]); }
    S.blasts.push({ x: pxOf(b.cx), y: pyOf(b.cy), t: 0.45, cells: cells });
    FX.burst(pxOf(b.cx), pyOf(b.cy), '#ff9f45', 16);
    FX.shake = 0.6;
    A.play('hurt');
    for (var i = 0; i < cells.length; i++) {
      cx = cells[i][0]; cy = cells[i][1];
      var ri = rockAt(cx, cy);
      if (ri >= 0) {
        S.rocks.splice(ri, 1); S.ev++; S.score += 30; OBJ.add(30);
        FX.burst(pxOf(cx), pyOf(cy), '#ffd166', 10);
        if (Math.random() < 0.35) S.gems.push({ x: pxOf(cx), y: pyOf(cy), t: 8 });
      }
      for (var k = S.enemies.length - 1; k >= 0; k--) {
        if (E.dist(S.enemies[k].x, S.enemies[k].y, pxOf(cx), pyOf(cy)) < 22) {
          S.enemies.splice(k, 1); S.ev++; S.score += 80; OBJ.add(80);
          FX.burst(pxOf(cx), pyOf(cy), '#ff6f7f', 12);
          var g = F.freeCell(); S.enemies.push({ x: g.x, y: g.y, hp: 1, cool: 1 });
        }
      }
      if (E.dist(S.x, S.y, pxOf(cx), pyOf(cy)) < 22 && S.shield <= 0 && S.inv <= 0) hurt();
    }
  }

  function hurt() {
    S.hp--; S.inv = 1.5; A.play('hurt'); FX.burst(S.x, S.y, '#ff6f7f', 12);
    if (S.hp <= 0) finish(false, '폭발에 휘말렸어요.');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.shield > 0) S.shield -= dt;
    if (S.inv > 0) S.inv -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var oldX = S.x, oldY = S.y;
    M.move(S, dt, { speed: 130, r: 9, walls: F.walls });
    /* 바위 충돌 */
    for (var i = 0; i < S.rocks.length; i++) {
      var r = S.rocks[i];
      if (Math.abs(S.x - pxOf(r.cx)) < 18 && Math.abs(S.y - pyOf(r.cy)) < 18) { S.x = oldX; S.y = oldY; break; }
    }
    if (I.pressed('ACT')) { S.acts++; placeBomb(); }

    for (i = S.bombs.length - 1; i >= 0; i--) {
      S.bombs[i].t -= dt;
      if (S.bombs[i].t <= 0) { explode(S.bombs[i]); S.bombs.splice(i, 1); }
    }
    for (i = S.blasts.length - 1; i >= 0; i--) { S.blasts[i].t -= dt; if (S.blasts[i].t <= 0) S.blasts.splice(i, 1); }
    for (i = S.gems.length - 1; i >= 0; i--) {
      S.gems[i].t -= dt;
      if (E.dist(S.x, S.y, S.gems[i].x, S.gems[i].y) < 16) {
        S.gems.splice(i, 1); S.score += 50; OBJ.add(50); S.ev++; A.play('coin');
      } else if (S.gems[i].t <= 0) S.gems.splice(i, 1);
    }
    for (i = 0; i < S.enemies.length; i++) {
      var en = S.enemies[i];
      if (en.cool > 0) { en.cool -= dt; continue; }
      var dx = S.x - en.x, dy = S.y - en.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var got = M.collide(en.x + dx / d * 42 * C.pace * dt, en.y + dy / d * 42 * C.pace * dt, 8, F.walls);
      en.x = got.x; en.y = got.y;
      if (d < 15 && S.inv <= 0) { hurt(); en.cool = 1.4; }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '광산을 모두 정리했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '파괴', v: S.ev + '개' }, { k: '체력', v: S.hp + '/3' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#1a0f08', '#080402');
    F.draw(ctx);
    var i;
    for (i = 0; i < S.rocks.length; i++) {
      var r = S.rocks[i], x = pxOf(r.cx) - 11, y = pyOf(r.cy) - 11;
      E.rr(ctx, x, y, 22, 22, 5); ctx.fillStyle = '#6b4a2a'; ctx.fill();
      ctx.strokeStyle = '#9c7245'; ctx.stroke();
      ctx.fillStyle = 'rgba(255,209,102,0.25)'; ctx.fillRect(x + 5, y + 5, 5, 5);
    }
    for (i = 0; i < S.gems.length; i++) {
      var g = S.gems[i];
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(S.t * 3);
      ctx.fillStyle = '#7fe0ff'; ctx.fillRect(-4, -4, 8, 8); ctx.restore();
    }
    for (i = 0; i < S.enemies.length; i++) {
      var en = S.enemies[i];
      ctx.fillStyle = '#ff6f7f'; ctx.beginPath(); ctx.arc(en.x, en.y, 8, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#2a0508'; ctx.fillRect(en.x - 3, en.y - 3, 2, 2); ctx.fillRect(en.x + 2, en.y - 3, 2, 2);
    }
    for (i = 0; i < S.bombs.length; i++) {
      var b = S.bombs[i], bx = pxOf(b.cx), by = pyOf(b.cy);
      ctx.fillStyle = S.bombs[i].t % 0.4 < 0.2 ? '#ff5a3c' : '#3a2418';
      ctx.beginPath(); ctx.arc(bx, by, 8, 0, 6.3); ctx.fill();
      ctx.strokeStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(bx, by - 8); ctx.lineTo(bx + 4, by - 13); ctx.stroke();
    }
    for (i = 0; i < S.blasts.length; i++) {
      var bl = S.blasts[i];
      ctx.globalAlpha = Math.max(0, bl.t / 0.45) * 0.55;
      ctx.fillStyle = '#ff9f45';
      for (var k = 0; k < bl.cells.length; k++) {
        var ccx = bl.cells[k][0], ccy = bl.cells[k][1];
        ctx.fillRect(pxOf(ccx) - 11, pyOf(ccy) - 11, 22, 22);
      }
      ctx.globalAlpha = 1;
    }
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = S.inv > 0 ? 'rgba(255,255,255,0.45)' : '#ffe066';
    E.rr(ctx, -8, -8, 16, 16, 4); ctx.fill();
    if (S.shield > 0) { ctx.strokeStyle = '#6aa8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 13, 0, 6.3); ctx.stroke(); }
    ctx.restore();
    FX.draw(ctx);
    M.chrome(ctx, '폭탄 광산', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, rocks: S.rocks.length,
      bombs: S.bombs.length, hp: S.hp, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.ev, S.rocks.length, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '파괴', v: S.ev }, { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 },
      { k: '폭탄', v: S.bombs.length + '/' + S.cap }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.inv = 3; S.shield = 2; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 폭탄을 다시 준비해요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        if (!S.rocks.length) return { ok: false, detail: '바위 없음' };
        var r = S.rocks[0];
        S.bombs.push({ cx: r.cx + 1, cy: r.cy, t: 0.01 });
        return { ok: true, detail: '바위 옆 폭탄 설치' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
