/* 코어 33 · 꽃가루 — 꽃가루를 옮겨 꽃밭을 수분시키는 비행 퍼즐 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    OBJ = M.objective(MODS.base || 850, 1);
    S = { x: 240, y: 260, stamina: MODS.stamina || 100, pollen: false, flowers: [], score: 0,
      ev: 0, wind: 0, windT: 0, ride: 0, healT: 0, mag: 0, t: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    var i;
    for (i = 0; i < (MODS.flowers || 8); i++) {
      S.flowers.push({ x: 60 + Math.random() * (E.W - 120), y: 80 + Math.random() * (E.H - 160),
        hue: ['#ff8fb1', '#ffd166', '#a48bff', '#ff6f7f'][i % 4], pollen: i < 4, count: 0 });
    }
    SK = M.skillbar(S, [
      { key: 'S1', name: '바람 타기', cd: 7, run: function () { S.ride = 6; } },
      { key: 'S2', name: '체력 회복', cd: 8, run: function () { S.stamina = Math.min(MODS.stamina || 100, S.stamina + 40); } },
      { key: 'S3', name: '꽃 자석', cd: 9, run: function () { S.mag = 6; } },
      { key: 'S4', name: '전체 수분', cd: 18, run: function () { for (var i = 0; i < S.flowers.length; i++) { if (S.flowers[i].pollen) S.flowers[i].pollen = false; else { S.flowers[i].count++; S.score += 40; OBJ.add(40); S.ev++; } } } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function flowerHere() {
    for (var i = 0; i < S.flowers.length; i++) {
      if (E.dist(S.x, S.y, S.flowers[i].x, S.flowers[i].y) < 24) return S.flowers[i];
    }
    return null;
  }

  function act() {
    var f = flowerHere();
    if (!f) { S.msg = '꽃 위로 날아가세요'; S.msgT = 1; return; }
    if (!S.pollen && f.pollen) { f.pollen = false; S.pollen = true; A.play('key'); S.msg = '꽃가루를 묻혔어요'; S.msgT = 1; }
    else if (S.pollen) {
      S.pollen = false; f.count++; f.pollen = true; S.ev++;
      S.score += 50; OBJ.add(50);
      FX.burst(f.x, f.y, f.hue, 12); A.play('win');
    } else { S.msg = '꽃가루가 없어요'; S.msgT = 1; }
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.ride > 0) S.ride -= dt;
    if (S.mag > 0) S.mag -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    S.windT -= dt;
    if (S.windT <= 0) { S.windT = 3.4; S.wind = (Math.random() * 2 - 1) * 30 * (MODS.wind || 1); }
    var dx = M.dirX(), dy = M.dirY();
    var moving = !!(dx || dy);
    var sp = 135 * C.pace;
    S.x = Math.max(20, Math.min(E.W - 20, S.x + (dx * sp + S.wind) * dt));
    S.y = Math.max(50, Math.min(E.H - 20, S.y + dy * sp * dt));
    if (moving && S.ride <= 0) S.stamina -= dt * 7;
    if (S.stamina <= 0) { S.stamina = 0; if (moving) { S.x -= dx * 20 * dt; S.y -= dy * 20 * dt; } }
    if (S.mag > 0) {
      for (var i = 0; i < S.flowers.length; i++) {
        if (S.flowers[i].pollen && !S.pollen && E.dist(S.x, S.y, S.flowers[i].x, S.flowers[i].y) < 130) {
          var f = S.flowers[i];
          S.x += (f.x - S.x) * 1.4 * dt; S.y += (f.y - S.y) * 1.4 * dt;
        }
      }
    }
    if (I.pressed('ACT')) { S.acts++; act(); }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '꽃밭을 다 수분했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '수분', v: S.ev + '회' }, { k: '체력', v: Math.round(S.stamina) }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#141006', '#080602');
    for (var i = 0; i < S.flowers.length; i++) {
      var f = S.flowers[i];
      ctx.strokeStyle = '#4a7a2a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(f.x, f.y + 16); ctx.lineTo(f.x, f.y + 4); ctx.stroke();
      for (var k = 0; k < 5; k++) {
        var a = k / 5 * Math.PI * 2;
        ctx.fillStyle = f.hue;
        ctx.beginPath(); ctx.ellipse(f.x + Math.cos(a) * 8, f.y + Math.sin(a) * 8, 6, 4, a, 0, 6.3); ctx.fill();
      }
      ctx.fillStyle = f.pollen ? '#ffe066' : '#8a7a4a';
      ctx.beginPath(); ctx.arc(f.x, f.y, 5, 0, 6.3); ctx.fill();
      if (f.count > 0) E.txt(ctx, '✓' + f.count, f.x, f.y - 18, 8, '#9ff5e6', 'center', 800);
    }
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.ellipse(0, 0, 9, 7, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#1a1206'; ctx.fillRect(-7, -1, 14, 2); ctx.fillRect(-3, -9, 2, 18); ctx.fillRect(3, -9, 2, 18);
    ctx.globalAlpha = 0.5 + Math.sin(S.t * 24) * 0.2;
    ctx.fillStyle = '#e8f4ff';
    ctx.beginPath(); ctx.ellipse(-2, -10, 7, 4, -0.5, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.ellipse(2, -10, 7, 4, 0.5, 0, 6.3); ctx.fill();
    ctx.globalAlpha = 1;
    if (S.pollen) { ctx.fillStyle = '#ffe066'; ctx.beginPath(); ctx.arc(0, 10, 5, 0, 6.3); ctx.fill(); }
    ctx.restore();
    E.bar(ctx, 12, 348, 140, 6, S.stamina / (MODS.stamina || 100), '#ffd166');
    E.txt(ctx, '수분 ' + S.ev + ' · 꽃가루 ' + (S.pollen ? '있음' : '없음'), 12, 34, 10, '#ffd166', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '꽃가루', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev,
      stamina: Math.round(S.stamina), pollen: S.pollen, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.ev, S.pollen ? 1 : 0, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '수분', v: S.ev }, { k: '체력', v: Math.round(S.stamina), hot: S.stamina < 20 },
      { k: '꽃가루', v: S.pollen ? '있음' : '없음' }];
  }

  function revive() {
    S.done = false; S.stamina = MODS.stamina || 100; S.ride = 4; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 날개를 다시 펴요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var f = null;
        for (var i = 0; i < S.flowers.length; i++) if (!S.flowers[i].pollen) { f = S.flowers[i]; break; }
        if (!f) f = S.flowers[0];
        S.x = f.x; S.y = f.y; S.pollen = true; act();
        return { ok: true, detail: '꽃에 수분' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
