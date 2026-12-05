/* 코어 02 · 빛 굴절실 — 거울 드론을 움직여 레이저를 수정에 맞춘다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var F, S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 900, 1);
    var n = MODS.mirrors ? Math.max(3, Math.min(5, Math.round(MODS.mirrors / 2))) : 3;
    S = {
      x: 180, y: 200, ang: 45, mirrors: [], crystals: [], beams: [], t: 0,
      score: 0, ev: 0, hits: 0, acts: 0, skills: 0, lastSkill: '', done: false,
      split: 0, freeze: 0, msg: '', msgT: 0
    };
    for (var i = 0; i < n; i++) {
      var c = F.freeCell();
      S.crystals.push({ x: c.x, y: c.y, charge: 0, r: 10 });
    }
    SK = M.skillbar(S, [
      { key: 'S1', name: '빛 확산', cd: 9, run: function () { S.split = 6; } },
      { key: 'S2', name: '시간 정지', cd: 12, run: function () { S.freeze = 5; } },
      { key: 'S3', name: '거울 설치', cd: 8, run: function () { if (S.mirrors.length < 3) S.mirrors.push({ x: S.x, y: S.y, ang: S.ang }); } },
      { key: 'S4', name: '광선 폭발', cd: 16, run: function () { S.crystals.forEach(function (c) { c.charge = Math.min(100, c.charge + 60); }); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function segDist(px, py, ax, ay, bx, by) {
    var vx = bx - ax, vy = by - ay;
    var t = ((px - ax) * vx + (py - ay) * vy) / ((vx * vx + vy * vy) || 1);
    t = Math.max(0, Math.min(1, t));
    var dx = px - (ax + t * vx), dy = py - (ay + t * vy);
    return Math.sqrt(dx * dx + dy * dy);
  }

  function refl(dx, dy, angDeg) {
    var a = angDeg * Math.PI / 180, nx = Math.cos(a), ny = Math.sin(a);
    var dot = dx * nx + dy * ny;
    return { x: dx - 2 * dot * nx, y: dy - 2 * dot * ny };
  }

  function trace(ox, oy, dx, dy, out) {
    var x = ox, y = oy, pts = [{ x: x, y: y }];
    for (var step = 0; step < 520; step++) {
      x += dx * 3; y += dy * 3;
      if (x < 8 || y < 26 || x > E.W - 8 || y > E.H - 8) break;
      var blocked = false;
      for (var w = 0; w < F.walls.length; w++) {
        var w0 = F.walls[w];
        if (x > w0.x && x < w0.x + w0.w && y > w0.y && y < w0.y + w0.h) { blocked = true; break; }
      }
      if (blocked) break;
      var hit = null;
      if (E.dist(x, y, S.x, S.y) < 11) hit = S;
      else for (var m = 0; m < S.mirrors.length; m++) {
        if (E.dist(x, y, S.mirrors[m].x, S.mirrors[m].y) < 10) { hit = S.mirrors[m]; break; }
      }
      if (hit) {
        pts.push({ x: x, y: y });
        out.push(pts);
        var r = refl(dx, dy, hit.ang);
        if (Math.abs(r.x - dx) < 0.01 && Math.abs(r.y - dy) < 0.01) return;
        trace(x + r.x * 4, y + r.y * 4, r.x, r.y, out);
        return;
      }
    }
    pts.push({ x: x, y: y });
    out.push(pts);
  }

  function beams() {
    var out = [];
    trace(18, 52, 1, 0, out);
    if (S.split > 0) {
      var a1 = refl(1, 0, 90 + 14), a2 = refl(1, 0, 90 - 14);
      trace(18, 52, a1.x, a1.y, out);
      trace(18, 52, a2.x, a2.y, out);
    }
    return out;
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.split > 0) S.split -= dt;
    if (S.freeze > 0) S.freeze -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    M.move(S, dt, { speed: 138, r: 8, walls: F.walls });
    if (I.pressed('ACT')) { S.acts++; S.ang = (S.ang + 45) % 360; S.msg = '거울 ' + S.ang + '°'; S.msgT = 0.8; }

    S.beams = beams();
    /* 빛이 수정에 닿는지 */
    for (var i = 0; i < S.crystals.length; i++) {
      var c = S.crystals[i], lit = false;
      for (var b = 0; b < S.beams.length && !lit; b++) {
        var pts = S.beams[b];
        for (var p = 0; p < pts.length - 1 && !lit; p++) {
          if (segDist(c.x, c.y, pts[p].x, pts[p].y, pts[p + 1].x, pts[p + 1].y) < c.r + 2) lit = true;
        }
      }
      if (lit) {
        c.charge = Math.min(100, c.charge + dt * 55 * (S.split > 0 ? 1.6 : 1));
        if (c.charge >= 100) {
          c.charge = 0; S.hits++; S.ev++; S.score += 250; OBJ.add(250);
          FX.burst(c.x, c.y, '#ffe9b8', 14); FX.text(c.x, c.y - 12, '+250', '#ffe9b8');
          var nc = F.freeCell(); c.x = nc.x; c.y = nc.y;
          A.play('coin');
        }
      } else if (S.freeze <= 0) {
        c.charge = Math.max(0, c.charge - dt * 7);
      }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '모든 수정에 빛이 닿았어요!'); return; }
    if (OBJ.lose) { finish(false, '빛이 약해졌어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '수정', v: S.hits + '개' }, { k: '거울 각도', v: S.ang + '°' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#101018', '#06060c');
    F.draw(ctx);
    /* 광선 */
    var b, p;
    for (b = 0; b < S.beams.length; b++) {
      var pts = S.beams[b];
      ctx.save();
      ctx.strokeStyle = (b === 0 ? '#ffd166' : 'rgba(255,209,102,0.5)');
      ctx.lineWidth = b === 0 ? 2.5 : 1.4;
      ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
      for (p = 1; p < pts.length; p++) ctx.lineTo(pts[p].x, pts[p].y);
      ctx.stroke(); ctx.restore();
    }
    /* 이미터 */
    ctx.fillStyle = '#ffe9b8'; ctx.fillRect(12, 46, 10, 12);
    E.txt(ctx, '빛', 17, 40, 8, '#ffd166', 'center', 800);
    /* 수정 */
    for (var i = 0; i < S.crystals.length; i++) {
      var c = S.crystals[i];
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(S.t * 1.2);
      ctx.fillStyle = c.charge > 0 ? '#7fe0ff' : '#39507a';
      ctx.beginPath();
      for (var k = 0; k < 6; k++) { var a = k / 6 * Math.PI * 2; ctx.lineTo(Math.cos(a) * c.r, Math.sin(a) * c.r); }
      ctx.closePath(); ctx.fill(); ctx.restore();
      M.glowDot(ctx, c.x, c.y, 3, '#7fe0ff', 0.25);
      E.bar(ctx, c.x - 14, c.y + 14, 28, 3, c.charge / 100, '#7fe0ff');
    }
    /* 거울 */
    for (var m = 0; m < S.mirrors.length; m++) drawMirror(ctx, S.mirrors[m], '#6aa8ff');
    drawMirror(ctx, S, '#48e3c3');
    FX.draw(ctx);
    M.chrome(ctx, '빛 굴절실', OBJ, SK);
    if (S.msgT > 0) E.txt(ctx, S.msg, 12, 34, 10, '#9ff5e6', 'left', 700);
    if (S.split > 0) E.txt(ctx, '확산 ' + S.split.toFixed(1) + 's', 300, 34, 9, '#ffd166', 'left', 700);
  }

  function drawMirror(ctx, m, color) {
    ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(m.ang * Math.PI / 180);
    ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-11, -2); ctx.lineTo(11, -2); ctx.stroke();
    ctx.restore();
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    var ch = 0;
    for (var i = 0; i < S.crystals.length; i++) ch += Math.round(S.crystals[i].charge);
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, hits: S.hits,
      charge: ch, ang: S.ang, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.hits, S.score, ch, S.ang, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '수정', v: S.hits + '개' }, { k: '거울', v: S.ang + '°' }, { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; OBJ.win = false; OBJ.lose = false;
    S.crystals.forEach(function (c) { c.charge = 0; });
    FX.say('부활! 빛을 다시 이어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var c = S.crystals[0];
        c.x = 90; c.y = 52; c.charge = 99; S.freeze = 0;
        return { ok: true, detail: '수정을 광선 위에 놓음' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
