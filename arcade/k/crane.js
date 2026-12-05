/* 코어 14 · 집게 뽑기 — 집게를 내려 인형을 집어 배출구로 옮긴다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var TOPY = 92, LOWY = 300, CHUTE = { x: 402, y: 300, w: 52, h: 40 };

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 200, y: TOPY, phase: 'idle', timer: 0, held: null, dolls: [], fuel: MODS.fuel || 30,
      score: 0, ev: 0, got: 0, grip: 0, stable: 0, t: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    for (var i = 0; i < (MODS.dolls || 8); i++) {
      S.dolls.push({ x: 40 + Math.random() * 320, y: 290 + Math.random() * 34,
        hue: ['#ff8fb1', '#ffd166', '#7fe0ff', '#a48bff'][i % 4], w: 18 + Math.random() * 8 });
    }
    SK = M.skillbar(S, [
      { key: 'S1', name: '집게 강화', cd: 9, run: function () { S.grip = 7; } },
      { key: 'S2', name: '흔들림 고정', cd: 8, run: function () { S.stable = 6; } },
      { key: 'S3', name: '연료 충전', cd: 10, run: function () { S.fuel += 12; } },
      { key: 'S4', name: '자동 배출', cd: 14, run: function () { if (S.held) deliver(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function grabRadius() { return S.grip > 0 ? 26 : 17; }

  function startDrop() {
    if (S.phase !== 'idle') return;
    S.phase = 'down'; S.timer = 0;
  }

  function deliver() {
    var d = S.held;
    S.held = null;
    S.got++; S.ev++; S.score += 80 + Math.round(d.w);
    OBJ.add(80 + Math.round(d.w));
    FX.burst(CHUTE.x + 20, CHUTE.y, '#ffd166', 14);
    FX.text(CHUTE.x + 20, CHUTE.y - 16, '+' + (80 + Math.round(d.w)), '#ffe9b8');
    A.play('win');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.grip > 0) S.grip -= dt;
    if (S.stable > 0) S.stable -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    S.fuel -= dt * (S.stable > 0 ? 0 : 1);

    var dx = M.dirX(), dy = M.dirY();
    if (S.phase === 'idle') {
      S.x = Math.max(36, Math.min(E.W - 36, S.x + dx * 170 * dt));
      S.y = Math.max(TOPY - 20, Math.min(TOPY + 70, S.y + dy * 90 * dt));
    } else if (S.phase === 'down') {
      S.timer += dt * 1.5;
      S.y = TOPY + (LOWY - TOPY) * Math.min(1, S.timer);
      if (S.timer >= 1) { S.phase = 'up'; S.timer = 0; tryGrab(); }
    } else if (S.phase === 'up') {
      S.timer += dt * 1.4;
      S.y = LOWY + (TOPY - LOWY) * Math.min(1, S.timer);
      if (S.timer >= 1) { S.phase = 'idle'; S.y = TOPY; }
    }

    if (I.pressed('ACT')) {
      S.acts++;
      if (S.held && S.x > CHUTE.x - 10) deliver();
      else if (S.held) { S.dolls.push({ x: S.x, y: LOWY + 8, hue: S.held.hue, w: S.held.w }); S.held = null; }
      else startDrop();
    }
    if (S.fuel <= 0) { finish(false, '연료가 다 떨어졌어요.'); return; }
    if (S.phase === 'idle' && S.held && S.x > CHUTE.x - 10) {
      FX.text(S.x, S.y - 20, 'Space로 배출', '#9ff5e6');
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '인형을 다 뽑았어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function tryGrab() {
    if (S.held) return;
    var best = null, bd = grabRadius();
    for (var i = 0; i < S.dolls.length; i++) {
      var d = S.dolls[i], dist = E.dist(S.x, LOWY + 10, d.x, d.y);
      if (dist < bd) { bd = dist; best = i; }
    }
    if (best !== null) {
      var d0 = S.dolls.splice(best, 1)[0];
      S.held = d0; A.play('key');
      FX.burst(d0.x, d0.y, d0.hue, 8);
    } else {
      FX.text(S.x, LOWY - 6, '빗나감', '#8fa0c8');
    }
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '인형', v: S.got + '개' }, { k: '연료', v: Math.max(0, Math.round(S.fuel)) }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#150a14', '#08040a');
    /* 유리 상자 */
    ctx.strokeStyle = 'rgba(255,143,177,0.4)'; ctx.lineWidth = 2;
    E.rr(ctx, 24, 60, E.W - 48, 288, 10); ctx.stroke();
    ctx.fillStyle = 'rgba(255,143,177,0.05)'; ctx.fill();
    /* 레일 */
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(28, TOPY - 24); ctx.lineTo(E.W - 28, TOPY - 24); ctx.stroke();
    /* 인형 */
    for (var i = 0; i < S.dolls.length; i++) {
      var d = S.dolls[i];
      ctx.fillStyle = d.hue;
      ctx.beginPath(); ctx.arc(d.x, d.y - d.w / 2, d.w / 2, 0, 6.3); ctx.fill();
      E.rr(ctx, d.x - d.w / 3, d.y - d.w / 3, d.w * 0.66, d.w * 0.66, 4); ctx.fill();
      ctx.fillStyle = '#1a0a14';
      ctx.beginPath(); ctx.arc(d.x - 3, d.y - d.w / 2 - 1, 1.6, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.arc(d.x + 3, d.y - d.w / 2 - 1, 1.6, 0, 6.3); ctx.fill();
    }
    /* 배출구 */
    ctx.fillStyle = 'rgba(255,209,102,0.85)';
    ctx.fillRect(CHUTE.x, CHUTE.y, CHUTE.w, CHUTE.h);
    E.txt(ctx, '배출', CHUTE.x + CHUTE.w / 2, CHUTE.y + 24, 9, '#1a1206', 'center', 900);
    /* 집게 줄·집게 */
    ctx.strokeStyle = 'rgba(220,235,255,0.75)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(S.x, TOPY - 24); ctx.lineTo(S.x, S.y); ctx.stroke();
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.strokeStyle = '#dff0ff'; ctx.lineWidth = 3;
    var open = S.held ? 4 : 9;
    ctx.beginPath(); ctx.moveTo(-2, 0); ctx.lineTo(-open, 12); ctx.moveTo(2, 0); ctx.lineTo(open, 12); ctx.stroke();
    if (S.held) {
      ctx.fillStyle = S.held.hue;
      ctx.beginPath(); ctx.arc(0, 18, S.held.w / 2, 0, 6.3); ctx.fill();
    }
    ctx.restore();
    /* 연료 바 */
    E.bar(ctx, 24, 342, 150, 6, Math.max(0, S.fuel) / (MODS.fuel || 30), '#ff8fb1');
    E.txt(ctx, '연료 ' + Math.max(0, Math.round(S.fuel)), 24, 338, 8, '#ffc7da', 'left', 700);
    E.txt(ctx, '인형 ' + S.got, 300, 34, 10, '#ffd166', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '집게 뽑기', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, got: S.got,
      fuel: Math.round(S.fuel), held: !!S.held, dolls: S.dolls.length, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.got, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '인형', v: S.got + '개' },
      { k: '연료', v: Math.max(0, Math.round(S.fuel)), hot: S.fuel < 8 }, { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.fuel += 15; S.phase = 'idle'; S.y = TOPY; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 집게를 다시 내려요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        if (!S.dolls.length) return { ok: false, detail: '인형 없음' };
        S.x = S.dolls[0].x; S.y = LOWY; S.phase = 'idle';
        tryGrab();
        if (S.held) deliver();
        return { ok: true, detail: '인형 집어 배출' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
