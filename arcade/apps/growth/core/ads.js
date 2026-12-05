/* 광고 자리 — 실제 광고 SDK는 넣지 않습니다(스토어 심사 후).
 * 켜고 끄는 스위치 하나로 관리: window.AD_CONFIG.enabled = true 로 바꾸면 자리(placeholder)가 보입니다.
 * 정책상 승인 전에는 AdSense 등 어떤 광고 스크립트도 삽입하지 않습니다.
 */
(function () {
  'use strict';
  var CFG = (window.AD_CONFIG = window.AD_CONFIG || {
    enabled: false,          // ← 광고 자리 표시 스위치 (지금은 꺼짐)
    hubTop: true,            // 허브 상단 띠
    gameTop: true,           // 게임 시작 전 띠
    gameOver: true,          // 결과 화면 1칸
    label: '광고 자리 — 심사 승인 후 삽입'
  });

  function paint() {
    var slots = document.querySelectorAll('[data-ad]');
    for (var i = 0; i < slots.length; i++) {
      var el = slots[i], key = el.getAttribute('data-ad');
      var on = CFG.enabled && CFG[key] !== false;
      el.classList.toggle('is-on', !!on);
      if (on && !el.textContent) el.textContent = CFG.label;
    }
  }

  window.Ads = { paint: paint, ready: function () { return !!CFG.enabled; } };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', paint, { once: true });
  } else {
    paint();
  }
})();
