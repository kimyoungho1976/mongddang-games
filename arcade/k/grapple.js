/* 코어 38 · 갈고리 스윙 — 갈고리를 걸어 밧줄로 몸을 흔들며 전진한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 80, y: 120, vx: 80, vy: 0, rope: null, anchors: [], dist: 0, score: 0, ev: 0,
      hp: 3, inv: 0, boost: 0, len: 0, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    var i;
    for (i = 0; i < 8; i++) S.anchors.push({ x: 120 + i * 78, y: 60 + (i % 3) * 46, passed: false });
    SK = M.skillbar(S, [
      { key: 'S1', name: '밧줄 길이', cd: 6, run: function () { if (S.rope) S.rope.len = Math.max(30, S.rope.len - 30); } },
      { key: 'S2', name: '부스트', cd: 8, run: function () { S.boost = 4; S.vx += 90; } },
      { key: 'S3', name: '무적', cd: 10, run: function () { S.inv = 5; } },
      { key: 'S4', name: '자동 스윙', cd: 13, run: function () { attach(); S.vx = Math.abs(S.vx) + 60; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function attach() {
    var best = null, bd = 1e9;
    for (var i = 0; i < S.anchors.length; i++) {
      var a = S.anchors[i];
      var d = E.dist(S.x, S.y, a.x, a.y);
      if (d < 170 && a.y < S.y + 20 && d < bd) { bd = d; best = a; }
    }
    if (best) { S.rope = { a: best, len: bd }; A.play('key'); }
  }

  function hurt() {
    if (S.inv > 0) return;
    S.hp--; S.inv = 1.4; A.play('hurt'); FX.burst(S.x, S.y, '#ff6f7f', 12);
    if (S.hp <= 0) { finish(false, '바닥에 떨어졌어요.'); return; }
    S.x = Math.max(60, S.x - 80); S.y = 120; S.vx = 80; S.vy = 0; S.rope = null;
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.inv > 0) S.inv -= dt;
    if (S.boost > 0) S.boost -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    if (I.pressed('ACT')) { S.acts++; if (S.rope) S.rope = null; else attach(); }

    var dx = M.dirX();
    if (S.rope) {
      var a = S.rope.a;
      var ang = Math.atan2(S.y - a.y, S.x - a.x);
      var av = (S.rope.av || 0) + (-Math.cos(ang) * 260 + dx * 380) * dt / 60;
      av *= 0.995;
      S.rope.av = av;
      S.rope.ang = ang + av * dt;
      S.x = a.x + Math.cos(S.rope.ang) * S.rope.len;
      S.y = a.y + Math.sin(S.rope.ang) * S.rope.len;
      S.vx = -Math.sin(S.rope.ang) * av * S.rope.len + (dx * 40);
      S.vy = Math.cos(S.rope.ang) * av * S.rope.len;
    } else {
      S.vy += 430 * dt;
      S.vx += dx * 160 * dt;
      S.vx += (80 - S.vx) * 0.6 * dt;
      S.x += S.vx * dt * (S.boost > 0 ? 1.5 : 1);
      S.y += S.vy * dt;
    }
    if (S.y > 336) hurt();
    if (S.y < 30) { S.y = 30; S.vy = Math.abs(S.vy) * 0.5; }
    if (S.x < 20) { S.x = 20; S.vx = Math.abs(S.vx); }
    if (S.x > E.W - 20) { S.x = E.W - 20; S.vx = -Math.abs(S.vx); }
    for (var i = 0; i < S.anchors.length; i++) {
      if (!S.anchors[i].passed && S.x > S.anchors[i].x + 40) {
        S.anchors[i].passed = true; S.ev++; S.score += 40; OBJ.add(40);
        FX.burst(S.anchors[i].x, S.anchors[i].y, '#48e3c3', 8);
      }
    }
    S.dist += Math.max(0, S.x - 20) * 0.002;
    S.score += dt * 10; OBJ.add(dt * 10);
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '협곡을 건넜어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: Math.round(S.score), clear: clear, title: title,
      stats: [{ k: '앵커', v: S.ev + '개' }, { k: '체력', v: S.hp + '/3' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#08101c', '#02050a');
    /* 절벽 */
    ctx.fillStyle = 'rgba(40,60,90,0.5)'; ctx.fillRect(0, 336, E.W, E.H - 336);
    /* 앵커 */
    for (var i = 0; i < S.anchors.length; i++) {
      var a = S.anchors[i];
      ctx.strokeStyle = a.passed ? '#48e3c3' : 'rgba(160,190,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(a.x, a.y, 9, 0, 6.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(a.x - 5, a.y); ctx.lineTo(a.x + 5, a.y); ctx.stroke();
    }
    if (S.rope) {
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(S.x, S.y); ctx.lineTo(S.rope.a.x, S.rope.a.y); ctx.stroke();
    }
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = S.inv > 0 ? 'rgba(255,255,255,0.6)' : '#48e3c3';
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#062018'; ctx.fillRect(-4, -3, 2.5, 2.5); ctx.fillRect(2, -3, 2.5, 2.5);
    ctx.restore();
    E.txt(ctx, '앵커 ' + S.ev + ' · 체력 ' + S.hp, 12, 34, 10, '#48e3c3', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '갈고리 스윙', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: Math.round(S.score), ev: S.ev,
      hp: S.hp, rope: !!S.rope, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.ev, S.rope ? 1 : 0, Math.round(S.score), S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '앵커', v: S.ev }, { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 },
      { k: '줄', v: S.rope ? '걸림' : '없음' }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.inv = 3; S.rope = null; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 갈고리를 다시 던져요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        for (var i = 0; i < S.anchors.length; i++) if (!S.anchors[i].passed) { S.anchors[i].passed = true; S.ev++; S.score += 40; OBJ.add(40); break; }
        return { ok: true, detail: '앵커 통과' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
