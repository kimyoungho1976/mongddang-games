/* 코어 41 · 레시피 조합 — 주문서의 재료를 순서대로 넣어 요리를 완성한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var ING = [['🥚', '계란'], ['🍚', '밥'], ['🥕', '당근'], ['🧅', '양파'], ['🥩', '고기'], ['🌶', '고추']];
  var SPOTS = [];
  for (var q = 0; q < 6; q++) SPOTS.push({ x: 66 + (q % 3) * 116, y: 232 + Math.floor(q / 3) * 60 });

  function reset() {
    OBJ = M.objective(MODS.base || 850, 1);
    S = { sel: 0, order: [], idx: 0, done: 0, score: 0, ev: 0, perfect: 0, hint: 0,
      patience: 0, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    S.done = false;
    newOrder();
    SK = M.skillbar(S, [
      { key: 'S1', name: '순서 힌트', cd: 7, run: function () { S.hint = 6; } },
      { key: 'S2', name: '불 조절', cd: 8, run: function () { S.patience += 6; } },
      { key: 'S3', name: '재료 추가', cd: 9, run: function () { S.idx = Math.min(S.order.length, S.idx + 1); if (S.idx >= S.order.length) complete(); } },
      { key: 'S4', name: '자동 조리', cd: 15, run: function () { S.idx = S.order.length; complete(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function newOrder() {
    S.order = [];
    var n = 3 + Math.floor(Math.random() * 2);
    for (var i = 0; i < n; i++) S.order.push(Math.floor(Math.random() * ING.length));
    S.idx = 0; S.patience = 14;
  }

  function complete() {
    S.done2 = (S.done2 || 0) + 1;
    var gain = 120 + S.order.length * 20;
    S.score += gain; OBJ.add(gain); S.ev++; S.perfect++;
    FX.say('주문 완성! +' + gain, 1.6); A.play('win');
    newOrder();
  }

  function addIngredient(i) {
    if (S.order[S.idx] === i) {
      S.idx++; A.play('click');
      FX.burst(SPOTS[i].x, SPOTS[i].y, '#ffb86b', 8);
      if (S.idx >= S.order.length) complete();
    } else {
      S.idx = 0; S.score -= 20; OBJ.add(-20); A.play('hurt');
      FX.text(E.W / 2, 190, '순서가 달라요', '#ff8f9f');
    }
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.hint > 0) S.hint -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var sx = M.stepX(), sy = M.stepY();
    if (sx) S.sel = (S.sel + (sx > 0 ? 1 : -1) + 6) % 6;
    if (sy) S.sel = (S.sel + (sy > 0 ? 3 : -3) + 6) % 6;
    if (I.pressed('ACT')) { S.acts++; addIngredient(S.sel); }
    S.patience -= dt * C.pace;
    if (S.patience <= 0) { S.idx = 0; S.patience = 14; S.score -= 15; OBJ.add(-15); FX.text(E.W / 2, 170, '시간 초과', '#ff8f9f'); }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '주문을 모두 완성했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '완성', v: S.perfect + '접시' }, { k: '점수', v: E.fmt(S.score) }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#160f0a', '#080503');
    /* 주문서 */
    E.rr(ctx, 92, 56, E.W - 184, 96, 10); ctx.fillStyle = 'rgba(255,240,210,0.1)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,184,107,0.5)'; ctx.stroke();
    E.txt(ctx, '주문서', E.W / 2, 74, 10, '#ffd8a8', 'center', 800);
    for (var i = 0; i < S.order.length; i++) {
      var x = E.W / 2 - (S.order.length - 1) * 28 + i * 56, y = 112;
      ctx.fillStyle = i < S.idx ? 'rgba(127,224,160,0.3)' : 'rgba(255,255,255,0.08)';
      E.rr(ctx, x - 24, y - 24, 48, 46, 8); ctx.fill();
      E.txt(ctx, ING[S.order[i]][0], x, y + 6, 20, '#ffe9b8', 'center', 700);
      if (i === S.idx && S.hint > 0) { ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2; E.rr(ctx, x - 24, y - 24, 48, 46, 8); ctx.stroke(); }
    }
    /* 냄비 */
    ctx.fillStyle = '#3a3a48'; E.rr(ctx, 150, 168, 180, 40, 18); ctx.fill();
    ctx.fillStyle = '#2a2a34'; ctx.fillRect(160, 160, 160, 10);
    E.txt(ctx, '조리 ' + S.idx + '/' + S.order.length, E.W / 2, 194, 9, '#cfd8ff', 'center', 800);
    E.bar(ctx, 150, 208, 180, 5, S.idx / S.order.length, '#ffb86b');
    /* 재료 */
    for (var k = 0; k < ING.length; k++) {
      var sp = SPOTS[k];
      E.rr(ctx, sp.x - 30, sp.y - 24, 60, 48, 8);
      ctx.fillStyle = k === S.sel ? 'rgba(255,224,102,0.25)' : 'rgba(255,255,255,0.07)'; ctx.fill();
      ctx.strokeStyle = k === S.sel ? '#ffe066' : 'rgba(255,184,107,0.3)';
      ctx.lineWidth = k === S.sel ? 2.5 : 1; ctx.stroke();
      E.txt(ctx, ING[k][0], sp.x, sp.y - 2, 18, '#ffe9b8', 'center', 700);
      E.txt(ctx, ING[k][1], sp.x, sp.y + 14, 8, '#c9b090', 'center', 700);
    }
    E.txt(ctx, '완성 ' + S.perfect + ' · 남은 ' + Math.ceil(Math.max(0, S.patience)) + '초', 12, 34, 10, '#ffb86b', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '레시피 조합', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: SPOTS[S.sel].x, y: SPOTS[S.sel].y, score: S.score, ev: S.ev, idx: S.idx,
      perfect: S.perfect, sel: S.sel, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.sel, S.idx, S.perfect, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '완성', v: S.perfect },
      { k: '진행', v: S.idx + '/' + S.order.length }, { k: '시간', v: Math.ceil(Math.max(0, S.patience)) }];
  }

  function revive() {
    S.done = false; S.idx = 0; S.patience = 14; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 주문을 다시 받아요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.idx = S.order.length - 1;
        S.sel = S.order[S.idx];
        addIngredient(S.sel);
        return { ok: true, detail: '마지막 재료 투입 → 주문 완성' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
