/* 코어 28 · 교차로 신호 — 신호를 바꿔 차량 흐름을 정리하고 충돌을 막는다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var BOX = { x1: 208, x2: 272, y1: 158, y2: 222 };
  var SPOTS = [{ x: 228, y: 300 }, { x: 252, y: 60 }, { x: 60, y: 180 }, { x: 420, y: 200 }];

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { sel: 0, phase: 'ns', cars: [], score: 0, ev: 0, passed: 0, crashes: 0,
      spawnT: 1, stop: 0, auto: 0, fast: 0, t: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    SK = M.skillbar(S, [
      { key: 'S1', name: '전체 정지', cd: 8, run: function () { S.stop = 3; } },
      { key: 'S2', name: '긴급 통과', cd: 9, run: function () { S.cars.forEach(function (c) { if (inBox(c)) c.boost = 2; }); } },
      { key: 'S3', name: '속도 통일', cd: 10, run: function () { S.fast = 5; } },
      { key: 'S4', name: '자동 신호', cd: 14, run: function () { S.auto = 8; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function inBox(c) { return c.x > BOX.x1 && c.x < BOX.x2 && c.y > BOX.y1 && c.y < BOX.y2; }
  function canGo(c) { return c.boost > 0 || S.stop <= 0 && ((c.axis === 'ns' && S.phase === 'ns') || (c.axis === 'ew' && S.phase === 'ew')); }

  function spawn() {
    var a = Math.floor(Math.random() * 4), axis = (a === 0 || a === 1) ? 'ns' : 'ew';
    var c = { axis: axis, id: Math.random(), boost: 0, passed: false };
    if (a === 0) { c.x = 228; c.y = 30; c.vx = 0; c.vy = 1; }
    else if (a === 1) { c.x = 252; c.y = 330; c.vx = 0; c.vy = -1; }
    else if (a === 2) { c.x = 40; c.y = 180; c.vx = 1; c.vy = 0; }
    else { c.x = 440; c.y = 200; c.vx = -1; c.vy = 0; }
    S.cars.push(c);
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.stop > 0) S.stop -= dt;
    if (S.auto > 0) {
      S.auto -= dt;
      var waitNs = S.cars.filter(function (c) { return c.axis === 'ns' && !inBox(c) && !canGo(c); }).length;
      if (waitNs > 2) S.phase = 'ew';
      else if (S.cars.filter(function (c) { return c.axis === 'ew' && !inBox(c) && !canGo(c); }).length > 2) S.phase = 'ns';
    }
    if (S.msgT > 0) S.msgT -= dt;
    var dx = M.stepX(), dy = M.stepY();
    if (dx) S.sel = (S.sel + (dx > 0 ? 1 : -1) + 4) % 4;
    if (dy) S.sel = (S.sel + (dy > 0 ? 1 : -1) + 4) % 4;
    if (I.pressed('ACT')) {
      S.acts++;
      if (S.sel < 2) S.phase = 'ns'; else S.phase = 'ew';
      A.play('click');
      S.msg = (S.phase === 'ns' ? '남북 ' : '동서 ') + '신호'; S.msgT = 1;
    }

    S.spawnT -= dt * C.pace;
    if (S.spawnT <= 0 && S.cars.length < (MODS.cars || 12)) { S.spawnT = 1.4 / C.pace; spawn(); }
    var i, j;
    for (i = S.cars.length - 1; i >= 0; i--) {
      var c = S.cars[i];
      if (c.boost > 0) c.boost -= dt;
      var go = canGo(c) || inBox(c);
      /* 신호 대기: 박스 앞에서 정지 */
      if (c.axis === 'ns' && c.vy > 0 && !canGo(c) && c.y > BOX.y1 - 26 && c.y < BOX.y1) go = false;
      if (c.axis === 'ns' && c.vy < 0 && !canGo(c) && c.y < BOX.y2 + 26 && c.y > BOX.y2) go = false;
      if (c.axis === 'ew' && c.vx > 0 && !canGo(c) && c.x > BOX.x1 - 26 && c.x < BOX.x1) go = false;
      if (c.axis === 'ew' && c.vx < 0 && !canGo(c) && c.x < BOX.x2 + 26 && c.x > BOX.x2) go = false;
      var sp = (S.fast > 0 ? 92 : 66) * C.pace;
      if (go && S.stop <= 0) { c.x += c.vx * sp * dt; c.y += c.vy * sp * dt; }
      if (c.x < -30 || c.x > E.W + 30 || c.y < -30 || c.y > E.H + 30) {
        S.cars.splice(i, 1); S.passed++; S.ev++; S.score += 20; OBJ.add(20);
      }
    }
    /* 충돌 */
    for (i = 0; i < S.cars.length; i++) {
      for (j = i + 1; j < S.cars.length; j++) {
        var a = S.cars[i], b = S.cars[j];
        if (a.axis === b.axis) continue;
        if (E.dist(a.x, a.y, b.x, b.y) < 22) {
          S.crashes++; S.score -= 40; OBJ.add(-40); A.play('hurt');
          FX.burst((a.x + b.x) / 2, (a.y + b.y) / 2, '#ff6f7f', 16);
          S.cars.splice(Math.max(i, j), 1); S.cars.splice(Math.min(i, j), 1);
          i = -1; break;
        }
      }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '교차로를 정리했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '통과', v: S.passed + '대' }, { k: '사고', v: S.crashes + '건' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0c0c14', '#050508');
    /* 도로 */
    ctx.fillStyle = 'rgba(80,90,120,0.55)'; ctx.fillRect(206, 0, 68, E.H); ctx.fillRect(0, 156, E.W, 68);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.setLineDash([10, 10]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(240, 0); ctx.lineTo(240, 152); ctx.moveTo(240, 228); ctx.lineTo(240, E.H);
    ctx.moveTo(0, 190); ctx.lineTo(204, 190); ctx.moveTo(276, 190); ctx.lineTo(E.W, 190); ctx.stroke();
    ctx.setLineDash([]);
    /* 신호 */
    for (var i = 0; i < 4; i++) {
      var s = SPOTS[i], on = (i < 2 ? S.phase === 'ns' : S.phase === 'ew');
      ctx.fillStyle = i === S.sel ? 'rgba(255,224,102,0.9)' : 'rgba(30,40,60,0.9)';
      ctx.beginPath(); ctx.arc(s.x, s.y, 15, 0, 6.3); ctx.fill();
      ctx.fillStyle = on ? '#7fe0a0' : '#ff6f7f';
      ctx.beginPath(); ctx.arc(s.x, s.y, 7, 0, 6.3); ctx.fill();
    }
    for (i = 0; i < S.cars.length; i++) {
      var c = S.cars[i];
      ctx.save(); ctx.translate(c.x, c.y);
      if (c.axis === 'ns') { ctx.fillStyle = c.vy > 0 ? '#6aa8ff' : '#a48bff'; E.rr(ctx, -8, -14, 16, 28, 4); }
      else { ctx.fillStyle = c.vx > 0 ? '#7fe0a0' : '#ffb86b'; E.rr(ctx, -14, -8, 28, 16, 4); }
      ctx.fill(); ctx.restore();
    }
    E.txt(ctx, S.phase === 'ns' ? '남북 신호' : '동서 신호', 240, 46, 12, '#ffe066', 'center', 900);
    E.txt(ctx, '통과 ' + S.passed + ' · 사고 ' + S.crashes, 12, 34, 10, '#ffd166', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '교차로 신호', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: SPOTS[S.sel].x, y: SPOTS[S.sel].y, score: S.score, ev: S.ev, passed: S.passed,
      crashes: S.crashes, cars: S.cars.length, phase: S.phase, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.sel, S.phase, S.passed, S.crashes, S.cars.length, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '통과', v: S.passed }, { k: '사고', v: S.crashes, hot: S.crashes > 2 },
      { k: '신호', v: S.phase === 'ns' ? '남북' : '동서' }];
  }

  function revive() {
    S.done = false; S.crashes = Math.max(0, S.crashes - 2); S.stop = 2; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 신호를 다시 잡아요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.cars.push({ x: 518, y: 180, vx: 1, vy: 0, axis: 'ew', boost: 0 });
        S.phase = 'ew';
        return { ok: true, detail: '차량 투입 + 신호 전환' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
