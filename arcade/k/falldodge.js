/* 코어 46 · 낙하 회피 — 쏟아지는 블록을 피하며 보석을 모은다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 240, y: 300, blocks: [], gems: [], score: 0, ev: 0, hp: 3, inv: 0, dash: 0,
      magnet: 0, t: 0, spawnT: 0.6, gemT: 0.9, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    SK = M.skillbar(S, [
      { key: 'S1', name: '블록 제거', cd: 8, run: function () { S.blocks.length = 0; } },
      { key: 'S2', name: '무적', cd: 10, run: function () { S.inv = 5; } },
      { key: 'S3', name: '보석 자석', cd: 8, run: function () { S.magnet = 6; } },
      { key: 'S4', name: '전체 정리', cd: 14, run: function () { S.blocks.length = 0; S.gems.forEach(function (g) { g.x = S.x; g.y = S.y - 10; }); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function hurt() {
    if (S.inv > 0) return;
    S.hp--; S.inv = 1.3; A.play('hurt'); FX.burst(S.x, S.y, '#ff6f7f', 12);
    if (S.hp <= 0) finish(false, '블록에 맞았어요.');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.inv > 0) S.inv -= dt;
    if (S.dash > 0) S.dash -= dt;
    if (S.magnet > 0) S.magnet -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var sp = 190 * C.pace * (S.dash > 0 ? 1.8 : 1);
    S.x = Math.max(24, Math.min(E.W - 24, S.x + M.dirX() * sp * dt));
    S.y = Math.max(60, Math.min(E.H - 26, S.y + M.dirY() * sp * dt));
    if (I.pressed('ACT')) { S.acts++; S.dash = 0.35; S.inv = Math.max(S.inv, 0.35); A.play('click'); }

    S.spawnT -= dt * C.pace;
    if (S.spawnT <= 0) {
      S.spawnT = (0.55 + Math.random() * 0.4) / C.pace;
      S.blocks.push({ x: 30 + Math.random() * (E.W - 60), y: 20, vy: (90 + Math.random() * 90) * C.pace, s: 14 + Math.random() * 16, rot: 0 });
    }
    S.gemT -= dt;
    if (S.gemT <= 0) { S.gemT = 1.4; S.gems.push({ x: 30 + Math.random() * (E.W - 60), y: 20, vy: 70 * C.pace }); }

    for (var i = S.blocks.length - 1; i >= 0; i--) {
      var b = S.blocks[i];
      b.y += b.vy * dt; b.rot += dt * 2;
      if (b.y > E.H + 30) { S.blocks.splice(i, 1); continue; }
      if (Math.abs(b.x - S.x) < b.s / 2 + 10 && Math.abs(b.y - S.y) < b.s / 2 + 12) {
        S.blocks.splice(i, 1); hurt();
      }
    }
    for (var k = S.gems.length - 1; k >= 0; k--) {
      var g = S.gems[k];
      g.y += g.vy * dt;
      if (S.magnet > 0) { g.x += (S.x - g.x) * 2 * dt; g.y += (S.y - g.y) * 2 * dt; }
      if (E.dist(g.x, g.y, S.x, S.y) < 20) {
        S.gems.splice(k, 1); S.ev++; S.score += 30; OBJ.add(30); A.play('coin');
      } else if (g.y > E.H + 20) S.gems.splice(k, 1);
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '보석을 모두 모았어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '보석', v: S.ev + '개' }, { k: '체력', v: S.hp + '/3' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#100a1a', '#05030a');
    for (var i = 0; i < S.blocks.length; i++) {
      var b = S.blocks[i];
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
      ctx.fillStyle = '#ff8fb1'; ctx.fillRect(-b.s / 2, -b.s / 2, b.s, b.s);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(-b.s / 2 + 3, -b.s / 2 + 3, b.s - 6, 3);
      ctx.restore();
    }
    for (i = 0; i < S.gems.length; i++) {
      var g = S.gems[i];
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(S.t * 3);
      ctx.fillStyle = '#7fe0ff'; ctx.fillRect(-5, -5, 10, 10); ctx.restore();
    }
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = S.inv > 0 ? 'rgba(255,255,255,0.6)' : '#ffe066';
    E.rr(ctx, -10, -12, 20, 24, 6); ctx.fill();
    ctx.fillStyle = '#2a1a08'; ctx.fillRect(-4, -4, 2.5, 3); ctx.fillRect(2, -4, 2.5, 3);
    if (S.dash > 0) { ctx.strokeStyle = 'rgba(255,224,102,0.6)'; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 6.3); ctx.stroke(); }
    ctx.restore();
    E.txt(ctx, '보석 ' + S.ev + ' · 체력 ' + S.hp, 12, 34, 10, '#ff8fb1', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '낙하 회피', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, hp: S.hp,
      blocks: S.blocks.length, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.ev, S.hp, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '보석', v: S.ev }, { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 },
      { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.inv = 3; S.blocks.length = 0; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 다시 피해요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.gems.push({ x: S.x, y: S.y, vy: 0 }); S.magnet = 0;
        return { ok: true, detail: '보석을 플레이어 위에 배치' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
