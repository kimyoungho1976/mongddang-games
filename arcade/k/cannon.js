/* 코어 24 · 대포 궤적 — 각도와 힘을 맞춰 포탄으로 표적을 부순다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var F, S = null, OBJ = null, SK = null, FX = M.fx();
  var GY = 326;

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 900, 1);
    S = { cx: 52, cy: GY - 14, ang: 45, power: 0.6, shots: 0, ammo: MODS.ammo || 8,
      shell: null, targets: [], score: 0, ev: 0, hits: 0, trail: 0, boost: 0, chain: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0 };
    for (var i = 0; i < 4; i++) {
      var c = F.freeCell();
      S.targets.push({ x: Math.max(220, c.x), y: Math.max(80, c.y - 40), hp: 2, r: 15 });
    }
    SK = M.skillbar(S, [
      { key: 'S1', name: '궤적 표시', cd: 6, run: function () { S.trail = 6; } },
      { key: 'S2', name: '화약 강화', cd: 8, run: function () { S.boost = 3; } },
      { key: 'S3', name: '연쇄 폭발', cd: 10, run: function () { S.chain = 6; } },
      { key: 'S4', name: '전체 포격', cd: 14, run: function () { for (var i = 0; i < S.targets.length; i++) { S.targets[i].hp--; if (S.targets[i].hp <= 0) { S.score += 60; OBJ.add(60); S.ev++; } } S.targets = S.targets.filter(function (t) { return t.hp > 0; }); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function fire() {
    if (S.shell || S.ammo <= 0) return;
    var sp = (260 + S.power * 300) * (S.boost > 0 ? 1.35 : 1);
    var a = S.ang * Math.PI / 180;
    S.shell = { x: S.cx + Math.cos(a) * 22, y: S.cy - Math.sin(a) * 22, vx: Math.cos(a) * sp, vy: -Math.sin(a) * sp, t: 0 };
    S.ammo--; S.shots++; A.play('click');
  }

  function boom(x, y, r) {
    FX.burst(x, y, '#ff9f45', 18); FX.shake = 0.5; A.play('hurt');
    for (var i = S.targets.length - 1; i >= 0; i--) {
      if (E.dist(x, y, S.targets[i].x, S.targets[i].y) < r + S.targets[i].r) {
        S.targets[i].hp -= S.chain > 0 ? 2 : 1;
        if (S.targets[i].hp <= 0) {
          S.targets.splice(i, 1); S.hits++; S.ev++; S.score += 60; OBJ.add(60);
          FX.text(x, y - 10, '+60', '#ffe9b8');
        }
      }
    }
    if (!S.targets.length) {
      for (var k = 0; k < 3; k++) { var c = F.freeCell(); S.targets.push({ x: Math.max(220, c.x), y: Math.max(80, c.y - 40), hp: 2, r: 15 }); }
      S.score += 120; OBJ.add(120); FX.say('표적 전멸! 새 표적', 1.4);
    }
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.trail > 0) S.trail -= dt;
    if (S.boost > 0) S.boost -= dt;
    if (S.chain > 0) S.chain -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    S.ang = Math.max(8, Math.min(82, S.ang + M.dirY() * 55 * dt));
    S.power = Math.max(0.1, Math.min(1, S.power + M.dirX() * 0.8 * dt));
    if (I.pressed('ACT')) { S.acts++; fire(); }

    if (S.shell) {
      var sh = S.shell;
      sh.vy += 320 * dt; sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.t += dt;
      if (sh.x > E.W - 8 || sh.x < 8 || sh.y > E.H - 6 || sh.y < 30 || sh.t > 6) {
        boom(sh.x, sh.y, 34); S.shell = null;
      } else {
        for (var i = 0; i < F.walls.length; i++) {
          var w0 = F.walls[i];
          if (sh.x > w0.x && sh.x < w0.x + w0.w && sh.y > w0.y && sh.y < w0.y + w0.h) { boom(sh.x, sh.y, 30); S.shell = null; break; }
        }
        for (var k = 0; k < S.targets.length && S.shell; k++) {
          if (E.dist(sh.x, sh.y, S.targets[k].x, S.targets[k].y) < S.targets[k].r) { boom(sh.x, sh.y, 34); S.shell = null; }
        }
      }
    }
    if (S.ammo <= 0 && !S.shell) { finish(false, '포탄이 다 떨어졌어요.'); return; }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '표적을 모두 부쉈어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '명중', v: S.hits + '발' }, { k: '포탄', v: S.ammo }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#1a1208', '#0a0603');
    /* 지면 */
    ctx.fillStyle = 'rgba(120,90,50,0.35)';
    ctx.beginPath(); ctx.moveTo(0, GY + 20);
    for (var x = 0; x <= E.W; x += 24) ctx.lineTo(x, GY + 14 + Math.sin(x * 0.05) * 5);
    ctx.lineTo(E.W, E.H); ctx.lineTo(0, E.H); ctx.fill();
    F.draw(ctx);
    for (var i = 0; i < S.targets.length; i++) {
      var tg = S.targets[i];
      E.rr(ctx, tg.x - 12, tg.y - 20, 24, 34, 4); ctx.fillStyle = '#8a5a3a'; ctx.fill();
      ctx.fillStyle = '#ff6f7f'; ctx.beginPath(); ctx.arc(tg.x, tg.y - 6, 6, 0, 6.3); ctx.fill();
      E.bar(ctx, tg.x - 12, tg.y - 26, 24, 3, tg.hp / 2, '#ff9f45');
    }
    /* 대포 */
    ctx.save(); ctx.translate(S.cx, S.cy);
    ctx.rotate(-S.ang * Math.PI / 180);
    E.rr(ctx, -6, -7, 30, 14, 6); ctx.fillStyle = '#b9c4d4'; ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#6b4a2a'; ctx.beginPath(); ctx.arc(S.cx, S.cy, 13, 0, 6.3); ctx.fill();
    /* 조준 보조선 */
    var a = S.ang * Math.PI / 180, len = 40 + S.power * 60;
    ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.setLineDash([4, 5]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(S.cx, S.cy); ctx.lineTo(S.cx + Math.cos(a) * len, S.cy - Math.sin(a) * len); ctx.stroke();
    ctx.setLineDash([]);
    if (S.trail > 0) {
      ctx.fillStyle = 'rgba(255,209,102,0.35)';
      var px = S.cx, py = S.cy, vx = Math.cos(a) * (260 + S.power * 300), vy = -Math.sin(a) * (260 + S.power * 300);
      for (var k = 0; k < 60; k++) {
        vy += 320 * 0.03; px += vx * 0.03; py += vy * 0.03;
        if (px > E.W || py > E.H) break;
        ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
      }
    }
    if (S.shell) M.glowDot(ctx, S.shell.x, S.shell.y, 5, '#ffe066', 0.5);
    E.txt(ctx, '각도 ' + Math.round(S.ang) + '° · 파워 ' + Math.round(S.power * 100) + '%', 12, 44, 10, '#ffd166', 'left', 800);
    E.txt(ctx, '포탄 ' + S.ammo + ' · 명중 ' + S.hits, 12, 34, 10, '#9ff5e6', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '대포 궤적', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.cx), y: Math.round(S.cy), score: S.score, ev: S.ev, hits: S.hits,
      ammo: S.ammo, ang: Math.round(S.ang), power: Math.round(S.power * 100),
      acts: S.acts, skills: S.skills, mode: C.mode, map: C.map, input: C.input,
      lastSkill: S.lastSkill, over: S.done,
      hash: [S.ang.toFixed(1), Math.round(S.power * 100), S.hits, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '명중', v: S.hits }, { k: '포탄', v: S.ammo },
      { k: '각도', v: Math.round(S.ang) + '°' }];
  }

  function revive() {
    S.done = false; S.ammo += 5; S.shell = null; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 포탄을 다시 채워요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        if (!S.targets.length) return { ok: false, detail: '표적 없음' };
        boom(S.targets[0].x, S.targets[0].y, 40);
        return { ok: true, detail: '표적에 포탄 명중' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
