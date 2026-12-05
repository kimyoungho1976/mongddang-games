/* 코어 40 · 색 배합 — 물감을 섞어 제시된 목표 색을 만든다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var POTS = [{ x: 120, y: 250, c: [230, 70, 90], name: '빨강' },
              { x: 240, y: 250, c: [240, 200, 70], name: '노랑' },
              { x: 360, y: 250, c: [70, 130, 230], name: '파랑' }];

  function rgb(c) { return 'rgb(' + c.map(function (v) { return Math.max(0, Math.min(255, Math.round(v))); }).join(',') + ')'; }

  function reset() {
    OBJ = M.objective(MODS.base || 850, 1);
    S = { sel: 0, mix: [120, 120, 120], target: [0, 0, 0], adds: 0, score: 0, ev: 0,
      made: 0, best: 0, hint: 0, auto: 0, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    newTarget();
    SK = M.skillbar(S, [
      { key: 'S1', name: '색 정밀 조정', cd: 7, run: function () { S.mix = S.mix.map(function (v) { return v * 0.8; }); } },
      { key: 'S2', name: '물감 추가', cd: 8, run: function () { add(POTS[S.sel].c, 30); } },
      { key: 'S3', name: '목표 힌트', cd: 9, run: function () { S.hint = 6; } },
      { key: 'S4', name: '자동 배합', cd: 14, run: function () { S.mix = S.target.slice(); judge(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function newTarget() {
    var a = POTS[Math.floor(Math.random() * 3)].c, b = POTS[Math.floor(Math.random() * 3)].c;
    var w = 0.3 + Math.random() * 0.5;
    S.target = [a[0] * w + b[0] * (1 - w), a[1] * w + b[1] * (1 - w), a[2] * w + b[2] * (1 - w)];
    S.mix = [120, 120, 120]; S.adds = 0;
  }

  function add(c, w) {
    for (var i = 0; i < 3; i++) S.mix[i] = S.mix[i] * 0.72 + c[i] * 0.28;
    S.adds++;
    FX.burst(POTS[S.sel].x, POTS[S.sel].y - 20, rgb(c), 8);
    if (S.adds >= 3) judge();
  }

  function judge() {
    var d = 0;
    for (var i = 0; i < 3; i++) d += Math.abs(S.mix[i] - S.target[i]);
    d = d / 3;
    var gain = Math.max(0, Math.round(140 - d * 2));
    if (gain > 0) { S.score += gain; OBJ.add(gain); S.ev++; S.made++; if (gain > S.best) S.best = gain; }
    FX.text(E.W / 2, 150, d < 8 ? '완벽해요! +' + gain : '+' + gain, d < 8 ? '#ffe066' : '#ffe9b8');
    A.play(d < 8 ? 'win' : 'coin');
    newTarget();
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.hint > 0) S.hint -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var sx = M.stepX(), sy = M.stepY();
    if (sx) S.sel = Math.max(0, Math.min(2, S.sel + sx));
    if (sy) S.mix = S.mix.map(function (v) { return Math.max(0, Math.min(255, v - sy * 8)); });
    if (I.pressed('ACT')) { S.acts++; add(POTS[S.sel].c, 40); }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '목표 색을 모두 맞췄어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '배합', v: S.made + '회' }, { k: '최고', v: S.best + '점' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#141018', '#08060a');
    /* 목표·현재 색 */
    ctx.fillStyle = rgb(S.target); E.rr(ctx, 150, 62, 80, 64, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
    E.txt(ctx, '목표', 190, 140, 9, '#cfd8ff', 'center', 800);
    ctx.fillStyle = rgb(S.mix); E.rr(ctx, 250, 62, 80, 64, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
    E.txt(ctx, '내 팔레트', 290, 140, 9, '#cfd8ff', 'center', 800);
    if (S.hint > 0) {
      E.txt(ctx, rgb(S.target), 190, 152, 8, '#9ff5e6', 'center', 700);
      E.bar(ctx, 250, 146, 80, 4, Math.min(1, Math.abs(S.mix[0] - S.target[0]) / 200), '#ff9f45');
    }
    /* 물감 단지 */
    for (var i = 0; i < POTS.length; i++) {
      var p = POTS[i];
      ctx.fillStyle = rgb(p.c);
      E.rr(ctx, p.x - 40, p.y - 34, 80, 68, 12); ctx.fill();
      ctx.strokeStyle = i === S.sel ? '#ffe066' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = i === S.sel ? 3 : 1; ctx.stroke();
      E.txt(ctx, p.name, p.x, p.y + 6, 11, '#0a0a12', 'center', 900);
    }
    E.txt(ctx, 'Space 로 섞기 · 배합 ' + S.made, E.W / 2, 200, 10, '#ffe9b8', 'center', 800);
    E.txt(ctx, '최고 ' + S.best + '점', 12, 34, 10, '#ff8fb1', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '색 배합', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: POTS[S.sel].x, y: Math.round(POTS[S.sel].y - (S.mix[0] + S.mix[1] + S.mix[2]) / 12), score: S.score, ev: S.ev, made: S.made,
      mix: S.mix.map(Math.round).join('/'), adds: S.adds, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.sel, S.mix.map(Math.round).join('/'), S.made, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '배합', v: S.made }, { k: '최고', v: S.best },
      { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.hint = 4; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 팔레트를 다시 준비해요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () { S.mix = S.target.slice(); judge(); return { ok: true, detail: '목표 색과 일치' }; },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
