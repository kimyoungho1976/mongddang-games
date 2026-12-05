/* 코어 27 · 잠수함 소나 — 소나 핑으로 지뢰와 보물을 찾아낸다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    OBJ = M.objective(MODS.base || 850, 1);
    S = { x: 240, y: 250, oxy: MODS.oxygen || 60, reveal: 0, radar: 0, mines: [], treasures: [],
      score: 0, ev: 0, got: 0, boom: 0, inv: 0, t: 0, acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    var i, c;
    for (i = 0; i < (MODS.mines || 8); i++) { c = F0(); S.mines.push({ x: c.x, y: c.y, r: 10 }); }
    for (i = 0; i < (MODS.treasure || 5); i++) { c = F0(); S.treasures.push({ x: c.x, y: c.y, r: 8 }); }
    SK = M.skillbar(S, [
      { key: 'S1', name: '정밀 소나', cd: 8, run: function () { S.reveal = 7; } },
      { key: 'S2', name: '지뢰 회피', cd: 9, run: function () { S.inv = 6; } },
      { key: 'S3', name: '산소 보충', cd: 10, run: function () { S.oxy += 20; } },
      { key: 'S4', name: '전체 지도', cd: 14, run: function () { S.radar = 6; S.reveal = 6; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function F0() { return { x: 50 + Math.random() * (E.W - 100), y: 90 + Math.random() * (E.H - 150) }; }

  function ping(full) {
    S.reveal = full ? 6 : 2.6;
    S.ev++;
    FX.burst(S.x, S.y, '#7fe0ff', 16);
    A.play('click');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.reveal > 0) S.reveal -= dt;
    if (S.radar > 0) S.radar -= dt;
    if (S.inv > 0) S.inv -= dt;
    if (S.boom > 0) S.boom -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var sp = 120 * C.pace;
    S.x = Math.max(30, Math.min(E.W - 30, S.x + M.dirX() * sp * dt));
    S.y = Math.max(60, Math.min(E.H - 30, S.y + M.dirY() * sp * dt));
    if (I.pressed('ACT')) { S.acts++; ping(false); }
    S.oxy -= dt;
    if (S.oxy <= 0) { finish(false, '산소가 떨어졌어요.'); return; }

    var i;
    for (i = S.treasures.length - 1; i >= 0; i--) {
      if (E.dist(S.x, S.y, S.treasures[i].x, S.treasures[i].y) < 16) {
        S.treasures.splice(i, 1); S.got++; S.ev++; S.score += 70; OBJ.add(70);
        FX.burst(S.x, S.y, '#ffd166', 12); A.play('coin');
        var c = F0(); S.treasures.push({ x: c.x, y: c.y, r: 8 });
      }
    }
    for (i = 0; i < S.mines.length; i++) {
      if (E.dist(S.x, S.y, S.mines[i].x, S.mines[i].y) < 15) {
        if (S.inv > 0) continue;
        S.inv = 2; S.oxy -= 12; S.boom = 0.5; A.play('hurt');
        FX.burst(S.x, S.y, '#ff6f7f', 16); FX.text(S.x, S.y - 16, '지뢰!', '#ff8f9f');
        if (S.oxy <= 0) { finish(false, '지뢰에 부딪혔어요.'); return; }
      }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '보물을 모두 건졌어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '보물', v: S.got + '개' }, { k: '산소', v: Math.max(0, Math.round(S.oxy)) }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#04101c', '#01050a');
    /* 어둠 */
    ctx.fillStyle = 'rgba(0,6,14,0.72)'; ctx.fillRect(0, 0, E.W, E.H);
    var grd = ctx.createRadialGradient(S.x, S.y, 10, S.x, S.y, S.radar > 0 ? 190 : 86);
    grd.addColorStop(0, 'rgba(20,70,110,0.5)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(S.x, S.y, S.radar > 0 ? 190 : 86, 0, 6.3); ctx.fill();
    /* 소나 파동 */
    if (S.reveal > 0) {
      var rr = (1 - S.reveal / 6) * (S.radar > 0 ? 260 : 170);
      ctx.strokeStyle = 'rgba(127,224,255,' + Math.max(0, 0.5 - rr / 400) + ')';
      ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(S.x, S.y, Math.max(6, rr), 0, 6.3); ctx.stroke();
    }
    var i;
    if (S.reveal > 0 || S.radar > 0) {
      for (i = 0; i < S.treasures.length; i++) {
        ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(S.treasures[i].x, S.treasures[i].y, 5, 0, 6.3); ctx.fill();
      }
      for (i = 0; i < S.mines.length; i++) {
        ctx.strokeStyle = '#ff6f7f'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(S.mines[i].x, S.mines[i].y, 7, 0, 6.3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(S.mines[i].x - 4, S.mines[i].y - 4); ctx.lineTo(S.mines[i].x + 4, S.mines[i].y + 4); ctx.stroke();
      }
    }
    /* 잠수함 */
    ctx.save(); ctx.translate(S.x, S.y);
    ctx.fillStyle = S.inv > 0 ? 'rgba(255,255,255,0.6)' : '#6aa8ff';
    E.rr(ctx, -20, -8, 40, 16, 8); ctx.fill();
    ctx.fillStyle = '#dff0ff'; ctx.fillRect(-6, -14, 12, 8);
    ctx.fillStyle = '#0a2030'; ctx.beginPath(); ctx.arc(10, -2, 3, 0, 6.3); ctx.fill();
    ctx.restore();
    if (S.boom > 0) { ctx.fillStyle = 'rgba(255,90,70,' + (S.boom) + ')'; ctx.fillRect(0, 0, E.W, E.H); }
    E.bar(ctx, 12, 348, 140, 6, Math.max(0, S.oxy) / (MODS.oxygen || 60), '#7fe0ff');
    E.txt(ctx, '산소 ' + Math.max(0, Math.round(S.oxy)) + ' · 보물 ' + S.got, 12, 34, 10, '#7fe0ff', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '잠수함 소나', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, got: S.got,
      oxy: Math.round(S.oxy), reveal: S.reveal > 0, acts: S.acts, skills: S.skills, mode: C.mode,
      map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.got, Math.round(S.reveal * 10), S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '보물', v: S.got },
      { k: '산소', v: Math.max(0, Math.round(S.oxy)), hot: S.oxy < 15 }, { k: '소나', v: S.reveal > 0 ? 'ON' : '대기' }];
  }

  function revive() {
    S.done = false; S.oxy += 30; S.inv = 3; S.reveal = 5; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 산소를 채웠어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        if (!S.treasures.length) return { ok: false, detail: '보물 없음' };
        S.x = S.treasures[0].x; S.y = S.treasures[0].y;
        return { ok: true, detail: '보물 위로 이동' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
