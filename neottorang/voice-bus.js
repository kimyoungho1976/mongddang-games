/* ═══════════════════════════════════════════════════════════════════════
   너또랑 공용 단일 목소리 재생기 — voice-bus.js (v3.6 · 2026-12-25 13:18)
   · index.html · concert.html · ambassador.html 모두 이 하나의 재생기를 씁니다.
   · 규칙 : 한 번에 한 목소리만! 새 목소리가 시작되면 이전 목소리는 즉시
            pause() + currentTime = 0 으로 끊습니다. 두 목소리가 겹치지 않습니다.
   · 콘서트방(iframe)이 소리를 내면 부모(메인)의 목소리도 함께 끊습니다.
   ═══════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.NTVoice) return;
  var BASE = 'audio/mascot/';
  var VER = '2';
  var cur = null, curName = '', seq = 0;
  var unlocked = false;
  var userActive = false, userTimer = null;

  function markUnlock() { unlocked = true; }
  document.addEventListener('pointerdown', markUnlock, { capture: true, passive: true });
  document.addEventListener('keydown', markUnlock, true);

  function stopParent() {
    try {
      if (window.parent && window.parent !== window && window.parent.NTVoice) {
        window.parent.NTVoice.stop();
      }
    } catch (e) { }
  }

  function stop() {
    if (cur) {
      try { cur.onended = null; cur.onerror = null; cur.pause(); cur.currentTime = 0; } catch (e) { }
    }
    cur = null; curName = '';
  }

  function isPlaying() { return !!(cur && !cur.paused && !cur.ended); }

  /* play(name, opts)
     opts.volume  : 0~1 (기본 1)
     opts.force   : true = 사용자가 직접 누른 목소리(지금 것 끊고 바로 재생 + 자동 멘트 잠시 양보)
     opts.auto    : true = 무대 구간·자동 전환 목소리 — 사용자 목소리가 아직 말하는 중이면 끼어들지 않음
     opts.base    : 경로 접두사(기본 audio/mascot/)
     opts.onstart / opts.onended : 콜백 */
  function play(name, opts) {
    var o = opts || {};
    if (!unlocked && !o.force) return false;
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (o.auto && (userActive || isPlaying())) return false;   // 자동 멘트는 사용자 클릭에 끼어들지 않음
    stop();                                                    // 이전 목소리 즉시 중단(겹침 0)
    stopParent();
    if (cur && cur.__seq) cur = null;
    var src = (o.base || BASE) + name + '.mp3?v=' + VER;
    try {
      var a = new Audio(src);
      a.preload = 'auto';
      a.volume = (typeof o.volume === 'number') ? Math.max(0, Math.min(1, o.volume)) : 1;
      var my = ++seq;
      cur = a; curName = name;
      a.onended = function () {
        if (cur === a) { cur = null; curName = ''; }
        if (o.force) { userActive = false; clearTimeout(userTimer); }
        if (typeof o.onended === 'function') { try { o.onended(); } catch (e) { } }
      };
      a.onerror = function () { if (cur === a) { cur = null; curName = ''; } };
      if (o.force) {
        userActive = true;
        clearTimeout(userTimer);
        userTimer = setTimeout(function () { if (cur === a || !isPlaying()) userActive = false; }, 4200);
      }
      var p = a.play();
      if (p && p.catch) p.catch(function () { if (cur === a) { cur = null; curName = ''; if (o.force) userActive = false; } });
      if (typeof o.onstart === 'function') { try { o.onstart(); } catch (e) { } }
      return true;
    } catch (e) { return false; }
  }

  window.NTVoice = {
    play: play,
    stop: stop,
    isPlaying: isPlaying,
    current: function () { return curName; },
    isUnlocked: function () { return unlocked; },
    unlock: function () { unlocked = true; },
    userActive: function () { return userActive; },
    src: function (name, base) { return (base || BASE) + name + '.mp3?v=' + VER; }
  };
})();
