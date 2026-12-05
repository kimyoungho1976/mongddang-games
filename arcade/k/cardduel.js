/* 코어 36 · 카드 대결 — 카드를 골라 적의 체력을 깎고 내 체력을 지킨다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();

  function reset() {
    OBJ = M.objective(MODS.base || 900, 1);
    S = { sel: 0, hand: [], hp: 10, maxHp: 10, energy: 3, maxE: 3, enemy: null,
      score: 0, ev: 0, wins: 0, shield: 0, buff: 0, enemyT: 0, t: 0,
      acts: 0, skills: 0, lastSkill: '', done: false, msg: '', msgT: 0 };
    deal(); newEnemy();
    SK = M.skillbar(S, [
      { key: 'S1', name: '방어 카드', cd: 8, run: function () { S.hand.push({ name: '방패', atk: 0, def: 8, cost: 1, color: '#6aa8ff' }); S.energy = Math.min(S.maxE, S.energy + 1); } },
      { key: 'S2', name: '공격 강화', cd: 9, run: function () { S.buff = 6; } },
      { key: 'S3', name: '에너지 회복', cd: 7, run: function () { S.energy = Math.min(S.maxE + 1, S.energy + 2); } },
      { key: 'S4', name: '필살기', cd: 14, run: function () { S.enemy.hp -= 8; S.score += 60; OBJ.add(60); S.ev++; FX.burst(E.W / 2, 120, '#ffd166', 20); } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function deal() {
    S.hand = [];
    var kinds = [['베기', 3, 0, 1, '#ff8f7a'], ['강타', 5, 0, 2, '#ffd166'], ['방패', 0, 4, 1, '#6aa8ff'], ['회복', 0, 0, 2, '#7fe0a0'], ['연격', 2, 0, 1, '#a48bff']];
    for (var i = 0; i < (MODS.hand || 5); i++) {
      var k = kinds[i % kinds.length];
      S.hand.push({ name: k[0], atk: k[1], def: k[2], cost: k[3], color: k[4] });
    }
  }

  function newEnemy() {
    S.enemy = { name: ['그림자 기사', '탑의 주인', '붉은 마법사'][S.wins % 3], hp: MODS.enemyHp || 20, maxHp: MODS.enemyHp || 20, atk: 3 };
    S.enemyT = 3;
    S.maxE = 3; S.energy = 3;
    deal();
  }

  function play() {
    var c = S.hand[S.sel];
    if (!c) return;
    if (S.energy < c.cost) { S.msg = '에너지가 부족해요'; S.msgT = 1; return; }
    S.energy -= c.cost;
    if (c.name === '회복') { S.hp = Math.min(S.maxHp, S.hp + 4); FX.text(E.W / 2, 250, '+4 HP', '#7fe0a0'); }
    else if (c.def) { S.shield += c.def; FX.text(E.W / 2, 250, '방어 +' + c.def, '#6aa8ff'); }
    else {
      var dmg = c.atk + (S.buff > 0 ? 2 : 0);
      S.enemy.hp -= dmg; S.score += dmg * 10; OBJ.add(dmg * 10); S.ev++;
      FX.text(E.W / 2, 120, '-' + dmg, '#ff8f7f');
      FX.burst(E.W / 2, 120, '#ff8f7a', 8);
    }
    S.hand.splice(S.sel, 1);
    S.sel = Math.max(0, Math.min(S.hand.length - 1, S.sel));
    A.play('click');
    if (!S.hand.length) deal();
    if (S.enemy.hp <= 0) {
      S.wins++; S.score += 150; OBJ.add(150);
      FX.say('적을 쓰러뜨렸어요!', 1.4); newEnemy();
    }
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.buff > 0) S.buff -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var sx = M.stepX(), sy = M.stepY();
    if (sx && S.hand.length) S.sel = (S.sel + sx + S.hand.length) % S.hand.length;
    if (sy && S.hand.length) S.sel = (S.sel + sy * 3 + S.hand.length * 2) % S.hand.length;
    if (I.pressed('ACT')) { S.acts++; play(); if (S.done) return; }
    S.enemyT -= dt * C.pace;
    if (S.enemyT <= 0) {
      S.enemyT = 3.2 / C.pace;
      var dmg = S.enemy.atk;
      if (S.shield > 0) { var absorbed = Math.min(S.shield, dmg); S.shield -= absorbed; dmg -= absorbed; }
      if (dmg > 0) { S.hp -= dmg; A.play('hurt'); FX.burst(100, 250, '#ff6f7f', 10); }
      S.energy = Math.min(S.maxE, S.energy + 1);
      if (S.hp <= 0) { finish(false, '체력이 0이 되었어요.'); return; }
    }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '카드 대결에서 이겼어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '격파', v: S.wins + '명' }, { k: '체력', v: Math.max(0, S.hp) + '/10' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#120c1c', '#06040a');
    /* 적 */
    E.txt(ctx, S.enemy.name, E.W / 2, 60, 12, '#ffe9b8', 'center', 800);
    E.rr(ctx, 170, 74, 140, 90, 12); ctx.fillStyle = 'rgba(164,139,255,0.25)'; ctx.fill();
    E.txt(ctx, '☠', E.W / 2, 128, 36, '#d9c6ff', 'center', 700);
    E.bar(ctx, E.W / 2 - 80, 172, 160, 9, Math.max(0, S.enemy.hp) / S.enemy.maxHp, '#ff6f7f');
    E.txt(ctx, S.enemy.hp + ' / ' + S.enemy.maxHp, E.W / 2, 196, 9, '#ffc7d0', 'center', 800);
    /* 내 체력·에너지 */
    E.bar(ctx, 24, 214, 150, 8, Math.max(0, S.hp) / S.maxHp, '#7fe0a0');
    E.txt(ctx, 'HP ' + Math.max(0, S.hp), 24, 210, 9, '#c9ffd9', 'left', 800);
    for (var e = 0; e < S.maxE; e++) {
      ctx.fillStyle = e < S.energy ? '#ffd166' : 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.arc(250 + e * 20, 210, 7, 0, 6.3); ctx.fill();
    }
    E.txt(ctx, '에너지', 250, 228, 8, '#93a1c9', 'left', 700);
    if (S.shield > 0) E.txt(ctx, '방어 ' + S.shield, 340, 210, 10, '#6aa8ff', 'left', 800);
    /* 손패 */
    for (var i = 0; i < S.hand.length; i++) {
      var c = S.hand[i], x = 24 + (i % 3) * 100, y = 232 + Math.floor(i / 3) * 62;
      E.rr(ctx, x, y, 92, 56, 8);
      ctx.fillStyle = i === S.sel ? 'rgba(255,224,102,0.22)' : 'rgba(255,255,255,0.07)';
      ctx.fill();
      ctx.strokeStyle = i === S.sel ? '#ffe066' : c.color;
      ctx.lineWidth = i === S.sel ? 2.5 : 1.4; ctx.stroke();
      E.txt(ctx, c.name, x + 46, y + 16, 11, c.color, 'center', 800);
      if (c.atk) E.txt(ctx, '공격 ' + c.atk, x + 46, y + 32, 10, '#ffb0a0', 'center', 700);
      if (c.def) E.txt(ctx, '방어 ' + c.def, x + 46, y + 32, 10, '#9fd0ff', 'center', 700);
      if (c.name === '회복') E.txt(ctx, '회복 4', x + 46, y + 32, 10, '#9ff5b6', 'center', 700);
      E.txt(ctx, '⚡' + c.cost, x + 46, y + 46, 9, '#ffd166', 'center', 700);
    }
    E.txt(ctx, '격파 ' + S.wins, 12, 34, 10, '#a48bff', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '카드 대결', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: 24 + (S.sel % 3) * 100 + 46, y: 232 + Math.floor(S.sel / 3) * 62, score: S.score, ev: S.ev, hp: S.hp,
      enemyHp: S.enemy ? S.enemy.hp : 0, energy: S.energy, wins: S.wins, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.sel, S.hp, S.enemy ? S.enemy.hp : 0, S.energy, S.wins, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '적 HP', v: S.enemy ? S.enemy.hp : 0 },
      { k: '내 HP', v: Math.max(0, S.hp), hot: S.hp <= 3 }, { k: '에너지', v: S.energy }];
  }

  function revive() {
    S.done = false; S.hp = S.maxHp; S.shield = 4; S.energy = S.maxE; OBJ.win = false; OBJ.lose = false;
    FX.say('부활! 카드를 다시 잡아요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.energy = 4; S.sel = 0;
        S.hand[0] = { name: '강타', atk: 5, def: 0, cost: 1, color: '#ffd166' };
        play();
        return { ok: true, detail: '공격 카드 사용' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
