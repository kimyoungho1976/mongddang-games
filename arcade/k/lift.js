/* 코어 29 · 엘리베이터 배차 — 엘리베이터를 보내 승객 대기시간을 줄인다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var FLOORS = 6, TOP = 88, GAP = 40, X1 = 168, X2 = 288;

  function fy(f) { return TOP + (FLOORS - 1 - f) * GAP; }

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { sel: 0, pick: 0, elev: [{ f: 0, target: 0, riders: [], dir: 0 }, { f: 3, target: 3, riders: [], dir: 0 }],
      riders: [], score: 0, ev: 0, delivered: 0, wait: 0, spawnT: 1.2, auto: 0, express: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0 };
    SK = M.skillbar(S, [
      { key: 'S1', name: '전층 호출', cd: 9, run: function () { S.riders.forEach(function (r) { r.wait = Math.max(0, r.wait - 6); }); S.express = 4; } },
      { key: 'S2', name: '특급 배차', cd: 10, run: function () { S.express = 6; } },
      { key: 'S3', name: '대기 단축', cd: 8, run: function () { S.riders.forEach(function (r) { r.wait = Math.max(0, r.wait - 8); }); S.score += 20; OBJ.add(20); } },
      { key: 'S4', name: '자동 배차', cd: 15, run: function () { S.auto = 8; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function dispatch(floor) {
    var best = null, bd = 99;
    for (var i = 0; i < S.elev.length; i++) {
      var d = Math.abs(S.elev[i].f - floor) + S.elev[i].riders.length * 0.6;
      if (d < bd) { bd = d; best = S.elev[i]; }
    }
    if (best) { best.target = floor; A.play('click'); }
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.auto > 0) {
      S.auto -= dt;
      if (S.riders.length) {
        var rf = S.riders[0].floor;
        if (S.t - (S.autoT || 0) > 0.8) { dispatch(rf); S.autoT = S.t; }
      }
    }
    if (S.express > 0) S.express -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var dy = M.stepY(), dxx = M.stepX();
    if (dy) S.sel = Math.max(0, Math.min(FLOORS - 1, S.sel + (dy > 0 ? -1 : 1)));
    if (dxx) S.pick = dxx > 0 ? 1 : 0;
    if (I.pressed('ACT')) { S.acts++; S.elev[S.pick].target = S.sel; S.msg = S.sel + '층 호출'; S.msgT = 1; }

    S.spawnT -= dt * C.pace;
    if (S.spawnT <= 0 && S.riders.length < (MODS.riders || 10)) {
      S.spawnT = (2.2 / C.pace);
      var from = Math.floor(Math.random() * FLOORS), to = Math.floor(Math.random() * FLOORS);
      if (from !== to) S.riders.push({ floor: from, to: to, wait: 0 });
    }
    for (var r = S.riders.length - 1; r >= 0; r--) {
      S.riders[r].wait += dt;
      if (S.riders[r].wait > 18) { S.riders.splice(r, 1); S.score -= 20; OBJ.add(-20); S.wait++; }
    }
    for (var i = 0; i < S.elev.length; i++) {
      var e = S.elev[i];
      var sp = 3.2 * (S.express > 0 ? 1.5 : 1);
      if (Math.abs(e.f - e.target) > 0.05) {
        e.dir = e.target > e.f ? 1 : -1;
        e.f += e.dir * sp * dt;
        if ((e.dir > 0 && e.f > e.target) || (e.dir < 0 && e.f < e.target)) e.f = e.target;
      } else {
        e.f = e.target; e.dir = 0;
        /* 하차 */
        for (var k = e.riders.length - 1; k >= 0; k--) {
          if (e.riders[k].to === Math.floor(e.f + 0.01)) {
            e.riders.splice(k, 1); S.delivered++; S.ev++; S.score += 40; OBJ.add(40);
            FX.burst(X1 + 40 + i * 60, fy(Math.floor(e.f)), '#7fe0a0', 8);
          }
        }
        /* 승차 */
        for (var w = S.riders.length - 1; w >= 0; w--) {
          if (S.riders[w].floor === Math.floor(e.f + 0.01) && e.riders.length < 4) {
            e.riders.push(S.riders.splice(w, 1)[0]);
          }
        }
        if (e.riders.length) e.target = e.riders[0].to;
      }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '승객을 모두 옮겼어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '태움', v: S.delivered + '명' }, { k: '이탈', v: S.wait + '명' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0a1020', '#04060c');
    /* 건물 */
    for (var f = 0; f < FLOORS; f++) {
      var y = fy(f);
      ctx.fillStyle = f === S.sel ? 'rgba(255,224,102,0.12)' : 'rgba(120,150,230,0.06)';
      ctx.fillRect(40, y - 16, E.W - 80, 34);
      E.txt(ctx, f + '층', 56, y + 4, 10, f === S.sel ? '#ffe066' : '#7d8cb5', 'left', 800);
      if (f === S.sel) { ctx.strokeStyle = 'rgba(255,224,102,0.5)'; ctx.lineWidth = 1; ctx.strokeRect(40, y - 16, E.W - 80, 34); }
      /* 대기 승객 */
      var n = 0;
      for (var i = 0; i < S.riders.length; i++) {
        if (S.riders[i].floor === f && n < 4) {
          ctx.fillStyle = S.riders[i].wait > 12 ? '#ff6f7f' : '#ffd166';
          ctx.beginPath(); ctx.arc(376 + n * 18, y, 6, 0, 6.3); ctx.fill();
          n++;
        }
      }
    }
    /* 엘리베이터 */
    for (var e = 0; e < S.elev.length; e++) {
      var el = S.elev[e], ex = X1 + e * 62;
      ctx.fillStyle = el.riders.length ? '#7fe0a0' : '#6aa8ff';
      E.rr(ctx, ex, fy(el.f) - 13, 44, 26, 4); ctx.fill();
      ctx.fillStyle = '#dff0ff'; ctx.fillRect(ex + 16, fy(el.f) - 5, 12, 8);
      E.txt(ctx, String(el.riders.length), ex + 22, fy(el.f) + 4, 9, '#04101f', 'center', 900);
    }
    E.txt(ctx, '태움 ' + S.delivered + ' · 이탈 ' + S.wait, 12, 34, 10, '#6aa8ff', 'left', 800);
    E.txt(ctx, 'W/S 층 선택 · Space 호출', E.W / 2, 46, 9, '#93a1c9', 'center', 700);
    FX.draw(ctx);
    M.chrome(ctx, '엘리베이터 배차', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: X1 + S.pick * 62 + 20, y: fy(S.sel), score: S.score, ev: S.ev, delivered: S.delivered, wait: S.wait,
      riders: S.riders.length, elevator: Math.round(S.elev[0].f * 10), acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.sel, S.pick, S.delivered, S.wait, S.riders.length, Math.round(S.elev[0].f * 10), S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '태움', v: S.delivered }, { k: '이탈', v: S.wait, hot: S.wait > 2 },
      { k: '대기', v: S.riders.length }];
  }

  function revive() {
    S.done = false; S.wait = Math.max(0, S.wait - 2); S.express = 4; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 배차를 다시 시작해요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var e = S.elev[0];
        e.f = 2; e.target = 2; e.riders = [{ floor: 2, to: 2, wait: 0 }];
        return { ok: true, detail: '승객 하차 대기' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
