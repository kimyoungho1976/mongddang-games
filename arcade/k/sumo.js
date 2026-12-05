/* 코어 49 · 씨름 밀치기 — 상대를 밀어 링 밖으로 내보낸다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var CXR = 240, CYR = 200, RING = 118;

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 210, y: 200, vx: 0, vy: 0, r: 15, rival: { x: 272, y: 200, vx: 0, vy: 0, r: 16, pow: MODS.power || 1 },
      stamina: 100, score: 0, ev: 0, wins: 0, losses: 0, brace: 0, charge: 0, heal: 0, smash: 0,
      t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    SK = M.skillbar(S, [
      { key: 'S1', name: '버티기', cd: 7, run: function () { S.brace = 5; } },
      { key: 'S2', name: '돌진', cd: 8, run: function () { S.charge = 4; } },
      { key: 'S3', name: '체력 회복', cd: 9, run: function () { S.stamina = Math.min(100, S.stamina + 35); } },
      { key: 'S4', name: '일격', cd: 12, run: function () { S.smash = 0.6; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function distC(o) { return Math.sqrt((o.x - CXR) * (o.x - CXR) + (o.y - CYR) * (o.y - CYR)); }

  function roundEnd(win) {
    if (win) {
      S.wins++; S.ev++; S.score += 150; OBJ.add(150);
      FX.say('한판 승! +150', 1.6); A.play('win');
      S.rival.pow = (MODS.power || 1) + S.wins * 0.12;
    } else {
      S.losses++; S.score = Math.max(0, S.score - 20); OBJ.add(-20);
      FX.say('한판 패… 다시', 1.4); A.play('hurt');
    }
    S.x = 210; S.y = 200; S.vx = S.vy = 0;
    S.rival.x = 272; S.rival.y = 200; S.rival.vx = S.rival.vy = 0;
    S.stamina = Math.max(40, S.stamina);
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.brace > 0) S.brace -= dt;
    if (S.charge > 0) S.charge -= dt;
    if (S.smash > 0) S.smash -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var dx = M.dirX(), dy = M.dirY();
    var pow = 220 * (S.stamina / 100) * (S.charge > 0 ? 1.5 : 1) * (S.brace > 0 ? 0.7 : 1);
    S.vx += dx * pow * dt; S.vy += dy * pow * dt;
    S.vx *= 0.94; S.vy *= 0.94;
    S.x += S.vx * dt; S.y += S.vy * dt;
    if (I.pressed('ACT')) { S.acts++; S.vx += dx * 120; S.vy += dy * 120; S.smash = 0.4; A.play('click'); }

    /* 상대 AI: 플레이어에게 접근해 밀기 */
    var rv = S.rival;
    var ax = S.x - rv.x, ay = S.y - rv.y, d = Math.sqrt(ax * ax + ay * ay) || 1;
    rv.vx += (ax / d) * 130 * rv.pow * dt; rv.vy += (ay / d) * 130 * rv.pow * dt;
    if (S.smash > 0) { rv.vx -= ax / d * 60; rv.vy -= ay / d * 60; }
    rv.vx *= 0.94; rv.vy *= 0.94;
    rv.x += rv.vx * dt; rv.y += rv.vy * dt;

    /* 충돌: 서로 밀기 */
    var ddx = S.x - rv.x, ddy = S.y - rv.y, dist = Math.sqrt(ddx * ddx + ddy * ddy) || 0.1;
    if (dist < S.r + rv.r) {
      var nx = ddx / dist, ny = ddy / dist;
      var overlap = S.r + rv.r - dist;
      S.x += nx * overlap * 0.5; S.y += ny * overlap * 0.5;
      rv.x -= nx * overlap * 0.5; rv.y -= ny * overlap * 0.5;
      var push = (S.charge > 0 ? 180 : 110) * (S.stamina / 100);
      rv.vx += nx * push; rv.vy += ny * push;
      S.vx -= nx * 40; S.vy -= ny * 40;
      S.stamina -= dt * 12;
      FX.burst((S.x + rv.x) / 2, (S.y + rv.y) / 2, '#ffd166', 4);
    }
    S.stamina = Math.max(0, S.stamina - dt * 1.2);
    if (distC(S) > RING) roundEnd(false);
    else if (distC(rv) > RING) roundEnd(true);
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '링을 모두 지켜냈어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '승', v: S.wins }, { k: '패', v: S.losses }, { k: '체력', v: Math.round(S.stamina) }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#141008', '#070503');
    /* 링 */
    ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(CXR, CYR, RING, 0, 6.3); ctx.stroke();
    ctx.fillStyle = 'rgba(255,209,102,0.08)'; ctx.beginPath(); ctx.arc(CXR, CYR, RING, 0, 6.3); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(CXR, CYR, 40, 0, 6.3); ctx.stroke();
    var rv = S.rival;
    ctx.fillStyle = '#ff6f7f'; ctx.beginPath(); ctx.arc(rv.x, rv.y, rv.r, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#2a0508'; ctx.fillRect(rv.x - 6, rv.y - 4, 3, 3); ctx.fillRect(rv.x + 3, rv.y - 4, 3, 3);
    ctx.fillStyle = S.brace > 0 ? '#6aa8ff' : '#7fe0a0';
    ctx.beginPath(); ctx.arc(S.x, S.y, S.r, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#04120a'; ctx.fillRect(S.x - 6, S.y - 4, 3, 3); ctx.fillRect(S.x + 3, S.y - 4, 3, 3);
    if (S.smash > 0) { ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(S.x, S.y, S.r + 8, 0, 6.3); ctx.stroke(); }
    E.bar(ctx, 12, 344, 140, 6, S.stamina / 100, '#7fe0a0');
    E.txt(ctx, '체력 ' + Math.round(S.stamina), 12, 340, 8, '#c9ffd9', 'left', 700);
    E.txt(ctx, '승 ' + S.wins + ' · 패 ' + S.losses, 12, 34, 10, '#ffd166', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '씨름 밀치기', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, wins: S.wins,
      losses: S.losses, stamina: Math.round(S.stamina), rival: [Math.round(S.rival.x), Math.round(S.rival.y)],
      acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.wins, S.losses, Math.round(S.rival.x), S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '승', v: S.wins }, { k: '패', v: S.losses },
      { k: '체력', v: Math.round(S.stamina), hot: S.stamina < 25 }];
  }

  function revive() {
    S.done = false; S.stamina = 100; S.brace = 3; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 다시 링에 서요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () { S.rival.x = CXR + RING + 20; roundEnd(true); return { ok: true, detail: '상대를 링 밖으로' }; },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
