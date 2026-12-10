/* 궁금증을 해결합니다 — 검색·카테고리·아코디언 (2026-12-10)
   index.html의 정적 카드를 그대로 쓰고, data.json에 새로 추가된 항목만 이어서 그립니다. */
(function () {
  var list = document.getElementById('list');
  var input = document.getElementById('q');
  var tools = document.querySelector('.tools');
  var clearBtn = document.getElementById('clear');
  var chipsBox = document.getElementById('chips');
  var cntEl = document.getElementById('cnt');
  var emptyEl = document.getElementById('empty');
  var state = { cat: 'all', q: '' };
  var cache = { cards: [], keys: [] };

  function norm(s) { return (s || '').toLowerCase().replace(/\s+/g, ' '); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  /* 답변 데이터의 <b>, <br>만 허용 */
  function rich(s) {
    return esc(s).replace(/&lt;(\/?)(b|br|strong)&gt;/g, '<$1$2>');
  }

  function refresh() {
    cache.cards = Array.prototype.slice.call(list.querySelectorAll('.qa'));
    cache.keys = cache.cards.map(function (c) {
      var ans = c.querySelector('.ans');
      return norm((c.getAttribute('data-key') || '') + ' ' + (ans ? ans.textContent : ''));
    });
  }

  function apply() {
    var q = norm(state.q).trim();
    var shown = 0;
    var cards = cache.cards;
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      var okCat = state.cat === 'all' || c.getAttribute('data-cat') === state.cat;
      var okQ = !q || cache.keys[i].indexOf(q) >= 0;
      var show = okCat && okQ;
      c.hidden = !show;
      if (show) shown++;
    }
    if (cntEl) {
      cntEl.innerHTML = (q || state.cat !== 'all')
        ? '찾은 질문 <b>' + shown + '</b>개 <span style="color:#63708A">/ 전체 ' + cards.length + '개</span>'
        : '전체 <b>' + cards.length + '</b>개 질문';
    }
    if (emptyEl) emptyEl.hidden = shown > 0;
    if (tools) tools.classList.toggle('has', !!state.q);
    if (chipsBox) {
      var b = chipsBox.querySelectorAll('.chip');
      for (var j = 0; j < b.length; j++) {
        b[j].setAttribute('aria-pressed', b[j].getAttribute('data-cat') === state.cat ? 'true' : 'false');
      }
    }
  }

  function openCard(card, scroll) {
    if (!card) return;
    var btn = card.querySelector('.qt');
    var ans = card.querySelector('.ans');
    if (!btn || !ans) return;
    btn.setAttribute('aria-expanded', 'true');
    ans.hidden = false;
    card.classList.add('open');
    if (scroll) {
      var y = card.getBoundingClientRect().top + window.pageYOffset - 70;
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  }
  function closeCard(card) {
    var btn = card.querySelector('.qt');
    var ans = card.querySelector('.ans');
    if (!btn || !ans) return;
    btn.setAttribute('aria-expanded', 'false');
    ans.hidden = true;
    card.classList.remove('open');
  }
  function toggleCard(card) {
    if (card.classList.contains('open')) closeCard(card); else openCard(card, false);
  }

  /* 클릭 위임 */
  list.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.qt') : null;
    if (btn) {
      var card = btn.closest('.qa');
      toggleCard(card);
      if (card.classList.contains('open') && history.replaceState) {
        history.replaceState(null, '', '#' + card.id);
      }
      return;
    }
    var share = e.target.closest ? e.target.closest('[data-link]') : null;
    if (share) {
      var url = location.origin + location.pathname + '#' + share.getAttribute('data-link');
      var done = function () {
        var old = share.textContent;
        share.textContent = '링크 복사됨 ✓';
        setTimeout(function () { share.textContent = old; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { window.prompt('이 주소를 복사하세요', url); });
      } else {
        window.prompt('이 주소를 복사하세요', url);
      }
    }
  });

  /* 검색 */
  if (input) {
    input.addEventListener('input', function () { state.q = input.value; apply(); });
  }
  if (clearBtn) {
    clearBtn.addEventListener('click', function () {
      input.value = ''; state.q = ''; apply(); input.focus();
    });
  }

  /* 카테고리 */
  if (chipsBox) {
    chipsBox.addEventListener('click', function (e) {
      var chip = e.target.closest ? e.target.closest('.chip') : null;
      if (!chip) return;
      state.cat = chip.getAttribute('data-cat');
      apply();
    });
  }

  /* 많이 찾는 질문 */
  var quick = document.querySelectorAll('.quick button');
  for (var k = 0; k < quick.length; k++) {
    quick[k].addEventListener('click', function () {
      state.q = this.getAttribute('data-q') || '';
      state.cat = 'all';
      if (input) input.value = state.q;
      apply();
      var first = list.querySelector('.qa:not([hidden])');
      if (first) openCard(first, true);
    });
  }

  /* 모두 접기 */
  var foldAll = document.getElementById('foldall');
  if (foldAll) {
    foldAll.addEventListener('click', function () {
      var open = list.querySelectorAll('.qa.open');
      for (var i = 0; i < open.length; i++) closeCard(open[i]);
      if (history.replaceState) history.replaceState(null, '', location.pathname + location.search);
    });
  }

  /* 해시로 특정 질문 열기 */
  function openFromHash() {
    var id = (location.hash || '').replace('#', '');
    if (!id) return;
    var card = document.getElementById(id);
    if (card && card.classList.contains('qa')) {
      state.cat = 'all'; state.q = '';
      if (input) input.value = '';
      apply();
      openCard(card, true);
    }
  }
  window.addEventListener('hashchange', openFromHash);

  /* 맨 위로 */
  var top = document.getElementById('top');
  if (top) {
    window.addEventListener('scroll', function () {
      top.classList.toggle('on', window.scrollY > 700);
    }, { passive: true });
    top.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  refresh();
  apply();
  openFromHash();

  /* data.json에 새로 추가된 항목이 있으면 카드로 붙입니다. */
  function renderCard(it, cat) {
    var color = (cat && cat.color) || '#FFC45E';
    var name = (cat && cat.name) || it.cat;
    var secs = (it.secs || []).map(function (s) {
      return '<div class="sec"><h3>' + esc(s[0]) + '</h3>' +
        (s[1] || []).map(function (p) { return '<p>' + rich(p) + '</p>'; }).join('') + '</div>';
    }).join('');
    var check = (it.check && it.check.length)
      ? '<div class="check"><b>체크리스트</b><ul>' + it.check.map(function (x) { return '<li>' + rich(x) + '</li>'; }).join('') + '</ul></div>'
      : '';
    var note = it.note ? '<p class="note">' + rich(it.note) + '</p>' : '';
    var rel = (it.rel && it.rel.length)
      ? '<div class="rel">' + it.rel.map(function (r) {
          return '<a href="' + esc(r[1]) + '">' + esc(r[0]) + ' <span>' + esc(r[2] || '') + '</span></a>';
        }).join('') + '</div>'
      : '';
    var key = norm([it.q, (it.tags || []).join(' '), it.one].concat((it.secs || []).map(function (s) {
      return s[0] + ' ' + (s[1] || []).join(' ');
    })).concat(it.check || []).concat([it.note || '']).join(' '));

    var el = document.createElement('article');
    el.className = 'qa';
    el.id = it.id;
    el.setAttribute('data-cat', it.cat);
    el.setAttribute('data-key', key);
    el.innerHTML =
      '<h2 class="qh"><button class="qt" type="button" aria-expanded="false" aria-controls="a-' + esc(it.id) + '">' +
        '<span class="qmeta"><span class="badge" style="--c:' + color + '">' + esc(name) + '</span>' +
        '<span class="num">' + esc(String(it.id).replace('q', '')) + '</span></span>' +
        '<span class="qtext">' + esc(it.q) + '</span><span class="chev" aria-hidden="true"></span></button></h2>' +
      '<div class="ans" id="a-' + esc(it.id) + '" hidden>' +
        '<p class="one"><span>한 줄 답</span>' + rich(it.one) + '</p>' + secs + check + note + rel +
        '<div class="share"><button type="button" data-link="' + esc(it.id) + '">이 답변 링크 복사</button></div>' +
      '</div>';
    return el;
  }

  fetch('data.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.items) return;
      var known = {};
      var cards = list.querySelectorAll('.qa');
      for (var i = 0; i < cards.length; i++) known[cards[i].id] = 1;
      var cats = {};
      (d.cats || []).forEach(function (c) { cats[c.key] = c; });
      var added = 0;
      d.items.forEach(function (it) {
        if (!known[it.id]) { list.appendChild(renderCard(it, cats[it.cat])); added++; }
      });
      if (added) { refresh(); apply(); }
    })
    .catch(function () { /* 파일로 열었을 때는 정적 카드만 보여 줍니다. */ });
})();
