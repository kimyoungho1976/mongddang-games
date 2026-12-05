/* 코어 44 · 파도 타기 — 파도 위에서 균형을 잡으며 장애물을 넘는다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var LEVEL = 250;

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 150, ang: 0, angV: 0, dist: 0, speed: 150 * C.pace * (MODS.speed || 1), hp: 3,
      score: 0, ev: 0, obstacles: [], nextObs: 2, stabilize: 0, cut: 0, boost: 0, auto: 0,
      t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0, waveT: 0 };
    SK = M.skillbar(S, [
      { key: 'S1', name: '중심 잡기', cd: 7, run: function () { S.angV *= 0.2; S.stabilize = 5; } },
      { key: 'S2', name: '파도 가르기', cd: 8, run: function () { S.cut = 5; } },
      { key: 'S3', name: '부스트', cd: 9, run: function () { S.boost = 4; } },
      { key: 'S4', name: '자동 균형', cd: 13, run: function () { S.auto = 6; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function fall() {
    S.hp--; A.play('hurt'); FX.burst(S.x, LEVEL + 10, '#7fe0ff', 16);
    S.ang = 0; S.angV = 0;
    if (S.hp <= 0) { finish(false, '파도에 휩쓸렸어요.'); return; }
    FX.say('다시! 목숨 ' + S.hp + '개', 1.3);
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.stabilize > 0) S.stabilize -= dt;
    if (S.cut > 0) S.cut -= dt;
    if (S.boost > 0) S.boost -= dt;
    if (S.auto > 0) S.auto -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var dx = M.dirX(), dy = M.dirY();
    S.angV += dx * 2.4 * dt;
    if (S.ang > 0 && S.angV > 0) S.angV += 1.1 * dt;
    if (S.ang < 0 && S.angV < 0) S.angV -= 1.1 * dt;
    S.angV *= S.stabilize > 0 ? 0.9 : 0.985;
    if (S.auto > 0) S.angV -= S.ang * 6 * dt;
    S.ang += S.angV * dt;
    if (S.ang > 1.15 || S.ang < -1.15) fall();
    if (I.pressed('ACT')) { S.acts++; S.angV -= 0.5; A.play('click'); }

    S.speed = 150 * C.pace * (MODS.speed || 1) * (S.boost > 0 ? 1.6 : 1);
    S.dist += S.speed * dt;
    S.score += dt * 10; OBJ.add(dt * 10);
    S.waveT -= dt;
    if (S.waveT <= 0) {
      S.waveT = 3.2 / C.pace; S.ev++; S.score += 30; OBJ.add(30);
      FX.text(E.W / 2, 120, '파도 돌파!', '#9ff5e6');
    }
    S.nextObs -= dt;
    if (S.nextObs <= 0) { S.nextObs = 2 + Math.random() * 2; S.obstacles.push({ x: E.W + 40, h: 14 + Math.random() * 16 }); }
    for (var i = S.obstacles.length - 1; i >= 0; i--) {
      var o = S.obstacles[i];
      o.x -= S.speed * dt;
      if (o.x < -40) { S.obstacles.splice(i, 1); continue; }
      if (Math.abs(o.x - S.x) < 24) {
        if (S.cut > 0 || Math.abs(S.ang) < 0.2) { if (!o.done) { o.done = true; S.score += 25; OBJ.add(25); FX.burst(o.x, LEVEL, '#ffd166', 8); } }
        else if (!o.done) { o.done = true; S.hp--; S.angV += 0.6; A.play('hurt'); FX.text(o.x, LEVEL - 30, '걸렸어요', '#ff8f9f'); if (S.hp <= 0) { finish(false, '장애물에 걸렸어요.'); return; } }
      }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '파도를 모두 넘었어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: Math.round(S.score), clear: clear, title: title,
      stats: [{ k: '거리', v: Math.round(S.dist / 10) + 'm' }, { k: '파도', v: S.ev + '개' }, { k: '체력', v: S.hp + '/3' }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#061826', '#020a12');
    /* 하늘 */
    ctx.fillStyle = 'rgba(127,224,255,0.08)'; ctx.fillRect(0, 30, E.W, LEVEL - 30);
    /* 바다 */
    var g = ctx.createLinearGradient(0, LEVEL, 0, E.H);
    g.addColorStop(0, 'rgba(30,110,160,0.9)'); g.addColorStop(1, 'rgba(4,26,44,0.95)');
    ctx.fillStyle = g; ctx.fillRect(0, LEVEL, E.W, E.H - LEVEL);
    ctx.strokeStyle = 'rgba(180,240,255,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (var x = 0; x <= E.W; x += 10) ctx.lineTo(x, LEVEL + Math.sin((x + S.dist) * 0.03) * 6);
    ctx.stroke();
    /* 장애물 */
    for (var i = 0; i < S.obstacles.length; i++) {
      var o = S.obstacles[i];
      ctx.fillStyle = o.done ? 'rgba(160,180,200,0.4)' : '#6b4a2a';
      ctx.fillRect(o.x - 12, LEVEL - o.h, 24, o.h);
    }
    /* 서퍼 */
    ctx.save(); ctx.translate(S.x, LEVEL - 4); ctx.rotate(S.ang * 0.5);
    ctx.fillStyle = '#ff8fb1'; E.rr(ctx, -22, -4, 44, 8, 4); ctx.fill();
    ctx.fillStyle = '#ffe066'; E.rr(ctx, -5, -34, 10, 30, 4); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -38, 6, 0, 6.3); ctx.fill();
    ctx.restore();
    /* 균형 게이지 */
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
    ctx.strokeRect(140, 44, 200, 10);
    ctx.fillStyle = Math.abs(S.ang) > 0.8 ? '#ff6f7f' : '#7fe0a0';
    ctx.fillRect(240 - 3, 44, 6, 10);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(240 + S.ang * 160 - 3, 44, 6, 10);
    E.txt(ctx, '균형', 128, 52, 8, '#9ff5e6', 'right', 700);
    E.txt(ctx, Math.round(S.dist / 10) + 'm · 파도 ' + S.ev, 12, 34, 10, '#7fe0ff', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '파도 타기', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: LEVEL, score: Math.round(S.score), ev: S.ev,
      ang: S.ang.toFixed(2), hp: S.hp, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.ang.toFixed(3), Math.round(S.dist), S.ev, S.hp, Math.round(S.score), S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '거리', v: Math.round(S.dist / 10) + 'm' },
      { k: '파도', v: S.ev }, { k: '균형', v: Math.abs(S.ang) > 0.8 ? '위험' : '좋음', hot: Math.abs(S.ang) > 0.8 }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.ang = 0; S.angV = 0; S.auto = 3; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 보드 위에 다시 올라요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.ev++; S.score += 30; OBJ.add(30);
        return { ok: true, detail: '파도 하나 돌파' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
