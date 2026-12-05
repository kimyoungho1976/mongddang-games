/* 코어 21 · 컬링 — 스톤을 밀어 하우스 안에 가장 가깝게 보낸다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var HOUSE = { x: 240, y: 128, r: 52 };

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { ang: 0, power: 0, charging: false, stone: null, stones: [], thrown: 0,
      score: 0, ev: 0, best: 0, sweep: 0, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    for (var i = 0; i < 3; i++) {
      S.stones.push({ x: HOUSE.x - 30 + i * 30, y: HOUSE.y + 18, vx: 0, vy: 0, rival: true, r: 10 });
    }
    newStone();
    SK = M.skillbar(S, [
      { key: 'S1', name: '스윕', cd: 7, run: function () { S.sweep = 4; } },
      { key: 'S2', name: '정밀 조준', cd: 8, run: function () { S.precise = 5; } },
      { key: 'S3', name: '스톤 추가', cd: 10, run: function () { if (!S.stone) newStone(); } },
      { key: 'S4', name: '자동 스윕', cd: 12, run: function () { if (S.stone) { S.stone.vx *= 0.6; S.stone.vy *= 0.6; S.ev++; S.score += 20; OBJ.add(20); } } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function newStone() { S.stone = { x: 240, y: 320, vx: 0, vy: 0, r: 11, thrown: false }; S.power = 0; }

  function launch() {
    if (!S.stone || S.stone.thrown) return;
    var sp = 60 + S.power * 280;
    S.stone.vx = Math.sin(S.ang) * sp;
    S.stone.vy = -Math.cos(S.ang) * sp;
    S.stone.thrown = true; S.thrown++;
    A.play('click');
  }

  function settle() {
    var d = E.dist(S.stone.x, S.stone.y, HOUSE.x, HOUSE.y);
    var gain = Math.max(5, Math.round(80 - d));
    S.score += gain; OBJ.add(gain); S.ev++;
    if (gain > S.best) S.best = gain;
    FX.burst(S.stone.x, S.stone.y, '#7fe0ff', 10);
    FX.text(S.stone.x, S.stone.y - 16, '+' + gain, '#ffe9b8');
    A.play('win');
    S.stones.push({ x: S.stone.x, y: S.stone.y, vx: 0, vy: 0, rival: false, r: 11 });
    if (S.stones.length > 8) S.stones.shift();
    S.stone = null; newStone();
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.sweep > 0) S.sweep -= dt;
    if (S.precise > 0) S.precise -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    S.ang = Math.max(-0.75, Math.min(0.75, S.ang + M.dirX() * 0.9 * dt));
    if (!S.stone.thrown) S.power = Math.max(0, Math.min(1, S.power - M.dirY() * 0.8 * dt));
    if (I.pressed('ACT')) {
      S.acts++;
      if (!S.stone.thrown) S.charging = true;
    }
    if (I.down('ACT') && !S.stone.thrown) S.power = Math.min(1, S.power + dt * 0.9);
    if (S.charging && !I.down('ACT')) { S.charging = false; launch(); }

    if (S.stone && S.stone.thrown) {
      var st = S.stone;
      var fr = (S.sweep > 0 ? 0.55 : 0.985);
      st.x += st.vx * dt; st.y += st.vy * dt;
      st.vx *= fr; st.vy *= fr;
      if (st.x < 20) { st.x = 20; st.vx = Math.abs(st.vx) * 0.6; }
      if (st.x > E.W - 20) { st.x = E.W - 20; st.vx = -Math.abs(st.vx) * 0.6; }
      if (st.y < 30) { st.y = 30; st.vy = Math.abs(st.vy) * 0.5; }
      for (var i = 0; i < S.stones.length; i++) {
        var o = S.stones[i], d = E.dist(st.x, st.y, o.x, o.y);
        if (d < st.r + o.r && d > 0.1) {
          var nx = (st.x - o.x) / d, ny = (st.y - o.y) / d;
          st.x = o.x + nx * (st.r + o.r); st.y = o.y + ny * (st.r + o.r);
          var dot = st.vx * nx + st.vy * ny;
          st.vx -= 1.6 * dot * nx; st.vy -= 1.6 * dot * ny;
          o.vx -= dot * nx * 0.4; o.vy -= dot * ny * 0.4;
        }
      }
      if (Math.abs(st.vx) + Math.abs(st.vy) < 6 || st.y > 340) settle();
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '하우스에 모두 넣었어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '스톤', v: S.thrown + '개' }, { k: '최고', v: S.best + '점' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#08161a', '#030a0c');
    /* 하우스 */
    for (var k = 4; k >= 1; k--) {
      ctx.fillStyle = k % 2 ? 'rgba(127,224,255,0.10)' : 'rgba(255,255,255,0.06)';
      ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, HOUSE.r * k / 4, 0, 6.3); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,111,127,0.55)';
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 7, 0, 6.3); ctx.fill();
    for (var i = 0; i < S.stones.length; i++) {
      var o = S.stones[i];
      ctx.fillStyle = o.rival ? 'rgba(255,111,127,0.75)' : '#7fe0ff';
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 6.3); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(o.x, o.y, 3, 0, 6.3); ctx.fill();
    }
    if (S.stone) {
      ctx.fillStyle = '#e8f8ff';
      ctx.beginPath(); ctx.arc(S.stone.x, S.stone.y, S.stone.r, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#48e3c3'; ctx.beginPath(); ctx.arc(S.stone.x, S.stone.y, 4, 0, 6.3); ctx.fill();
      if (!S.stone.thrown) {
        ctx.strokeStyle = 'rgba(255,224,102,0.7)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(S.stone.x, S.stone.y);
        ctx.lineTo(S.stone.x + Math.sin(S.ang) * 120, S.stone.y - Math.cos(S.ang) * 120); ctx.stroke();
        ctx.setLineDash([]);
        E.bar(ctx, 150, 342, 180, 8, S.power, '#ffe066');
        E.txt(ctx, 'Space 길게 눌러 힘 모으고 놓기', E.W / 2, 40, 10, '#9ff5e6', 'center', 800);
      }
    }
    FX.draw(ctx);
    M.chrome(ctx, '컬링', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: S.stone ? Math.round(S.stone.x) : 240, y: S.stone ? Math.round(S.stone.y) : 320,
      score: S.score, ev: S.ev, thrown: S.thrown, power: Math.round(S.power * 100), ang: S.ang.toFixed(2),
      acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [S.stone ? Math.round(S.stone.x) : 0, S.stone ? Math.round(S.stone.y) : 0, S.ang.toFixed(3), Math.round(S.power * 100), S.thrown, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '스톤', v: S.thrown }, { k: '최고', v: S.best },
      { k: '파워', v: Math.round(S.power * 100) + '%' }];
  }

  function revive() {
    S.done = false; S.stone = null; newStone(); OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 스톤을 다시 밀어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        if (!S.stone) newStone();
        S.stone.x = HOUSE.x; S.stone.y = HOUSE.y + 6; S.stone.thrown = true; S.stone.vx = 0; S.stone.vy = 1;
        settle();
        return { ok: true, detail: '스톤을 하우스에 정지' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
