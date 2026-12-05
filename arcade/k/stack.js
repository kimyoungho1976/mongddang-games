/* 코어 13 · 블록 쌓기 — 움직이는 블록을 정확히 떨어뜨려 탑을 쌓는다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var BASE = 316, BH = 16, W0 = 92;

  function reset() {
    OBJ = M.objective(MODS.base || 800, 1);
    S = { blocks: [{ x: 194, w: W0, lvl: 0 }], cur: { x: 120, w: W0, dir: 1, speed: 78 },
      cam: 0, level: 0, score: 0, ev: 0, perfect: 0, hp: 2, t: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0, slow: 0, growing: 0 };
    SK = M.skillbar(S, [
      { key: 'S1', name: '정밀 정지', cd: 7, run: function () { S.slow = 3; } },
      { key: 'S2', name: '블록 고정', cd: 10, run: function () { S.cur.speed = 0; } },
      { key: 'S3', name: '균형 회복', cd: 12, run: function () { S.cur.w = Math.min(W0, S.cur.w + 16); } },
      { key: 'S4', name: '자동 낙하', cd: 9, run: function () { drop(true); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function drop(auto) {
    var top = S.blocks[S.blocks.length - 1];
    var nx = Math.max(S.cur.x, top.x), nw = Math.min(S.cur.x + S.cur.w, top.x + top.w) - nx;
    if (nw <= 2) {
      S.hp--;
      if (S.hp <= 0) { finish(false, '블록이 탑을 벗어났어요.'); return; }
      FX.burst(S.cur.x + S.cur.w / 2, BASE - S.cam, '#ff6f7f', 16);
      S.cur = { x: 120, w: Math.max(30, S.cur.w - 8), dir: 1, speed: 78 };
      return;
    }
    var perfect = Math.abs(S.cur.x - top.x) < 3;
    if (perfect) { nw = top.w; nx = top.x; S.perfect++; }
    S.level++;
    S.blocks.push({ x: nx, w: nw, lvl: S.level, perfect: perfect });
    var gain = 20 + S.level * 2 + (perfect ? 30 : 0);
    S.score += gain; OBJ.add(gain); S.ev++;
    FX.burst(nx + nw / 2, BASE - (S.level - 1) * BH - S.cam, perfect ? '#ffd166' : '#7fe0ff', perfect ? 14 : 6);
    if (perfect) { FX.text(nx + nw / 2, BASE - S.level * BH - S.cam, 'PERFECT +30', '#ffe9b8'); A.play('win'); }
    else A.play('coin');
    if (S.level >= (MODS.height || 12)) { finish(true, '12층 탑을 쌓았어요!'); return; }
    S.cur = { x: 100 + Math.random() * 120, w: nw, dir: Math.random() < 0.5 ? 1 : -1,
      speed: 74 + S.level * 5 };
    if (S.level * BH > 180) S.cam = (S.level * BH - 180);
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.msgT > 0) S.msgT -= dt;
    if (S.slow > 0) S.slow -= dt;
    var sp = S.cur.speed * C.pace * (S.slow > 0 ? 0.35 : 1);
    S.cur.x += S.cur.dir * sp * dt;
    if (S.cur.x < M.BX + 6) { S.cur.x = M.BX + 6; S.cur.dir = 1; }
    if (S.cur.x + S.cur.w > M.BX + M.BW - 6) { S.cur.x = M.BX + M.BW - 6 - S.cur.w; S.cur.dir = -1; }
    if (I.pressed('ACT')) { S.acts++; drop(); }
    if (S.done) return;
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '탑을 완성했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '층', v: S.level + '층' }, { k: '퍼펙트', v: S.perfect }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#140f1a', '#080510');
    /* 배경 빌딩 */
    ctx.fillStyle = 'rgba(120,150,230,0.07)';
    for (var k = 0; k < 8; k++) {
      var bx = k * 62 + 8, bh = 60 + (k * 37) % 120;
      ctx.fillRect(bx, BASE - bh + 20 - S.cam * 0.2, 44, bh);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(0, BASE + 2, E.W, E.H - BASE);
    for (var i = 0; i < S.blocks.length; i++) {
      var b = S.blocks[i];
      var y = BASE - b.lvl * BH - S.cam;
      if (y < 20 || y > E.H) continue;
      E.rr(ctx, b.x, y - BH + 1, b.w, BH - 2, 3);
      ctx.fillStyle = i === 0 ? '#4a5b86' : (b.perfect ? '#ffd166' : '#ff9f45'); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.stroke();
    }
    var cy = BASE - (S.level + 1) * BH - S.cam - 40;
    if (cy < 30) cy = 46;
    E.rr(ctx, S.cur.x, cy, S.cur.w, BH - 2, 3);
    ctx.fillStyle = S.slow > 0 ? '#7fe0ff' : '#ffe066'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.stroke();
    /* 낙하 안내선 */
    ctx.strokeStyle = 'rgba(255,224,102,0.2)'; ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.moveTo(S.cur.x + S.cur.w / 2, cy + BH); ctx.lineTo(S.cur.x + S.cur.w / 2, BASE - S.cam); ctx.stroke();
    ctx.setLineDash([]);
    E.txt(ctx, '층 ' + S.level + ' · 퍼펙트 ' + S.perfect, 12, 34, 10, '#ffe9b8', 'left', 700);
    FX.draw(ctx);
    M.chrome(ctx, '블록 쌓기', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.cur.x), y: Math.round(BASE - S.level * BH - S.cam), score: S.score,
      ev: S.ev, level: S.level, perfect: S.perfect, hp: S.hp, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.cur.x), S.level, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '층', v: S.level }, { k: '퍼펙트', v: S.perfect },
      { k: '실수', v: (2 - S.hp) + '/2', hot: S.hp <= 1 }];
  }

  function revive() {
    S.done = false; S.hp = 2; OBJ.win = false; OBJ.lose = false;
    S.cur = { x: 120, w: Math.max(30, S.cur.w), dir: 1, speed: 78 };
    FX.say('부활! 탑을 이어 쌓아요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        var top = S.blocks[S.blocks.length - 1];
        S.cur.x = top.x; drop();
        return { ok: true, detail: '블록 정확히 낙하' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
