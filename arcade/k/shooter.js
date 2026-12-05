/* 코어 08 · 종스크롤 슈터 — 편대를 격추하며 탄을 피한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var F, S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    F = M.field('open', C.seed);
    OBJ = M.objective(MODS.base || 1000, 1);
    S = { x: E.W / 2, y: 290, hp: 3, bullets: [], ebullets: [], enemies: [], wave: 0,
      fire: 0, focus: 0, shield: 0, spread: 0, homing: 0, inv: 0, score: 0, ev: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0 };
    spawnWave();
    SK = M.skillbar(S, [
      { key: 'S1', name: '확산탄', cd: 8, run: function () { S.spread = 6; } },
      { key: 'S2', name: '보호막', cd: 12, run: function () { S.shield = 5; } },
      { key: 'S3', name: '유도탄', cd: 10, run: function () { S.homing = 6; } },
      { key: 'S4', name: '폭탄', cd: 14, run: function () { S.ebullets.length = 0; S.enemies.forEach(function (e) { e.hp -= 2; }); FX.burst(S.x, S.y, '#ffd166', 24); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function spawnWave() {
    S.wave++;
    for (var r = 0; r < 2; r++) {
      for (var c = 0; c < 5; c++) {
        S.enemies.push({ x: 70 + c * 86, y: 58 + r * 44, hp: 2 + Math.floor(S.wave / 2), ph: c * 0.6, fire: 2 + Math.random() * 2, dir: 1 });
      }
    }
  }

  function hitPlayer() {
    if (S.shield > 0 || S.inv > 0) return;
    S.hp--; S.inv = 1.4; A.play('hurt'); FX.burst(S.x, S.y, '#ff6f7f', 12);
    if (S.hp <= 0) finish(false, '적 탄에 맞았어요.');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.focus > 0) S.focus -= dt;
    if (S.inv > 0) S.inv -= dt;
    if (S.shield > 0) S.shield -= dt;
    if (S.spread > 0) S.spread -= dt;
    if (S.homing > 0) S.homing -= dt;
    if (S.msgT > 0) S.msgT -= dt;

    var dx = M.dirX(), dy = M.dirY();
    S.x = Math.max(20, Math.min(E.W - 20, S.x + dx * 190 * dt));
    S.y = Math.max(120, Math.min(E.H - 30, S.y + dy * 170 * dt));
    if (I.pressed('ACT')) { S.acts++; S.focus = 2.5; }

    S.fire -= dt;
    if (S.fire <= 0) {
      S.fire = (S.focus > 0 ? 0.08 : 0.16) / C.pace;
      S.bullets.push({ x: S.x, y: S.y - 14, vx: 0, vy: -330, r: 3 });
      if (S.spread > 0) {
        S.bullets.push({ x: S.x, y: S.y - 12, vx: -110, vy: -300, r: 3 });
        S.bullets.push({ x: S.x, y: S.y - 12, vx: 110, vy: -300, r: 3 });
      }
    }
    var i, j;
    for (i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i];
      if (S.homing > 0 && S.enemies.length) {
        var tgt = S.enemies[0], d = E.dist(b.x, b.y, tgt.x, tgt.y) || 1;
        b.vx += (tgt.x - b.x) / d * 320 * dt; b.vy += (tgt.y - b.y) / d * 200 * dt;
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y < 26 || b.x < 0 || b.x > E.W) { S.bullets.splice(i, 1); continue; }
      for (j = 0; j < S.enemies.length; j++) {
        var en = S.enemies[j];
        if (E.dist(b.x, b.y, en.x, en.y) < 14) {
          en.hp--; S.bullets.splice(i, 1);
          FX.burst(b.x, b.y, '#ffd166', 4);
          if (en.hp <= 0) {
            S.enemies.splice(j, 1); S.score += 30; OBJ.add(30); S.ev++;
            FX.burst(en.x, en.y, '#ff6f7f', 10); A.play('coin');
          }
          break;
        }
      }
    }
    for (i = S.enemies.length - 1; i >= 0; i--) {
      var e = S.enemies[i];
      e.ph += dt;
      e.x += Math.sin(e.ph * 1.4) * 22 * dt * C.pace;
      e.y += (8 + S.wave * 1.5) * dt * C.pace;
      e.fire -= dt;
      if (e.fire <= 0 && e.y < 240) {
        e.fire = 2.2 / C.pace;
        var ddx = S.x - e.x, ddy = S.y - e.y, dd = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
        S.ebullets.push({ x: e.x, y: e.y + 8, vx: ddx / dd * 110 * C.pace, vy: ddy / dd * 110 * C.pace });
      }
      if (e.y > E.H - 10) { S.enemies.splice(i, 1); hitPlayer(); }
    }
    for (i = S.ebullets.length - 1; i >= 0; i--) {
      var eb = S.ebullets[i];
      eb.x += eb.vx * dt; eb.y += eb.vy * dt;
      if (eb.y > E.H || eb.y < 0 || eb.x < 0 || eb.x > E.W) { S.ebullets.splice(i, 1); continue; }
      if (E.dist(eb.x, eb.y, S.x, S.y) < 12) { S.ebullets.splice(i, 1); hitPlayer(); }
    }
    if (S.enemies.length === 0) {
      S.score += 120; OBJ.add(120); FX.say('웨이브 ' + S.wave + ' 격추!', 1.4);
      if (S.wave < (MODS.waves || 5)) spawnWave(); else { finish(true, '모든 편대를 격추했어요!'); return; }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '하늘을 지켜냈어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '격추', v: S.ev + '기' }, { k: '웨이브', v: S.wave }, { k: '체력', v: S.hp + '/3' }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#080a18', '#03040a');
    /* 별 */
    ctx.fillStyle = 'rgba(160,190,255,0.5)';
    for (var k = 0; k < 26; k++) {
      var sy = ((k * 37 + S.t * 26) % E.H);
      ctx.fillRect((k * 61) % E.W, sy, 1.5, 1.5);
    }
    var i;
    for (i = 0; i < S.enemies.length; i++) {
      var en = S.enemies[i];
      ctx.save(); ctx.translate(en.x, en.y);
      ctx.fillStyle = '#ff6f7f';
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(-11, -8); ctx.lineTo(0, -3); ctx.lineTo(11, -8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2a0508'; ctx.fillRect(-3, -2, 6, 3);
      ctx.restore();
    }
    ctx.fillStyle = '#7fe0ff';
    for (i = 0; i < S.bullets.length; i++) { var b = S.bullets[i]; ctx.fillRect(b.x - 1.5, b.y - 6, 3, 9); }
    ctx.fillStyle = '#ff9f45';
    for (i = 0; i < S.ebullets.length; i++) { var eb = S.ebullets[i]; ctx.beginPath(); ctx.arc(eb.x, eb.y, 3.5, 0, 6.3); ctx.fill(); }
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = S.inv > 0 ? 'rgba(255,255,255,0.6)' : '#6aa8ff';
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(-10, 10); ctx.lineTo(0, 5); ctx.lineTo(10, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#dff0ff'; ctx.beginPath(); ctx.arc(0, -2, 2.5, 0, 6.3); ctx.fill();
    if (S.shield > 0) { ctx.strokeStyle = 'rgba(127,224,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 18, 0, 6.3); ctx.stroke(); }
    ctx.restore();
    FX.draw(ctx);
    M.chrome(ctx, '종스크롤 슈터', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, hp: S.hp,
      enemies: S.enemies.length, bullets: S.bullets.length, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.ev, S.enemies.length, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '격추', v: S.ev + '기' },
      { k: '웨이브', v: S.wave }, { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.inv = 3; S.shield = 2; S.ebullets.length = 0; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 편대를 다시 격추해요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.enemies.push({ x: S.x, y: S.y - 40, hp: 1, ph: 0, fire: 99, dir: 1 });
        S.fire = 0;
        return { ok: true, detail: '적 1기 전방 투입' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
