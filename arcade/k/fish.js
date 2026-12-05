/* 코어 15 · 낚시 타이밍 — 찌를 던지고 입질 순간에 당겨 물고기를 낚는다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var WATER = 150;

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { x: 240, ang: 0.5, state: 'ready', float: null, wait: 0, window: 0, fish: null,
      score: 0, ev: 0, caught: 0, missed: 0, bait: 0, hint: 0, line: 0, t: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    SK = M.skillbar(S, [
      { key: 'S1', name: '미끼 강화', cd: 8, run: function () { S.bait = 8; } },
      { key: 'S2', name: '입질 예고', cd: 7, run: function () { S.hint = 8; } },
      { key: 'S3', name: '줄 강화', cd: 9, run: function () { S.line = 8; } },
      { key: 'S4', name: '자동 릴', cd: 12, run: function () { if (S.state === 'bite') reel(true); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function cast() {
    var x = S.x + Math.sin(S.ang) * 200, y = WATER + 60 + Math.cos(S.ang) * 60;
    S.float = { x: Math.min(E.W - 24, Math.max(24, x)), y: Math.min(E.H - 30, y), bob: 0 };
    S.state = 'wait';
    S.wait = (0.8 + Math.random() * 1.6) / (S.bait > 0 ? 2 : 1) / C.pace;
    S.fish = { size: 10 + Math.random() * 26, hue: Math.random() < 0.2 ? '#ffd166' : '#7fe0ff' };
    A.play('click');
  }

  function bite() {
    S.state = 'bite';
    S.window = (S.line > 0 ? 1.6 : 1.0);
    FX.burst(S.float.x, S.float.y, '#7fe0ff', 8);
    A.play('coin');
  }

  function reel(auto) {
    if (S.state !== 'bite') {
      if (S.state === 'wait') { S.missed++; S.state = 'ready'; S.float = null; FX.text(S.x, WATER - 10, '너무 일렀어요', '#ff8f9f'); }
      return;
    }
    var gain = 40 + Math.round(S.fish.size * 2);
    S.caught++; S.ev++; S.score += gain; OBJ.add(gain);
    FX.text(S.float.x, S.float.y - 16, '+' + gain, '#ffe9b8');
    FX.burst(S.float.x, S.float.y, '#ffd166', 14);
    S.state = 'ready'; S.float = null; S.fish = null; A.play('win');
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.bait > 0) S.bait -= dt;
    if (S.hint > 0) S.hint -= dt;
    if (S.line > 0) S.line -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    S.x = Math.max(80, Math.min(E.W - 80, S.x + M.dirX() * 150 * dt));
    S.ang = Math.max(-0.9, Math.min(0.9, S.ang + M.dirY() * 1.1 * dt));
    if (I.pressed('ACT')) { S.acts++; if (S.state === 'ready') cast(); else reel(false); }

    if (S.state === 'wait') {
      S.wait -= dt;
      if (S.float) S.float.bob += dt * 5;
      if (S.wait <= 0) bite();
    } else if (S.state === 'bite') {
      S.window -= dt;
      if (S.float) S.float.bob += dt * 14;
      if (S.window <= 0) { S.state = 'ready'; S.float = null; S.missed++; FX.text(S.x, WATER - 8, '놓쳤어요', '#ff8f9f'); }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '물고기를 가득 낚았어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '낚음', v: S.caught }, { k: '놓침', v: S.missed }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#06141c', '#02080c');
    /* 하늘 */
    ctx.fillStyle = 'rgba(127,224,255,0.10)'; ctx.fillRect(0, 30, E.W, WATER - 30);
    /* 물 */
    var g = ctx.createLinearGradient(0, WATER, 0, E.H);
    g.addColorStop(0, 'rgba(20,80,120,0.85)'); g.addColorStop(1, 'rgba(4,20,36,0.95)');
    ctx.fillStyle = g; ctx.fillRect(0, WATER, E.W, E.H - WATER);
    for (var k = 0; k < 5; k++) {
      ctx.strokeStyle = 'rgba(127,224,255,' + (0.12 + k * 0.02) + ')'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (var x = 0; x <= E.W; x += 8) ctx.lineTo(x, WATER + 18 + k * 26 + Math.sin(x * 0.03 + S.t * 1.4 + k) * 4);
      ctx.stroke();
    }
    /* 배 */
    E.rr(ctx, S.x - 40, WATER - 26, 80, 16, 8); ctx.fillStyle = '#b98a45'; ctx.fill();
    ctx.fillStyle = '#6b4a2a'; ctx.fillRect(S.x - 30, WATER - 34, 60, 8);
    E.txt(ctx, '낚시꾼', S.x, WATER - 40, 8, '#ffe9b8', 'center', 800);
    /* 낚싯대 */
    var rodX = S.x + Math.sin(S.ang) * 78, rodY = WATER - 44 - Math.cos(S.ang) * 34;
    ctx.strokeStyle = '#e8d0a8'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(S.x + 6, WATER - 30); ctx.lineTo(rodX, rodY); ctx.stroke();
    /* 줄 */
    if (S.float) {
      ctx.strokeStyle = 'rgba(220,240,255,0.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(rodX, rodY); ctx.lineTo(S.float.x, S.float.y); ctx.stroke();
      var fy = S.float.y + (S.state === 'bite' ? Math.sin(S.float.bob * 3) * 5 : Math.sin(S.float.bob) * 1.5);
      ctx.fillStyle = '#ff6f7f'; ctx.beginPath(); ctx.arc(S.float.x, fy, 5, 0, 6.3); ctx.fill();
      ctx.fillStyle = '#ffe9b8'; ctx.fillRect(S.float.x - 1.5, fy - 9, 3, 5);
      if (S.hint > 0 && S.state === 'wait') {
        E.txt(ctx, S.wait.toFixed(1) + '초', S.float.x, fy - 16, 9, '#ffd166', 'center', 800);
        E.bar(ctx, S.float.x - 20, fy + 10, 40, 3, 1 - Math.min(1, S.wait), '#ffd166');
      }
      if (S.state === 'bite') {
        E.txt(ctx, '지금!', S.float.x, fy - 22, 14, '#ffe066', 'center', 900);
        E.bar(ctx, S.float.x - 26, S.float.y + 14, 52, 4, Math.max(0, S.window) / 1.6, '#ff6f7f');
      }
    }
    E.txt(ctx, S.state === 'ready' ? 'Space 로 던지기' : S.state === 'wait' ? '입질을 기다려요' : '지금 당기세요!',
      E.W / 2, 40, 11, '#9ff5e6', 'center', 800);
    FX.draw(ctx);
    M.chrome(ctx, '낚시 타이밍', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(WATER - S.ang * 60), score: S.score, ev: S.ev, caught: S.caught,
      missed: S.missed, state: S.state, acts: S.acts, skills: S.skills, mode: C.mode, map: C.map,
      input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), S.ang.toFixed(2), S.state, S.caught, S.missed, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '낚음', v: S.caught }, { k: '놓침', v: S.missed },
      { k: '상태', v: S.state === 'ready' ? '대기' : S.state === 'wait' ? '입질 대기' : '입질!' }];
  }

  function revive() {
    S.done = false; S.state = 'ready'; S.float = null; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 낚싯대를 다시 던져요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.state = 'ready'; cast(); S.wait = 0.01;
        setTimeout(function () { if (S.state === 'wait') bite(); }, 60);
        S.hint = 0;
        S.float = S.float || { x: E.W / 2, y: WATER + 60, bob: 0 };
        S.state = 'bite'; S.window = 1.4;
        S.fish = S.fish || { size: 20, hue: '#7fe0ff' };
        reel(true);
        return { ok: true, detail: '입질 순간 릴' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
