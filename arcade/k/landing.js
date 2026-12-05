/* 코어 45 · 비행 착륙 — 각도와 속도를 맞춰 활주로에 부드럽게 착륙한다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var F, S = null, OBJ = null, SK = null, FX = M.fx();
  var GROUND = 318;

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 900, 1);
    S = { alt: 260, vy: 26, speed: 120, pitch: -2, throttle: 0.5, gear: false, wind: 0,
      x: 400, landed: 0, crashed: 0, score: 0, ev: 0, hp: 3, fuel: MODS.fuel || 100,
      stab: 0, gyro: 0, fuelUp: 0, auto: 0, t: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    var R = F.randFree ? F.randFree() : null;
    S.rw = { x: 120 + Math.random() * 120, w: 200 };
    SK = M.skillbar(S, [
      { key: 'S1', name: '자세 안정', cd: 8, run: function () { S.stab = 6; S.pitch *= 0.3; } },
      { key: 'S2', name: '바람 보정', cd: 9, run: function () { S.wind = 0; S.gyro = 6; } },
      { key: 'S3', name: '연료 보충', cd: 10, run: function () { S.fuel = Math.min(100, S.fuel + 35); } },
      { key: 'S4', name: '자동 착륙', cd: 16, run: function () { S.alt = Math.min(S.alt, 70); S.vy = 8; S.pitch = 0; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function landCheck() {
    var onRw = S.x > S.rw.x && S.x < S.rw.x + S.rw.w;
    var soft = S.vy < 30 && Math.abs(S.pitch) < 8 && S.gear;
    if (onRw && soft) {
      S.landed++; S.ev++; S.score += 180; OBJ.add(180);
      FX.burst(S.x, GROUND, '#7fe0a0', 16); FX.text(S.x, GROUND - 30, '착륙 성공!', '#9ff5b6');
      A.play('win');
      S.alt = 240; S.vy = 22; S.speed = 120; S.pitch = -2; S.x = 420; S.gear = false;
      S.rw.x = 100 + Math.random() * 140;
    } else {
      S.crashed++; S.hp--; S.score -= 40; OBJ.add(-40);
      A.play('hurt'); FX.burst(S.x, GROUND, '#ff6f7f', 20);
      FX.text(S.x, GROUND - 30, onRw ? (S.gear ? '너무 빠른 착륙' : '착륙 장치 미전개') : '활주로 이탈', '#ff8f9f');
      if (S.hp <= 0) { finish(false, '기체가 파손됐어요.'); return; }
      S.alt = 240; S.vy = 24; S.speed = 120; S.pitch = -2; S.x = 420; S.gear = false;
    }
    S.msgT = 2;
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.stab > 0) S.stab -= dt;
    if (S.gyro > 0) S.gyro -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var dx = M.dirX(), dy = M.dirY();
    S.throttle = Math.max(0, Math.min(1, S.throttle + dx * 0.5 * dt));
    S.pitch = Math.max(-16, Math.min(16, S.pitch - dy * 26 * dt + (S.stab > 0 ? -S.pitch * 2 * dt : 0)));
    if (S.gyro > 0) S.pitch *= 0.97;
    if (I.pressed('ACT')) { S.acts++; S.gear = !S.gear; A.play('click'); }

    S.speed += (S.throttle * 80 - 40) * dt;
    S.speed = Math.max(50, Math.min(220, S.speed));
    /* 양력: 속도와 받음각 */
    var lift = (S.speed / 120) * Math.cos(S.pitch * Math.PI / 180) * 26 - 26;
    S.vy += (26 - lift) * dt * 1.3;
    if (S.speed < 80) S.vy += (80 - S.speed) * 0.05 * dt;
    S.vy = Math.max(4, Math.min(70, S.vy));
    S.alt -= S.vy * dt * (S.gear ? 1.15 : 1);
    S.x -= (S.speed - 60) * 0.45 * dt + (MODS.wind || 1) * 3 * dt;
    if (S.x < 30) S.x = 30;
    if (S.x > E.W - 30) S.x = E.W - 30;
    S.fuel -= dt * 1.4;
    if (S.fuel <= 0) { S.throttle = 0; }

    if (S.alt <= 0) { S.alt = 0; landCheck(); if (S.done) return; }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '무사히 착륙했어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '착륙', v: S.landed + '회' }, { k: '파손', v: S.crashed + '회' }, { k: '연료', v: Math.max(0, Math.round(S.fuel)) }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0a1224', '#050912');
    /* 지평선 */
    ctx.fillStyle = 'rgba(60,90,120,0.4)'; ctx.fillRect(0, GROUND, E.W, E.H - GROUND);
    /* 활주로 */
    ctx.fillStyle = 'rgba(40,44,56,0.95)'; ctx.fillRect(S.rw.x, GROUND - 2, S.rw.w, 22);
    ctx.strokeStyle = '#e8f4ff'; ctx.setLineDash([10, 8]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(S.rw.x + 8, GROUND + 10); ctx.lineTo(S.rw.x + S.rw.w - 8, GROUND + 10); ctx.stroke();
    ctx.setLineDash([]);
    [0, 1].forEach(function (i) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(S.rw.x + 14 + i * 40, GROUND + 2, 14, 4);
    });
    F.draw(ctx);
    /* 비행기 */
    var py0 = Math.max(40, GROUND - 8 - S.alt);
    ctx.save(); ctx.translate(S.x, py0); ctx.rotate(-S.pitch * Math.PI / 180 * 0.5);
    ctx.fillStyle = '#dff0ff'; E.rr(ctx, -28, -5, 56, 11, 6); ctx.fill();
    ctx.fillStyle = '#6aa8ff'; ctx.beginPath(); ctx.moveTo(6, -4); ctx.lineTo(-8, -18); ctx.lineTo(-16, -18); ctx.lineTo(-8, -4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, 5); ctx.lineTo(-8, 19); ctx.lineTo(-16, 19); ctx.lineTo(-8, 5); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(20, -2, 7, 4);
    if (S.gear) { ctx.strokeStyle = '#cfd8ff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, 6); ctx.lineTo(-8, 12); ctx.moveTo(10, 6); ctx.lineTo(12, 12); ctx.stroke(); }
    ctx.restore();
    /* 계기 */
    E.txt(ctx, '고도 ' + Math.round(S.alt) + ' · 하강 ' + Math.round(S.vy), 12, 34, 10, '#6aa8ff', 'left', 800);
    E.txt(ctx, '자세 ' + Math.round(S.pitch) + '° · 스로틀 ' + Math.round(S.throttle * 100) + '%', 12, 46, 9, '#9fb4dd', 'left', 700);
    E.bar(ctx, 12, 60, 120, 5, S.fuel / 100, '#48e3c3');
    if (S.gear) E.txt(ctx, '착륙 장치 ↓', 12, 80, 9, '#7fe0a0', 'left', 800);
    ctx.strokeStyle = 'rgba(127,224,160,0.25)'; ctx.setLineDash([3, 6]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(S.x, py0); ctx.lineTo(S.x, GROUND); ctx.stroke(); ctx.setLineDash([]);
    FX.draw(ctx);
    M.chrome(ctx, '비행 착륙', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.max(40, Math.round(GROUND - S.alt)), score: S.score,
      ev: S.ev, alt: Math.round(S.alt), vy: Math.round(S.vy), pitch: Math.round(S.pitch),
      gear: S.gear, fuel: Math.round(S.fuel), acts: S.acts, skills: S.skills, mode: C.mode,
      map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.alt), Math.round(S.pitch), Math.round(S.throttle * 100), S.gear ? 1 : 0, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '고도', v: Math.round(S.alt) },
      { k: '하강', v: Math.round(S.vy), hot: S.vy > 32 }, { k: '착륙', v: S.landed + '회' }];
  }

  function revive() {
    S.done = false; S.hp = 3; S.alt = 230; S.vy = 24; S.pitch = -2; S.gear = false; S.fuel += 30;
    OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 다시 접근해요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.x = S.rw.x + S.rw.w / 2; S.alt = 0; S.vy = 10; S.pitch = 0; S.gear = true;
        landCheck();
        return { ok: true, detail: '활주로 부드러운 착륙' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
