/* 손끝의 왕국 — 입력 (PC 키보드 WASD + 모바일 화면 패드)
 * PC : W A S D / 방향키, Space·Enter, 1~4, Esc, F(배속)
 * 폰 : 화면 아래 D-pad + A 버튼(실행) + 1 버튼(스킬) + HUD 스킬 칩 탭
 */
(function () {
  'use strict';
  var W = (window.WASD = window.WASD || {});

  var KEYMAP = {
    KeyW: 'UP', ArrowUp: 'UP',
    KeyS: 'DOWN', ArrowDown: 'DOWN',
    KeyA: 'LEFT', ArrowLeft: 'LEFT',
    KeyD: 'RIGHT', ArrowRight: 'RIGHT',
    Space: 'ACT', Enter: 'ACT',
    Digit1: 'S1', Digit2: 'S2', Digit3: 'S3', Digit4: 'S4',
    Numpad1: 'S1', Numpad2: 'S2', Numpad3: 'S3', Numpad4: 'S4',
    Escape: 'ESC',
    KeyF: 'SPEED'
  };

  var DOWN = {};
  var PRESSED = {};   /* 이번 프레임에 새로 눌림 */
  var touchNames = {}; /* 화면 패드가 누르고 있는 키 */

  function setDown(name, on) {
    if (!name) return;
    if (on && !DOWN[name]) PRESSED[name] = true;
    DOWN[name] = !!on;
  }

  function isPlaying() {
    return document.body.classList.contains('is-playing');
  }

  window.addEventListener('keydown', function (e) {
    var name = KEYMAP[e.code];
    if (!name) return;
    if (isPlaying() && (e.code === 'Space' || e.code.indexOf('Arrow') === 0)) e.preventDefault();
    if (e.repeat) { DOWN[name] = true; return; }
    setDown(name, true);
  }, { passive: false });

  window.addEventListener('keyup', function (e) {
    var name = KEYMAP[e.code];
    if (!name) return;
    /* 화면 패드가 같은 키를 잡고 있으면 유지 */
    if (!touchNames[name]) DOWN[name] = false;
  });

  window.addEventListener('blur', function () {
    DOWN = {};
    PRESSED = {};
    touchNames = {};
    document.querySelectorAll('.dbtn.is-down,.abtn.is-down').forEach(function (b) { b.classList.remove('is-down'); });
  });

  /* ── 화면 패드 ─────────────────────────────────── */
  function bindPad() {
    var dirs = { up: 'UP', down: 'DOWN', left: 'LEFT', right: 'RIGHT' };
    document.querySelectorAll('.dbtn').forEach(function (btn) {
      var name = dirs[btn.getAttribute('data-dir')];
      var press = function (e) {
        e.preventDefault();
        touchNames[name] = true;
        setDown(name, true);
        btn.classList.add('is-down');
        try { btn.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
      };
      var release = function (e) {
        if (e) e.preventDefault();
        touchNames[name] = false;
        DOWN[name] = false;
        btn.classList.remove('is-down');
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', function (e) { if (e.buttons === 0) return; release(e); });
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });

    document.querySelectorAll('.abtn').forEach(function (btn) {
      var name = btn.getAttribute('data-key');
      var press = function (e) {
        e.preventDefault();
        touchNames[name] = true;
        setDown(name, true);
        btn.classList.add('is-down');
        try { btn.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
      };
      var release = function (e) {
        if (e) e.preventDefault();
        touchNames[name] = false;
        DOWN[name] = false;
        btn.classList.remove('is-down');
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', function (e) { if (e.buttons === 0) return; release(e); });
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
  }

  W.Input = {
    down: function (name) { return !!DOWN[name]; },
    pressed: function (name) { return !!PRESSED[name]; },
    dirX: function () { return (DOWN.RIGHT ? 1 : 0) - (DOWN.LEFT ? 1 : 0); },
    dirY: function () { return (DOWN.DOWN ? 1 : 0) - (DOWN.UP ? 1 : 0); },
    /* 화면 패드가 눌린 채인지 (모바일 UI 표시용) */
    touching: function () { return Object.keys(touchNames).some(function (k) { return touchNames[k]; }); },
    endFrame: function () { PRESSED = {}; },
    releaseAll: function () { DOWN = {}; PRESSED = {}; },
    bindPad: bindPad,
    set: setDown,
    press: function (name, on) { setDown(name, on); }
  };
})();
