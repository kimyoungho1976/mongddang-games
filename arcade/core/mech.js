/* WASD 게임 공장 v2 — 구조 변주 레이어 (mech.js)
 *
 * 2차 500종은 50개의 서로 다른 코어 메커니즘 × 10개의 "구조 변주"로 만듭니다.
 * 구조 변주 = 목표(mode) · 지형(map) · 조작 방식(input) · 속도(pace).
 * 이 파일이 그 네 축을 실제 규칙으로 바꿔 줍니다. (스킨 교체가 아닙니다)
 *
 *   mode  : score(목표 점수) | survive(시간 생존) | stages(5구간) | sprint(60초 스코어) | elite(강화 목표) | reverse(감쇠 역방향)
 *   map   : open | corridor | islands | maze | ring
 *   input : free(연속 이동) | step(24px 격자 스텝)
 *   pace  : 난이도 배율 (적 속도·스폰·제한시간에 반영)
 */
(function () {
  'use strict';
  var W = (window.WASD = window.WASD || {});
  var E = W.E;
  function IN() { return W.Input; }

  var CELL = 24;
  var BX = 12, BY = 34, BW = 456, BH = 314; /* 플레이 영역(상단 HUD 26px 아래) */

  var MODE_KO = { score: '목표 점수', survive: '시간 생존', stages: '5구간 클리어', sprint: '60초 스프린트', elite: '강화 목표', reverse: '역방향 감쇠' };
  var MAP_KO = { open: '개방 지형', corridor: '복도 지형', islands: '섬 지형', maze: '미로 지형', ring: '고리 지형' };
  var INPUT_KO = { free: '연속 이동', step: '격자 스텝' };

  function rng(seed) {
    var s = (seed || 1) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  }

  function cfg() {
    var v = (W.CFG && W.CFG.var) || {};
    var mode = MODE_KO[v.mode] ? v.mode : 'score';
    var map = MAP_KO[v.map] ? v.map : 'open';
    var input = INPUT_KO[v.input] ? v.input : 'free';
    return {
      mode: mode, map: map, input: input,
      pace: Math.max(0.6, Math.min(1.9, +(v.pace || 1))),
      seed: +(v.seed || 1),
      rev: mode === 'reverse',
      step: input === 'step'
    };
  }

  /* ── 지형 ─────────────────────────────────────────────── */
  function rect(x, y, w, h) { return { x: x, y: y, w: w, h: h }; }

  function field(kind, seed) {
    var R = rng((seed || 1) * 7919 + 13);
    var walls = [];
    var i;
    if (kind === 'corridor') {
      walls.push(rect(12, 150, 170, 16));
      walls.push(rect(298, 150, 170, 16));
      walls.push(rect(12, 208, 120, 16));
      walls.push(rect(348, 208, 120, 16));
      walls.push(rect(214, 34, 16, 78));
      walls.push(rect(250, 236, 16, 112));
    } else if (kind === 'islands') {
      var spots = [[70, 80], [350, 70], [200, 150], [60, 240], [330, 240], [210, 280]];
      for (i = 0; i < spots.length; i++) {
        var w = 54 + Math.floor(R() * 40), h = 40 + Math.floor(R() * 34);
        walls.push(rect(spots[i][0] - w / 2, spots[i][1] - h / 2, w, h));
      }
    } else if (kind === 'maze') {
      /* 6×5 격자 벽 — 지나갈 틈을 남긴 미로 */
      for (i = 1; i < 6; i++) {
        var x = BX + i * 76;
        var gapY = BY + 20 + Math.floor(R() * 5) * 46;
        if (gapY - BY > 46) walls.push(rect(x, BY, 12, gapY - BY - 40));
        if (BY + BH - (gapY + 90) > 20) walls.push(rect(x, gapY + 90, 12, BY + BH - (gapY + 90)));
      }
      for (i = 0; i < 4; i++) {
        var y = BY + 62 + i * 70;
        var gapX = BX + 30 + Math.floor(R() * 6) * 62;
        walls.push(rect(BX, y, Math.max(0, gapX - BX - 46), 12));
        walls.push(rect(gapX + 86, y, Math.max(0, BX + BW - (gapX + 86)), 12));
      }
    } else if (kind === 'ring') {
      var cx = 240, cy = 192, r = 96, n = 16;
      for (i = 0; i < n; i++) {
        if (i === 2 || i === 11) continue; /* 출입구 두 곳 */
        var a = (i / n) * Math.PI * 2, a2 = ((i + 1) / n) * Math.PI * 2;
        var mx = cx + Math.cos(a) * r, my = cy + Math.sin(a) * r;
        var ex = cx + Math.cos(a2) * r, ey = cy + Math.sin(a2) * r;
        walls.push(rect(Math.min(mx, ex) - 7, Math.min(my, ey) - 7, Math.abs(ex - mx) + 14, Math.abs(ey - my) + 14));
      }
    }
    var f = {
      kind: kind, walls: walls, cell: CELL,
      bx: BX, by: BY, bw: BW, bh: BH,
      isWall: function (x, y, pad) {
        var p = pad || 0;
        if (x < BX - p || y < BY - p || x > BX + BW + p || y > BY + BH + p) return true;
        for (var k = 0; k < walls.length; k++) {
          var w0 = walls[k];
          if (x > w0.x - p && x < w0.x + w0.w + p && y > w0.y - p && y < w0.y + w0.h + p) return true;
        }
        return false;
      },
      freeCell: function () {
        for (var tries = 0; tries < 400; tries++) {
          var c = { x: BX + 14 + Math.floor(Math.random() * ((BW - 28) / CELL)) * CELL,
                    y: BY + 14 + Math.floor(Math.random() * ((BH - 28) / CELL)) * CELL };
          if (!f.isWall(c.x, c.y, 12)) return c;
        }
        return { x: BX + 30, y: BY + 30 };
      },
      freeRect: function (w, h) {
        for (var tries = 0; tries < 400; tries++) {
          var x = BX + 8 + Math.random() * (BW - w - 16);
          var y = BY + 8 + Math.random() * (BH - h - 16);
          if (!f.isWall(x + w / 2, y + h / 2, Math.max(w, h) / 2 + 4)) return { x: x, y: y, w: w, h: h };
        }
        return { x: 40, y: 60, w: w, h: h };
      },
      draw: function (ctx) {
        ctx.save();
        ctx.fillStyle = 'rgba(120,150,230,0.05)';
        for (var gx = BX; gx <= BX + BW; gx += CELL) ctx.fillRect(gx, BY, 1, BH);
        for (var gy = BY; gy <= BY + BH; gy += CELL) ctx.fillRect(BX, gy, BW, 1);
        for (var k = 0; k < walls.length; k++) {
          var r0 = walls[k];
          E.rr(ctx, r0.x, r0.y, r0.w, r0.h, 4);
          ctx.fillStyle = 'rgba(70,96,164,0.55)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(150,180,255,0.35)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }
    };
    return f;
  }

  function hitRect(x, y, r, w0) {
    var nx = Math.max(w0.x, Math.min(x, w0.x + w0.w));
    var ny = Math.max(w0.y, Math.min(y, w0.y + w0.h));
    var dx = x - nx, dy = y - ny;
    return dx * dx + dy * dy < r * r;
  }

  function collide(x, y, r, walls) {
    var px = x, py = y;
    for (var k = 0; k < walls.length; k++) {
      var w0 = walls[k];
      if (!hitRect(px, py, r, w0)) continue;
      var nx = Math.max(w0.x, Math.min(px, w0.x + w0.w));
      var ny = Math.max(w0.y, Math.min(py, w0.y + w0.h));
      var dx = px - nx, dy = py - ny;
      var d = Math.sqrt(dx * dx + dy * dy) || 0.001;
      if (d < r) {
        if (dx === 0 && dy === 0) {
          /* 중심이 사각형 안 → 가장 가까운 변으로 밀어냄 */
          var l = px - w0.x, rr = w0.x + w0.w - px, t = py - w0.y, b = w0.y + w0.h - py;
          var m = Math.min(l, rr, t, b);
          if (m === l) px = w0.x - r; else if (m === rr) px = w0.x + w0.w + r;
          else if (m === t) py = w0.y - r; else py = w0.y + w0.h + r;
        } else {
          px = nx + (dx / d) * r;
          py = ny + (dy / d) * r;
        }
      }
    }
    px = Math.max(BX + r, Math.min(BX + BW - r, px));
    py = Math.max(BY + r, Math.min(BY + BH - r, py));
    return { x: px, y: py };
  }

  function dirX() { var v = IN().dirX(); return cfg().rev ? -v : v; }
  function stepX() {
    var c = cfg();
    if (IN().pressed('RIGHT')) return c.rev ? -1 : 1;
    if (IN().pressed('LEFT')) return c.rev ? 1 : -1;
    return 0;
  }
  function stepY() {
    if (IN().pressed('DOWN')) return 1;
    if (IN().pressed('UP')) return -1;
    return 0;
  }
  function dirY() { return IN().dirY(); }

  /* 공통 이동: 연속(free) 또는 24px 격자 스텝(step) */
  function move(p, dt, opt) {
    var o = opt || {}, c = cfg();
    var sp = (o.speed || 150) * c.pace;
    if (p.slow > 0) sp *= 0.45;
    if (c.step) {
      p.stepT = (p.stepT || 0) - dt;
      var dx = dirX(), dy = dirY();
      if ((dx || dy) && p.stepT <= 0) {
        var ux = dx ? (dx > 0 ? 1 : -1) : 0;
        var uy = dx ? 0 : (dy > 0 ? 1 : -1);
        var nx = p.x + ux * CELL, ny = p.y + uy * CELL;
        var got = collide(nx, ny, o.r || 9, o.walls || []);
        if (Math.abs(got.x - nx) < 2 && Math.abs(got.y - ny) < 2) { p.x = nx; p.y = ny; }
        p.stepT = 0.135 / c.pace;
      }
    } else {
      var mvx = dirX() * sp * dt, mvy = dirY() * sp * dt;
      if (mvx || mvy) {
        var g = collide(p.x + mvx, p.y + mvy, o.r || 9, o.walls || []);
        p.x = g.x; p.y = g.y;
      }
    }
    if (p.x < BX + 6) p.x = BX + 6;
    if (p.x > BX + BW - 6) p.x = BX + BW - 6;
    if (p.y < BY + 6) p.y = BY + 6;
    if (p.y > BY + BH - 6) p.y = BY + BH - 6;
    return p;
  }

  /* ── 목표(구조 변주) ─────────────────────────────────── */
  function objective(base, scale) {
    var c = cfg();
    var b = Math.max(60, Math.round((base || 1000) * (scale || 1)));
    var o = {
      mode: c.mode, base: b, target: b, score: 0, prog: 0, stage: 1, stages: 5,
      timeLeft: 0, timeMax: 0, win: false, lose: false, stageCleared: false,
      banner: '', drain: 0
    };
    if (c.mode === 'score') { o.target = b; }
    else if (c.mode === 'survive') { o.timeMax = o.timeLeft = Math.round(60 / c.pace); }
    else if (c.mode === 'stages') { o.target = Math.round(b * 0.42); }
    else if (c.mode === 'sprint') { o.target = b; o.timeMax = o.timeLeft = Math.round(60 / c.pace); }
    else if (c.mode === 'elite') { o.target = Math.round(b * 2.1); }
    else if (c.mode === 'reverse') {
      o.timeMax = o.timeLeft = Math.round(55 / c.pace);
      o.score = Math.round(b * 1.15); o.prog = o.score;
      o.drain = b * 0.016 * c.pace;
    }
    o.add = function (n) {
      var v = n * (c.mode === 'elite' ? 1.25 : 1);
      o.score = Math.max(0, o.score + v);
      if (c.mode === 'stages') { o.prog += v; } else { o.prog = o.score; }
      if (c.mode === 'stages') {
        if (o.prog >= o.target) {
          if (o.stage >= o.stages) { o.win = true; }
          else {
            o.stage += 1; o.prog = 0; o.target = Math.round(o.target * 1.12);
            o.stageCleared = true; o.banner = '구간 ' + o.stage + ' 시작!';
          }
        }
      } else if (c.mode === 'reverse') {
        if (o.score <= 0) o.lose = true;
      } else if (o.score >= o.target && (c.mode === 'score' || c.mode === 'elite')) {
        o.win = true;
      }
    };
    o.tick = function (dt) {
      if (c.mode === 'survive' || c.mode === 'sprint' || c.mode === 'reverse') {
        o.timeLeft = Math.max(0, o.timeLeft - dt);
        if (c.mode === 'reverse') {
          o.score = Math.max(0, o.score - o.drain * dt);
          o.prog = o.score;
          if (o.score <= 0) o.lose = true;
        }
        if (o.timeLeft <= 0 && !o.win) {
          if (c.mode === 'sprint') o.win = o.score >= o.target;
          else if (c.mode === 'reverse') o.win = o.score > 0;
          else o.win = true;
        }
      }
    };
    o.progress = function () {
      if (c.mode === 'survive') return o.timeMax ? 1 - o.timeLeft / o.timeMax : 0;
      if (c.mode === 'reverse') return o.timeMax ? 1 - o.timeLeft / o.timeMax : 0;
      return Math.min(1, o.prog / Math.max(1, o.target));
    };
    o.label = function () {
      if (c.mode === 'survive') return '버티기 ' + Math.ceil(o.timeLeft) + '초';
      if (c.mode === 'sprint') return '남은 ' + Math.ceil(o.timeLeft) + '초 · 목표 ' + E.fmt(o.target);
      if (c.mode === 'reverse') return '잔여 ' + E.fmt(Math.round(o.score)) + ' · ' + Math.ceil(o.timeLeft) + '초';
      if (c.mode === 'stages') return '구간 ' + o.stage + '/' + o.stages + ' · ' + E.fmt(Math.round(o.prog)) + '/' + E.fmt(o.target);
      return '목표 ' + E.fmt(Math.round(o.prog)) + '/' + E.fmt(o.target);
    };
    o.modeName = function () { return MODE_KO[c.mode]; };
    return o;
  }

  /* ── 스킬 바 (1~4) ───────────────────────────────────── */
  function skillbar(S, defs) {
    var cds = {};
    defs.forEach(function (d) { cds[d.key] = 0; });
    return {
      cds: cds,
      update: function (dt) {
        for (var k in cds) if (cds[k] > 0) cds[k] = Math.max(0, cds[k] - dt);
      },
      ready: function (k) { return !(cds[k] > 0); },
      tryKeys: function () {
        for (var i = 0; i < defs.length; i++) {
          var d = defs[i];
          if (!IN().pressed(d.key)) continue;
          if (cds[d.key] > 0) continue;
          cds[d.key] = d.cd || 8;
          S.skills = (S.skills || 0) + 1;
          S.lastSkill = d.key;
          S.acts = (S.acts || 0) + 1;
          W.Data.addAct(1);
          S.msg = d.name;
          S.msgT = 1.2;
          try { if (d.run) d.run(); } catch (e) { /* 무시 */ }
        }
      }
    };
  }

  /* ── 연출 ────────────────────────────────────────────── */
  function fx() {
    return {
      parts: [], floats: [], banner: null, shake: 0,
      burst: function (x, y, color, n) {
        for (var i = 0; i < (n || 8); i++) {
          var a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 90;
          this.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0.5 + Math.random() * 0.4, c: color, r: 1.5 + Math.random() * 2 });
        }
      },
      text: function (x, y, str, color) { this.floats.push({ x: x, y: y, str: str, t: 0.9, c: color || '#ffe9b8' }); },
      say: function (str, t) { this.banner = { str: str, t: t || 1.8 }; },
      step: function (dt) {
        var i;
        for (i = this.parts.length - 1; i >= 0; i--) {
          var p = this.parts[i];
          p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.t -= dt;
          if (p.t <= 0) this.parts.splice(i, 1);
        }
        for (i = this.floats.length - 1; i >= 0; i--) {
          var f = this.floats[i];
          f.y -= 22 * dt; f.t -= dt;
          if (f.t <= 0) this.floats.splice(i, 1);
        }
        if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
        if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);
      },
      draw: function (ctx) {
        var i;
        for (i = 0; i < this.parts.length; i++) {
          var p = this.parts[i];
          ctx.globalAlpha = Math.min(1, p.t * 2);
          ctx.fillStyle = p.c;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        for (i = 0; i < this.floats.length; i++) {
          var f = this.floats[i];
          ctx.globalAlpha = Math.min(1, f.t * 1.6);
          E.txt(ctx, f.str, f.x, f.y, 11, f.c, 'center', 800);
        }
        ctx.globalAlpha = 1;
        if (this.banner) {
          var b = this.banner;
          ctx.globalAlpha = Math.min(1, b.t * 2);
          E.rr(ctx, E.W / 2 - 150, E.H / 2 - 92, 300, 28, 14);
          ctx.fillStyle = 'rgba(6,10,20,0.86)'; ctx.fill();
          ctx.strokeStyle = 'rgba(255,209,102,0.45)'; ctx.stroke();
          E.txt(ctx, b.str, E.W / 2, E.H / 2 - 73, 12, '#ffe9b8', 'center', 800);
          ctx.globalAlpha = 1;
        }
      }
    };
  }

  /* ── 그리기 도우미 ───────────────────────────────────── */
  function board(ctx, top, bottom) {
    E.bg(ctx, top || '#0a1224', bottom || '#060a14');
    /* 옅은 격자 */
    ctx.strokeStyle = 'rgba(110,140,210,0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = BX; x <= BX + BW; x += CELL) { ctx.moveTo(x, BY); ctx.lineTo(x, BY + BH); }
    for (var y = BY; y <= BY + BH; y += CELL) { ctx.moveTo(BX, y); ctx.lineTo(BX + BW, y); }
    ctx.stroke();
  }

  function glowDot(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 0.35 : alpha;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function pill(ctx, x, y, w, h, color, text, tc) {
    E.rr(ctx, x, y, w, h, h / 2);
    ctx.fillStyle = color; ctx.fill();
    if (text) E.txt(ctx, text, x + w / 2, y + h / 2 + 4, 11, tc || '#0a1020', 'center', 800);
  }

  function modeBanner(o) {
    return o.modeName() + ' · ' + MAP_KO[cfg().map] + ' · ' + INPUT_KO[cfg().input];
  }


  /* 공통 상단/하단 크롬 — 제목 · 목표 · 진행바 · 스킬 쿨다운 */
  function chrome(ctx, title, o, sk) {
    E.hudStrip(ctx, 0.6);
    E.txt(ctx, title, 12, 18, 12, '#dfe8ff', 'left', 800);
    if (o) E.txt(ctx, o.label(), E.W - 12, 18, 11, '#ffe9b8', 'right', 700);
    if (o) E.bar(ctx, 12, E.H - 12, 120, 5, o.progress(), '#48e3c3');
    if (sk) {
      for (var k = 0; k < 4; k++) {
        var key = 'S' + (k + 1), ready = sk.ready(key), cd = sk.cds[key];
        E.rr(ctx, 150 + k * 34, E.H - 16, 30, 12, 6);
        ctx.fillStyle = ready ? 'rgba(255,209,102,0.9)' : 'rgba(255,255,255,0.12)';
        ctx.fill();
        E.txt(ctx, String(k + 1), 165 + k * 34, E.H - 7, 9, ready ? '#1a1206' : '#8fa0c8', 'center', 900);
        if (!ready) E.txt(ctx, cd.toFixed(0), 165 + k * 34, E.H - 19, 8, '#93a1c9', 'center', 700);
      }
    }
  }

  W.Mech = {
    CELL: CELL, BX: BX, BY: BY, BW: BW, BH: BH,
    cfg: cfg, rng: rng, field: field, collide: collide, move: move,
    dirX: dirX, dirY: dirY, stepX: stepX, stepY: stepY, objective: objective, skillbar: skillbar, fx: fx,
    board: board, glowDot: glowDot, pill: pill, modeBanner: modeBanner, chrome: chrome,
    MODE_KO: MODE_KO, MAP_KO: MAP_KO, INPUT_KO: INPUT_KO
  };
})();
