/* 코어 18 · 카드 짝맞추기 — 카드를 뒤집어 같은 그림 짝을 모두 맞춘다 */
(function () {
  'use strict';
  var W = window.WASD, E = W.E, I = W.Input, A = W.Audio, M = W.Mech, CFG = W.CFG;
  var C = M.cfg(), MODS = CFG.mods || {};
  var S = null, OBJ = null, SK = null, FX = M.fx();
  var COLS = 4, ROWS = 3, CW = 82, CH = 72, OX = 76, OY = 92;
  var ICONS = ['🌙', '⭐', '🍀', '🔥', '💧', '⚡'];

  function reset() {
    OBJ = M.objective(MODS.base || 800, 1);
    S = { sel: 0, cards: [], open: [], lock: 0, score: 0, ev: 0, pairs: 0, tries: 0,
      peek: 0, acts: 0, skills: 0, lastSkill: '', done: false, t: 0, msg: '', msgT: 0 };
    deal();
    SK = M.skillbar(S, [
      { key: 'S1', name: '힌트', cd: 8, run: function () { hint(); } },
      { key: 'S2', name: '시간 벌기', cd: 10, run: function () { S.lock = 0; } },
      { key: 'S3', name: '한 장 더 보기', cd: 9, run: function () { S.peek = 2.2; } },
      { key: 'S4', name: '전체 공개', cd: 18, run: function () { S.peek = 3.5; } }
    ]);
    FX.say(M.modeBanner(OBJ), 2.0);
  }

  function deal() {
    var n = (MODS.pairs || 6), deck = [];
    for (var i = 0; i < n; i++) { deck.push(i); deck.push(i); }
    for (i = deck.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    S.cards = deck.map(function (v) { return { v: v, open: false, done: false }; });
    S.open = []; S.pairs = 0; S.tries = 0;
  }

  function flip(i) {
    var c = S.cards[i];
    if (S.lock > 0 || c.open || c.done) return;
    c.open = true;
    S.open.push(i);
    A.play('click');
    if (S.open.length === 2) {
      S.tries++;
      var a = S.cards[S.open[0]], b = S.cards[S.open[1]];
      if (a.v === b.v) {
        var p0 = S.open[0], p1 = S.open[1];
        a.done = true; b.done = true; S.open = []; S.pairs++; S.ev++;
        var gain = 50; S.score += gain; OBJ.add(gain);
        FX.burst(OX + (p0 % COLS) * CW + 30, OY + Math.floor(p0 / COLS) * CH + 26, '#ffd166', 8);
        FX.burst(OX + (p1 % COLS) * CW + 30, OY + Math.floor(p1 / COLS) * CH + 26, '#ffd166', 8);
        A.play('coin');
        if (S.pairs >= (MODS.pairs || 6)) { S.score += 150; OBJ.add(150); FX.say('짝을 모두 맞췄어요! 새 판', 1.6); deal(); }
      } else {
        S.lock = 0.75;
      }
    }
  }

  function hint() {
    for (var i = 0; i < S.cards.length; i++) {
      if (S.cards[i].done) continue;
      for (var j = i + 1; j < S.cards.length; j++) {
        if (!S.cards[j].done && S.cards[j].v === S.cards[i].v) { S.cards[i].open = true; S.cards[j].open = true; return; }
      }
    }
  }

  function update(dt) {
    if (S.done) return;
    SK.update(dt); SK.tryKeys();
    if (S.lock > 0) {
      S.lock -= dt;
      if (S.lock <= 0) { S.cards.forEach(function (c) { if (!c.done) c.open = false; }); S.open = []; }
    }
    if (S.peek > 0) S.peek -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    var dx = M.stepX(), dy = M.stepY();
    if (dx) S.sel = (S.sel + (dx > 0 ? 1 : -1) + 12) % 12;
    if (dy) S.sel = (S.sel + (dy > 0 ? COLS : -COLS) + 12) % 12;
    if (I.pressed('ACT')) { S.acts++; flip(S.sel); }
    OBJ.tick(dt);
    if (OBJ.win) { finish(true, '카드 짝을 모두 맞췄어요!'); return; }
    if (OBJ.lose) { finish(false, '점수가 0이 되었어요.'); return; }
    FX.step(dt);
  }

  function finish(clear, title) {
    if (S.done) return;
    S.done = true; A.play(clear ? 'win' : 'lose');
    W.UI.gameOver({ score: S.score, clear: clear, title: title,
      stats: [{ k: '짝', v: S.pairs + '쌍' }, { k: '시도', v: S.tries + '회' }, { k: '모드', v: OBJ.modeName() }] });
  }

  function draw() {
    var ctx = W.ctx;
    M.board(ctx, '#101024', '#060612');
    for (var i = 0; i < 12; i++) {
      var c = S.cards[i], x = OX + (i % COLS) * CW, y = OY + Math.floor(i / COLS) * CH;
      if (!c) continue;
      var show = c.open || c.done || S.peek > 0;
      E.rr(ctx, x, y, CW - 12, CH - 12, 8);
      ctx.fillStyle = c.done ? 'rgba(164,139,255,0.35)' : (show ? '#2b3670' : '#1a2246');
      ctx.fill();
      ctx.strokeStyle = i === S.sel ? '#ffe066' : 'rgba(150,170,240,0.35)';
      ctx.lineWidth = i === S.sel ? 2.5 : 1; ctx.stroke();
      if (show) {
        E.txt(ctx, ICONS[c.v % ICONS.length], x + (CW - 12) / 2, y + (CH - 12) / 2 + 8, 22, '#ffe9b8', 'center', 700);
      } else {
        E.txt(ctx, '?', x + (CW - 12) / 2, y + (CH - 12) / 2 + 8, 18, 'rgba(160,180,255,0.5)', 'center', 800);
      }
    }
    E.txt(ctx, '짝 ' + S.pairs + '/' + (MODS.pairs || 6) + ' · 시도 ' + S.tries, 12, 34, 10, '#a48bff', 'left', 800);
    FX.draw(ctx);
    M.chrome(ctx, '카드 짝맞추기', OBJ, SK);
  }

  function probe() {
    if (!S) return { x: 0, y: 0, score: 0, hash: '', over: true };
    return { x: OX + (S.sel % COLS) * CW, y: OY + Math.floor(S.sel / COLS) * CH, score: S.score,
      ev: S.ev, pairs: S.pairs, tries: S.tries, open: S.open.length, acts: S.acts, skills: S.skills,
      mode: C.mode, map: C.map, input: C.input, lastSkill: S.lastSkill, over: S.done,
      hash: [S.sel, S.pairs, S.tries, S.ev, S.score, S.acts, S.skills].join('|') };
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score) }, { k: '짝', v: S.pairs + '/' + (MODS.pairs || 6) },
      { k: '시도', v: S.tries }, { k: '모드', v: OBJ.modeName() }];
  }

  function revive() {
    S.done = false; S.lock = 0; OBJ.win = false; OBJ.lose = false;
    S.cards.forEach(function (c) { if (!c.done) c.open = false; });
    S.open = [];
    FX.say('부활! 카드를 다시 뒤집어요', 1.5);
  }

  W.Game = {
    id: CFG.slug, name: CFG.title, init: function () { },
    start: reset, stop: function () { },
    frame: function (dt) { if (!S) reset(); S.t += dt; update(dt); draw(); },
    probe: probe, hud: hud, revive: revive,
    test: {
      end: function () { finish(false, '테스트 종료'); },
      core: function () {
        S.lock = 0; S.open = [];
        S.cards.forEach(function (c) { if (!c.done) c.open = false; });
        for (var i = 0; i < S.cards.length; i++) {
          if (S.cards[i].done) continue;
          for (var j = i + 1; j < S.cards.length; j++) {
            if (!S.cards[j].done && S.cards[j].v === S.cards[i].v) {
              S.sel = i; flip(i); S.sel = j; flip(j);
              return { ok: true, detail: '짝 두 장 뒤집기' };
            }
          }
        }
        return { ok: false, detail: '남은 짝 없음' };
      },
      addScore: function (n) { S.score += n || 500; OBJ.add(n || 500); },
      set: function (o) { Object.assign(S, o || {}); }
    }
  };
})();
