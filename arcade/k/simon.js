/* 코어 19 · 순서 기억 — 불빛이 켜진 순서를 그대로 따라 누른다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var PADS = [
    { k: 'UP', x: 240, y: 108, c: '#ff6f7f' },
    { k: 'LEFT', x: 130, y: 196, c: '#7fe0a0' },
    { k: 'DOWN', x: 240, y: 284, c: '#6aa8ff' },
    { k: 'RIGHT', x: 350, y: 196, c: '#ffd166' }
  ];

  function reset() {
    OBJ = M.objective(MODS.base || 850, 1);
    S = { seq: [], idx: 0, state: 'show', showI: 0, showT: 0, lit: -1, round: 0,
      score: 0, ev: 0, lives: 3, slow: 0, auto: 0, acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0 };
    next();
    SK = M.skillbar(S, [
      { key: 'S1', name: '다시 보기', cd: 6, run: function () { replay(); } },
      { key: 'S2', name: '속도 늦추기', cd: 9, run: function () { S.slow = 8; } },
      { key: 'S3', name: '한 개 건너뛰기', cd: 12, run: function () { S.idx = Math.min(S.seq.length, S.idx + 1); checkRound(); } },
      { key: 'S4', name: '자동 입력', cd: 15, run: function () { S.auto = 5; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function next() {
    S.round++; S.roundT = 14;
    S.seq.push(Math.floor(Math.random() * 4));
    S.state = 'show'; S.showI = 0; S.showT = 0.5; S.idx = 0; S.lit = -1;
  }

  function replay() { S.state = 'show'; S.showI = 0; S.showT = 0.45; S.idx = 0; }

  function checkRound() {
    if (S.idx >= S.seq.length) {
      S.ev++; var gain = 40 + S.seq.length * 6;
      S.score += gain; OBJ.add(gain);
      FX.say('라운드 ' + S.round + ' 성공!', 1.2); A.play('win');
      next();
    }
  }

  function wrong() {
    A.play('hurt'); FX.burst(E.W / 2, E.H / 2, 'rgba(255,111,127,0.7)', 8);
    S.misses = (S.misses || 0) + 1;
    S.msg = '순서가 달라요 · 다시 보여줄게요'; S.msgT = 1.4;
    S.roundT = 14;
    replay();
  }

  function pressPad(i) {
    if (S.state !== 'input') return;
    S.lit = i;
    if (S.seq[S.idx] === i) { S.idx++; A.play('click'); checkRound(); }
    else wrong();
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.slow > 0) S.slow -= dt;
    if (S.auto > 0) {
      S.auto -= dt;
      if (S.state === 'input') pressPad(S.seq[S.idx]);
    }
    if (S.msgT > 0) S.msgT -= dt;
    if (S.state === 'input') {
      S.roundT = (S.roundT || 14) - dt;
      if (S.roundT <= 0) {
        S.lives--; S.roundT = 14; A.play('hurt');
        FX.text(E.W / 2, 90, '시간 초과!', '#ff8f9f');
        if (S.lives <= 0) { finish(false, '시간 안에 순서를 못 맞췄어요.'); return; }
        replay();
      }
    }
    if (S.state === 'show') {
      S.showT -= dt;
      if (S.showT <= 0) {
        S.showI++;
        S.lit = S.showI - 1 < S.seq.length ? S.seq[S.showI - 1] : -1;
        S.showT = (S.slow > 0 ? 0.8 : 0.48);
        if (S.showI > S.seq.length) { S.state = 'input'; S.idx = 0; S.lit = -1; }
      }
    }
    var keys = ['UP', 'LEFT', 'DOWN', 'RIGHT'];
    for (var ki = 0; ki < keys.length; ki++) {
      if (!I.pressed(keys[ki])) continue;
      S.presses = (S.presses || 0) + 1;
      S.lit = ki;
      if (S.state === 'input') pressPad(ki);
    }
    if (I.pressed('ACT')) { S.acts++; replay(); }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '순서를 모두 외웠어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '라운드', v: S.round }, { k: '길이', v: S.seq.length }, { k: '목숨', v: S.lives + '/3' }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0d1020', '#05060c');
    for (var i = 0; i < PADS.length; i++) {
      var p = PADS[i], on = S.lit === i;
      ctx.save();
      if (on) { ctx.shadowColor = p.c; ctx.shadowBlur = 24; }
      ctx.fillStyle = on ? p.c : 'rgba(255,255,255,0.07)';
      E.rr(ctx, p.x - 38, p.y - 34, 76, 68, 12); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = on ? '#ffffff' : p.c;
      ctx.globalAlpha = on ? 0.9 : 0.45; ctx.lineWidth = 2;
      E.rr(ctx, p.x - 38, p.y - 34, 76, 68, 12); ctx.stroke();
      ctx.globalAlpha = 1;
      E.txt(ctx, ['▲', '◀', '▼', '▶'][i], p.x, p.y + 8, 20, on ? '#0a0f1e' : p.c, 'center', 900);
    }
    E.txt(ctx, S.state === 'show' ? '잘 보세요…' : '따라 누르세요 (' + S.idx + '/' + S.seq.length + ')',
      E.W / 2, 52, 11, '#9ff5e6', 'center', 800);
    E.txt(ctx, '라운드 ' + S.round + ' · 목숨 ' + S.lives, 12, 34, 10, '#a48bff', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '순서 기억', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    var p = PADS[S.lit >= 0 ? S.lit : 0];
    return { x: p.x, y: p.y, score: S.score, ev: S.ev, round: S.round, len: S.seq.length,
      idx: S.idx, state: S.state, lives: S.lives, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.lit, S.round, S.idx, S.state, S.presses || 0, Math.round(S.roundT || 0), S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '라운드', v: S.round },
      { k: '순서', v: S.idx + '/' + S.seq.length }, { k: '목숨', v: S.lives + '/3', hot: S.lives <= 1 }];
  }

  function revive() {
    S.done = false; S.lives = 3; S.auto = 4; OBJ.win = false; OBJ.lose = false; replay();
    FX.say('부활! 순서를 다시 봐요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.state = 'input';
        for (var i = 0; i < S.seq.length; i++) { S.idx = i; pressPad(S.seq[i]); if (S.done) break; }
        return { ok: true, detail: '순서 전체 입력' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
