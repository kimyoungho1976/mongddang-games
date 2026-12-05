/* 코어 22 · 퍼팅 — 장애물을 넘겨 공을 홀에 넣는다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var F, S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 900, 1);
    S = { ball: { x: 240, y: 310, vx: 0, vy: 0, moving: false }, hole: null, ang: 0, power: 0,
      charging: false, strokes: 0, holes: 0, score: 0, ev: 0, guide: 0, trick: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0 };
    placeHole();
    SK = M.skillbar(S, [
      { key: 'S1', name: '가이드 라인', cd: 7, run: function () { S.guide = 6; } },
      { key: 'S2', name: '바람 고정', cd: 8, run: function () { S.wind = 0; } },
      { key: 'S3', name: '파워 부스트', cd: 9, run: function () { S.power = 1; } },
      { key: 'S4', name: '자동 퍼트', cd: 13, run: function () { autoPutt(); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function placeHole() {
    var c = F.freeCell();
    S.hole = { x: Math.max(60, Math.min(E.W - 60, c.x)), y: Math.max(70, Math.min(230, c.y)), r: 11 };
    S.strokes = 0;
  }

  function autoPutt() {
    var b = S.ball, dx = S.hole.x - b.x, dy = S.hole.y - b.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    b.vx = dx / d * 220; b.vy = dy / d * 220; b.moving = true; S.strokes++;
  }
  function putt() {
    var b = S.ball;
    if (b.moving) return;
    var sp = 90 + S.power * 320;
    b.vx = Math.sin(S.ang) * sp; b.vy = -Math.cos(S.ang) * sp;
    b.moving = true; S.strokes++; A.play('click');
  }

  function holeIn() {
    var gain = Math.max(40, 160 - S.strokes * 20);
    S.score += gain; OBJ.add(gain); S.ev++; S.holes++;
    FX.burst(S.hole.x, S.hole.y, '#ffd166', 14);
    FX.text(S.hole.x, S.hole.y - 18, '+' + gain, '#ffe9b8');
    A.play('win');
    S.ball.x = 240; S.ball.y = 310; S.ball.vx = S.ball.vy = 0; S.ball.moving = false;
    placeHole();
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.guide > 0) S.guide -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var b = S.ball;
    S.ang = Math.max(-1.1, Math.min(1.1, S.ang + M.dirX() * 0.9 * dt));
    if (!b.moving) S.power = Math.max(0, Math.min(1, S.power - M.dirY() * 0.9 * dt));
    if (I.pressed('ACT')) { S.acts++; if (!b.moving) S.charging = true; }
    if (b.moving) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.vx *= 0.988; b.vy *= 0.988;
      /* 벽 반사 */
      if (b.x < 20) { b.x = 20; b.vx = Math.abs(b.vx) * 0.7; }
      if (b.x > E.W - 20) { b.x = E.W - 20; b.vx = -Math.abs(b.vx) * 0.7; }
      if (b.y < 40) { b.y = 40; b.vy = Math.abs(b.vy) * 0.7; }
      if (b.y > E.H - 16) { b.y = E.H - 16; b.vy = -Math.abs(b.vy) * 0.7; }
      for (var i = 0; i < F.walls.length; i++) {
        var w0 = F.walls[i];
        if (b.x > w0.x - 6 && b.x < w0.x + w0.w + 6 && b.y > w0.y - 6 && b.y < w0.y + w0.h + 6) {
          var l = b.x - w0.x, r = w0.x + w0.w - b.x, tp = b.y - w0.y, bt = w0.y + w0.h - b.y;
          var mn = Math.min(l, r, tp, bt);
          if (mn === l) { b.x = w0.x - 6; b.vx = -Math.abs(b.vx) * 0.7; }
          else if (mn === r) { b.x = w0.x + w0.w + 6; b.vx = Math.abs(b.vx) * 0.7; }
          else if (mn === tp) { b.y = w0.y - 6; b.vy = -Math.abs(b.vy) * 0.7; }
          else { b.y = w0.y + w0.h + 6; b.vy = Math.abs(b.vy) * 0.7; }
        }
      }
      if (E.dist(b.x, b.y, S.hole.x, S.hole.y) < 12) holeIn();
      if (Math.abs(b.vx) + Math.abs(b.vy) < 8) { b.vx = b.vy = 0; b.moving = false; if (S.strokes >= 6) placeHole(); }
    }
    if (S.charging && !I.down('ACT')) { S.charging = false; putt(); }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '홀을 모두 돌았어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '홀', v: S.holes + '개' }, { k: '타수', v: S.strokes }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#08160c', '#040a06');
    /* 그린 */
    ctx.fillStyle = 'rgba(80,180,120,0.13)'; ctx.fillRect(20, 40, E.W - 40, E.H - 60);
    for (var i = 0; i < 8; i++) {
      ctx.strokeStyle = 'rgba(160,255,190,0.06)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(240, 190, 60 + i * 26, 0, 6.3); ctx.stroke();
    }
    F.draw(ctx);
    /* 홀 */
    ctx.fillStyle = '#04120a'; ctx.beginPath(); ctx.arc(S.hole.x, S.hole.y, S.hole.r, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(S.hole.x, S.hole.y, S.hole.r + 3, 0, 6.3); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(S.hole.x, S.hole.y - 22); ctx.lineTo(S.hole.x, S.hole.y - 14); ctx.stroke();
    /* 공 */
    ctx.fillStyle = '#f4f8ff'; ctx.beginPath(); ctx.arc(S.ball.x, S.ball.y, 7, 0, 6.3); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.arc(S.ball.x + 2, S.ball.y + 2, 2.4, 0, 6.3); ctx.fill();
    /* 조준 */
    if (!S.ball.moving) {
      var len = 40 + S.power * 90;
      ctx.strokeStyle = 'rgba(255,209,102,0.85)'; ctx.lineWidth = 2; ctx.setLineDash([5, 5]);
      ctx.beginPath(); ctx.moveTo(S.ball.x, S.ball.y);
      ctx.lineTo(S.ball.x + Math.sin(S.ang) * len, S.ball.y - Math.cos(S.ang) * len); ctx.stroke();
      ctx.setLineDash([]);
      if (S.guide > 0) {
        ctx.strokeStyle = 'rgba(127,224,255,0.35)';
        ctx.beginPath(); ctx.moveTo(S.ball.x, S.ball.y); ctx.lineTo(S.hole.x, S.hole.y); ctx.stroke();
      }
      E.bar(ctx, 150, 344, 180, 7, S.power, '#ffe066');
    }
    E.txt(ctx, '홀 ' + S.holes + ' · 타수 ' + S.strokes, 12, 34, 10, '#9ee06a', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '퍼팅', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.ball.x), y: Math.round(S.ball.y - S.power * 60 - S.ang * 30), score: S.score, ev: S.ev,
      holes: S.holes, strokes: S.strokes, power: Math.round(S.power * 100), moving: S.ball.moving,
      acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.ball.x), Math.round(S.ball.y), S.ang.toFixed(3), Math.round(S.power * 100), S.holes, S.strokes, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '홀', v: S.holes }, { k: '타수', v: S.strokes },
      { k: '파워', v: Math.round(S.power * 100) + '%' }];
  }

  function revive() {
    S.done = false; S.ball.x = 240; S.ball.y = 310; S.ball.vx = S.ball.vy = 0; S.ball.moving = false;
    OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 공을 다시 놓아요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.ball.x = S.hole.x; S.ball.y = S.hole.y + 4; S.ball.moving = true; S.ball.vx = 0; S.ball.vy = 4;
        holeIn();
        return { ok: true, detail: '홀인' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
