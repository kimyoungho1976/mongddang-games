/* 코어 35 · 릴 정렬 — 돌아가는 릴을 멈춰 같은 심볼을 한 줄로 맞춘다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var SYM = ['🍒', '🔔', '⭐', '💎', '🍀', '7'];
  var COL = ['#ff6f7f', '#ffd166', '#7fe0ff', '#a48bff', '#7fe0a0', '#ffffff'];

  function reset() {
    OBJ = M.objective(MODS.base || 850, 1);
    S = { reels: [], sel: 1, spins: 0, stops: 0, score: 0, ev: 0, lines: 0, lines2: 0,
      hold: 0, nudge: 0, t: 0, wait: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    for (var i = 0; i < 3; i++) S.reels.push({ pos: Math.random() * 6, speed: 9 + i * 1.4, stopped: false, idx: 0 });
    SK = M.skillbar(S, [
      { key: 'S1', name: '한 칸 이동', cd: 6, run: function () { var r = S.reels[S.sel]; r.idx = (r.idx + 1) % SYM.length; r.pos = r.idx; } },
      { key: 'S2', name: '릴 고정', cd: 8, run: function () { S.reels.forEach(function (r) { r.stopped = true; r.idx = Math.floor(r.pos) % SYM.length; }); judge(); } },
      { key: 'S3', name: '심볼 교체', cd: 9, run: function () { var r = S.reels[S.sel]; r.idx = (r.idx + 2) % SYM.length; r.pos = r.idx; r.stopped = true; } },
      { key: 'S4', name: '전체 정렬', cd: 16, run: function () { var v = Math.floor(S.reels[0].pos) % SYM.length; S.reels.forEach(function (r) { r.stopped = true; r.pos = v; r.idx = v; }); judge(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function judge() {
    if (!S.reels.every(function (r) { return r.stopped; })) return;
    var a = S.reels[0].idx, b = S.reels[1].idx, c = S.reels[2].idx;
    var gain = 0;
    if (a === b && b === c) { gain = 150; S.lines++; }
    else if (a === b || b === c || a === c) { gain = 45; S.lines2++; }
    else gain = 8;
    S.score += gain; OBJ.add(gain); S.ev++; S.stops++;
    FX.text(E.W / 2, 236, a === b && b === c ? '잭팟 +150' : '+' + gain, a === b && b === c ? '#ffe066' : '#ffe9b8');
    A.play(a === b && b === c ? 'win' : 'coin');
    S.wait = 1.3;
  }

  function respin() {
    for (var i = 0; i < 3; i++) S.reels[i].stopped = false;
    S.spins++;
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.msgT > 0) S.msgT -= dt;
    var sx = M.stepX();
    if (sx) S.sel = Math.max(0, Math.min(2, S.sel + sx));
    if (I.pressed('ACT')) {
      S.acts++;
      var r = S.reels[S.sel];
      if (!r.stopped) { r.stopped = true; r.idx = Math.floor(r.pos) % SYM.length; A.play('click'); judge(); }
      else { r.stopped = false; }
    }
    for (var i = 0; i < 3; i++) {
      var rl = S.reels[i];
      if (!rl.stopped) rl.pos = (rl.pos + rl.speed * C.pace * dt) % SYM.length;
    }
    if (S.wait > 0) {
      S.wait -= dt;
      if (S.wait <= 0) respin();
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '잭팟을 터뜨렸어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '잭팟', v: S.lines }, { k: '두 줄', v: S.lines2 }, { k: '판', v: S.stops }] });
  }

  function drawReel(ctx, i) {
    var r = S.reels[i], x = 106 + i * 92, y = 96, w = 80, h = 120;
    E.rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = i === S.sel ? 'rgba(255,224,102,0.16)' : 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.strokeStyle = i === S.sel ? '#ffe066' : 'rgba(160,180,255,0.3)';
    ctx.lineWidth = i === S.sel ? 2.5 : 1; ctx.stroke();
    var idx = Math.floor(r.pos) % SYM.length;
    var frac = r.pos - Math.floor(r.pos);
    var nextIdx = (idx + 1) % SYM.length;
    ctx.save();
    ctx.beginPath(); ctx.rect(x + 2, y + 2, w - 4, h - 4); ctx.clip();
    E.txt(ctx, SYM[idx], x + w / 2, y + 56 - frac * 70, 34, COL[idx], 'center', 700);
    E.txt(ctx, SYM[nextIdx], x + w / 2, y + 126 - frac * 70, 34, COL[nextIdx], 'center', 700);
    ctx.restore();
    /* 라인 */
    ctx.strokeStyle = 'rgba(255,224,102,0.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(60, y + 54); ctx.lineTo(E.W - 60, y + 54); ctx.stroke();
    if (r.stopped) { ctx.strokeStyle = '#7fe0a0'; ctx.lineWidth = 2; ctx.strokeRect(x + 2, y + 2, w - 4, h - 4); }
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#140a18', '#07030a');
    E.rr(ctx, 70, 66, E.W - 140, 184, 14); ctx.fillStyle = 'rgba(40,20,50,0.85)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.4)'; ctx.stroke();
    for (var i = 0; i < 3; i++) drawReel(ctx, i);
    E.txt(ctx, S.reels[S.sel].stopped ? 'Space 로 다시 돌리기' : 'Space 로 멈추기', E.W / 2, 272, 10, '#ffe9b8', 'center', 800);
    E.txt(ctx, 'A/D 릴 선택', E.W / 2, 288, 9, '#93a1c9', 'center', 700);
    E.txt(ctx, '잭팟 ' + S.lines + ' · 두 줄 ' + S.lines2, 12, 34, 10, '#ffd166', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '릴 정렬', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: 106 + S.sel * 92 + 40, y: 96, score: S.score, ev: S.ev, lines: S.lines,
      lines2: S.lines2, sel: S.sel, pos: S.reels.map(function (r) { return Math.round(r.pos * 100); }).join('/'),
      acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [S.sel, S.ev, S.lines, S.lines2, S.score, S.reels.map(function (r) { return r.stopped ? 'S' : Math.round(r.pos * 100); }).join('/'), S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '잭팟', v: S.lines }, { k: '두 줄', v: S.lines2 },
      { k: '릴', v: S.sel + 1 + '번' }];
  }

  function revive() {
    S.done = false; S.wait = 0.4; respin(); OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 릴을 다시 돌려요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var v = 3;
        S.reels.forEach(function (r) { r.stopped = true; r.pos = v; r.idx = v; });
        judge();
        return { ok: true, detail: '세 릴 같은 심볼 정지' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
