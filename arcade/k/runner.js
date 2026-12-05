/* 코어 07 · 측면 질주 — 자동으로 달리며 점프와 슬라이드로 장애물을 넘는다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var F, S = null, OBJ = null, SK = null, FX = M.fx();
  var GY = 268;

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 120, y: GY, vy: 0, onGround: true, slide: 0, speed: 200 * C.pace * (MODS.speed || 1),
      obs: [], coins: [], dist: 0, hp: 3, inv: 0, jump2: 0, boost: 0, magnetT: 0,
      score: 0, ev: 0, acts: 0, skills: 0, lastSkill: '', done: false, t: 0, spawnT: 0.8, msg: '', msgT: 0 };
    S.obs.push({ x: 380, w: 30, h: 34, kind: 'box' });
    SK = M.skillbar(S, [
      { key: 'S1', name: '2단 점프', cd: 8, run: function () { S.jump2 = 6; } },
      { key: 'S2', name: '무적', cd: 12, run: function () { S.inv = 5; } },
      { key: 'S3', name: '코인 자석', cd: 9, run: function () { S.magnetT = 6; } },
      { key: 'S4', name: '로켓', cd: 15, run: function () { S.boost = 4; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function jump() {
    if (S.onGround || S.jump2 > 0) {
      S.vy = -250 - (S.jump2 > 0 && !S.onGround ? 20 : 0);
      S.onGround = false;
      if (S.jump2 > 0 && S.vy < -200) S.jump2 -= 1.5;
      A.play('click');
    }
  }

  function hurt() {
    if (S.inv > 0) return;
    S.hp--; S.inv = 1.6; A.play('hurt'); FX.burst(S.x, S.y, '#ff6f7f', 10);
    if (S.hp <= 0) finish(false, '장애물에 부딪혔어요.');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.inv > 0) S.inv -= dt;
    if (S.slide > 0) S.slide -= dt;
    if (S.jump2 > 0) S.jump2 -= dt;
    if (S.boost > 0) S.boost -= dt;
    if (S.magnetT > 0) S.magnetT -= dt;
    if (S.msgT > 0) S.msgT -= dt;

    var sp = S.speed * (S.boost > 0 ? 1.7 : 1);
    S.dist += sp * dt;
    OBJ.add(sp * dt * 0.05);
    if (I.pressed('ACT') || I.pressed('UP')) { S.acts++; jump(); }
    if (I.pressed('DOWN') && S.onGround) { S.slide = 0.7; }

    /* 물리 */
    S.vy += 700 * dt;
    S.y += S.vy * dt;
    if (S.y >= GY) { S.y = GY; S.vy = 0; S.onGround = true; }

    /* 장애물 */
    var i;
    S.spawnT -= dt;
    if (S.spawnT <= 0) {
      S.spawnT = (0.85 + Math.random() * 0.5) / C.pace;
      var kind = Math.random() < 0.3 ? 'gap' : 'box';
      S.obs.push({ x: E.W + 24, w: kind === 'gap' ? 46 : 24 + Math.random() * 22, h: kind === 'gap' ? 0 : 26 + Math.random() * 26, kind: kind });
      if (Math.random() < 0.6) S.coins.push({ x: E.W + 40 + Math.random() * 60, y: GY - 40 - Math.random() * 60, t: 1 });
    }
    for (i = S.obs.length - 1; i >= 0; i--) {
      var o = S.obs[i];
      o.x -= sp * dt;
      if (o.x + o.w < 0) { S.obs.splice(i, 1); continue; }
      var ph = S.slide > 0 ? 14 : 30;
      if (o.kind !== 'gap' && S.x + 10 > o.x && S.x - 10 < o.x + o.w && S.y - ph / 2 < GY - o.h + 4 && S.y + ph / 2 > GY - o.h - 20) hurt();
      if (o.kind === 'gap' && S.onGround && S.x > o.x + 4 && S.x < o.x + o.w - 4) hurt();
    }
    for (i = S.coins.length - 1; i >= 0; i--) {
      var c = S.coins[i];
      c.x -= sp * dt;
      if (S.magnetT > 0 && E.dist(S.x, S.y - 10, c.x, c.y) < 90) { c.x += (S.x - c.x) * 3 * dt; c.y += (S.y - 10 - c.y) * 3 * dt; }
      if (E.dist(S.x, S.y - 10, c.x, c.y) < 16) {
        S.coins.splice(i, 1); S.score += 10; OBJ.add(10); S.ev++; A.play('coin'); FX.burst(c.x, c.y, '#ffd166', 5);
      } else if (c.x < -20) S.coins.splice(i, 1);
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '코스를 완주했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: Math.round(S.score), clear: clear, title: title,
      stats: [{ k: '거리', v: Math.round(S.dist / 10) + 'm' }, { k: '코인', v: S.ev }, { k: '체력', v: S.hp + '/3' }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0a1420', '#040a10');
    /* 배경 산 */
    ctx.fillStyle = 'rgba(72,227,195,0.08)';
    for (var k = 0; k < 6; k++) {
      var bx = ((k * 120 - (S.dist * 0.2) % 120) + 720) % 720 - 120;
      ctx.beginPath(); ctx.moveTo(bx, GY); ctx.lineTo(bx + 70, GY - 110 - (k % 3) * 26); ctx.lineTo(bx + 140, GY); ctx.fill();
    }
    ctx.fillStyle = 'rgba(120,150,230,0.12)'; ctx.fillRect(0, GY, E.W, E.H - GY);
    ctx.strokeStyle = '#48e3c3'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, GY); ctx.lineTo(E.W, GY); ctx.stroke();

    for (var i = 0; i < S.obs.length; i++) {
      var o = S.obs[i];
      if (o.kind === 'gap') {
        ctx.fillStyle = '#04060a'; ctx.fillRect(o.x, GY, o.w, 60);
        ctx.fillStyle = '#ff6f7f'; ctx.fillRect(o.x, GY, 3, 8); ctx.fillRect(o.x + o.w - 3, GY, 3, 8);
      } else {
        E.rr(ctx, o.x, GY - o.h, o.w, o.h, 4); ctx.fillStyle = '#ff9f45'; ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(o.x + 4, GY - o.h + 6, o.w - 8, 4);
      }
    }
    for (i = 0; i < S.coins.length; i++) {
      var c = S.coins[i];
      M.glowDot(ctx, c.x, c.y, 5, '#ffd166', 0.35);
    }
    /* 플레이어 */
    var ph = S.slide > 0 ? 16 : 30;
    ctx.save(); ctx.translate(S.x, S.y - ph / 2);
    ctx.fillStyle = S.inv > 0 ? 'rgba(255,255,255,0.6)' : '#48e3c3';
    E.rr(ctx, -9, -ph / 2, 18, ph, 6); ctx.fill();
    ctx.fillStyle = '#062018'; ctx.fillRect(2, -ph / 2 + 4, 4, 4);
    if (S.boost > 0) { ctx.fillStyle = '#ffd166'; ctx.fillRect(-16, -4, 8, 8); }
    ctx.restore();
    FX.draw(ctx);
    M.chrome(ctx, '측면 질주', OBJ, SK);
    E.txt(ctx, Math.round(S.dist / 10) + 'm', 300, 34, 10, '#9ff5e6', 'left', 800);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: Math.round(S.score), ev: S.ev,
      dist: Math.round(S.dist), hp: S.hp, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), Math.round(S.dist), S.ev, Math.round(S.score), S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '거리', v: Math.round(S.dist / 10) + 'm' },
      { k: '코인', v: S.ev }, { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.inv = 4; OBJ.win = false; OBJ.lose = false; S.obs.length = 0;
    FX.say('부활! 계속 달려요', 1.4);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () { S.coins.push({ x: S.x + 20, y: S.y - 12, t: 1 }); return { ok: true, detail: '코인 투입' }; },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
