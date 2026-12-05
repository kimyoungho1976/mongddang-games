/* 코어 06 · 길목 수호 — 길목에 타워를 세워 웨이브를 막는다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var F, S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    F = M.field(C.map, C.seed);
    OBJ = M.objective(MODS.base || 1000, 1);
    S = { x: 120, y: 120, gold: MODS.gold || 120, towers: [], enemies: [], shots: [],
      castle: MODS.hp || 20, wave: 0, spawnT: 1, score: 0, ev: 0, kills: 0, t: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    S.path = [{ x: M.BX + 8, y: 170 }, { x: 150, y: 170 }, { x: 150, y: 90 }, { x: 300, y: 90 },
      { x: 300, y: 250 }, { x: M.BX + M.BW - 8, y: 250 }];
    SK = M.skillbar(S, [
      { key: 'S1', name: '타워 강화', cd: 10, run: function () { S.towers.forEach(function (t) { t.range += 14; t.dmg += 1; }); } },
      { key: 'S2', name: '얼음 타워', cd: 9, run: function () { S.towers.push({ x: S.x, y: S.y, cd: 0, range: 100, dmg: 1, ice: 4 }); } },
      { key: 'S3', name: '금화 수집', cd: 8, run: function () { S.gold += 45; } },
      { key: 'S4', name: '전체 공격', cd: 14, run: function () { S.enemies.forEach(function (e) { e.hp -= 2; }); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function spawnWave() {
    S.wave++;
    for (var i = 0; i < 3 + S.wave; i++) S.enemies.push({ x: S.path[0].x - i * 18, y: S.path[0].y, hp: 3 + S.wave, seg: 0, t: 0, speed: 26 + S.wave * 3 });
    FX.say('웨이브 ' + S.wave + ' 시작!', 1.4);
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.msgT > 0) S.msgT -= dt;
    M.move(S, dt, { speed: 170, r: 8, walls: [] });
    if (I.pressed('ACT')) {
      S.acts++;
      if (S.gold >= 40) {
        var dup = S.towers.some(function (t) { return Math.abs(t.x - S.x) < 16 && Math.abs(t.y - S.y) < 16; });
        if (!dup) { S.towers.push({ x: S.x, y: S.y, cd: 0, range: 92, dmg: 1, ice: 0 }); S.gold -= 40; A.play('key'); }
        else { S.msg = '이미 타워가 있어요'; S.msgT = 1; }
      } else { S.msg = '금화가 부족해요'; S.msgT = 1; }
    }
    if (S.wave < (MODS.waves || 6)) {
      S.spawnT -= dt;
      if (S.spawnT <= 0 && S.enemies.length < 10) { spawnWave(); S.spawnT = 6 / C.pace; }
    }
    /* 적 이동 */
    for (var i = S.enemies.length - 1; i >= 0; i--) {
      var en = S.enemies[i];
      if (en.hp <= 0) {
        S.enemies.splice(i, 1); S.kills++; S.ev++; S.score += 20; OBJ.add(20); S.gold += 8;
        FX.burst(en.x, en.y, '#7fe0a0', 8); A.play('coin');
        continue;
      }
      en.t += dt;
      var target = S.path[Math.min(en.seg + 1, S.path.length - 1)];
      var dx = target.x - en.x, dy = target.y - en.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var sp = en.speed * C.pace * (en.slow > 0 ? 0.5 : 1);
      if (en.slow > 0) en.slow -= dt;
      en.x += dx / d * sp * dt; en.y += dy / d * sp * dt;
      if (d < 6 && en.seg < S.path.length - 1) en.seg++;
      if (en.seg >= S.path.length - 1 && en.x > M.BX + M.BW - 14) {
        S.enemies.splice(i, 1); S.castle--; A.play('hurt'); FX.burst(en.x, en.y, '#ff6f7f', 10);
        if (S.castle <= 0) { finish(false, '성이 함락됐어요.'); return; }
      }
    }
    /* 타워 사격 */
    for (var k = 0; k < S.towers.length; k++) {
      var tw = S.towers[k];
      tw.cd -= dt;
      if (tw.cd > 0) continue;
      var best = null, bd = 1e9;
      for (i = 0; i < S.enemies.length; i++) {
        var dd = E.dist(tw.x, tw.y, S.enemies[i].x, S.enemies[i].y);
        if (dd < tw.range && dd < bd) { bd = dd; best = S.enemies[i]; }
      }
      if (best) {
        S.shots.push({ x: tw.x, y: tw.y, tx: best.x, ty: best.y, t: 0.22, dmg: tw.dmg, ice: tw.ice });
        tw.cd = 0.7 / C.pace;
      }
    }
    for (i = S.shots.length - 1; i >= 0; i--) {
      var sh = S.shots[i];
      sh.t -= dt;
      if (sh.t <= 0) {
        for (k = 0; k < S.enemies.length; k++) {
          if (E.dist(sh.tx, sh.ty, S.enemies[k].x, S.enemies[k].y) < 16) {
            S.enemies[k].hp -= sh.dmg;
            if (sh.ice) S.enemies[k].slow = sh.ice;
          }
        }
        S.shots.splice(i, 1);
      }
    }
    if (S.wave >= (MODS.waves || 6) && S.enemies.length === 0) { finish(true, '모든 웨이브를 막았어요!'); return; }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '성을 지켜냈어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '격파', v: S.kills + '기' }, { k: '웨이브', v: S.wave }, { k: '성', v: S.castle + '/' + (MODS.hp || 20) }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#0a1020', '#04060c');
    F.draw(ctx);
    /* 길 */
    ctx.strokeStyle = 'rgba(255,209,102,0.18)'; ctx.lineWidth = 18; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(S.path[0].x, S.path[0].y);
    for (var i = 1; i < S.path.length; i++) ctx.lineTo(S.path[i].x, S.path[i].y);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,209,102,0.4)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]);
    /* 성 */
    var ex = S.path[S.path.length - 1];
    E.rr(ctx, ex.x - 12, ex.y - 26, 22, 38, 4); ctx.fillStyle = '#6aa8ff'; ctx.fill();
    E.txt(ctx, '성 ' + S.castle, ex.x - 1, ex.y - 32, 9, '#cfe0ff', 'center', 800);
    for (i = 0; i < S.towers.length; i++) {
      var tw = S.towers[i];
      E.rr(ctx, tw.x - 10, tw.y - 10, 20, 20, 4); ctx.fillStyle = tw.ice ? '#7fe0ff' : '#7fe0a0'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(tw.x, tw.y, 4, 0, 6.3); ctx.fillStyle = '#0a1a12'; ctx.fill();
    }
    for (i = 0; i < S.enemies.length; i++) {
      var en = S.enemies[i];
      ctx.fillStyle = en.slow > 0 ? '#7fe0ff' : '#ff6f7f';
      ctx.beginPath(); ctx.arc(en.x, en.y, 8, 0, 6.3); ctx.fill();
      E.bar(ctx, en.x - 9, en.y - 13, 18, 3, Math.max(0, en.hp / (3 + S.wave)), '#ff9f45');
    }
    ctx.strokeStyle = 'rgba(255,209,102,0.7)'; ctx.lineWidth = 2;
    for (i = 0; i < S.shots.length; i++) {
      var sh = S.shots[i];
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(sh.tx, sh.ty); ctx.stroke();
    }
    /* 커서 */
    ctx.strokeStyle = S.gold >= 40 ? '#ffe066' : '#8a8fa8'; ctx.lineWidth = 1.5;
    ctx.strokeRect(S.x - 12, S.y - 12, 24, 24);
    E.txt(ctx, '금화 ' + S.gold, 12, 34, 10, '#ffd166', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '길목 수호', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: Math.round(S.x), y: Math.round(S.y), score: S.score, ev: S.ev, kills: S.kills,
      towers: S.towers.length, gold: S.gold, castle: S.castle, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [Math.round(S.x), Math.round(S.y), S.kills, S.towers.length, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '금화', v: S.gold }, { k: '성', v: S.castle, hot: S.castle <= 5 },
      { k: '웨이브', v: S.wave + '/' + (MODS.waves || 6) }];
  }

  function revive() {
    S.done = false; S.castle = MODS.hp || 20; S.gold += 40; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 성을 다시 지켜요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.gold += 100; S.x = 200; S.y = 120;
        S.towers.push({ x: S.x, y: S.y + 40, cd: 0, range: 140, dmg: 3, ice: 0 });
        S.enemies.push({ x: S.x + 10, y: S.y + 40, hp: 1, seg: 1, t: 0, speed: 10 });
        return { ok: true, detail: '타워 건설 + 적 투입' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
