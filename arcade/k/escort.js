/* 코어 39 · 호위 — 움직이는 화물을 적으로부터 지키며 목적지까지 호위한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var GOALX = 424;

  function reset() {
    OBJ = M.objective(MODS.base || 950, 1);
    S = { x: 240, y: 250, convoy: { x: 60, y: 190, hp: 10, maxHp: 10 }, enemies: [], bullets: [],
      shield: 0, score: 0, ev: 0, arrived: 0, blocked: 0, taunt: 0, repair: 0, t: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    for (var i = 0; i < (MODS.enemies || 4); i++) {
      S.enemies.push({ x: 120 + i * 90, y: 70 + (i % 2) * 34, fire: 1 + i * 0.5 });
    }
    SK = M.skillbar(S, [
      { key: 'S1', name: '화물 회복', cd: 10, run: function () { S.convoy.hp = Math.min(S.convoy.maxHp, S.convoy.hp + 3); } },
      { key: 'S2', name: '적 유인', cd: 8, run: function () { S.taunt = 5; } },
      { key: 'S3', name: '방패 확장', cd: 7, run: function () { S.shield = Math.max(S.shield, 4); } },
      { key: 'S4', name: '전체 격파', cd: 15, run: function () { S.bullets.length = 0; S.enemies.forEach(function (e) { e.fire = 9; }); S.score += 50; OBJ.add(50); S.ev++; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.shield > 0) S.shield -= dt;
    if (S.taunt > 0) S.taunt -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    S.x = Math.max(30, Math.min(E.W - 30, S.x + M.dirX() * 180 * dt));
    S.y = Math.max(70, Math.min(E.H - 40, S.y + M.dirY() * 130 * dt));
    if (I.pressed('ACT')) { S.acts++; S.shield = 0.65; FX.burst(S.x, S.y, '#6aa8ff', 8); }

    var cv = S.convoy;
    cv.x += 15 * C.pace * dt;
    if (cv.x >= GOALX) {
      S.arrived++; S.ev++; S.score += 200; OBJ.add(200);
      FX.say('화물 도착! 다음 호송', 1.6); A.play('win');
      cv.x = 50; cv.hp = cv.maxHp;
    }
    var i;
    for (i = 0; i < S.enemies.length; i++) {
      var en = S.enemies[i];
      en.fire -= dt * C.pace;
      if (en.fire <= 0) {
        en.fire = 1.8 / C.pace;
        var tx = (S.taunt > 0 ? S.x : cv.x), ty = (S.taunt > 0 ? S.y : cv.y);
        var dx = tx - en.x, dy = ty - en.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        S.bullets.push({ x: en.x, y: en.y + 8, vx: dx / d * 120 * C.pace, vy: dy / d * 120 * C.pace, t: 0 });
      }
    }
    for (i = S.bullets.length - 1; i >= 0; i--) {
      var b = S.bullets[i];
      b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt;
      if (b.x < 4 || b.x > E.W - 4 || b.y < 26 || b.y > E.H - 4) { S.bullets.splice(i, 1); continue; }
      /* 플레이어 방패로 막기 */
      if (S.shield > 0 && E.dist(b.x, b.y, S.x, S.y) < 44) {
        S.bullets.splice(i, 1); S.blocked++; S.ev++; S.score += 10; OBJ.add(10);
        FX.burst(b.x, b.y, '#6aa8ff', 6); continue;
      }
      if (E.dist(b.x, b.y, cv.x, cv.y) < 26) {
        S.bullets.splice(i, 1); cv.hp--;; A.play('hurt'); FX.burst(cv.x, cv.y, '#ff6f7f', 10);
        if (cv.hp <= 0) { finish(false, '화물이 파괴됐어요.'); return; }
      }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '호송 임무를 완수했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '호송', v: S.arrived + '회' }, { k: '방어', v: S.blocked + '발' }, { k: '화물', v: Math.max(0, S.convoy.hp) + '/10' }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0e1018', '#05060a');
    /* 목적지 */
    ctx.strokeStyle = 'rgba(127,224,160,0.5)'; ctx.setLineDash([6, 6]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(GOALX, 60); ctx.lineTo(GOALX, E.H - 20); ctx.stroke(); ctx.setLineDash([]);
    E.txt(ctx, '도착', GOALX, 54, 9, '#9ff5b6', 'center', 800);
    /* 화물 */
    var cv = S.convoy;
    E.rr(ctx, cv.x - 22, cv.y - 18, 44, 36, 6);
    ctx.fillStyle = cv.hp > 4 ? '#6aa8ff' : '#ff8f7a'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
    E.txt(ctx, '📦', cv.x, cv.y + 5, 16, '#08101f', 'center', 700);
    E.bar(ctx, cv.x - 24, cv.y - 26, 48, 4, Math.max(0, cv.hp) / cv.maxHp, '#7fe0a0');
    /* 적 */
    for (var i = 0; i < S.enemies.length; i++) {
      var en = S.enemies[i];
      ctx.fillStyle = '#ff6f7f';
      ctx.beginPath(); ctx.moveTo(en.x, en.y + 11); ctx.lineTo(en.x - 10, en.y - 7); ctx.lineTo(en.x + 10, en.y - 7); ctx.closePath(); ctx.fill();
    }
    /* 탄 */
    ctx.fillStyle = '#ff9f45';
    for (i = 0; i < S.bullets.length; i++) { ctx.beginPath(); ctx.arc(S.bullets[i].x, S.bullets[i].y, 4, 0, 6.3); ctx.fill(); }
    /* 플레이어 */
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = '#dff0ff'; E.rr(ctx, -10, -12, 20, 24, 6); ctx.fill();
    ctx.fillStyle = '#6aa8ff'; ctx.fillRect(-4, -4, 8, 8);
    if (S.shield > 0) { ctx.strokeStyle = 'rgba(106,168,255,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 40, 0, 6.3); ctx.stroke(); }
    ctx.restore();
    E.txt(ctx, '호송 ' + S.arrived + ' · 방어 ' + S.blocked, 12, 34, 10, '#6aa8ff', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '호위', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, arrived: S.arrived,
      blocked: S.blocked, convoyHp: S.convoy.hp, convoyX: Math.round(S.convoy.x),
      acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.arrived, S.blocked, Math.round(S.convoy.x), S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '호송', v: S.arrived }, { k: '방어', v: S.blocked },
      { k: '화물', v: Math.max(0, S.convoy.hp) + '/10', hot: S.convoy.hp <= 3 }];
  }

  function revive() {
    S.done = false; S.convoy.hp = S.convoy.maxHp; S.shield = 3; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 화물을 다시 지켜요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.bullets.push({ x: S.x + 12, y: S.y, vx: -90, vy: 0, t: 0 });
        S.shield = 1;
        return { ok: true, detail: '탄을 방패로 막기' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
