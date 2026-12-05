/* 코어 37 · 수직 등반 — 발판을 밟고 점프해 정상까지 올라간다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 240, y: 300, vy: 0, cam: 0, plats: [], best: 0, score: 0, ev: 0, hp: 3,
      jump2: 0, freeze: 0, boost: 0, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    S.plats.push({ x: 170, y: 300, w: 150, on: true });
    for (var i = 0; i < 14; i++) {
      S.plats.push({ x: 60 + Math.random() * (E.W - 200), y: 300 - (i + 1) * 56, w: 90 + Math.random() * 50, on: false });
    }
    SK = M.skillbar(S, [
      { key: 'S1', name: '2단 점프', cd: 7, run: function () { S.jump2 = 8; } },
      { key: 'S2', name: '발판 고정', cd: 9, run: function () { S.freeze = 6; } },
      { key: 'S3', name: '바람 막기', cd: 8, run: function () { S.boost = 5; } },
      { key: 'S4', name: '정상 순간이동', cd: 14, run: function () { S.y -= 240; S.vy = 0; S.score += 60; OBJ.add(60); S.ev++; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function land(y) {
    for (var i = 0; i < S.plats.length; i++) {
      var p = S.plats[i];
      if (S.vy > 0 && S.x > p.x - 6 && S.x < p.x + p.w + 6 && S.y > p.y - 6 && S.y < p.y + 12) {
        S.y = p.y; S.vy = 0;
        if (!p.on) { p.on = true; S.ev++; S.score += 25; OBJ.add(25); A.play('coin'); }
        return true;
      }
    }
    return false;
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.jump2 > 0) S.jump2 -= dt;
    if (S.freeze > 0) S.freeze -= dt;
    if (S.boost > 0) S.boost -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    S.x = Math.max(20, Math.min(E.W - 20, S.x + M.dirX() * 170 * dt));
    var on = land(S.y);
    S.vy += 620 * dt;
    S.y += S.vy * dt;
    if (S.vy > 0 && land(S.y)) { /* 착지 */ }
    if (I.pressed('ACT')) {
      S.acts++;
      if (S.vy >= -10 || S.jump2 > 0) { S.vy = -300; A.play('click'); if (S.jump2 > 0) S.jump2 -= 1; }
    }
    var top = Math.min.apply(null, S.plats.map(function (p) { return p.y; }));
    if (S.y < S.cam + 120) S.cam = S.y - 120;
    var height = Math.max(0, Math.round((300 - (S.y - S.cam)) / 10));
    if (height > S.best) { S.score += (height - S.best) * 6; OBJ.add((height - S.best) * 6); S.best = height; }
    S.score += dt * 8; OBJ.add(dt * 8);
    if (S.y > E.H + 40) {
      S.hp--; A.play('hurt'); S.y = 300; S.vy = 0; S.x = 240; S.cam = 0;
      if (S.hp <= 0) { finish(false, '아래로 떨어졌어요.'); return; }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '정상을 찍었어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: Math.round(S.score), clear: clear, title: title,
      stats: [{ k: '높이', v: S.best + 'm' }, { k: '발판', v: S.ev + '개' }, { k: '체력', v: S.hp + '/3' }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0a1220', '#03060c');
    for (var i = 0; i < S.plats.length; i++) {
      var p = S.plats[i], y = p.y - S.cam + 40;
      if (y < 20 || y > E.H + 30) continue;
      E.rr(ctx, p.x, y, p.w, 10, 5);
      ctx.fillStyle = p.on ? '#7fe0a0' : '#4a6a9a'; ctx.fill();
      ctx.strokeStyle = 'rgba(180,220,255,0.4)'; ctx.lineWidth = 1; ctx.stroke();
    }
    ctx.save(); ctx.translate(S.x, S.y - S.cam + 40);
    ctx.fillStyle = S.hp <= 1 ? '#ff9f9f' : '#ffe066';
    E.rr(ctx, -9, -14, 18, 24, 6); ctx.fill();
    ctx.fillStyle = '#2a1a08'; ctx.fillRect(-4, -8, 2.5, 2.5); ctx.fillRect(2, -8, 2.5, 2.5);
    ctx.restore();
    E.txt(ctx, '높이 ' + S.best + 'm · 발판 ' + S.ev, 12, 34, 10, '#7fe0a0', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '수직 등반', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y - S.cam), score: Math.round(S.score), ev: S.ev,
      hp: S.hp, best: S.best, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y - S.cam), S.ev, S.best, Math.round(S.score), S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '높이', v: S.best + 'm' },
      { k: '발판', v: S.ev }, { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.jump2 = 4; S.vy = 0; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 다시 올라가요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.y -= 60; S.vy = -60;
        for (var i = 0; i < S.plats.length; i++) if (!S.plats[i].on) { S.plats[i].on = true; S.ev++; S.score += 25; OBJ.add(25); break; }
        return { ok: true, detail: '발판 하나 상승' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
