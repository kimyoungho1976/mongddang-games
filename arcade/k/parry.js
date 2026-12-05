/* 코어 25 · 탄막 반사 — 날아오는 탄을 정확한 타이밍에 쳐서 되돌린다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 240, y: 286, hp: MODS.hp || 3, parry: 0, window: MODS.window || 0.22, bullets: [],
      enemies: [], score: 0, ev: 0, parried: 0, shield: 0, slow: 0, wide: 0, spawnT: 1.2,
      acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0, inv: 0 };
    for (var i = 0; i < 4; i++) S.enemies.push({ x: 80 + i * 100, y: 70 + (i % 2) * 30, hp: 1, fire: 1 + i * 0.4 });
    SK = M.skillbar(S, [
      { key: 'S1', name: '반사 강화', cd: 8, run: function () { S.wide = 6; } },
      { key: 'S2', name: '시간 늦추기', cd: 10, run: function () { S.slow = 5; } },
      { key: 'S3', name: '보호막', cd: 11, run: function () { S.shield = 5; } },
      { key: 'S4', name: '전탄 반사', cd: 14, run: function () { for (var i = 0; i < S.bullets.length; i++) reflect(S.bullets[i]); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function reflect(b) {
    b.vx = -b.vx; b.vy = -Math.abs(b.vy) * 1.5; b.ref = true;
    S.parried++; S.ev++; S.score += 40; OBJ.add(40);
    FX.burst(b.x, b.y, '#ffe066', 10); A.play('win');
  }

  function hit() {
    if (S.shield > 0 || S.inv > 0) return;
    S.hp--; S.inv = 1.2; A.play('hurt'); FX.burst(S.x, S.y, '#ff6f7f', 12);
    if (S.hp <= 0) finish(false, '탄을 막지 못했어요.');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.parry > 0) S.parry -= dt;
    if (S.shield > 0) S.shield -= dt;
    if (S.slow > 0) S.slow -= dt;
    if (S.wide > 0) S.wide -= dt;
    if (S.inv > 0) S.inv -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    S.x = Math.max(50, Math.min(E.W - 50, S.x + M.dirX() * 180 * dt));
    S.y = Math.max(200, Math.min(E.H - 40, S.y + M.dirY() * 120 * dt));
    if (I.pressed('ACT')) { S.acts++; S.parry = S.window * (S.wide > 0 ? 2 : 1); }

    var slow = S.slow > 0 ? 0.45 : 1, i;
    for (i = 0; i < S.enemies.length; i++) {
      var en = S.enemies[i];
      en.fire -= dt * slow;
      if (en.fire <= 0) {
        en.fire = (1.6 + Math.random()) / C.pace;
        var dx = S.x - en.x, dy = S.y - en.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        S.bullets.push({ x: en.x, y: en.y + 10, vx: dx / d * 130 * C.pace, vy: dy / d * 130 * C.pace, ref: false });
      }
    }
    for (i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i];
      b.x += b.vx * dt * slow; b.y += b.vy * dt * slow;
      if (b.x < 8 || b.x > E.W - 8 || b.y < 28 || b.y > E.H - 8) { S.bullets.splice(i, 1); continue; }
      if (!b.ref) {
        if (S.parry > 0 && E.dist(b.x, b.y, S.x, S.y) < 30) { reflect(b); continue; }
        if (E.dist(b.x, b.y, S.x, S.y) < 13) { S.bullets.splice(i, 1); hit(); }
      } else {
        for (var k = 0; k < S.enemies.length; k++) {
          if (E.dist(b.x, b.y, S.enemies[k].x, S.enemies[k].y) < 18) {
            S.bullets.splice(i, 1); S.score += 60; OBJ.add(60); S.ev++;
            FX.burst(S.enemies[k].x, S.enemies[k].y, '#ff9f45', 12);
            S.enemies[k].y -= 8;
            if (S.enemies[k].hp-- <= 0) {
              S.enemies.splice(k, 1);
              S.enemies.push({ x: 70 + Math.random() * 340, y: 60 + Math.random() * 40, hp: 1, fire: 1.5 });
            }
            break;
          }
        }
      }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '탄막을 모두 되돌렸어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '반사', v: S.parried + '발' }, { k: '체력', v: S.hp + '/3' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0a0e1c', '#04050a');
    var i;
    for (i = 0; i < S.enemies.length; i++) {
      var en = S.enemies[i];
      ctx.fillStyle = '#ff6f7f';
      ctx.beginPath(); ctx.moveTo(en.x, en.y + 12); ctx.lineTo(en.x - 12, en.y - 8); ctx.lineTo(en.x, en.y - 3); ctx.lineTo(en.x + 12, en.y - 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a0508'; ctx.fillRect(en.x - 4, en.y - 4, 8, 3);
    }
    for (i = 0; i < S.bullets.length; i++) {
      var b = S.bullets[i];
      ctx.fillStyle = b.ref ? '#ffe066' : '#ff9f45';
      ctx.beginPath(); ctx.arc(b.x, b.y, 5, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(b.x - 1, b.y - 1, 1.6, 0, 6.3); ctx.fill();
    }
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = S.inv > 0 ? 'rgba(255,255,255,0.55)' : '#6aa8ff';
    E.rr(ctx, -11, -11, 22, 22, 6); ctx.fill();
    ctx.fillStyle = '#dff0ff'; ctx.fillRect(-6, -4, 3, 3); ctx.fillRect(3, -4, 3, 3);
    if (S.parry > 0) {
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 28, 0, 6.3); ctx.stroke();
    }
    if (S.shield > 0) { ctx.strokeStyle = 'rgba(127,224,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 6.3); ctx.stroke(); }
    ctx.restore();
    E.txt(ctx, '패링 ' + (S.parry > 0 ? 'ON' : '준비') + ' · 반사 ' + S.parried, 12, 34, 10, '#ffe066', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '탄막 반사', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, parried: S.parried,
      hp: S.hp, bullets: S.bullets.length, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.parried, S.bullets.length, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '반사', v: S.parried }, { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 },
      { k: '탄', v: S.bullets.length }];
  }

  function revive() {
    S.done = false; S.hp = MODS.hp || 3; S.shield = 3; S.bullets.length = 0; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 다시 받아쳐요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.bullets.push({ x: S.x + 8, y: S.y - 8, vx: -40, vy: 60, ref: false });
        S.parry = 0.5;
        reflect(S.bullets[S.bullets.length - 1]);
        return { ok: true, detail: '탄 1발 반사' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
