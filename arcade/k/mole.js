/* 코어 20 · 두더지 잡기 — 구멍에서 나오는 두더지를 때리고 폭탄은 피한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var HOLES = [], OX = 118, OY = 92, GX = 108, GY = 76;

  function reset() {
    OBJ = M.objective(MODS.base || 800, 1);
    HOLES = [];
    for (var i = 0; i < 9; i++) HOLES.push({ x: OX + (i % 3) * GX, y: OY + Math.floor(i / 3) * GY, up: 0, bomb: false, t: 0 });
    S = { sel: 4, score: 0, ev: 0, hits: 0, bombs: 0, lives: 3, spawnT: 0.5, wide: 0, slow: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0 };
    SK = M.skillbar(S, [
      { key: 'S1', name: '넓은 망치', cd: 8, run: function () { S.wide = 5; } },
      { key: 'S2', name: '시간 늦추기', cd: 10, run: function () { S.slow = 5; } },
      { key: 'S3', name: '연속 타격', cd: 9, run: function () { S.rapid = 5; } },
      { key: 'S4', name: '전체 내려치기', cd: 14, run: function () { smashAll(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function smash() {
    var idx = [S.sel];
    if (S.wide > 0) { idx = []; for (var i = 0; i < 9; i++) if (Math.abs((i % 3) - (S.sel % 3)) <= 1 && Math.abs(Math.floor(i / 3) - Math.floor(S.sel / 3)) <= 1) idx.push(i); }
    var hitAny = false;
    for (var k = 0; k < idx.length; k++) {
      var h = HOLES[idx[k]];
      if (h.up > 0) {
        hitAny = true;
        if (h.bomb) {
          S.bombs++; S.lives--; A.play('hurt'); FX.burst(h.x, h.y, '#ff6f7f', 12);
          if (S.lives <= 0) { finish(false, '폭탄을 때렸어요.'); return; }
        } else {
          S.hits++; S.ev++; S.score += 20; OBJ.add(20);
          FX.burst(h.x, h.y, '#ffd166', 8); FX.text(h.x, h.y - 20, '+20', '#ffe9b8'); A.play('coin');
        }
        h.up = 0; h.bomb = false;
      }
    }
    if (!hitAny) FX.burst(HOLES[S.sel].x, HOLES[S.sel].y + 8, 'rgba(200,210,240,0.4)', 3);
  }

  function smashAll() {
    for (var i = 0; i < 9; i++) {
      var h = HOLES[i];
      if (h.up > 0 && !h.bomb) { S.hits++; S.ev++; S.score += 18; OBJ.add(18); h.up = 0; }
      else if (h.up > 0 && h.bomb) { h.up = 0; h.bomb = false; }
    }
    FX.say('전체 내려치기!', 1.0);
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.wide > 0) S.wide -= dt;
    if (S.slow > 0) S.slow -= dt;
    if (S.rapid > 0) S.rapid -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var dx = M.stepX(), dy = M.stepY();
    if (dx) S.sel = (S.sel + (dx > 0 ? 1 : -1) + 9) % 9;
    if (dy) S.sel = (S.sel + (dy > 0 ? 3 : -3) + 9) % 9;
    if (I.pressed('ACT')) { S.acts++; smash(); if (S.done) return; }

    S.spawnT -= dt * C.pace * (S.slow > 0 ? 0.55 : 1) * (S.rapid > 0 ? 1.8 : 1);
    if (S.spawnT <= 0) {
      S.spawnT = 0.62 / C.pace;
      var free = [];
      for (var i = 0; i < 9; i++) if (HOLES[i].up <= 0) free.push(i);
      if (free.length) {
        var h = HOLES[free[Math.floor(Math.random() * free.length)]];
        h.up = 1.5 + Math.random() * 0.9;
        h.bomb = Math.random() < 0.18;
      }
    }
    for (var k = 0; k < 9; k++) {
      var hh = HOLES[k];
      if (hh.up > 0) { hh.up -= dt; if (hh.up <= 0) { hh.up = 0; hh.bomb = false; } }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '두더지를 다 잡았어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '잡음', v: S.hits }, { k: '폭탄', v: S.bombs }, { k: '목숨', v: S.lives + '/3' }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#101408', '#060802');
    ctx.fillStyle = 'rgba(90,110,50,0.25)'; ctx.fillRect(24, 56, E.W - 48, 292);
    var i;
    for (i = 0; i < 9; i++) {
      var h = HOLES[i];
      ctx.fillStyle = 'rgba(20,14,6,0.9)';
      ctx.beginPath(); ctx.ellipse(h.x, h.y + 12, 30, 16, 0, 0, 6.3); ctx.fill();
      ctx.strokeStyle = i === S.sel ? '#ffe066' : 'rgba(180,150,80,0.35)';
      ctx.lineWidth = i === S.sel ? 2.5 : 1;
      ctx.beginPath(); ctx.ellipse(h.x, h.y + 12, 30, 16, 0, 0, 6.3); ctx.stroke();
      if (h.up > 0) {
        var pop = Math.min(1, (1.6 - h.up) * 3);
        if (h.bomb) {
          ctx.fillStyle = '#2a2a34';
          ctx.beginPath(); ctx.arc(h.x, h.y - 4 * pop, 15, 0, 6.3); ctx.fill();
          ctx.strokeStyle = '#ff9f45'; ctx.beginPath(); ctx.moveTo(h.x, h.y - 18); ctx.lineTo(h.x + 6, h.y - 26); ctx.stroke();
          E.txt(ctx, '폭탄', h.x, h.y - 2, 8, '#ff9f45', 'center', 900);
        } else {
          ctx.fillStyle = '#a97b4a';
          ctx.beginPath(); ctx.arc(h.x, h.y - 6 * pop, 16, 0, 6.3); ctx.fill();
          ctx.fillStyle = '#2a1608';
          ctx.beginPath(); ctx.arc(h.x - 5, h.y - 10, 2.4, 0, 6.3); ctx.fill();
          ctx.beginPath(); ctx.arc(h.x + 5, h.y - 10, 2.4, 0, 6.3); ctx.fill();
          ctx.fillStyle = '#e8c08a'; ctx.beginPath(); ctx.arc(h.x, h.y - 2, 6, 0, 3.14); ctx.fill();
        }
      }
    }
    /* 망치 */
    var sh = HOLES[S.sel];
    ctx.save(); ctx.translate(sh.x + 18, sh.y - 26);
    ctx.rotate(-0.5 + Math.sin(S.t * 6) * 0.08);
    ctx.fillStyle = '#c9c4b4'; ctx.fillRect(-4, 0, 8, 26);
    E.rr(ctx, -14, -10, 28, 14, 4); ctx.fillStyle = '#ff9f45'; ctx.fill();
    ctx.restore();
    E.txt(ctx, '잡음 ' + S.hits + ' · 폭탄 ' + S.bombs, 12, 34, 10, '#ffd166', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '두더지 잡기', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: HOLES[S.sel].x, y: HOLES[S.sel].y, score: S.score, ev: S.ev, hits: S.hits,
      bombs: S.bombs, lives: S.lives, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.sel, S.hits, S.bombs, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '잡음', v: S.hits }, { k: '폭탄', v: S.bombs },
      { k: '목숨', v: S.lives + '/3', hot: S.lives <= 1 }];
  }

  function revive() {
    S.done = false; S.lives = 3; S.wide = 3; OBJ.win = false; OBJ.lose = false;
    FX.burst(E.W / 2, E.H / 2, '#ffe066', 16);
    FX.say('부활! 망치를 다시 들어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        HOLES[S.sel].up = 1.2; HOLES[S.sel].bomb = false;
        smash();
        return { ok: true, detail: '두더지 한 마리 타격' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
