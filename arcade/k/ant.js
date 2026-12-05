/* 코어 32 · 개미 길 — 페로몬 길을 따라 먹이를 집까지 나른다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var NEST = { x: 56, y: 320 };

  function reset() {
    OBJ = M.objective(MODS.base || 850, 1);
    S = { x: 240, y: 230, food: [], carrying: null, trail: [], score: 0, ev: 0, got: 0,
      boost: 0, mag: 0, clear: 0, t: 0, actT: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    for (var i = 0; i < (MODS.food || 6); i++) {
      S.food.push({ x: 90 + Math.random() * (E.W - 160), y: 90 + Math.random() * (E.H - 170), r: 7 });
    }
    SK = M.skillbar(S, [
      { key: 'S1', name: '길 단축', cd: 8, run: function () { for (var i = 0; i < 12; i++) S.trail.push({ x: NEST.x + (S.x - NEST.x) * i / 12, y: NEST.y + (S.y - NEST.y) * i / 12, t: 20 }); } },
      { key: 'S2', name: '장애물 치우기', cd: 9, run: function () { S.clear = 5; } },
      { key: 'S3', name: '먹이 자석', cd: 8, run: function () { S.mag = 6; } },
      { key: 'S4', name: '전체 운반', cd: 14, run: function () { for (var i = 0; i < S.food.length; i++) { S.food[i].x = NEST.x + 14; S.food[i].y = NEST.y; } } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function onTrail(x, y) {
    for (var i = 0; i < S.trail.length; i++) if (E.dist(x, y, S.trail[i].x, S.trail[i].y) < 16) return true;
    return false;
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.boost > 0) S.boost -= dt;
    if (S.mag > 0) S.mag -= dt;
    if (S.clear > 0) S.clear -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var sp = 120 * C.pace * (onTrail(S.x, S.y) ? 1.5 : 1) * (S.carrying ? 0.85 : 1);
    S.x = Math.max(20, Math.min(E.W - 20, S.x + M.dirX() * sp * dt));
    S.y = Math.max(50, Math.min(E.H - 20, S.y + M.dirY() * sp * dt));

    S.actT -= dt;
    if (S.actT <= 0 && (M.dirX() || M.dirY())) { S.actT = 0.14; S.trail.push({ x: S.x, y: S.y, t: 7 }); }
    for (var i = S.trail.length - 1; i >= 0; i--) { S.trail[i].t -= dt; if (S.trail[i].t <= 0) S.trail.splice(i, 1); }

    if (I.pressed('ACT')) {
      S.acts++;
      if (S.carrying) { FX.text(S.x, S.y - 14, '먹이를 내려놨어요', '#ffd166'); S.food.push({ x: S.x, y: S.y, r: 7 }); S.carrying = null; }
      else {
        for (var k = 0; k < S.food.length; k++) {
          if (E.dist(S.x, S.y, S.food[k].x, S.food[k].y) < 18) { S.carrying = S.food.splice(k, 1)[0]; A.play('key'); break; }
        }
      }
    }
    if (S.mag > 0) {
      for (var m = 0; m < S.food.length; m++) {
        var f = S.food[m];
        if (E.dist(S.x, S.y, f.x, f.y) < 120) { f.x += (S.x - f.x) * 1.6 * dt; f.y += (S.y - f.y) * 1.6 * dt; }
      }
    }
    if (S.carrying) {
      S.carrying.x = S.x; S.carrying.y = S.y - 12;
      if (E.dist(S.x, S.y, NEST.x, NEST.y) < 30) {
        S.carrying = null; S.got++; S.ev++; S.score += 70; OBJ.add(70);
        FX.burst(NEST.x, NEST.y, '#7fe0a0', 12); A.play('win');
      }
    }
    if (!S.food.length && !S.carrying) {
      for (var q = 0; q < 3; q++) S.food.push({ x: 80 + Math.random() * (E.W - 160), y: 90 + Math.random() * (E.H - 170), r: 7 });
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '먹이를 모두 날랐어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '운반', v: S.got + '개' }, { k: '페로몬', v: S.trail.length + '점' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#12100a', '#070603');
    /* 집 */
    ctx.fillStyle = '#6b4a2a'; ctx.beginPath(); ctx.arc(NEST.x, NEST.y, 26, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#3a2612'; ctx.beginPath(); ctx.arc(NEST.x, NEST.y, 12, 0, 6.3); ctx.fill();
    E.txt(ctx, '집', NEST.x, NEST.y - 32, 9, '#e0b76a', 'center', 800);
    /* 페로몬 */
    for (var i = 0; i < S.trail.length; i++) {
      var tr = S.trail[i];
      ctx.fillStyle = 'rgba(224,183,106,' + Math.min(0.6, tr.t / 10) + ')';
      ctx.beginPath(); ctx.arc(tr.x, tr.y, 3, 0, 6.3); ctx.fill();
    }
    for (var k = 0; k < S.food.length; k++) {
      var f = S.food[k];
      ctx.fillStyle = '#9ee06a'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#4a7a2a'; ctx.fillRect(f.x - 2, f.y - 2, 4, 4);
    }
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = '#e0b76a';
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 6, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#2a1a08';
    ctx.beginPath(); ctx.arc(-9, 0, 5, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#2a1a08'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(2, 5); ctx.lineTo(6, 10); ctx.moveTo(-2, 5); ctx.lineTo(-6, 10); ctx.stroke();
    if (S.carrying) { ctx.fillStyle = '#9ee06a'; ctx.beginPath(); ctx.arc(0, -12, 6, 0, 6.3); ctx.fill(); }
    ctx.restore();
    E.txt(ctx, '운반 ' + S.got + ' · 페로몬 ' + S.trail.length, 12, 34, 10, '#e0b76a', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '개미 길', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, got: S.got,
      trail: S.trail.length, carrying: !!S.carrying, acts: S.acts, skills: S.skills, mode: C.mode,
      map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.got, S.ev, S.trail.length, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '운반', v: S.got }, { k: '페로몬', v: S.trail.length },
      { k: '들고 있음', v: S.carrying ? '예' : '아니오' }];
  }

  function revive() {
    S.done = false; S.boost = 4; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 먹이를 다시 날라요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        if (!S.food.length) S.food.push({ x: S.x, y: S.y, r: 7 });
        S.carrying = S.food.pop(); S.x = NEST.x + 4; S.y = NEST.y;
        return { ok: true, detail: '먹이를 집으로 운반' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
