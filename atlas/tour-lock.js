/* ══════════════════════════════════════════════════════════════════════════
   KOREA TRAVEL ATLAS — 너또랑 콘서트 도시별 투어 잠금 (tour-lock.js · v1)
   · 콘서트방의 「🗺️ ○○ 투어 지도 ↗」에서 들어올 때
       ?city=11010&lock=1&tour=seoul&label=서울&spot=광화문
   · lock=1 이면 고른 시·군·구 하나만 열리고 다른 지역은 목록·지도 핀·검색·
     비교/통계 탭에서 잠깁니다. 위쪽에 「🎤 너또랑 투어 연동 · 서울만 보기」 알약과
     「전체 지도 보기」「콘서트로」 링크를 띄웁니다.
   · lock 파라미터가 없으면 아무것도 하지 않습니다(평소 지도 그대로).
   ══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  var q = new URLSearchParams(location.search);
  if (q.get('lock') !== '1') return;
  var lockedId = q.get('city') || '';
  if (!/^\d{5}$/.test(lockedId)) return;

  var TOUR_NO = { seoul: 1, busan: 2, gangneung: 3, jeju: 4, jeonju: 5, daegu: 6, daejeon: 7, gwangju: 8 };
  var slug = q.get('tour') || '';
  var spot = q.get('spot') || '';
  var concertCity = TOUR_NO[slug] || 1;

  var ready = false, muni = null, muniTitle = '', label = '', titles = null;
  var openedOnce = false, mo = null;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* ── 스타일 ── */
  var css = document.createElement('style');
  css.id = 'tourLockCss';
  css.textContent = [
    '.tl-hide{display:none !important}',
    '#tlPill{position:fixed;top:74px;left:calc((100vw - 404px) / 2 - 26px);transform:translateX(-50%);z-index:4000;display:flex;align-items:center;gap:6px;',
    '  max-width:min(400px,44vw);padding:6px 8px 6px 12px;border-radius:999px;background:linear-gradient(180deg,rgba(12,20,38,.97),rgba(8,13,26,.97));',
    '  border:1.5px solid #e8b96b;color:#f7e3b0;font:800 12.5px/1.2 "Pretendard","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;',
    '  box-shadow:0 10px 28px rgba(0,0,0,.55),0 0 22px rgba(232,185,107,.28);white-space:nowrap}',
    '#tlPill .tl-ico{font-size:15px;flex:0 0 auto}',
    '#tlPill .tl-txt{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}',
    '#tlPill b{color:#fff;font-weight:900}',
    '#tlPill small{font-size:11px;font-weight:800;color:#e8b96b}',
    '#tlPill a{flex:0 0 auto;margin-left:1px;padding:4px 9px;border-radius:999px;font-size:11px;font-weight:900;text-decoration:none;white-space:nowrap;line-height:1.15}',
    '#tlPill a.tl-all{background:rgba(255,255,255,.1);color:#dbe5f5;border:1px solid rgba(255,255,255,.24)}',
    '#tlPill a.tl-all:hover{background:rgba(255,255,255,.22)}',
    '#tlPill a.tl-back{background:#e8b96b;color:#16233b;border:1px solid #fff3cf}',
    '#tlPill a.tl-back:hover{background:#f7d28e}',
    '@media (max-width:900px){',
    '  #tlPill{left:50%;top:62px;max-width:94vw;font-size:11.5px;padding:6px 8px 6px 10px;gap:5px;flex-wrap:wrap;border-radius:16px;white-space:normal;justify-content:center}',
    '  #tlPill .tl-txt{overflow:visible;text-overflow:clip;white-space:nowrap}',
    '}'
  ].join('\n');
  (document.head || document.documentElement).appendChild(css);

  function add(el) { if (el && el.classList && !el.classList.contains('tl-hide')) el.classList.add('tl-hide'); }
  function del(el) { if (el && el.classList && el.classList.contains('tl-hide')) el.classList.remove('tl-hide'); }
  function block(e) { e.preventDefault(); e.stopPropagation(); if (e.stopImmediatePropagation) e.stopImmediatePropagation(); }

  function rowName(row) {
    var c = row.cloneNode(true);
    var drop = c.querySelectorAll('.dot,.star,.mt');
    for (var i = 0; i < drop.length; i++) drop[i].parentNode && drop[i].parentNode.removeChild(drop[i]);
    return c.textContent.replace(/\s+/g, ' ').trim();
  }

  function apply() {
    if (!ready) return;
    /* ① 왼쪽 지역 트리 — 잠근 도시의 시·도만 남기고 그 안에서도 잠근 시·군·구 하나만 */
    var rows = document.querySelectorAll('.ptree .prow');
    for (var i = 0; i < rows.length; i++) {
      var p = rows[i];
      var nm = p.querySelector('.ph .nm');
      var prov = nm ? nm.textContent.trim() : '';
      if (prov === muni.provName) {
        del(p);
        if (!p.classList.contains('open') && !openedOnce) {
          openedOnce = true;
          var ph = p.querySelector('.ph');
          if (ph) { try { ph.click(); } catch (e) { } }
        }
        var rs = p.querySelectorAll('.mrow');
        for (var j = 0; j < rs.length; j++) { (rowName(rs[j]) === muni.name) ? del(rs[j]) : add(rs[j]); }
      } else add(p);
    }
    /* ② 권역·테마 필터와 전국 통계 note 숨김 */
    var fgs = document.querySelectorAll('.side .fgroup, .side .note');
    for (var a = 0; a < fgs.length; a++) add(fgs[a]);
    /* ③ 지도 시·군·구 핀 — 잠근 도시 외 숨김 */
    var mks = document.querySelectorAll('.leaflet-marker-icon');
    for (var b = 0; b < mks.length; b++) {
      var t = mks[b].getAttribute('title');
      if (t && titles.has(t)) { (t === muniTitle) ? del(mks[b]) : add(mks[b]); }
    }
    /* ④ 시·도 핀(줌<8)은 늘 잠금 */
    var pp = document.querySelectorAll('.prov-pin');
    for (var c = 0; c < pp.length; c++) add(pp[c].closest('.leaflet-marker-icon') || pp[c]);
    /* ⑤ 검색 결과 — 잠근 도시 외 숨김 */
    var srs = document.querySelectorAll('.sresults .sresult');
    for (var d = 0; d < srs.length; d++) {
      (srs[d].textContent.indexOf(muni.name) >= 0) ? del(srs[d]) : add(srs[d]);
    }
    /* ⑥ 비교·통계 탭(다른 지역 선택·전국 표) 숨김 */
    var tabs = document.querySelectorAll('.ptabs button');
    for (var e = 0; e < tabs.length; e++) {
      var tx = tabs[e].textContent.trim();
      if (tx === '비교' || tx === '통계') add(tabs[e]);
    }
    /* ⑦ 「249개 시·군·구」 배지 숨김 (잠금 중엔 한 곳뿐) */
    var badges = document.querySelectorAll('.mapbadge');
    for (var f = 0; f < badges.length; f++) {
      if (/개 시·군·구/.test(badges[f].textContent)) add(badges[f]);
    }
    /* ⑧ 검색창 안내문 */
    var si = document.querySelector('.search input');
    if (si) {
      var ph2 = label + ' ' + muni.name + ' 안에서만 검색 — 너또랑 투어';
      if (si.placeholder !== ph2) si.placeholder = ph2;
    }
  }

  /* ── 클릭 차단(이중 안전장치) ── */
  document.addEventListener('click', function (e) {
    if (!ready) return;
    var t = e.target;
    if (!t || !t.closest) return;
    var pp = t.closest('.prov-pin');
    if (pp) { block(e); return; }
    var mk = t.closest('.leaflet-marker-icon');
    if (mk) {
      var ti = mk.getAttribute('title');
      if (mk.querySelector('.prov-pin') || (ti && titles.has(ti) && ti !== muniTitle)) { block(e); return; }
    }
    var sr = t.closest('.sresult');
    if (sr && sr.textContent.indexOf(muni.name) < 0) { block(e); return; }
    var mr = t.closest('.mrow');
    if (mr && rowName(mr) !== muni.name) { block(e); return; }
    var tab = t.closest('.ptabs button');
    if (tab && (tab.textContent.trim() === '비교' || tab.textContent.trim() === '통계')) { block(e); return; }
  }, true);

  /* ── 알약 ── */
  function makePill() {
    if (document.getElementById('tlPill')) return;
    var all = new URL(location.href);
    all.searchParams.delete('lock');
    all.searchParams.delete('tour');
    all.searchParams.delete('spot');
    all.searchParams.delete('label');
    var pill = document.createElement('div');
    pill.id = 'tlPill';
    pill.setAttribute('role', 'status');
    pill.innerHTML = '<span class="tl-ico" aria-hidden="true">🎤</span>' +
      '<span class="tl-txt"><b>너또랑 투어 연동</b> · ' + esc(label) + '만 보기' +
      (spot ? ' <small>· ' + esc(spot) + '</small>' : '') + '</span>' +
      '<a class="tl-all" href="' + esc(all.toString()) + '" title="잠금을 풀고 전국 지도 전체 보기">전체 지도</a>' +
      '<a class="tl-back" title="콘서트방으로 돌아가기" href="../neottorang/concert.html?city=' + concertCity + '">콘서트로</a>';
    document.body.appendChild(pill);
  }

  /* ── 데이터(249개 시·군·구) 로드 후 잠금 시작 ── */
  fetch('data/index.json', { cache: 'no-cache' })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var munis = d.munis || [];
      var m = null;
      for (var i = 0; i < munis.length; i++) { if (munis[i].id === lockedId) { m = munis[i]; break; } }
      if (!m) return;
      muni = m;
      muniTitle = m.provName + ' ' + m.name;
      titles = new Set();
      for (var k = 0; k < munis.length; k++) titles.add(munis[k].provName + ' ' + munis[k].name);
      var provShort = m.provName;
      var provs = d.provinces || [];
      for (var p = 0; p < provs.length; p++) { if (provs[p].code === m.prov) { provShort = provs[p].short || m.provName; break; } }
      label = q.get('label') || provShort;
      ready = true;
      makePill();
      if (!/너또랑 투어/.test(document.title)) document.title = document.title + ' · 너또랑 ' + label + ' 투어';
      apply();
      mo = new MutationObserver(function () {
        if (mo._t) return;
        mo._t = setTimeout(function () { mo._t = 0; apply(); }, 50);
      });
      if (document.body) mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'title'] });
      setTimeout(apply, 400);
      setTimeout(apply, 1500);
    })
    .catch(function () { /* 파일 오프라인 등: 잠금 없이 그대로 둠 */ });

  window.__atlasTourLock = { active: function () { return ready; }, city: function () { return muni; } };
})();
