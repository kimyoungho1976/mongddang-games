/* 코어 43 · 중력 반전 — 중력을 위아래로 뒤집으며 천장과 바닥을 오간다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var TOP = 56, BOT = 322;

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 240, y: 300, vx: 0, vy: 0, g: 1, stars: [], spikes: [], score: 0, ev: 0,
      hp: 3, inv: 0, freeze: 0, boost: 0, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    for (var i = 0; i < (MODS.hazards || 5); i++) S.spikes.push({ x: 60 + Math.random() * (E.W - 120), top: Math.random() < 0.5, w: 40 });
    respawnStar();
    SK = M.skillbar(S, [
      { key: 'S1', name: '중력 고정', cd: 8, run: function () { S.freeze = 5; } },
      { key: 'S2', name: '부스트', cd: 8, run: function () { S.boost = 4; S.vx += 120 * (S.vx >= 0 ? 1 : -1); } },
      { key: 'S3', name: '위험 제거', cd: 9, run: function () { S.spikes.splice(0, 2); } },
      { key: 'S4', name: '무적', cd: 12, run: function () { S.inv = 5; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function respawnStar() {
    S.stars.push({ x: 50 + Math.random() * (E.W - 100), y: TOP + 20 + Math.random() * (BOT - TOP - 40), r: 9 });
  }

  function hurt() {
    if (S.inv > 0) return;
    S.hp--; S.inv = 1.4; A.play('hurt'); FX.burst(S.x, S.y, '#ff6f7f', 12);
    if (S.hp <= 0) { finish(false, '가시에 찔렸어요.'); return; }
    S.x = 240; S.y = S.g > 0 ? BOT - 10 : TOP + 10; S.vx = 0; S.vy = 0;
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.inv > 0) S.inv -= dt;
    if (S.freeze > 0) S.freeze -= dt;
    if (S.boost > 0) S.boost -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var dx = M.dirX(), dy = M.dirY();
    S.vx += dx * 220 * dt;
    S.vx *= 0.985;
    S.vy += dy * 160 * dt;
    if (S.freeze <= 0) S.vy += S.g * 230 * dt;
    S.vy *= 0.99;
    S.x += S.vx * dt * (S.boost > 0 ? 1.4 : 1);
    S.y += S.vy * dt;
    if (S.x < 20) { S.x = 20; S.vx = Math.abs(S.vx) * 0.6; }
    if (S.x > E.W - 20) { S.x = E.W - 20; S.vx = -Math.abs(S.vx) * 0.6; }
    if (S.y < TOP + 12) { S.y = TOP + 12; S.vy = S.g < 0 ? -S.vy * 0.3 : Math.abs(S.vy) * 0.3; }
    if (S.y > BOT - 12) { S.y = BOT - 12; S.vy = S.g > 0 ? -S.vy * 0.3 : -Math.abs(S.vy) * 0.3; }
    if (I.pressed('ACT')) { S.acts++; S.g = -S.g; S.vy *= 0.4; A.play('click'); FX.burst(S.x, S.y, '#a48bff', 8); }

    for (var i = S.spikes.length - 1; i >= 0; i--) {
      var sp = S.spikes[i], y = sp.top ? TOP + 8 : BOT - 8;
      if (Math.abs(S.x - sp.x) < sp.w / 2 && Math.abs(S.y - y) < 16) hurt();
    }
    for (var k = S.stars.length - 1; k >= 0; k--) {
      var st = S.stars[k];
      if (E.dist(S.x, S.y, st.x, st.y) < 20) {
        S.stars.splice(k, 1); S.ev++; S.score += 60; OBJ.add(60);
        FX.burst(st.x, st.y, '#ffd166', 10); A.play('coin'); respawnStar();
      }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '별을 모두 모았어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '별', v: S.ev + '개' }, { k: '체력', v: S.hp + '/3' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0a0e1e', '#04050c');
    /* 천장·바닥 */
    ctx.fillStyle = 'rgba(90,110,170,0.35)'; ctx.fillRect(0, TOP - 8, E.W, 14); ctx.fillRect(0, BOT + 2, E.W, 14);
    for (var i = 0; i < S.spikes.length; i++) {
      var sp = S.spikes[i], y = sp.top ? TOP + 6 : BOT - 6, dir = sp.top ? 1 : -1;
      ctx.fillStyle = '#ff6f7f';
      for (var k = 0; k < 4; k++) {
        var bx = sp.x - sp.w / 2 + k * (sp.w / 4);
        ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx + sp.w / 8, y + dir * 12); ctx.lineTo(bx + sp.w / 4, y); ctx.fill();
      }
    }
    for (i = 0; i < S.stars.length; i++) {
      var st = S.stars[i];
      ctx.save(); ctx.translate(st.x, st.y); ctx.rotate(S.t);
      ctx.fillStyle = '#ffd166';
      for (var j = 0; j < 5; j++) {
        ctx.beginPath(); ctx.moveTo(0, -st.r);
        ctx.lineTo(Math.sin(j * 2.5) * st.r, Math.cos(j * 2.5) * st.r);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = S.inv > 0 ? 'rgba(255,255,255,0.6)' : '#a48bff';
    E.rr(ctx, -10, -12, 20, 24, 6); ctx.fill();
    ctx.fillStyle = '#e8e0ff';
    ctx.beginPath(); ctx.moveTo(0, S.g > 0 ? 6 : -6);
    ctx.lineTo(S.g > 0 ? -6 : -6, S.g > 0 ? 16 : -16);
    ctx.lineTo(S.g > 0 ? 6 : 6, S.g > 0 ? 16 : -16); ctx.fill();
    ctx.restore();
    E.txt(ctx, '중력 ' + (S.g > 0 ? '↓' : '↑') + ' · 별 ' + S.ev, 12, 34, 10, '#a48bff', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '중력 반전', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, g: S.g,
      hp: S.hp, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.g, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '별', v: S.ev }, { k: '중력', v: S.g > 0 ? '아래' : '위' },
      { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.inv = 3; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 중력을 다시 잡아요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.stars.push({ x: S.x, y: S.y, r: 9 });
        return { ok: true, detail: '별을 플레이어 위에 배치' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
