/* 코어 16 · 밭 수확 — 밭을 심고 물을 주고 때맞춰 수확한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var N = 9, OX = 84, OY = 96, TW = 96, TH = 76;

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { sel: 0, plots: [], score: 0, ev: 0, harvest: 0, withered: 0, water: 6,
      acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0 };
    for (var i = 0; i < N; i++) S.plots.push({ state: 'empty', grow: 0, ripe: 0, w: 0 });
    SK = M.skillbar(S, [
      { key: 'S1', name: '물주기', cd: 5, run: function () { waterAll(); } },
      { key: 'S2', name: '비료', cd: 9, run: function () { ripeAll(); } },
      { key: 'S3', name: '수확량 2배', cd: 12, run: function () { S.double = 6; } },
      { key: 'S4', name: '전체 수확', cd: 15, run: function () { harvestAll(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function waterAll() { for (var i = 0; i < N; i++) if (S.plots[i].state === 'growing') S.plots[i].w = 2; }
  function ripeAll() { for (var i = 0; i < N; i++) if (S.plots[i].state === 'growing') { S.plots[i].state = 'ripe'; S.plots[i].ripe = 6; } }

  function harvest(i) {
    var p = S.plots[i];
    if (p.state !== 'ripe') return;
    p.state = 'empty'; p.grow = 0; p.ripe = 0;
    S.harvest++; S.ev++;
    var gain = S.double > 0 ? 60 : 30;
    S.score += gain; OBJ.add(gain);
    FX.burst(OX + (i % 3) * TW + TW / 2, OY + Math.floor(i / 3) * TH + TH / 2, '#9ee06a', 10);
    FX.text(OX + (i % 3) * TW + TW / 2, OY + Math.floor(i / 3) * TH + 30, '+' + gain, '#ffe9b8');
    A.play('coin');
  }

  function harvestAll() { for (var i = 0; i < N; i++) harvest(i); }

  function act() {
    var p = S.plots[S.sel];
    if (p.state === 'empty') { p.state = 'growing'; p.grow = 0; p.w = 0; A.play('click'); }
    else if (p.state === 'growing') { p.w = 2; S.water = Math.max(0, S.water - 1); }
    else if (p.state === 'ripe') harvest(S.sel);
    else if (p.state === 'dry') { p.state = 'empty'; }
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.msgT > 0) S.msgT -= dt;
    if (S.double > 0) S.double -= dt;
    var dx = M.stepX(), dy = M.stepY();
    if (dx) S.sel = (S.sel + (dx > 0 ? 1 : -1) + N) % N;
    if (dy) S.sel = (S.sel + (dy > 0 ? 3 : -3) + N) % N;
    if (I.pressed('ACT')) { S.acts++; act(); }

    for (var i = 0; i < N; i++) {
      var p = S.plots[i];
      if (p.state === 'growing') {
        p.grow += dt * (p.w > 0 ? 2.2 : 1) * C.pace;
        if (p.w > 0) p.w -= dt;
        if (p.grow >= (MODS.thirsty || 2) * 3) { p.state = 'ripe'; p.ripe = 7; A.play('key'); }
      } else if (p.state === 'ripe') {
        p.ripe -= dt;
        if (p.ripe <= 0) { p.state = 'dry'; p.ripe = 0; S.withered++; A.play('hurt'); }
      }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '밭을 모두 수확했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '수확', v: S.harvest + '개' }, { k: '시듦', v: S.withered + '개' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0f1508', '#060a04');
    ctx.fillStyle = 'rgba(60,90,40,0.35)'; ctx.fillRect(24, 60, E.W - 48, 270);
    for (var i = 0; i < N; i++) {
      var x = OX + (i % 3) * TW, y = OY + Math.floor(i / 3) * TH, p = S.plots[i];
      ctx.fillStyle = p.state === 'empty' ? 'rgba(90,70,40,0.55)' : 'rgba(70,110,50,0.75)';
      E.rr(ctx, x, y, TW - 10, TH - 10, 8); ctx.fill();
      ctx.strokeStyle = i === S.sel ? '#ffe066' : 'rgba(160,200,120,0.3)';
      ctx.lineWidth = i === S.sel ? 2.5 : 1; ctx.stroke();
      var cx = x + (TW - 10) / 2, cy = y + (TH - 10) / 2;
      if (p.state === 'growing') {
        var h = 6 + Math.min(30, p.grow * 14);
        ctx.strokeStyle = '#9ee06a'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(cx, cy + 12); ctx.lineTo(cx, cy + 12 - h); ctx.stroke();
        ctx.fillStyle = '#9ee06a';
        ctx.beginPath(); ctx.ellipse(cx - 8, cy + 4 - h / 2, 7, 4, -0.5, 0, 6.3); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 8, cy + 2 - h / 2, 7, 4, 0.5, 0, 6.3); ctx.fill();
        if (p.w > 0) E.txt(ctx, '💧', cx + 26, cy - 14, 10, '#7fe0ff', 'center', 700);
      } else if (p.state === 'ripe') {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#c9932f'; ctx.beginPath(); ctx.arc(cx, cy - 14, 5, 0, 6.3); ctx.fill();
        E.txt(ctx, '수확!', cx, cy + 30, 9, '#ffe066', 'center', 900);
        E.bar(ctx, cx - 20, cy + 20, 40, 3, Math.max(0, p.ripe) / 7, '#ff9f45');
      } else if (p.state === 'dry') {
        E.txt(ctx, '시듦', cx, cy + 4, 10, '#8a7a5a', 'center', 800);
      } else {
        E.txt(ctx, '심기', cx, cy + 4, 9, 'rgba(220,200,160,0.45)', 'center', 700);
      }
    }
    E.txt(ctx, '수확 ' + S.harvest + ' · 시듦 ' + S.withered, 12, 34, 10, '#9ee06a', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '밭 수확', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: OX + (S.sel % 3) * TW, y: OY + Math.floor(S.sel / 3) * TH, score: S.score,
      ev: S.ev, harvest: S.harvest, withered: S.withered, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.sel, S.harvest, S.withered, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '수확', v: S.harvest }, { k: '시듦', v: S.withered },
      { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; OBJ.win = false; OBJ.lose = false; ripeAll();
    FX.say('부활! 밭을 다시 가꿔요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var p = S.plots[S.sel];
        p.state = 'ripe'; p.ripe = 6;
        harvest(S.sel);
        return { ok: true, detail: '다 자란 작물 수확' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
