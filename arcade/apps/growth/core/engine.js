/* 손끝의 왕국 — 공용 캔버스 엔진 (그리기 도우미·화면 맞춤)
 * 논리 좌표계는 항상 480×360 입니다. 화면 크기에 맞춰 CSS로 확대/축소합니다. */
(function () {
  'use strict';
  var W = (window.WASD = window.WASD || {});

  var E = (W.E = {
    W: 480,
    H: 360,
    font: "'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',system-ui,sans-serif",
    mono: "ui-monospace,'D2Coding','Courier New',monospace",
    palette: {
      bg: '#060a14',
      ink: '#eef3ff',
      muted: '#93a1c9',
      gold: '#f5c76b',
      goldDeep: '#c9932f',
      teal: '#48e3c3',
      red: '#ff6f7f',
      purple: '#a48bff',
      blue: '#6aa8ff',
      green: '#7fe0a0',
      line: '#2b3866'
    },

    clamp: function (v, a, b) { return v < a ? a : v > b ? b : v; },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    dist: function (ax, ay, bx, by) { var dx = ax - bx, dy = ay - by; return Math.sqrt(dx * dx + dy * dy); },
    rnd: function (a, b) { return a + Math.random() * (b - a); },
    irnd: function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },
    pick: function (arr) { return arr[Math.floor(Math.random() * arr.length)]; },
    fmt: function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); },

    /* 결정론적 난수 (주간 라이벌 점수 등) */
    seeded: function (seed) {
      var s = seed % 2147483647;
      if (s <= 0) s += 2147483646;
      return function () {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
      };
    },

    rr: function (ctx, x, y, w, h, r) {
      var rr = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rr, y);
      ctx.lineTo(x + w - rr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
      ctx.lineTo(x + w, y + h - rr);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      ctx.lineTo(x + rr, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
      ctx.lineTo(x, y + rr);
      ctx.quadraticCurveTo(x, y, x + rr, y);
      ctx.closePath();
    },

    txt: function (ctx, str, x, y, size, color, align, weight, baseline) {
      ctx.font = (weight || 600) + ' ' + (size || 12) + 'px ' + E.font;
      ctx.fillStyle = color || E.palette.ink;
      ctx.textAlign = align || 'left';
      ctx.textBaseline = baseline || 'alphabetic';
      ctx.fillText(str, x, y);
    },

    shadow: function (ctx, color, blur, fn) {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = blur;
      fn();
      ctx.restore();
    },

    /* 화면(스테이지)에 맞춰 캔버스 크기 조절. ctx 를 돌려줍니다. */
    fit: function (canvas, stage) {
      var box = stage.getBoundingClientRect();
      var aw = Math.max(120, box.width - 4);
      var ah = Math.max(90, box.height - 4);
      var w = Math.min(aw, ah * (E.W / E.H));
      var h = w * (E.H / E.W);
      var dpr = window.devicePixelRatio || 1;
      var s = Math.min(2.6, Math.max(1, dpr * (w / E.W)));
      canvas.style.width = Math.round(w) + 'px';
      canvas.style.height = Math.round(h) + 'px';
      canvas.width = Math.round(E.W * s);
      canvas.height = Math.round(E.H * s);
      var ctx = canvas.getContext('2d');
      ctx.setTransform(s, 0, 0, s, 0, 0);
      canvas.__scale = s;
      return ctx;
    },

    /* 배경 그라데이션 */
    bg: function (ctx, top, bottom) {
      var g = ctx.createLinearGradient(0, 0, 0, E.H);
      g.addColorStop(0, top || '#101a33');
      g.addColorStop(1, bottom || '#070c18');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, E.W, E.H);
    },

    /* 상단 HUD 띠 */
    hudStrip: function (ctx, alpha) {
      ctx.fillStyle = 'rgba(6,10,20,' + (alpha === undefined ? 0.55 : alpha) + ')';
      ctx.fillRect(0, 0, E.W, 26);
      ctx.strokeStyle = 'rgba(120,145,215,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 26.5);
      ctx.lineTo(E.W, 26.5);
      ctx.stroke();
    },

    bar: function (ctx, x, y, w, h, p, color, bg) {
      E.rr(ctx, x, y, w, h, h / 2);
      ctx.fillStyle = bg || 'rgba(255,255,255,0.13)';
      ctx.fill();
      var pw = Math.max(0, Math.min(1, p)) * w;
      if (pw > 1) {
        E.rr(ctx, x, y, pw, h, h / 2);
        ctx.fillStyle = color || E.palette.gold;
        ctx.fill();
      }
    },

    arrow: function (ctx, x, y, ang, size, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(size, 0);
      ctx.lineTo(-size * 0.7, size * 0.7);
      ctx.lineTo(-size * 0.4, 0);
      ctx.lineTo(-size * 0.7, -size * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    },

    /* 반짝이는 별 배경 (홈/결과 화면 느낌) */
    stars: function (ctx, t, count, color) {
      var r = E.seeded(7);
      ctx.fillStyle = color || 'rgba(255,255,255,0.5)';
      for (var i = 0; i < count; i++) {
        var x = r() * E.W;
        var y = r() * E.H;
        var s = r() * 1.6 + 0.4;
        var a = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.7 + i));
        ctx.globalAlpha = a;
        ctx.fillRect(x, y, s, s);
      }
      ctx.globalAlpha = 1;
    }
  });
})();
