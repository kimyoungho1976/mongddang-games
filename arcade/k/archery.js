/* 코어 23 · 활쏘기 — 바람을 읽고 과녁 한가운데를 맞힌다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var TARGET = { x: 240, y: 96, r: 44 };

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { ax: 240, ay: 96, power: 0, charging: false, wind: 0, arrow: null, score: 0, ev: 0,
      shots: 0, hits: 0, arrows: MODS.arrows || 6, focus: 0, correct: 0, t: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    newWind();
    SK = M.skillbar(S, [
      { key: 'S1', name: '바람 보정', cd: 7, run: function () { S.correct = 6; } },
      { key: 'S2', name: '집중', cd: 9, run: function () { S.focus = 6; } },
      { key: 'S3', name: '화살 추가', cd: 10, run: function () { S.arrows += 3; } },
      { key: 'S4', name: '자동 조준', cd: 12, run: function () { S.ax = TARGET.x; S.ay = TARGET.y; S.power = 0.7; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function newWind() { S.wind = (Math.random() * 2 - 1) * (MODS.wind || 1) * 34; }

  function shoot() {
    if (S.arrows <= 0) { finish(false, '화살이 다 떨어졌어요.'); return; }
    S.arrows--; S.shots++;
    S.arrow = { x: 240, y: 322, tx: S.ax, ty: S.ay, t: 0, dur: 0.55, wind: S.wind * (S.focus > 0 ? 0.5 : 1) };
    A.play('click');
  }

  function land() {
    var ar = S.arrow; S.arrow = null;
    var d = E.dist(ar.tx + ar.wind, ar.ty, TARGET.x, TARGET.y);
    var gain = d < 8 ? 100 : d < 18 ? 70 : d < 30 ? 45 : d < 44 ? 20 : 0;
    if (gain > 0) { S.hits++; S.ev++; S.score += gain; OBJ.add(gain); A.play(gain >= 70 ? 'win' : 'coin'); }
    else { FX.text(ar.tx, ar.ty, '빗나감', '#8fa0c8'); }
    FX.burst(ar.tx + ar.wind, ar.ty, gain >= 70 ? '#ffd166' : '#7fe0ff', gain >= 70 ? 14 : 6);
    FX.text(ar.tx + ar.wind, ar.ty - 14, gain ? '+' + gain : '0', '#ffe9b8');
    newWind();
    if (S.arrows <= 3) S.arrows += 1;
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.focus > 0) S.focus -= dt;
    if (S.correct > 0) S.correct -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    if (!S.arrow) {
      S.ax = Math.max(60, Math.min(E.W - 60, S.ax + M.dirX() * 150 * dt));
      S.ay = Math.max(60, Math.min(200, S.ay + M.dirY() * 110 * dt));
      if (I.pressed('ACT')) { S.acts++; S.charging = true; }
      if (I.down('ACT')) S.power = Math.min(1, S.power + dt);
      if (S.charging && !I.down('ACT')) { S.charging = false; shoot(); }
    } else {
      S.arrow.t += dt;
      if (S.arrow.t >= S.arrow.dur) land();
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '과녁을 모두 맞혔어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '명중', v: S.hits + '/' + S.shots }, { k: '화살', v: S.arrows }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#101408', '#060802');
    /* 과녁 */
    var rings = [[44, '#e8f4ff'], [32, '#ff6f7f'], [22, '#e8f4ff'], [12, '#ffd166'], [5, '#ff6f7f']];
    for (var i = 0; i < rings.length; i++) {
      ctx.fillStyle = rings[i][1];
      ctx.beginPath(); ctx.arc(TARGET.x, TARGET.y, rings[i][0], 0, 6.3); ctx.fill();
    }
    /* 조준점 */
    var ax = S.ax + (S.correct > 0 ? -S.wind * 1.4 : 0);
    ctx.strokeStyle = '#48e3c3'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(ax, S.ay, 11, 0, 6.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax - 16, S.ay); ctx.lineTo(ax - 6, S.ay);
    ctx.moveTo(ax + 6, S.ay); ctx.lineTo(ax + 16, S.ay);
    ctx.moveTo(ax, S.ay - 16); ctx.lineTo(ax, S.ay - 6);
    ctx.moveTo(ax, S.ay + 6); ctx.lineTo(ax, S.ay + 16); ctx.stroke();
    /* 활 */
    ctx.strokeStyle = '#c9a06a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(240, 318, 22, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(232, 306); ctx.lineTo(232, 330); ctx.stroke();
    /* 화살 */
    if (S.arrow) {
      var t = S.arrow.t / S.arrow.dur;
      var x = 240 + (S.arrow.tx + S.arrow.wind - 240) * t, y = 318 + (S.arrow.ty - 318) * t;
      ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (S.arrow.tx - 240) * 0.05, y + 8); ctx.stroke();
    }
    /* 바람 */
    E.txt(ctx, '바람 ' + (S.wind > 0 ? '→' : '←') + ' ' + Math.abs(Math.round(S.wind)), 12, 44, 10,
      Math.abs(S.wind) > 20 ? '#ff9f45' : '#9ff5e6', 'left', 800);
    E.bar(ctx, 150, 342, 180, 7, S.power, '#ffe066');
    E.txt(ctx, '화살 ' + S.arrows + ' · 명중 ' + S.hits + '/' + S.shots, 12, 34, 10, '#ffd166', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '활쏘기', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.ax), y: Math.round(S.ay), score: S.score, ev: S.ev, hits: S.hits,
      shots: S.shots, arrows: S.arrows, wind: Math.round(S.wind), power: Math.round(S.power * 100),
      acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.ax), Math.round(S.ay), S.hits, S.shots, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '명중', v: S.hits + '/' + S.shots },
      { k: '화살', v: S.arrows }, { k: '바람', v: Math.round(S.wind) }];
  }

  function revive() {
    S.done = false; S.arrows += 5; S.arrow = null; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 화살을 다시 쥐어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.arrow = { x: 240, y: 318, tx: TARGET.x, ty: TARGET.y, t: 0.54, dur: 0.55, wind: 0 };
        land();
        return { ok: true, detail: '과녁 중앙 명중' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
