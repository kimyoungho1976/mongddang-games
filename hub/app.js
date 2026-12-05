/* 몽땅 라이프 · 링크 허브 — data.json 만 고치면 카드가 자동으로 갱신됩니다. */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const state = {
    data: null,
    section: 'all',
    query: '',
    expanded: new Set(),
  };

  const esc = (s = '') => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const won = (n) => Number(n).toLocaleString('ko-KR');

  const norm = (s = '') => String(s).toLowerCase().replace(/[\s()·,\-+]/g, '');

  const matches = (item, q) => {
    if (!q) return true;
    const hay = norm([item.title, item.desc, item.sub, item.meta,
      ...(item.tags || [])].filter(Boolean).join(' '));
    return norm(q).split(' ').filter(Boolean).every((t) => hay.includes(t));
  };

  const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.2 4.6 20.6 12l-7.4 7.4-1.4-1.4 5-5H3.4v-2h13.4l-5-5z"/></svg>';
  const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.4 5.6 9l1.4-1.4 5 5 5-5L18.4 9z"/></svg>';

  /* ── 정적 텍스트 ─────────────────────────────────────── */
  function paintSite(site, notices) {
    $$('[data-brand]').forEach((el) => (el.textContent = site.brand));
    $$('[data-mark]').forEach((el) => (el.textContent = site.mark || site.brand.slice(0, 1)));
    $$('[data-eyebrow]').forEach((el) => (el.textContent = site.eyebrow || ''));
    $$('[data-eyebrow-text]').forEach((el) => (el.textContent = site.eyebrow || ''));

    const h1 = $('[data-headline]');
    if (h1) h1.innerHTML = esc(site.headline || '').replace(/\n/g, '<br />');
    const lead = $('[data-lead]');
    if (lead) lead.innerHTML = site.lead || '';

    const chips = $('[data-chips]');
    if (chips) chips.innerHTML = (site.chips || []).map((c) => `<span>${esc(c)}</span>`).join('');

    const nav = $('[data-nav]');
    if (nav) {
      nav.innerHTML = (site.nav || [])
        .map((n) => `<a href="${esc(n.href)}">${esc(n.name)}</a>`).join('');
    }

    if (notices) {
      if (notices.coupang) $('[data-notice-coupang]').textContent = notices.coupang;
      if (notices.sharelink) $('[data-notice-sharelink]').textContent = notices.sharelink;
      if (notices.price) $('[data-notice-price]').textContent = notices.price;
      document.title = `${site.brand} — 무료 게임 · 토스 미니앱 · 알뜰 추천템`;
    }
  }

  /* ── 카운트 / 탭 ─────────────────────────────────────── */
  const itemsOf = (secId) => state.data.items.filter((i) => i.section === secId);

  function paintTabs() {
    const tabs = $('[data-tabs]');
    const total = state.data.items.length;
    const rows = [{ id: 'all', name: '전체', count: total }].concat(
      state.data.sections.map((s) => ({ id: s.id, name: s.name, count: itemsOf(s.id).length }))
    );
    tabs.innerHTML = rows.map((r) => `
      <button class="tab" role="tab" id="tab-${r.id}" data-id="${r.id}"
              aria-selected="${state.section === r.id}" aria-controls="sec-${r.id}"
              tabindex="${state.section === r.id ? 0 : -1}">
        ${esc(r.name)} <span class="count">${r.count}</span>
      </button>`).join('');

    tabs.onclick = (e) => {
      const btn = e.target.closest('.tab');
      if (!btn) return;
      go(btn.dataset.id);
    };
    tabs.onkeydown = (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const list = $$('.tab', tabs);
      const i = list.findIndex((b) => b.dataset.id === state.section);
      const next = list[(i + (e.key === 'ArrowRight' ? 1 : list.length - 1)) % list.length];
      next.focus();
      go(next.dataset.id);
    };

    const active = tabs.querySelector('[aria-selected="true"]');
    if (active) tabs.scrollLeft = Math.max(0, active.offsetLeft - 16);
  }

  function paintStats() {
    const el = $('[data-stats]');
    const s = state.data.sections;
    const count = (id) => itemsOf(id).length;
    const parts = [];
    if (count('game')) parts.push(`<li>무료 게임 <b>${count('game')}</b>종</li>`);
    if (count('toss')) parts.push(`<li>토스 미니앱 <b>${count('toss')}</b>개</li>`);
    if (count('coupang')) parts.push(`<li>추천템 <b>${count('coupang')}</b>선</li>`);
    parts.push('<li>회원가입 <b>없음</b></li>');
    el.innerHTML = parts.join('');
  }

  /* ── 카드 ─────────────────────────────────────────────── */
  function thumb(item) {
    const types = { coupang: item.sub === '식품' ? 'food' : item.sub === '뷰티' ? 'beauty'
      : item.sub === '생활' ? 'living' : 'fashion', game: 'game', toss: 'toss' };
    const cls = types[item.section] || 'game';
    const img = item.image
      ? `<img src="${esc(item.image)}" alt="" loading="lazy" decoding="async" width="640" height="400" />`
      : `<span class="thumb-emoji" aria-hidden="true">${esc(item.emoji || '🔗')}</span>`;

    let badges = '';
    if (item.discount) badges += `<span class="badge badge--discount">-${item.discount}%</span>`;
    if (item.badge === '무료') badges += '<span class="badge badge--free">무료</span>';
    if (item.badge === 'LIVE') badges += '<span class="badge badge--live">LIVE</span>';
    if (item.searchOnly) badges += '<span class="badge badge--soon">토스 앱에서 검색</span>';
    if (item.shorts) badges += `<span class="badge badge--shorts">▶ 쇼츠 ${String(item.shorts).padStart(2, '0')}</span>`;

    return `<div class="thumb thumb--${cls}">${badges}${img}</div>`;
  }

  function card(item, i) {
    const kicker =
      item.section === 'coupang' ? `${item.sub ? item.sub + ' · ' : ''}쿠팡`
      : item.section === 'game' ? '무료 게임 · 브라우저'
      : item.section === 'toss' ? '토스 미니앱'
      : '토스 특가';

    let body;
    if (item.section === 'coupang') {
      body = `
        <p class="kicker">${esc(kicker)}</p>
        <h3>${esc(item.title)}</h3>
        <div class="price">
          <b>${won(item.price)}원</b>
          ${item.originalPrice ? `<s>${won(item.originalPrice)}원</s>` : ''}
          ${item.discount ? `<em>${item.discount}%</em>` : ''}
        </div>`;
    } else {
      body = `
        <p class="kicker">${esc(kicker)}</p>
        <h3>${esc(item.title)}</h3>
        ${item.desc ? `<p class="card-desc">${esc(item.desc)}</p>` : ''}
        ${item.meta && item.url ? `<p class="card-note">${esc(item.meta)}</p>` : ''}`;
    }

    if (!item.url) {
      return `
        <article class="card card--static" style="--i:${i}">
          ${thumb(item)}
          <div class="card-body">
            ${body}
            <p class="card-note">토스 앱 → 검색창에 ‘${esc(item.title)}’</p>
          </div>
        </article>`;
    }

    const rel = item.section === 'coupang' ? 'noopener noreferrer sponsored' : 'noopener';
    return `
      <article class="card" style="--i:${i}">
        <a class="card-link" href="${esc(item.url)}" target="_blank" rel="${rel}"
           aria-label="${esc(item.title)}${item.section === 'game' ? ' 플레이' : item.section === 'coupang' ? ' 상품 보기' : ' 열기'}">
          ${thumb(item)}
          <div class="card-body">
            ${body}
            <span class="cta">${esc(item.cta || (item.section === 'coupang' ? '쿠팡에서 보기' : item.section === 'game' ? '바로 플레이' : '열기'))} ${arrow}</span>
          </div>
        </a>
      </article>`;
  }

  /* ── 섹션 / 목록 ─────────────────────────────────────── */
  function sectionBlock(section) {
    const q = state.query.trim();
    const all = itemsOf(section.id).filter((i) => matches(i, q));
    const open = state.expanded.has(section.id) || q;
    const limit = section.limit || 8;
    const shown = open ? all : all.slice(0, limit);
    const hidden = all.length - shown.length;

    const head = `
      <div class="sec-head">
        <div class="sec-title">
          <h2><span class="sec-emoji" aria-hidden="true">${esc(section.emoji || '•')}</span>${esc(section.name)}
            <em class="sec-count">${all.length}</em></h2>
          ${section.more ? `<a class="sec-more" href="${esc(section.more.url)}" target="_blank" rel="noopener">${esc(section.more.name)} ${arrow}</a>` : ''}
        </div>
        ${section.desc ? `<p class="sec-desc">${esc(section.desc)}</p>` : ''}
      </div>`;

    let inner;
    if (!all.length) {
      const msg = q
        ? `‘${esc(q)}’에 맞는 ${esc(section.name)} 항목이 없습니다.`
        : (section.empty || '아직 준비 중입니다. 곧 이 자리에 올라갑니다.');
      inner = `
        <div class="empty">
          <span class="big" aria-hidden="true">${q ? '🔍' : '✨'}</span>
          <p>${msg}</p>
        </div>`;
    } else {
      const cards = shown.map(card).join('');
      const moreRow = hidden > 0 ? `
        <div class="more-row">
          <button class="more-btn" data-more="${section.id}" aria-expanded="false">
            ${esc(section.name)} ${hidden}개 더 보기 ${chevron}
          </button>
        </div>` : '';
      inner = `<div class="grid">${cards}</div>${moreRow}`;
    }

    const notice = section.notice
      ? `<p class="notice"><b>대가성 고지</b><span>${esc(section.notice)}</span></p>` : '';

    return `
      <section class="sec sec--${section.id}" id="sec-${section.id}" aria-labelledby="tab-${section.id}">
        ${head}${inner}${notice}
      </section>`;
  }

  function paintContent(scroll) {
    const host = $('#content');
    const q = state.query.trim();
    const list = state.section === 'all'
      ? state.data.sections
      : state.data.sections.filter((s) => s.id === state.section);

    let html = '';
    if (q) {
      const n = state.data.items.filter((i) => matches(i, q)
        && (state.section === 'all' || i.section === state.section)).length;
      html += `<p class="search-note">‘<b>${esc(q)}</b>’ 검색 결과 <b>${n}</b>개</p>`;
    }
    const blocks = list.filter((s) => !(q && state.section === 'all' && !itemsOf(s.id).some((i) => matches(i, q))));
    html += blocks.map(sectionBlock).join('');

    if (state.section === 'all' && q && !state.data.items.some((i) => matches(i, q))) {
      html += `
        <div class="empty" style="margin-top:22px">
          <span class="big" aria-hidden="true">🔍</span>
          <p>‘${esc(q)}’에 맞는 항목이 없습니다.</p>
          <small>‘패딩’, ‘운세’, ‘퍼즐’처럼 짧은 낱말로 다시 찾아보세요.</small>
        </div>`;
    }

    host.innerHTML = html;

    host.querySelectorAll('[data-more]').forEach((btn) => {
      btn.onclick = () => {
        state.expanded.add(btn.dataset.more);
        paintContent(false);
      };
    });

    if (scroll) {
      const bar = $('.tabwrap');
      const top = bar.getBoundingClientRect().top + window.scrollY - 12;
      if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
    }
  }

  function go(id) {
    if (state.section === id) return;
    state.section = id;
    paintTabs();
    paintContent(true);
    const url = id === 'all' ? location.pathname + location.search : '#' + id;
    history.replaceState(null, '', url);
    const el = $(`#tab-${id}`);
    if (el) el.focus({ preventScroll: true });
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  function bindSearch() {
    const input = $('#q');
    const clear = $('#q-clear');
    let timer;
    const run = () => {
      state.query = input.value;
      clear.hidden = !input.value;
      paintContent(false);
    };
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(run, 110);
    });
    input.addEventListener('search', run);
    clear.addEventListener('click', () => {
      input.value = '';
      input.focus();
      run();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && document.activeElement !== input) {
        e.preventDefault();
        input.focus();
      }
    });
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  async function boot() {
    try {
      const res = await fetch('data.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      state.data = await res.json();
    } catch (err) {
      $('#content').innerHTML = `
        <div class="load-error">
          목록 데이터를 불러오지 못했습니다. (${esc(err.message)})<br />
          로컬에서 미리 보려면 이 폴더에서 <code>python3 -m http.server</code> 를 실행한 뒤
          <code>http://localhost:8000/</code> 로 열어 주세요.
        </div>`;
      return;
    }

    paintSite(state.data.site, state.data.notices);
    paintStats();

    const hash = location.hash.replace('#', '');
    if (hash && state.data.sections.some((s) => s.id === hash)) state.section = hash;

    paintTabs();
    paintContent(false);
    bindSearch();

    // 목록 끝(자주 묻는 것)에 닿으면 탭 바를 비켜 준다
    const bar = $('.tabwrap');
    const closing = $('.closing');
    if (bar && closing && 'IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        bar.classList.toggle('is-hidden', entry.isIntersecting);
      }, { rootMargin: '0px 0px -55% 0px' }).observe(closing);
    }

    window.addEventListener('hashchange', () => {
      const id = location.hash.replace('#', '');
      if (id && state.data.sections.some((s) => s.id === id) && id !== state.section) go(id);
    });
  }

  boot();
})();
