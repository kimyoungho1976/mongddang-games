/* 코어 09 · 골키퍼 선방 — 날아오는 공을 몸으로 막아 골을 지킨다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var GX = 150, GW = 180, GY = 322;

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 240, y: GY - 12, r: 14, home: 240, ball: null, score: 0, ev: 0, saves: 0,
      goals: 0, lives: MODS.goal || 5, glove: 0, slow: 0, body: 0, dive: 0, predict: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, t: 0, shotT: 0.8, msg: '', msgT: 0 };
    SK = M.skillbar(S, [
      { key: 'S1', name: '장갑 강화', cd: 8, run: function () { S.glove = 6; } },
      { key: 'S2', name: '예측 표시', cd: 10, run: function () { S.predict = 6; } },
      { key: 'S3', name: '몸집 확대', cd: 12, run: function () { S.body = 5; } },
      { key: 'S4', name: '시간 감속', cd: 14, run: function () { S.slow = 4; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
    shoot();
  }

  function shoot() {
    var tx = GX + 20 + Math.random() * (GW - 40);
    var sx = 40 + Math.random() * (E.W - 80), sy = 40;
    var d = Math.sqrt((tx - sx) * (tx - sx) + (GY - sy) * (GY - sy)) || 1;
    var sp = (150 + Math.random() * 70) * C.pace * (MODS.speed || 1);
    S.ball = { x: sx, y: sy, vx: (tx - sx) / d * sp, vy: (GY - sy) / d * sp, tx: tx, spin: 0 };
  }

  function radius() { return S.r + (S.glove > 0 ? 6 : 0) + (S.body > 0 ? 8 : 0); }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.glove > 0) S.glove -= dt;
    if (S.body > 0) S.body -= dt;
    if (S.slow > 0) S.slow -= dt;
    if (S.predict > 0) S.predict -= dt;
    if (S.dive > 0) S.dive -= dt;
    if (S.msgT > 0) S.msgT -= dt;

    var dx = M.dirX(), dy = M.dirY();
    var sp = (S.dive > 0 ? 260 : 170) * C.pace;
    S.x = Math.max(GX - 14, Math.min(GX + GW + 14, S.x + dx * sp * dt));
    S.y = Math.max(GY - 46, Math.min(GY + 6, S.y + dy * sp * 0.6 * dt));
    if (I.pressed('ACT')) { S.acts++; S.dive = 0.55; A.play('click'); }

    var b = S.ball;
    if (b) {
      var slow = S.slow > 0 ? 0.45 : 1;
      b.x += b.vx * dt * slow; b.y += b.vy * dt * slow; b.spin += dt * 8;
      if (E.dist(b.x, b.y, S.x, S.y - 4) < radius() + 6) {
        S.saves++; S.ev++; S.score += 60; OBJ.add(60);
        FX.burst(b.x, b.y, '#7fe0a0', 12); FX.text(b.x, b.y - 14, '선방!', '#9ff5e6');
        A.play('win'); S.ball = null; S.shotT = 0.9 / C.pace;
      } else if (b.y > GY + 6) {
        S.goals++; S.lives--; A.play('hurt'); FX.burst(b.x, GY, '#ff6f7f', 14);
        FX.text(b.x, GY - 20, '실점', '#ff8f9f');
        S.ball = null; S.shotT = 1.1 / C.pace;
        if (S.lives <= 0) { finish(false, '골대가 뚫렸어요.'); return; }
      }
    }
    if (!S.ball) { S.shotT -= dt; if (S.shotT <= 0) shoot(); }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '골문을 지켜냈어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '선방', v: S.saves + '개' }, { k: '실점', v: S.goals + '개' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#07160f', '#030a06');
    /* 잔디 줄무늬 */
    for (var i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(127,224,160,0.05)' : 'rgba(127,224,160,0.02)';
      ctx.fillRect(0, 60 + i * 46, E.W, 46);
    }
    /* 골대 */
    ctx.strokeStyle = '#e8f6ff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(GX, GY + 10); ctx.lineTo(GX, GY - 70); ctx.lineTo(GX + GW, GY - 70); ctx.lineTo(GX + GW, GY + 10); ctx.stroke();
    ctx.strokeStyle = 'rgba(232,246,255,0.25)'; ctx.lineWidth = 1;
    for (i = 1; i < 9; i++) { ctx.beginPath(); ctx.moveTo(GX + i * GW / 9, GY - 70); ctx.lineTo(GX + i * GW / 9, GY + 10); ctx.stroke(); }
    for (i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(GX, GY - 70 + i * 13); ctx.lineTo(GX + GW, GY - 70 + i * 13); ctx.stroke(); }
    /* 예측선 */
    if (S.ball && S.predict > 0) {
      ctx.strokeStyle = 'rgba(255,209,102,0.6)'; ctx.setLineDash([4, 5]); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(S.ball.x, S.ball.y); ctx.lineTo(S.ball.tx, GY); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,209,102,0.5)'; ctx.beginPath(); ctx.arc(S.ball.tx, GY, 8, 0, 6.3); ctx.fill();
    }
    /* 키퍼 */
    ctx.save(); ctx.translate(S.x, S.y);
    var r = radius();
    ctx.fillStyle = S.dive > 0 ? '#ffe066' : '#7fe0a0';
    E.rr(ctx, -r, -r * 0.9, r * 2, r * 1.8, 8); ctx.fill();
    ctx.fillStyle = '#0a1a12';
    ctx.beginPath(); ctx.arc(-4, -3, 2.2, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(4, -3, 2.2, 0, 6.3); ctx.fill();
    ctx.restore();
    /* 공 */
    if (S.ball) {
      M.glowDot(ctx, S.ball.x, S.ball.y, 7, '#ffffff', 0.35);
      ctx.save(); ctx.translate(S.ball.x, S.ball.y); ctx.rotate(S.ball.spin);
      ctx.strokeStyle = '#0b1520'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 5, 0, 6.3); ctx.stroke();
      ctx.restore();
    }
    E.txt(ctx, '선방 ' + S.saves + ' · 실점 ' + S.goals, 12, 40, 10, '#9ff5e6', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '골키퍼 선방', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, saves: S.saves,
      goals: S.goals, lives: S.lives, ball: S.ball ? [Math.round(S.ball.x), Math.round(S.ball.y)] : null,
      acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.saves, S.goals, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '선방', v: S.saves }, { k: '실점', v: S.lives + '남음', hot: S.lives <= 2 },
      { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.lives = MODS.goal || 5; S.ball = null; S.shotT = 1.2; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 골문을 다시 지켜요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.ball = { x: S.x, y: S.y - 20, vx: 0, vy: 90, tx: S.x, spin: 0 };
        return { ok: true, detail: '키퍼 앞으로 공 투입' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
