/* 코어 04 · 미로 포식자 — 점을 먹고 유령을 피하는 미로 추격 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var F, S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 850, 1);
    S = { x: 240, y: 200, hp: 3, dots: [], ghosts: [], t: 0, score: 0, ev: 0, inv: 0,
      power: 0, freeze: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    var i;
    for (i = 0; i < (MODS.dots || 26); i++) {
      var c = F.freeCell();
      S.dots.push({ x: c.x, y: c.y, big: Math.random() < 0.16 });
    }
    for (i = 0; i < (MODS.ghosts || 3); i++) {
      var g = F.freeCell();
      S.ghosts.push({ x: g.x, y: g.y, hue: ['#ff6f7f', '#a48bff', '#ff9f45'][i % 3], cool: 0 });
    }
    SK = M.skillbar(S, [
      { key: 'S1', name: '유령 얼리기', cd: 10, run: function () { S.freeze = 5; } },
      { key: 'S2', name: '순간이동', cd: 9, run: function () { var c = F.freeCell(); S.x = c.x; S.y = c.y; } },
      { key: 'S3', name: '점 자석', cd: 8, run: function () { magnet(); } },
      { key: 'S4', name: '미로 폭발', cd: 14, run: function () { S.ghosts.length = 0; S.score += 40; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function magnet() {
    for (var i = S.dots.length - 1; i >= 0; i--) {
      if (E.dist(S.dots[i].x, S.dots[i].y, S.x, S.y) < 110) {
        S.score += S.dots[i].big ? 40 : 10; S.ev++; OBJ.add(S.dots[i].big ? 40 : 10);
        FX.burst(S.dots[i].x, S.dots[i].y, '#ffd166', 4);
        S.dots.splice(i, 1);
      }
    }
  }

  function refill() {
    for (var i = 0; i < 8; i++) { var c = F.freeCell(); S.dots.push({ x: c.x, y: c.y, big: false }); }
    S.score += 150; OBJ.add(150); FX.say('점을 다 먹었어요! 새 판', 1.6);
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.inv > 0) S.inv -= dt;
    if (S.power > 0) S.power -= dt;
    if (S.freeze > 0) S.freeze -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    M.move(S, dt, { speed: 126, r: 8, walls: F.walls });
    if (I.pressed('ACT')) { S.acts++; S.power = 6; S.msg = '파워! 유령을 쫓아내요'; S.msgT = 1.4; }

    var i, d;
    for (i = S.dots.length - 1; i >= 0; i--) {
      d = S.dots[i];
      if (E.dist(d.x, d.y, S.x, S.y) < 11) {
        S.dots.splice(i, 1); S.ev++;
        var g = d.big ? 40 : 10;
        S.score += g; OBJ.add(g);
        FX.burst(d.x, d.y, d.big ? '#ffd166' : '#7fe0ff', d.big ? 8 : 4);
        A.play('coin');
      }
    }
    if (S.dots.length === 0) refill();

    for (i = 0; i < S.ghosts.length; i++) {
      var gh = S.ghosts[i];
      if (gh.cool > 0) gh.cool -= dt;
      if (S.freeze > 0) continue;
      var dx = S.x - gh.x, dy = S.y - gh.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
      var sp = (MODS.ghostSpeed || 52) * C.pace * (S.power > 0 ? -0.7 : 1);
      var nx = gh.x + (dx / dist) * sp * dt, ny = gh.y + (dy / dist) * sp * dt;
      var got = M.collide(nx, ny, 8, F.walls);
      gh.x = got.x; gh.y = got.y;
      if (dist < 16 && gh.cool <= 0) {
        if (S.power > 0) { S.score += 60; OBJ.add(60); FX.burst(gh.x, gh.y, '#a48bff', 12); S.ghosts.splice(i, 1); i--; S.ghosts.push({ x: F.freeCell().x, y: F.freeCell().y, hue: gh.hue, cool: 1 }); continue; }
        if (S.inv <= 0) { S.hp--; S.inv = 1.8; A.play('hurt'); FX.burst(S.x, S.y, '#ff6f7f', 12); gh.cool = 1.2;
          if (S.hp <= 0) { finish(false, '유령에게 잡혔어요.'); return; } }
      }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '미로를 모두 털었어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '점', v: S.ev + '개' }, { k: '체력', v: S.hp + '/3' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0d0a1e', '#06040e');
    F.draw(ctx);
    ctx.fillStyle = 'rgba(255,209,102,0.85)';
    for (var i = 0; i < S.dots.length; i++) {
      var d = S.dots[i];
      ctx.beginPath(); ctx.arc(d.x, d.y, d.big ? 5 : 2.6, 0, 6.3); ctx.fill();
    }
    for (var g = 0; g < S.ghosts.length; g++) {
      var gh = S.ghosts[g];
      ctx.save(); ctx.translate(gh.x, gh.y);
      ctx.fillStyle = S.power > 0 ? 'rgba(120,150,255,0.5)' : gh.hue;
      E.rr(ctx, -8, -8, 16, 15, 6); ctx.fill();
      ctx.fillRect(-8, 3, 16, 5);
      ctx.fillStyle = '#0a0a14';
      ctx.beginPath(); ctx.arc(-3, -3, 2.2, 0, 6.3); ctx.fill();
      ctx.beginPath(); ctx.arc(3, -3, 2.2, 0, 6.3); ctx.fill();
      ctx.restore();
    }
    /* 플레이어 */
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = S.inv > 0 ? 'rgba(255,255,255,0.5)' : '#ffe066';
    ctx.beginPath(); ctx.arc(0, 0, 8, 0.35, Math.PI * 2 - 0.35); ctx.lineTo(0, 0); ctx.fill();
    ctx.restore();
    if (S.power > 0) E.txt(ctx, '파워 ' + S.power.toFixed(1) + 's', 12, 34, 9, '#6aa8ff', 'left', 700);
    FX.draw(ctx);
    M.chrome(ctx, '미로 포식자', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, dots: S.dots.length,
      ghosts: S.ghosts.length, hp: S.hp, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.ev, S.dots.length, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '점', v: S.ev + '개' },
      { k: '체력', v: S.hp + '/3', hot: S.hp <= 1 }, { k: '유령', v: S.ghosts.length + '마리' }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.inv = 3; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 유령을 다시 따돌려요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () { S.dots.push({ x: S.x, y: S.y, big: false }); return { ok: true, detail: '발밑에 점 생성' }; },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
