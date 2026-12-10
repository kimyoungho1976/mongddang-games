/* 궁금증을 해결합니다 — 초안 생성기 (지식iN 답변 / 블로그 HTML / 게시판 JSON)
   브라우저에서만 동작합니다. 서버·유료 API·크레딧을 쓰지 않습니다. */
(function () {
  var SITE = 'https://kimyoungho1976.github.io/mongddang-games/qna/';

  function strip(s) {
    return String(s == null ? '' : s).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ').trim();
  }
  function compact(s) { return strip(s).toLowerCase().replace(/\s+/g, ''); }
  function paras(item) {
    var out = [];
    (item.secs || []).forEach(function (s) { (s[1] || []).forEach(function (p) { out.push(strip(p)); }); });
    return out;
  }
  function allText(item) {
    return [item.q, (item.tags || []).join(' '), item.one].concat(paras(item)).concat(item.check || []).concat([item.note || '']).join(' ');
  }

  /* ── 지식iN 답변: 링크·홍보 문구 없이 도움만 ── */
  function jisin(item, title) {
    var t = title && title !== item.q ? title : item.q;
    var lines = [];
    lines.push('안녕하세요. 질문하신 "' + t + '"에 대해 정리해 드립니다.');
    lines.push('');
    lines.push('▶ 한 줄 답');
    lines.push(strip(item.one));
    lines.push('');
    (item.secs || []).forEach(function (s, i) {
      lines.push((i + 1) + '. ' + strip(s[0]));
      (s[1] || []).forEach(function (p) { lines.push('- ' + strip(p)); });
      lines.push('');
    });
    if (item.check && item.check.length) {
      lines.push('✔ 체크리스트');
      item.check.forEach(function (c) { lines.push('- ' + strip(c)); });
      lines.push('');
    }
    if (item.note) { lines.push('※ ' + strip(item.note)); lines.push(''); }
    lines.push('도움이 되셨길 바랍니다. 개인 상황에 따라 결과가 다를 수 있으니 중요한 결정은 전문가 상담을 함께 받아보세요.');
    return lines.join('\n');
  }

  /* ── 네이버 블로그용 HTML ── */
  function blogHtml(item, title, linkId) {
    var t = title || item.q;
    var anchor = linkId || item.id;
    var h = [];
    h.push('<h3>질문</h3>');
    h.push('<p>' + esc(t) + '</p>');
    h.push('<p><strong>한 줄 답</strong> ' + esc(strip(item.one)) + '</p>');
    (item.secs || []).forEach(function (s) {
      h.push('<h3>' + esc(strip(s[0])) + '</h3>');
      (s[1] || []).forEach(function (p) { h.push('<p>' + esc(strip(p)) + '</p>'); });
    });
    if (item.check && item.check.length) {
      h.push('<h3>체크리스트</h3><ul>');
      item.check.forEach(function (c) { h.push('<li>' + esc(strip(c)) + '</li>'); });
      h.push('</ul>');
    }
    if (item.note) h.push('<p><em>※ ' + esc(strip(item.note)) + '</em></p>');
    h.push('<p>이 답변은 <a href="' + SITE + '#' + anchor + '" target="_blank" rel="noopener">궁금증을 해결합니다</a>에 정리한 내용입니다.</p>');
    h.push('<p>' + hashtags(item) + '</p>');
    return h.join('\n');
  }

  function blogText(item, title, linkId) {
    var t = title || item.q;
    var anchor = linkId || item.id;
    var out = [t, ''];
    out.push('한 줄 답: ' + strip(item.one));
    out.push('');
    (item.secs || []).forEach(function (s) {
      out.push('■ ' + strip(s[0]));
      (s[1] || []).forEach(function (p) { out.push(strip(p)); });
      out.push('');
    });
    if (item.check && item.check.length) {
      out.push('■ 체크리스트');
      item.check.forEach(function (c) { out.push('- ' + strip(c)); });
      out.push('');
    }
    if (item.note) { out.push('※ ' + strip(item.note)); out.push(''); }
    out.push('더 많은 질문과 답변: ' + SITE + '#' + anchor);
    return out.join('\n');
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function hashtags(item) {
    var base = { life: '생활꿀팁', money: '재테크', it: 'IT꿀팁', shop: '가전꿀팁', travel: '여행팁', car: '자동차상식' };
    var tags = (item.tags || []).slice(0, 4).map(function (x) { return '#' + String(x).replace(/[^가-힣a-zA-Z0-9]/g, ''); });
    return '#' + (base[item.cat] || '꿀팁') + ' ' + tags.join(' ');
  }

  function boardJson(item) { return JSON.stringify(item, null, 2); }

  /* ── 카테고리 자동 분류 ── */
  var CATWORDS = {
    life: ['냄새', '청소', '빨래', '세탁', '곰팡이', '벌레', '초파리', '층간', '소음', '무릎', '허리', '잠', '불면', '수면', '폐가전', '버리', '이사', '집안', '욕실', '주방'],
    money: ['세금', '공제', '연말정산', '소득', '청약', '연금', '보험료', '장려금', '부가세', '종합소득', '프리랜서', '3.3', '환급', '재테크', '예금', '적금', '대출', '피부양자', '전세', '보증금', '월세', '임대', '집주인', '부동산'],
    it: ['컴퓨터', '노트북', '윈도우', '인터넷', '와이파이', '핸드폰', '휴대폰', '저장공간', '파일', '복구', 'pdf', '프린터', '앱', '프로그램', '바이러스', '화면'],
    shop: ['에어컨', '제습기', '세탁기', '냉장고', '청소기', '전기요금', '가전', '중고', '쿠팡', '배송', '환불', '로봇'],
    travel: ['여행', '숙소', '호텔', 'ktx', 'srt', '기차', '비행기', '유심', 'esim', '로밍', '캠핑', '렌터카', '제주', '부산', '숙박'],
    car: ['자동차', '차량', '배터리', '엔진오일', '타이어', '과태료', '주차', '운전', '면허', '점프', '주유']
  };
  function detectCat(text) {
    var c = compact(text), best = 'life', bestN = 0;
    /* 동점이면 더 구체적인 분야가 이기도록 순서를 둡니다. */
    ['it', 'money', 'shop', 'travel', 'car', 'life'].forEach(function (k) {
      var n = 0;
      CATWORDS[k].forEach(function (w) { if (c.indexOf(compact(w)) >= 0) n++; });
      if (n > bestN) { bestN = n; best = k; }
    });
    return best;
  }

  /* ── 기존 답변과 비슷한 것 찾기 ── */
  function match(text, items, n) {
    var c = compact(text);
    var scored = items.map(function (it) {
      var score = 0;
      (it.tags || []).forEach(function (tag) {
        var t = compact(tag);
        if (t.length >= 2 && c.indexOf(t) >= 0) score += 4;
      });
      var words = String(it.q).split(/[^가-힣a-zA-Z0-9%]+/);
      words.forEach(function (w) {
        var ww = compact(w);
        if (ww.length >= 2 && c.indexOf(ww) >= 0) score += 1;
      });
      return { item: it, score: score };
    }).sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, n || 3);
  }

  /* ── 새 게시판 항목 만들기 ── */
  function newItem(base, title, body, catKey, nextId, cats) {
    var cat = cats.filter(function (c) { return c.key === catKey; })[0] || cats[0];
    var item = JSON.parse(JSON.stringify(base || {}));
    item.id = nextId;
    item.cat = cat.key;
    item.q = String(title || '').trim() || (base ? base.q : '새 질문');
    item.one = base ? base.one : '[한 줄 답] 핵심 결론을 한 문장으로 적어 주세요.';
    item.tags = base ? (base.tags || []).slice(0, 5) : [];
    item.secs = base ? JSON.parse(JSON.stringify(base.secs || [])) : [
      ['먼저 확인할 것', ['질문에서 확인해야 할 조건을 적어 주세요.']],
      ['이렇게 하세요', ['1) 첫 번째 방법', '2) 두 번째 방법']],
      ['주의할 점', ['개인 상황에 따라 다를 수 있는 부분을 적어 주세요.']]
    ];
    item.check = base ? (base.check || []).slice(0, 5) : ['확인할 항목 1', '확인할 항목 2'];
    item.note = base ? (base.note || '') : '일반적인 안내입니다. 중요한 결정은 전문가 상담을 함께 받아보세요.';
    item.rel = base ? (base.rel || []) : [];
    return item;
  }

  window.QGen = {
    SITE: SITE, strip: strip, compact: compact, allText: allText,
    jisin: jisin, blogHtml: blogHtml, blogText: blogText, boardJson: boardJson,
    detectCat: detectCat, match: match, newItem: newItem, hashtags: hashtags
  };
})();
