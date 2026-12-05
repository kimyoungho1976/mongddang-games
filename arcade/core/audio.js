/* 아주 작은 효과음 (WebAudio, 외부 파일 없음) */
(function () {
  'use strict';
  var W = (window.WASD = window.WASD || {});
  var ctx = null;
  var enabled = true;
  try { enabled = localStorage.getItem('wasd.' + (W.CFG ? W.CFG.slug : 'game') + '.sound') !== '0'; }
  catch (e) { /* 무시 */ }

  function ac() {
    if (!enabled) return null;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* 무시 */ } }
    return ctx;
  }

  function beep(freq, dur, type, vol, slide) {
    var a = ac();
    if (!a) return;
    try {
      var o = a.createOscillator();
      var g = a.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, a.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), a.currentTime + dur);
      g.gain.setValueAtTime(0.0001, a.currentTime);
      g.gain.exponentialRampToValueAtTime(vol || 0.05, a.currentTime + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + dur);
      o.connect(g);
      g.connect(a.destination);
      o.start();
      o.stop(a.currentTime + dur + 0.02);
    } catch (e) { /* 무시 */ }
  }

  function noise(dur, vol) {
    var a = ac();
    if (!a) return;
    try {
      var len = Math.floor(a.sampleRate * dur);
      var buf = a.createBuffer(1, len, a.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = a.createBufferSource();
      var g = a.createGain();
      g.gain.value = vol || 0.04;
      src.buffer = buf;
      src.connect(g);
      g.connect(a.destination);
      src.start();
    } catch (e) { /* 무시 */ }
  }

  var SOUNDS = {
    click: function () { beep(660, 0.05, 'square', 0.03); },
    move: function () { beep(420, 0.04, 'triangle', 0.025); },
    select: function () { beep(760, 0.06, 'triangle', 0.035); },
    build: function () { beep(330, 0.09, 'square', 0.045, 520); },
    hit: function () { noise(0.06, 0.035); },
    slash: function () { noise(0.09, 0.03); beep(880, 0.05, 'sawtooth', 0.02, 300); },
    hurt: function () { beep(180, 0.16, 'sawtooth', 0.05, 90); },
    coin: function () { beep(980, 0.06, 'square', 0.03); setTimeout(function () { beep(1320, 0.08, 'square', 0.03); }, 55); },
    shoot: function () { beep(1200, 0.045, 'square', 0.02, 600); },
    pickup: function () { beep(880, 0.05, 'triangle', 0.03); setTimeout(function () { beep(1180, 0.06, 'triangle', 0.03); }, 45); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { beep(f, 0.14, 'triangle', 0.05); }, i * 95); }); },
    lose: function () { [392, 330, 262, 196].forEach(function (f, i) { setTimeout(function () { beep(f, 0.18, 'sawtooth', 0.04); }, i * 120); }); },
    wave: function () { beep(300, 0.12, 'sawtooth', 0.035, 480); },
    key: function () { beep(880, 0.08, 'square', 0.03); setTimeout(function () { beep(1320, 0.1, 'square', 0.03); }, 70); }
  };

  W.Audio = {
    play: function (name) { var f = SOUNDS[name]; if (f) f(); },
    toggle: function () {
      enabled = !enabled;
      try { localStorage.setItem('wasd.' + (W.CFG ? W.CFG.slug : 'game') + '.sound', enabled ? '1' : '0'); }
      catch (e) { /* 무시 */ }
      return enabled;
    },
    isOn: function () { return enabled; }
  };
})();
