/* 코어 17 · 택배 분류 — 컨베이어의 택배를 색에 맞는 함으로 보낸다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var BELT = { x0: 40, x1: 440, y: 168 }, BINS = [{ x: 96, c: '#ff6f7f' }, { x: 240, c: '#7fe0a0' }, { x: 384, c: '#6aa8ff' }];

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 240, y: 250, boxes: [], held: null, score: 0, ev: 0, sorted: 0, wrong: 0,
      spawnT: 0.4, stop: 0, double: 0, acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0 };
    SK = M.skillbar(S, [
      { key: 'S1', name: '벨트 정지', cd: 8, run: function () { S.stop = 4; } },
      { key: 'S2', name: '자동 분류', cd: 10, run: function () { autoSort(); } },
      { key: 'S3', name: '2배 점수', cd: 12, run: function () { S.double = 6; } },
      { key: 'S4', name: '전체 정리', cd: 15, run: function () { S.boxes.length = 0; S.score += 60; OBJ.add(60); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function pick() {
    if (S.held) {
      var bi = -1;
      for (var i = 0; i < BINS.length; i++) if (Math.abs(BINS[i].x - S.x) < 46) bi = i;
      if (bi >= 0) {
        var ok = S.held.k === bi;
        var gain = ok ? 30 : -15;
        if (S.double > 0 && gain > 0) gain *= 2;
        S.score += gain; OBJ.add(gain);
        if (ok) { S.sorted++; S.ev++; A.play('coin'); FX.burst(S.held.x, BELT.y, BINS[bi].c, 8); }
        else { S.wrong++; A.play('hurt'); FX.text(S.x, BELT.y - 16, '색이 달라요', '#ff8f9f'); }
        S.held = null;
      } else {
        /* 바닥에 내려놓기 */
        S.held.x = S.x; S.held.y = BELT.y; S.boxes.push(S.held); S.held = null;
      }
      return;
    }
    for (var k = 0; k < S.boxes.length; k++) {
      if (Math.abs(S.boxes[k].x - S.x) < 30) { S.held = S.boxes.splice(k, 1)[0]; break; }
    }
  }

  function autoSort() {
    if (!S.boxes.length && !S.held) return;
    var b = S.held || S.boxes.shift();
    S.held = null; b.x = BINS[b.k].x; S.sorted++; S.ev++; S.score += 25; OBJ.add(25);
    FX.burst(b.x, BELT.y, BINS[b.k].c, 8);
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.stop > 0) S.stop -= dt;
    if (S.double > 0) S.double -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    S.x = Math.max(50, Math.min(E.W - 50, S.x + M.dirX() * 190 * dt));
    S.y = Math.max(120, Math.min(300, S.y + M.dirY() * 140 * dt));
    if (I.pressed('ACT')) { S.acts++; pick(); }

    S.spawnT -= dt * (S.stop > 0 ? 0 : 1) * C.pace;
    if (S.spawnT <= 0) {
      S.spawnT = 0.95 / C.pace;
      S.boxes.push({ x: BELT.x0, y: BELT.y, k: Math.floor(Math.random() * 3) });
    }
    for (var i = S.boxes.length - 1; i >= 0; i--) {
      var b = S.boxes[i];
      if (S.stop > 0) continue;
      b.x += 46 * C.pace * dt;
      if (b.x > BELT.x1 + 20) { S.boxes.splice(i, 1); S.wrong++; S.score -= 10; OBJ.add(-10); }
    }
    if (S.held) { S.held.x = S.x; S.held.y = S.y - 20; }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '택배를 모두 분류했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '분류', v: S.sorted + '개' }, { k: '오분류', v: S.wrong + '개' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#101018', '#06060a');
    /* 컨베이어 */
    ctx.fillStyle = 'rgba(120,140,190,0.25)'; ctx.fillRect(BELT.x0 - 10, BELT.y - 16, BELT.x1 - BELT.x0 + 20, 32);
    ctx.strokeStyle = 'rgba(200,220,255,0.35)'; ctx.lineWidth = 1;
    for (var i = 0; i < 18; i++) {
      var bx = BELT.x0 - 10 + ((i * 26 + S.t * 46) % (BELT.x1 - BELT.x0 + 26));
      ctx.beginPath(); ctx.moveTo(bx, BELT.y - 14); ctx.lineTo(bx, BELT.y + 14); ctx.stroke();
    }
    for (i = 0; i < BINS.length; i++) {
      var b = BINS[i];
      ctx.fillStyle = b.c;
      E.rr(ctx, b.x - 40, 292, 80, 46, 6); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(b.x - 30, 296, 60, 8);
      E.txt(ctx, ['빨강', '초록', '파랑'][i], b.x, 328, 9, '#08101a', 'center', 900);
    }
    for (i = 0; i < S.boxes.length; i++) {
      var box = S.boxes[i];
      drawBox(ctx, box.x, box.y, BINS[box.k].c);
    }
    if (S.held) drawBox(ctx, S.held.x, S.held.y, BINS[S.held.k].c);
    /* 집게 */
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(S.x, 60); ctx.lineTo(S.x, S.y - 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(S.x - 8, S.y - 10); ctx.lineTo(S.x, S.y - 22); ctx.lineTo(S.x + 8, S.y - 10); ctx.stroke();
    E.txt(ctx, '분류 ' + S.sorted + ' · 오분류 ' + S.wrong, 12, 34, 10, '#ffb86b', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '택배 분류', OBJ, SK);
  }

  function drawBox(ctx, x, y, color) {
    E.rr(ctx, x - 13, y - 13, 26, 26, 4); ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x - 6, y - 3, 12, 6);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, sorted: S.sorted,
      wrong: S.wrong, boxes: S.boxes.length, held: !!S.held, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.sorted, S.wrong, S.boxes.length, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '분류', v: S.sorted }, { k: '오분류', v: S.wrong, hot: S.wrong > 4 },
      { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.wrong = Math.max(0, S.wrong - 2); OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 분류를 다시 시작해요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var b = { x: S.x, y: BELT.y, k: 0 };
        S.held = b; S.x = BINS[0].x; pick();
        return { ok: true, detail: '택배를 맞는 함에 넣음' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
