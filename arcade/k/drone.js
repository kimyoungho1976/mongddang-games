/* 코어 26 · 드론 구조 — 연료를 관리하며 구조 상자를 안전지대까지 옮긴다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var F, S = null, OBJ = null, SK = null, FX = M.fx();
  var PAD = { x: 396, y: 84, w: 62, h: 62 };

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 100, y: 230, fuel: MODS.fuel || 30, crates: [], held: null, score: 0, ev: 0,
      got: 0, wind: 0, windT: 0, boost: 0, shieldW: 0, t: 0, acts: 0, skills: 0,
      lastSkill: '', done: false, msg: '', msgT: 0 };
    for (var i = 0; i < (MODS.crates || 5); i++) {
      var c = F.freeCell();
      S.crates.push({ x: Math.max(60, Math.min(E.W - 60, c.x)), y: Math.max(90, Math.min(E.H - 60, c.y)), r: 9 });
    }
    SK = M.skillbar(S, [
      { key: 'S1', name: '연료 보충', cd: 8, run: function () { S.fuel += 10; } },
      { key: 'S2', name: '바람 막기', cd: 9, run: function () { S.shieldW = 6; } },
      { key: 'S3', name: '속도 부스트', cd: 8, run: function () { S.boost = 5; } },
      { key: 'S4', name: '자동 귀환', cd: 12, run: function () { if (S.held) { S.x = PAD.x + 20; S.y = PAD.y + 20; deliver(); } } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function deliver() {
    S.held = null; S.got++; S.ev++; S.score += 90; OBJ.add(90);
    FX.burst(PAD.x + 20, PAD.y + 20, '#48e3c3', 12); A.play('win');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.boost > 0) S.boost -= dt;
    if (S.shieldW > 0) S.shieldW -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    S.windT -= dt;
    if (S.windT <= 0) { S.windT = 3; S.wind = (Math.random() * 2 - 1) * 40 * (MODS.wind || 1) * (S.shieldW > 0 ? 0 : 1); }
    var sp = 130 * (S.boost > 0 ? 1.6 : 1) * C.pace;
    var got = M.collide(S.x + (M.dirX() * sp + S.wind) * dt, S.y + M.dirY() * sp * dt, 9, F.walls);
    S.x = got.x; S.y = got.y;
    S.fuel -= dt * (S.boost > 0 ? 1.7 : 1);
    if (I.pressed('ACT')) {
      S.acts++;
      if (S.held) {
        if (Math.abs(S.x - PAD.x - 20) < 46 && Math.abs(S.y - PAD.y - 20) < 46) deliver();
        else { S.crates.push({ x: S.x, y: S.y, r: 9 }); S.held = null; }
      } else {
        for (var i = 0; i < S.crates.length; i++) {
          if (E.dist(S.x, S.y, S.crates[i].x, S.crates[i].y) < 18) { S.held = S.crates.splice(i, 1)[0]; A.play('key'); break; }
        }
      }
    }
    if (S.fuel <= 0) { finish(false, '연료가 떨어져 추락했어요.'); return; }
    if (!S.crates.length && !S.held) { finish(true, '상자를 모두 옮겼어요!'); return; }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '구조 임무 완료!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '구조', v: S.got + '개' }, { k: '연료', v: Math.max(0, Math.round(S.fuel)) }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0a1418', '#04080a');
    F.draw(ctx);
    ctx.strokeStyle = '#48e3c3'; ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]); ctx.strokeRect(PAD.x, PAD.y, PAD.w, PAD.h); ctx.setLineDash([]);
    E.txt(ctx, '안전지대', PAD.x + PAD.w / 2, PAD.y + PAD.h / 2 + 4, 9, '#9ff5e6', 'center', 800);
    for (var i = 0; i < S.crates.length; i++) {
      var c = S.crates[i];
      E.rr(ctx, c.x - 9, c.y - 9, 18, 18, 3); ctx.fillStyle = '#ffb86b'; ctx.fill();
      ctx.strokeStyle = '#8a5a2a'; ctx.stroke();
    }
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = '#7fe0ff';
    ctx.fillRect(-10, -4, 20, 8);
    ctx.fillStyle = '#dff0ff';
    ctx.fillRect(-14, -2, 28, 2);
    ctx.beginPath(); ctx.arc(-6, 0, 3, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(6, 0, 3, 0, 6.3); ctx.fill();
    if (S.held) { ctx.fillStyle = '#ffb86b'; ctx.fillRect(-9, 8, 18, 14); }
    ctx.restore();
    E.bar(ctx, 12, 348, 150, 6, Math.max(0, S.fuel) / (MODS.fuel || 30), '#48e3c3');
    E.txt(ctx, '연료 ' + Math.max(0, Math.round(S.fuel)) + ' · 구조 ' + S.got, 12, 34, 10, '#9ff5e6', 'left', 800);
    if (S.wind) E.txt(ctx, '바람 ' + (S.wind > 0 ? '→' : '←') + Math.abs(Math.round(S.wind)), 300, 34, 9, '#93a1c9', 'left', 700);
    FX.draw(ctx);
    M.chrome(ctx, '드론 구조', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, got: S.got,
      fuel: Math.round(S.fuel), held: !!S.held, crates: S.crates.length, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.got, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '구조', v: S.got }, { k: '연료', v: Math.max(0, Math.round(S.fuel)), hot: S.fuel < 8 },
      { k: '남은 상자', v: S.crates.length }];
  }

  function revive() {
    S.done = false; S.fuel += 12; S.shieldW = 3; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 드론을 다시 띄워요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        if (!S.crates.length) return { ok: false, detail: '상자 없음' };
        S.held = S.crates.pop(); S.x = PAD.x + 20; S.y = PAD.y + 20; deliver();
        return { ok: true, detail: '상자 안전지대 도착' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
