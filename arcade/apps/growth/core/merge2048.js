/* 몽땅 오락실 — 2호 신작: 숫자 합치기 2048 (WASD·방향키·스와이프·화면 패드)
 * 한 판: 4×4 판에서 같은 숫자를 밀어 합칩니다. 2048 달성 후에도 계속할 수 있습니다.
 * 의존: W.E(그리기), W.Input(키), W.UI.gameOver(결과)
 */
(function () {
  'use strict';
  var W = (window.WASD = window.WASD || {});
  var E = W.E, CFG = W.CFG || {};
  var N = 4;
  var BEST_KEY = 'm2048.best.' + (CFG.slug || 'merge2048');

  var S = null, t = 0;
  var COLORS = {
    2: ['#2a3550', '#dfe8ff'], 4: ['#33436a', '#eaf2ff'], 8: ['#3f5f8f', '#ffffff'],
    16: ['#3f7fa8', '#ffffff'], 32: ['#2f9f8f', '#ffffff'], 64: ['#48c08a', '#062015'],
    128: ['#ffd166', '#20160a'], 256: ['#ffb84d', '#20160a'], 512: ['#ff9f43', '#20160a'],
    1024: ['#ff7f50', '#20160a'], 2048: ['#ff5f7e', '#ffffff']
  };

  function best() { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch (e) { return 0; } }
  function setBest(v) { try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* 무시 */ } }

  function empty() {
    var a = [];
    for (var r = 0; r < N; r++) { a.push([0, 0, 0, 0]); }
    return a;
  }
  function reset() {
    S = { g: empty(), score: 0, best: best(), moves: 0, over: false, won: false, keep: false,
          anim: 0, prev: null, pops: [], undo: null, bestAt: 0, swipe: null };
    spawn(); spawn();
    S.prev = clone(S.g);
  }
  function clone(g) { return g.map(function (row) { return row.slice(); }); }

  function spawn() {
    var spots = [];
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (!S.g[r][c]) spots.push([r, c]);
    if (!spots.length) return;
    var p = spots[Math.floor(Math.random() * spots.length)];
    S.g[p[0]][p[1]] = Math.random() < 0.9 ? 2 : 4;
    S.pops.push({ r: p[0], c: p[1], t: 1 });
  }

  function canMove() {
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        var v = S.g[r][c];
        if (!v) return true;
        if (c < N - 1 && v === S.g[r][c + 1]) return true;
        if (r < N - 1 && v === S.g[r + 1][c]) return true;
      }
    }
    return false;
  }

  function slide(dir) {
    if (S.over && !S.keep) return;
    var before = clone(S.g), moved = false, gained = 0;
    var grid = S.g;
    var order = [0, 1, 2, 3];
    var rev = (dir === 'right' || dir === 'down');
    if (rev) order = [3, 2, 1, 0];

    function line(idx) {
      var vals = [];
      for (var i = 0; i < N; i++) {
        var r = dir === 'left' || dir === 'right' ? idx : order[i];
        var c = dir === 'left' || dir === 'right' ? order[i] : idx;
        var v = grid[r][c];
        if (v) vals.push(v);
      }
      var out = [];
      for (var k = 0; k < vals.length; k++) {
        if (k + 1 < vals.length && vals[k] === vals[k + 1]) { out.push(vals[k] * 2); gained += vals[k] * 2; k++; }
        else out.push(vals[k]);
      }
      while (out.length < N) out.push(0);
      for (var j = 0; j < N; j++) {
        var rr = dir === 'left' || dir === 'right' ? idx : order[j];
        var cc = dir === 'left' || dir === 'right' ? order[j] : idx;
        if (grid[rr][cc] !== out[j]) moved = true;
        grid[rr][cc] = out[j];
      }
    }
    for (var i = 0; i < N; i++) line(i);
    if (!moved) return;

    S.undo = { g: before, score: S.score };
    S.score += gained;
    S.moves += 1;
    S.anim = 1;
    if (S.score > S.best) { S.best = S.score; setBest(S.best); }
    spawn();
    if (!canMove()) { S.over = true; finish(); return; }
    if (!S.won && S.g.some(function (row) { return row.some(function (v) { return v >= 2048; }); })) {
      S.won = true;
      W.UI.gameOver({
        score: S.score, clear: true,
        title: '2048 달성! 계속 합쳐 더 큰 수에 도전하세요.',
        stats: [{ k: '점수', v: E.fmt(S.score) }, { k: '이동', v: S.moves + '회' }, { k: '최고 타일', v: maxTile() }]
      });
      S.keep = true;
      S.over = false;
    }
  }

  function maxTile() {
    var m = 0;
    S.g.forEach(function (row) { row.forEach(function (v) { if (v > m) m = v; }); });
    return String(m);
  }
  function finish() {
    W.UI.gameOver({
      score: S.score, clear: false,
      title: '더 밀 곳이 없어요. 한 판 더 하면 손이 기억합니다.',
      stats: [{ k: '점수', v: E.fmt(S.score) }, { k: '이동', v: S.moves + '회' }, { k: '최고 타일', v: maxTile() }]
    });
  }

  /* ── 그리기 ─────────────────────────────────────────── */
  function draw() {
    var c = W.ctx;
    var g2 = c.createLinearGradient(0, 0, 0, E.H);
    g2.addColorStop(0, '#101a33'); g2.addColorStop(1, '#070b14');
    c.fillStyle = g2; c.fillRect(0, 0, E.W, E.H);

    var board = 320, bx = 14, by = 26, pad = 9;
    E.rr(c, bx - 6, by - 6, board + 12, board + 12, 16);
    c.fillStyle = 'rgba(12,20,36,.92)'; c.fill();
    c.strokeStyle = 'rgba(120,150,220,.22)'; c.lineWidth = 1.4; c.stroke();

    var cell = (board - pad * (N + 1)) / N;
    for (var r = 0; r < N; r++) {
      for (var q = 0; q < N; q++) {
        var x = bx + pad + q * (cell + pad), y = by + pad + r * (cell + pad);
        E.rr(c, x, y, cell, cell, 10);
        c.fillStyle = 'rgba(255,255,255,.045)'; c.fill();
        var v = S.g[r][q];
        if (!v) continue;
        var col = COLORS[v] || ['#ff5f7e', '#ffffff'];
        var pop = 1;
        for (var p = 0; p < S.pops.length; p++) {
          if (S.pops[p].r === r && S.pops[p].c === q) pop = 1 + S.pops[p].t * 0.18;
        }
        var size = cell * pop, off = (cell - size) / 2;
        E.rr(c, x + off, y + off, size, size, 10);
        c.fillStyle = col[0]; c.fill();
        c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 1; c.stroke();
        var fs = v >= 1024 ? 19 : v >= 128 ? 22 : 25;
        E.txt(c, String(v), x + cell / 2, y + cell / 2 + fs * 0.34, fs, col[1], 'center', 900);
      }
    }

    /* 오른쪽 정보 */
    var ix = 352;
    E.txt(c, '점수', ix, 48, 10, '#93a1c9', 'left', 700);
    E.txt(c, E.fmt(S.score), ix, 72, 22, '#ffffff', 'left', 900);
    E.txt(c, '최고', ix, 100, 10, '#93a1c9', 'left', 700);
    E.txt(c, E.fmt(S.best), ix, 120, 16, '#ffd166', 'left', 800);
    E.txt(c, '이동', ix, 148, 10, '#93a1c9', 'left', 700);
    E.txt(c, S.moves + '회', ix, 166, 14, '#dfe8ff', 'left', 800);

    /* 되돌리기 버튼 */
    E.rr(c, ix, 186, 112, 40, 11);
    c.fillStyle = S.undo ? 'rgba(38,58,96,.95)' : 'rgba(20,28,46,.9)'; c.fill();
    c.strokeStyle = S.undo ? 'rgba(255,196,94,.45)' : 'rgba(90,110,150,.22)'; c.lineWidth = 1.2; c.stroke();
    E.txt(c, '↩ 되돌리기', ix + 56, 211, 11.5, S.undo ? '#ffe08a' : '#6f7da0', 'center', 800);

    E.txt(c, 'WASD·방향키·스와이프', 240, 352, 10, '#6f7da0', 'center', 700);
  }

  /* ── 프레임 ─────────────────────────────────────────── */
  function frame(dt) {
    if (!S) reset();
    t += dt;
    if (S.anim > 0) S.anim = Math.max(0, S.anim - dt * 7);
    for (var i = S.pops.length - 1; i >= 0; i--) {
      S.pops[i].t -= dt * 6;
      if (S.pops[i].t <= 0) S.pops.splice(i, 1);
    }
    var I = W.Input;
    if (I) {
      if (I.pressed('LEFT')) slide('left');
      else if (I.pressed('RIGHT')) slide('right');
      else if (I.pressed('UP')) slide('up');
      else if (I.pressed('DOWN')) slide('down');
    }
    draw();
  }

  function hud() {
    if (!S) return [];
    return [{ k: '점수', v: E.fmt(S.score), hot: true }, { k: '최고', v: E.fmt(S.best) },
            { k: '이동', v: S.moves }, { k: '최대', v: maxTile() }];
  }

  function probe() {
    if (!S) return { score: 0, hash: '' };
    var flat = S.g.map(function (row) { return row.join(','); }).join('|');
    return { score: S.score, moves: S.moves, over: S.over,
             hash: [S.score, S.moves, flat].join('#') };
  }

  function undo() {
    if (!S.undo) return;
    S.g = clone(S.undo.g);
    S.score = S.undo.score;
    S.undo = null;
    S.over = false;
    S.moves = Math.max(0, S.moves - 1);
  }

  function bindPointer() {
    var cv = document.getElementById('cv');
    if (!cv || cv.__m2048) return;
    cv.__m2048 = true;
    var sx = 0, sy = 0;
    cv.addEventListener('pointerdown', function (e) {
      sx = e.clientX; sy = e.clientY;
    });
    cv.addEventListener('pointerup', function (e) {
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) < 24 && Math.abs(dy) < 24) {
        /* 탭: 되돌리기 버튼 영역이면 실행 */
        var r = cv.getBoundingClientRect();
        var gx = (e.clientX - r.left) / r.width * 480, gy = (e.clientY - r.top) / r.height * 360;
        if (gx > 352 && gx < 464 && gy > 186 && gy < 226) undo();
        return;
      }
      if (Math.abs(dx) > Math.abs(dy)) slide(dx > 0 ? 'right' : 'left');
      else slide(dy > 0 ? 'down' : 'up');
    });
  }

  W.Game = {
    id: CFG.slug, name: CFG.title,
    init: function () { bindPointer(); },
    start: function () { reset(); bindPointer(); },
    stop: function () { },
    frame: frame, hud: hud, probe: probe,
    test: {
      end: function () { S.over = true; finish(); },
      add: function (n) { S.score += (n || 100); },
      undo: undo,
      state: function () { return { score: S.score, moves: S.moves, best: S.best, over: S.over }; }
    }
  };
})();
