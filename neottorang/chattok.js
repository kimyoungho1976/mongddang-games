/* ═══════════════════════════════════════════════════════════════════════════
   너또랑 「선착순 챗톡」 v1 — 0원 · 클라이언트 사이드 50인 AI 역할 회의
   · 50명 크리에이터가 무작위 선착순으로 입장 → 자기 역할로 회의
   · 검수관 3인방(별빛 종 · 구름 곰 · 아기 노래새)이 3~4발언마다 검수 버블
   · 브라우저 TTS(speechSynthesis, ko-KR) 목소리 모드 (기본 꺼짐)
   · 한도 자동 종료(기본 60건, 30/60/100 선택) + TTS 즉시 정지
   · ⏺ 녹화(팝업 0번 Canvas 720×1280 + captureStream + MediaRecorder → .webm 자동 저장, 무음)
   · 📋 게시판용 회의록 복사 + .txt/.json 저장
   · 데스크톱(≥1024) 히어로 오른쪽 옆 미니 라이브 미리보기 카드
   · 외부 API 0원 · 새 이미지 0장 (기존 img/creator_NN.jpg · mascot_3d_*.png 재사용)
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.__chattokBooted) return;
  window.__chattokBooted = true;

  /* ───────────────────────── 0. 상수 · 데이터 ───────────────────────── */

  var TOTAL = 50;
  var DEFAULT_TOPIC = '오늘의 협업 일정';
  var DEFAULT_MAX = 60;

  /* 대표 화보(img/creator_NN.jpg) 기준 성별 — TTS 목소리 pitch 결정에만 사용 */
  var GENDER = {
    1: '여', 2: '남', 3: '여', 4: '남', 5: '여', 6: '남', 7: '여', 8: '남', 9: '여', 10: '남',
    11: '여', 12: '남', 13: '여', 14: '남', 15: '여', 16: '여', 17: '남', 18: '여', 19: '남', 20: '여',
    21: '여', 22: '여', 23: '남', 24: '여', 25: '여', 26: '여', 27: '여', 28: '남', 29: '여', 30: '여',
    31: '남', 32: '여', 33: '여', 34: '남', 35: '여', 36: '남', 37: '여', 38: '여', 39: '여', 40: '여',
    41: '여', 42: '남', 43: '여', 44: '여', 45: '남', 46: '남', 47: '남', 48: '남', 49: '여', 50: '남'
  };

  var ROLE_CYCLE = ['쇼츠 훅', '쇼핑쇼츠', '현장영상', '스레드 홍보', 'KDP 홍보', '프로그램 소개', '시니어 콘텐츠', '지역 홍보', '라이브·발표', '브랜드 스토리'];
  var ROLE_SUB = {
    '쇼츠 훅': '첫 3초에 시선을 잡아',
    '쇼핑쇼츠': '쓰기 전과 후가 달라져요',
    '현장영상': '사진이 아니라 살아있는 장면',
    '스레드 홍보': '한 줄이 퍼져 나가요',
    'KDP 홍보': '책 한 권을 소개합니다',
    '프로그램 소개': '누르면 바로 됩니다',
    '시니어 콘텐츠': '천천히, 오래 쓰는 것',
    '지역 홍보': '우리 동네를 영상으로',
    '라이브·발표': '오늘 이 자리에서',
    '브랜드 스토리': '이야기가 브랜드가 됩니다'
  };
  var NAMES = [
    '한시온', '윤다온', '서지후', '김라온', '이하린', '박도윤', '정미소', '최해솔', '강태오', '윤서연',
    '한지안', '오채원', '문준서', '배소율', '신예린', '조현우', '임가온', '남지호', '권민재', '홍다인',
    '서윤슬', '김나래', '이도현', '박서윤', '최지민', '정우진', '한봄이', '오하준', '윤채아', '김태린',
    '이시우', '장유나', '박건우', '최아린', '정다은', '서민준', '김효린', '이로운', '박지아', '한서준',
    '윤하윤', '김도아', '이준혁', '정세린', '오민서', '강지훈', '배은채', '문태양', '신채린', '홍서후'
  ];

  function buildCreators() {
    var base = null;
    try { if (typeof CREATORS !== 'undefined' && Array.isArray(CREATORS) && CREATORS.length === TOTAL) base = CREATORS; } catch (e) { base = null; }
    var out = [];
    for (var i = 0; i < TOTAL; i++) {
      var no = i + 1;
      var role = ROLE_CYCLE[i % ROLE_CYCLE.length];
      var sub = role + ' · ' + ROLE_SUB[role];
      var img = 'img/creator_' + (no < 10 ? '0' + no : String(no)) + '.jpg?v=30';
      if (base) {
        var b = base[i];
        if (b && b.no === no) {
          if (b.name) { /* index.html 과 동일한 이름 */ }
          if (b.sub) { sub = b.sub; role = String(b.sub).split(' · ')[0] || role; }
          if (b.img) img = b.img;
        }
      }
      out.push({
        no: no,
        name: base ? (base[i] && base[i].name ? base[i].name : NAMES[i]) : NAMES[i],
        role: role, sub: sub, field: '영상홍보팀',
        gender: GENDER[no] || '여', img: img
      });
    }
    return out;
  }

  /* ── 역할별 「안건 → 내 역할로 어떻게 실행할지」 한 줄 ( {t} = 안건 텍스트 ) ── */
  var ROLE_LINES = {
    '쇼츠 훅': {
      shorts: "'{t}'은 첫 컷 질문 한 줄로 열고 3초 안에 답을 예고할게요",
      shopping: '쇼핑 영상 첫 3초에 쓰기 전 장면을 먼저 보여 호기심을 만들겠습니다',
      geo: "GEO 글 첫 문장이 곧 훅이니 '{t}'을 질문형으로 열겠습니다",
      kdp: '책 소개 쇼츠는 표지와 함께 첫 3초 질문 한 줄을 넣겠습니다',
      program: '프로그램 쇼츠는 첫 컷에 실행 버튼 누르는 장면부터 보여드릴게요',
      senior: '시니어 영상은 큰 글씨 질문 한 줄로 천천히 열겠습니다',
      story: '동화 오디오북은 첫 3초에 주인공 목소리 한 줄로 열게요',
      local: '지역 영상은 동네 풍경과 질문 한 줄로 첫 컷을 잡겠습니다',
      live: '라이브는 첫 10초에 오늘의 핵심 한 문장을 미리 예고하겠습니다',
      brand: '브랜드 스토리는 첫 컷에 공감 가는 한 문장으로 열겠습니다',
      thread: '스레드 첫 줄이 곧 훅이니 14자 안의 질문으로 열게요',
      collab: '50명의 첫 3초 훅을 한 줄씩 모아 공용 훅 문장함을 만들게요',
      general: "'{t}'은 첫 3초 질문 한 줄로 시선을 잡고 시작하겠습니다"
    },
    '쇼핑쇼츠': {
      shorts: '쇼츠에 상품 컷을 넣는다면 쓰기 전→후 비교 장면을 먼저 배치하겠습니다',
      shopping: "'{t}'은 쓰기 전→후 비교 컷과 가격 한 줄로 정리해 보여드릴게요",
      geo: 'GEO 글에는 상품의 실제 사용 장면 사진과 한 줄 후기를 붙이겠습니다',
      kdp: '책 소개 쇼핑쇼츠는 표지·가격·구매 링크를 마지막 2초에 고정합니다',
      program: '프로그램 구매 영상은 설치 30초 장면과 가격 한 줄로 마무리할게요',
      senior: '시니어 쇼핑 영상은 큰 글씨로 장점 3개만 또박또박 보여드릴게요',
      story: '동화 오디오북은 한 권 미리 듣기 장면으로 구매를 연결하겠습니다',
      local: '지역 쇼핑 영상은 우리 가게 대표 상품 하나만 집중해 보여드릴게요',
      live: '라이브 중에는 오늘의 특가 상품 1개만 소개해 집중도를 높이겠습니다',
      brand: '브랜드 스토리 뒤에 대표 상품 한 장면을 붙여 기억을 연결하겠습니다',
      thread: '스레드에는 쓰기 전→후 사진 두 장과 가격 한 줄을 올리겠습니다',
      collab: '쇼핑쇼츠 5인이 전환 실패 사례를 모아 체크리스트로 공유할게요',
      general: "'{t}'은 쓰기 전→후 비교 컷으로 장점이 바로 보이게 만들겠습니다"
    },
    '현장영상': {
      shorts: '쇼츠용 짧은 현장 컷 3개를 미리 찍어 훅 재료로 넘겨드릴게요',
      shopping: '제품을 실제로 쓰는 손 동작을 클로즈업으로 찍어 전환을 돕겠습니다',
      geo: 'GEO 글에 넣을 현장 사진 3장을 캡션과 함께 정리해 드릴게요',
      kdp: '책의 실제 질감과 펼침 장면을 짧게 찍어 소개 영상에 붙이겠습니다',
      program: '프로그램 실행 화면을 실제 모니터에서 찍어 생생하게 보여드릴게요',
      senior: '시니어용 현장 영상은 흔들림 없이 천천히 움직이며 찍겠습니다',
      story: '동화 오디오북의 종이 질감과 책장 넘기는 장면을 담겠습니다',
      local: '동네 가게의 간판과 사장님 손길, 만드는 장면을 짧게 담아드릴게요',
      live: '행사 현장을 시작 전 리허설 컷까지 미리 담아 두겠습니다',
      brand: '브랜드 스토리에 쓸 작업실과 실제 사람 장면을 자연스럽게 담겠습니다',
      thread: '스레드에 올릴 현장 사진 4장을 세로 4:5로 잘라 준비하겠습니다',
      collab: '현장 소재 공용 폴더에 날짜별로 정리해 50명이 바로 쓰게 할게요',
      general: "'{t}'에 쓸 실제 장면을 카메라로 담아 바로 공유드리겠습니다"
    },
    '스레드 홍보': {
      shorts: '쇼츠가 올라오면 1분 안에 스레드에 링크와 한 줄 요약을 올리겠습니다',
      shopping: '상품 전환 글은 쓰기 전→후 사진 두 장과 가격 한 줄로 올리겠습니다',
      geo: "'{t}'을 질문형 제목과 핵심 3줄로 정리해 스레드에 먼저 올리겠습니다",
      kdp: 'KDP 책은 한 줄 소개와 구매 링크를 고정 댓글로 달아 두겠습니다',
      program: '프로그램 소개 글은 실행 화면 캡처 1장과 사용법 3줄로 올리겠습니다',
      senior: '시니어 글이 잘 읽히게 줄바꿈을 넓히고 글씨를 크게 담겠습니다',
      story: '동화 오디오북은 미리 듣기 링크와 한 문장 소개로 올리겠습니다',
      local: '지역 글은 동네 이름 대신 풍경과 분위기 중심으로 써 내려가겠습니다',
      live: '라이브 전날 예고 글과 당일 요약 글, 두 번에 나눠 올리겠습니다',
      brand: '브랜드 철학은 짧은 이야기 3편으로 나눠 연재하겠습니다',
      thread: "'{t}'은 첫 줄 질문, 본문 3줄, 마지막에 질문 던지기 구조로 씁니다",
      collab: '50명의 글을 번갈아 올리는 순번표를 만들어 겹치지 않게 하겠습니다',
      general: "'{t}'을 읽고 공유하고 싶은 한 줄로 요약해 스레드에 올리겠습니다"
    },
    'KDP 홍보': {
      shorts: '쇼츠에 책 표지와 한 줄 소개를 2초 노출해 검색으로 이어지게 하겠습니다',
      shopping: '쇼핑 영상 끝에 관련 전자책 한 권을 가볍게 덧붙여 보여드릴게요',
      geo: 'GEO 글에는 책의 Q&A 한 문단과 구매 링크를 함께 넣겠습니다',
      kdp: "'{t}'은 책 제목·한 줄 소개·링크를 한 세트로 묶어 안내하겠습니다",
      program: '프로그램과 책을 함께 소개할 때는 표지 1장과 링크 한 줄로 정리하겠습니다',
      senior: '시니어 독자를 위해 책 소개를 큰 글씨와 짧은 문장으로 다듬겠습니다',
      story: '동화책은 표지·주인공 한 줄·미리 보기 3쪽으로 소개하겠습니다',
      local: '지역을 소재로 한 책은 동네 풍경 사진과 함께 소개하겠습니다',
      live: '라이브 중에는 책 한 권만 골라 3분 낭독으로 소개하겠습니다',
      brand: '브랜드 이야기를 담은 책을 시리즈로 묶어 소개하겠습니다',
      thread: '스레드에는 책의 한 구절과 표지 사진을 함께 올리겠습니다',
      collab: 'KDP 5인이 책별 소개 문안을 나눠 맡고 공용 문안표에 정리하겠습니다',
      general: "'{t}'을 책 한 권으로 엮을 거리로 정리해 소개 문안을 준비하겠습니다"
    },
    '프로그램 소개': {
      shorts: '프로그램 쇼츠는 실행 화면 30초와 핵심 버튼 하나만 보여드릴게요',
      shopping: '프로그램으로 상품을 고르는 장면을 보여줘 구매 이유를 만들겠습니다',
      geo: 'GEO 글에는 프로그램 기능 Q&A와 다운로드 링크를 정리해 넣겠습니다',
      kdp: '프로그램 실행 장면과 함께 관련 책 한 권을 소개하겠습니다',
      program: "'{t}'은 설치→실행→결과, 딱 세 장면으로 소개하겠습니다",
      senior: '시니어도 누를 수 있게 큰 버튼과 한글 설명서 장면을 보여드리겠습니다',
      story: '동화 오디오북 재생기를 프로그램 소개 장면에 연결해 보여드릴게요',
      local: '동네 가게를 분석하는 상권 프로그램 실행 장면을 담겠습니다',
      live: '라이브 시연은 준비된 계정으로 5분 안에 끝내겠습니다',
      brand: '브랜드 도구로 만든 결과물을 함께 보여드리겠습니다',
      thread: '스레드에는 실행 화면 캡처 1장과 사용법 3줄을 올리겠습니다',
      collab: '프로그램 소개 5인이 기능별 데모 장면을 나눠 준비하겠습니다',
      general: "'{t}'에 쓸 프로그램 실행 장면과 설명 한 줄을 준비하겠습니다"
    },
    '시니어 콘텐츠': {
      shorts: '시니어용 쇼츠는 자막을 크게, 말은 천천히, 화면 전환은 적게 하겠습니다',
      shopping: '시니어 쇼핑 영상은 사용법을 3단계로 나눠 천천히 보여드릴게요',
      geo: 'GEO 글은 큰 글씨와 짧은 문단으로 어르신도 읽기 쉽게 쓰겠습니다',
      kdp: '큰 글씨 책 소개와 짧은 문장으로 시니어 독자를 안내하겠습니다',
      program: '프로그램은 큰 버튼과 한글 설명서 중심으로 소개하겠습니다',
      senior: "'{t}'은 천천히, 또박또박, 오래 쓰는 콘텐츠로 만들겠습니다",
      story: '동화 오디오북은 손주와 할머니가 같이 듣는 장면으로 소개하겠습니다',
      local: '지역 어르신 인터뷰를 짧고 따뜻하게 담아 보겠습니다',
      live: '라이브는 말을 천천히, 자막을 크게 키워서 진행하겠습니다',
      brand: '브랜드 이야기를 쉬운 말과 짧은 문장으로 다시 써 보겠습니다',
      thread: '스레드는 한 화면에 한 문장, 줄바꿈을 넓게 넣어 올리겠습니다',
      collab: '시니어 콘텐츠 5인이 읽기 쉬운 문장 기준을 만들어 공유하겠습니다',
      general: "'{t}'을 어르신도 한 번에 이해할 수 있게 쉽게 다시 쓰겠습니다"
    },
    '지역 홍보': {
      shorts: '동네 가게 한 곳을 15초 쇼츠로 소개하는 연재를 시작하겠습니다',
      shopping: '동네 가게 대표 상품 하나를 골라 전→후 장면으로 보여주겠습니다',
      geo: 'GEO 글에는 동네 산책 코스와 가게 정보를 질문형으로 정리하겠습니다',
      kdp: '지역을 소재로 한 책과 동네 풍경 사진을 묶어 소개하겠습니다',
      program: '동네 가게 분석 프로그램 시연을 지역 홍보 장면에 붙이겠습니다',
      senior: '동네 어르신이 편히 다닐 수 있는 코스를 소개하겠습니다',
      story: '동네 사람들의 이야기를 동화 한 편으로 엮는 연재를 제안합니다',
      local: "'{t}'은 가게·골목·사람 순서로 짧은 영상 시리즈를 만들겠습니다",
      live: '동네 행사를 라이브로 중계할 수 있게 미리 동선을 잡아 두겠습니다',
      brand: '동네와 함께한 날들을 브랜드의 뿌리 이야기로 기록하겠습니다',
      thread: '스레드에는 동네 풍경 사진과 짧은 산책 글을 연재하겠습니다',
      collab: '지역 홍보 5인이 동네별 담당을 나눠 같은 양식으로 만들겠습니다',
      general: "'{t}'을 동네 풍경과 가게 이야기로 연결해 소개하겠습니다"
    },
    '라이브·발표': {
      shorts: '쇼츠에서 예고한 내용을 라이브에서 5분 더 깊게 이어가겠습니다',
      shopping: '라이브 중 상품 시연은 2분 타이머로 정해 놓고 진행하겠습니다',
      geo: '라이브에서 나온 질문과 답을 정리해 GEO 글 Q&A로 남기겠습니다',
      kdp: '라이브 낭독 3분 코너로 책을 소개하겠습니다',
      program: '라이브 시연은 미리 띄워 둔 화면으로 5분 안에 보여드리겠습니다',
      senior: '라이브는 큰 자막과 천천히 말하기로 진행하겠습니다',
      story: '동화 오디오북을 라이브에서 한 편 통째로 들려드리겠습니다',
      local: '동네 행사 안내를 라이브로 5분 예고하겠습니다',
      live: "'{t}'은 오늘의 한 문장 소개, 3분 발표, 2분 질문 순서로 진행하겠습니다",
      brand: '브랜드 소개는 1분 스토리로 압축해 발표하겠습니다',
      thread: '스레드에 라이브 예고 글과 요약 글을 같이 올리겠습니다',
      collab: '50명 전원 발표는 시간 제한을 두고 순번을 정해 진행하겠습니다',
      general: "'{t}'을 5분 발표 흐름으로 정리하고 질문 시간을 남기겠습니다"
    },
    '브랜드 스토리': {
      shorts: '쇼츠마다 마지막 1초에 같은 브랜드 장면으로 통일감을 주겠습니다',
      shopping: '상품을 고르는 기준이 브랜드 철학과 맞닿게 문장을 다듬겠습니다',
      geo: 'GEO 글 첫 문단에 브랜드 소개 한 줄을 고정으로 넣겠습니다',
      kdp: '책의 서문을 브랜드 이야기로 시작하겠습니다',
      program: '프로그램의 첫 화면 문구를 브랜드 말투로 맞추겠습니다',
      senior: '브랜드를 어르신도 기억하는 쉬운 한 문장으로 소개하겠습니다',
      story: '동화 오디오북을 브랜드의 시작 이야기로 연결하겠습니다',
      local: '동네에서 시작된 브랜드의 첫날 이야기를 기록하겠습니다',
      live: '발표 첫머리에 브랜드가 생긴 이유를 30초로 소개하겠습니다',
      brand: "'{t}'은 기억에 남는 장면 하나로 만들고 말투를 같게 유지하겠습니다",
      thread: '스레드 첫 글에 브랜드가 왜 시작됐는지 짧게 적겠습니다',
      collab: '50명 모두 같은 브랜드 말투를 쓰도록 문장 기준을 공유하겠습니다',
      general: "'{t}'의 배경을 이야기 한 장면으로 풀어 브랜드에 남기겠습니다"
    }
  };

  var ROLE_ACTS = {
    '쇼츠 훅': [
      '첫 컷에 질문 한 줄을 던지고 3초 안에 답을 예고하는 훅을 먼저 잡을게요',
      '무음으로 봐도 통하도록 자막 훅을 한 줄, 14자 안으로 넣겠습니다',
      '도입 0.3초에 장면 전환을 넣고 바로 다음 컷으로 넘길게요',
      '제목 첫 단어를 궁금하게 바꿔서 이탈을 줄이겠습니다',
      '첫 3초 문장을 2개 버전으로 뽑아 A/B로 비교해 볼게요'
    ],
    '쇼핑쇼츠': [
      '쓰기 전→후 비교 컷을 나란히 붙여 차이를 한눈에 보이게 하겠습니다',
      '가격과 혜택은 화면 아래 한 줄 자막으로 고정해 두겠습니다',
      '실제 사용 후기 한 줄을 자막으로 넣어 신뢰를 더하겠습니다',
      '마지막 2초에 구매 경로 안내를 큰 글씨로 남기겠습니다',
      '상품 장점은 3개까지만 골라 또박또박 보여드릴게요'
    ],
    '현장영상': [
      '핵심 장면 3컷을 미리 찍어 공용 소재 폴더에 올리겠습니다',
      '손 동작과 표정을 클로즈업으로 담아 생생하게 전하겠습니다',
      '세로 4:5와 9:16 두 가지로 잘라 두겠습니다',
      '흔들림 없이 천천히 움직이며 촬영하겠습니다',
      '촬영 날짜와 장소를 파일명에 적어 찾기 쉽게 정리하겠습니다'
    ],
    '스레드 홍보': [
      '첫 줄 질문, 본문 3줄, 마지막 질문 구조로 글을 올리겠습니다',
      '사진 두 장과 링크 한 줄을 함께 붙이겠습니다',
      '업로드 후 1시간 안에 댓글로 링크를 다시 남기겠습니다',
      '같은 글을 일주일 뒤 다른 문장으로 한 번 더 올리겠습니다',
      '반응 좋은 글은 숫자를 적어 두고 다음 글에 반영하겠습니다'
    ],
    'KDP 홍보': [
      '책 제목·한 줄 소개·구매 링크 세트를 한 양식으로 정리하겠습니다',
      '표지 사진과 한 구절 인용을 함께 올리겠습니다',
      '한 달에 책 두 권씩 소개하는 일정표를 만들겠습니다',
      '구매 링크는 고정 댓글에 두어 다시 찾기 쉽게 하겠습니다',
      '어떤 책이 잘 보이는지 숫자로 기록하겠습니다'
    ],
    '프로그램 소개': [
      '실행 화면 30초 데모를 먼저 보여드리겠습니다',
      '설치→실행→결과 세 단계로만 설명을 끊겠습니다',
      '큰 버튼과 한글 설명서 화면을 함께 보여드리겠습니다',
      '자주 묻는 질문 3개를 미리 정리해 두겠습니다',
      '프로그램 소개 글은 사용 화면 캡처 1장과 3줄로 요약하겠습니다'
    ],
    '시니어 콘텐츠': [
      '자막을 크게, 문장을 짧게, 화면 전환은 적게 다듬겠습니다',
      '어르신도 한 번에 이해할 수 있게 쉬운 말로 다시 쓰겠습니다',
      '큰 버튼과 한글 설명서 중심으로 화면을 구성하겠습니다',
      '말하기 속도를 천천히 맞춰 다시 녹음하겠습니다',
      '한 화면에 한 문장씩, 줄바꿈을 넓게 넣겠습니다'
    ],
    '지역 홍보': [
      '동네 가게 한 곳을 골라 15초 소개 영상으로 만들겠습니다',
      '가게·골목·사람 순서로 짧은 영상 시리즈를 만들겠습니다',
      '동네 풍경 사진과 산책 코스를 글로 정리하겠습니다',
      '가게 대표 상품 하나를 전→후 장면으로 보여주겠습니다',
      '촬영 동선을 미리 정해 하루에 여러 곳을 담겠습니다'
    ],
    '라이브·발표': [
      '오늘의 한 문장 소개, 3분 발표, 2분 질문 순서로 진행하겠습니다',
      '발표 타이머를 2분 단위로 끊어 흐름을 지키겠습니다',
      '미리 띄워 둔 화면으로 5분 안에 시연을 끝내겠습니다',
      '라이브 질문과 답을 정리해 Q&A 글로 남기겠습니다',
      '시작 10초에 오늘의 핵심 한 문장을 미리 말하겠습니다'
    ],
    '브랜드 스토리': [
      '기억에 남는 장면 하나로 브랜드 이야기를 만들겠습니다',
      '50명 모두 같은 말투를 쓰도록 문장 기준을 공유하겠습니다',
      '브랜드 소개 한 줄을 모든 글 첫 문단에 고정하겠습니다',
      '브랜드가 시작된 이유를 30초 이야기로 정리하겠습니다',
      '모든 콘텐츠 끝에 같은 마무리 한 문장을 붙이겠습니다'
    ]
  };

  /* 검수관 3인방 — 기존 3D 마스코트 PNG 재사용 (새 이미지 0장) */
  var MASCOTS = [
    {
      key: 'bell', name: '별빛 종', role: '검수관 · 소리·훅', img: 'img/mascot_3d_bell.png?v=29',
      pitch: 1.38, rate: 1.06, summary: '오프닝 3초 훅과 자막 가독성을 위주로 점검했어요.',
      lines: [
        "{n}님 '{r}' 파트 첫 3초 훅 통과! 무음 자동재생에도 자막이 잘 보이게 한 줄만 더 키워요.",
        '{n}님 문장 리듬 좋아요. 오프닝 0.5초 여백은 빼고 바로 들어가요.',
        '소리 길이 OK! 한 문장은 14자 안으로 끊어 읽기 좋게 해 주세요.',
        "'{t}' 관련 훅 좋습니다. 첫 단어를 질문으로 바꾸면 더 세져요.",
        '{n}님, 배경음보다 목소리를 3dB 위로! 딸깍 한 번이면 됩니다.',
        '훅 문장 2개 모두 합격! 하나는 질문형, 하나는 약속형으로 나눠요.'
      ]
    },
    {
      key: 'bear', name: '구름 곰', role: '검수관 · 편안함·신뢰', img: 'img/mascot_3d_bear.png?v=29',
      pitch: 1.22, rate: 1.06, summary: '과한 표현 없이 따뜻하고 믿음 가는 톤인지 확인했어요.',
      lines: [
        '과한 표현 0건 OK! 따뜻한 톤 그대로 유지해요.',
        "{n}님 말투 편안해요. '무조건' 대신 '함께'로 부드럽게 이어가요.",
        '신뢰 포인트 좋아요. 실제 사례 숫자 하나만 곁들이면 더 믿어집니다.',
        "'{t}' 설명이 차분해요. 마지막 문장에 '함께해요' 한 마디만 더해요.",
        '{n}님, 화면 색은 네이비와 골드 두 가지만! 시선이 편해집니다.',
        '따뜻한 이야기 좋아요. 과장 없이 사실 그대로라 더 믿어요.'
      ]
    },
    {
      key: 'bird', name: '아기 노래새', role: '검수관 · GEO·흐름', img: 'img/mascot_3d_bird.png?v=29',
      pitch: 1.48, rate: 1.06, summary: 'AI 검색 인용과 문단 흐름, 다음 사람과의 연결을 점검했어요.',
      lines: [
        'AI 검색 인용이 잘 되게 Q&A 핵심 한 줄 추가를 추천해요!',
        '{n}님 다음 연결 좋아요. 문단을 3줄 이내로 끊으면 흐름이 더 빨라요.',
        '제목에 검색어 한 단어만 넣으면 GEO에 유리해요.',
        "'{t}' 질문을 그대로 소제목으로 쓰면 인용되기 쉬워요.",
        '{n}님 요약 좋아요. 첫 문단에 결론 한 줄을 먼저 넣어요.',
        '흐름 좋습니다! 다음 사람에게 질문 하나 남겨 넘기면 끊기지 않아요.'
      ]
    }
  ];
  var MASCOT_BY_KEY = {};
  MASCOTS.forEach(function (m) { MASCOT_BY_KEY[m.key] = m; });

  var REPLY_CREATOR = ['{n}님 말에 동의해요.', '{n}님 방향 좋아요.', '{n}님 말에 한 가지 보태면요,', '{n}님 말 그대로예요.', '{n}님 의견에 저도 힘을 보탤게요.', '{n}님 좋은 포인트예요.'];
  var REPLY_MASCOT = ['{n} 검수 포인트, 바로 반영할게요.', '{n} 검수 감사해요. 제 파트에서 바로 고칠게요.', '{n}님이 짚어 주신 부분, 오늘 안에 반영하겠습니다.'];
  var FRESH_OPENERS = ['새 안건 확인했어요.', '좋은 안건이에요, 바로 붙을게요.', '이 안건 기다렸어요.'];

  var TOPIC_RULES = [
    ['kdp', /KDP|kdp|전자책|종이책|출간|도서|책/],
    ['geo', /GEO|geo|지오|AI\s*검색|검색|인용|노출|SEO|seo|게시판|블로그|글\s*전략|글쓰기/],
    ['shopping', /쇼핑|전환|판매|제품|구매|커머스|상품/],
    ['program', /프로그램|앱|툴|소프트웨어|기능/],
    ['story', /동화|오디오북|이야기\s*책장|책장|키즈|어린이집/],
    ['senior', /시니어|어르신|노년|중장년|고령/],
    ['local', /지역|동네|가게|카페|상권|골목/],
    ['live', /라이브|발표|행사|방송|강연/],
    ['thread', /스레드|thread|SNS|sns|인스타|포스팅/],
    ['brand', /브랜드|스토리|철학|로고|정체성/],
    ['shorts', /쇼츠|숏폼|릴스|훅|영상|유튜브/],
    ['collab', /협업|50명|크루|팀|회의|일정|분담|워크플로|역할/]
  ];

  /* 금지 표현·개인정보가 안건 텍스트로 되돌아 나오지 않게 정리 */
  function sanitizeTopic(raw) {
    var t = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    t = t.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '');
    t = t.replace(/0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '');
    t = t.replace(/크리스마스|성탄절|christmas/gi, '행사');
    t = t.replace(/실사/g, '현장');
    t = t.replace(/대표님/g, '팀장님');
    t = t.replace(/목포/g, '우리 동네');
    t = t.replace(/[<>"']/g, '').trim();
    if (t.length > 24) t = t.slice(0, 23) + '…';
    return t;
  }
  function detectTopic(t) {
    for (var i = 0; i < TOPIC_RULES.length; i++) {
      if (TOPIC_RULES[i][1].test(t)) return TOPIC_RULES[i][0];
    }
    return 'general';
  }

  /* ───────────────────────── 1. 유틸 ───────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function stamp(d) { return d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '_' + pad2(d.getHours()) + pad2(d.getMinutes()); }
  function nowClock(d) { return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function sentence(s) {
    s = String(s || '').trim();
    if (!s) return '';
    if (!/[.!?…]$/.test(s)) s += '.';
    return s;
  }
  function $(id) { return document.getElementById(id); }

  /* ───────────────────────── 2. 목소리 TTS (0원 · speechSynthesis) ───────────────────────── */
  var Voice = (function () {
    var synth = (typeof window !== 'undefined') ? window.speechSynthesis : null;
    var supported = !!(synth && typeof window.SpeechSynthesisUtterance === 'function');
    var queue = [], speaking = false, enabled = false;
    var koVoice = null, voicesLoaded = false, koFound = false;

    function pick() {
      if (!supported) return;
      try {
        var vs = synth.getVoices ? synth.getVoices() : [];
        if (vs && vs.length) {
          voicesLoaded = true;
          var ko = [];
          for (var i = 0; i < vs.length; i++) { if (/^ko([-_]|$)/i.test(vs[i].lang || '')) ko.push(vs[i]); }
          koFound = ko.length > 0;
          koVoice = koFound ? ko[0] : null;
        }
      } catch (e) { /* noop */ }
    }
    if (supported) {
      pick();
      try { if (synth.addEventListener) synth.addEventListener('voiceschanged', pick); } catch (e) { /* noop */ }
      try { synth.onvoiceschanged = pick; } catch (e) { /* noop */ }
    }

    function speakIt(item) {
      try {
        var u = new SpeechSynthesisUtterance(item.text);
        u.lang = 'ko-KR';
        u.pitch = item.pitch;
        u.rate = item.rate;
        u.volume = 1;
        if (koVoice) u.voice = koVoice;
        var finished = false;
        var done = function () { if (finished) return; finished = true; speaking = false; next(); };
        u.onend = done;
        u.onerror = done;
        speaking = true;
        synth.speak(u);
      } catch (e) { speaking = false; }
    }
    function next() {
      if (!supported || !enabled) { queue.length = 0; return; }
      if (speaking) return;
      var it = queue.shift();
      if (!it) return;
      speakIt(it);
    }
    function enqueue(text, pitch, rate) {
      if (!supported || !enabled || !text) return;
      if (queue.length >= 12) queue.shift();          /* 항상 짧게 — 밀린 말은 버림 */
      queue.push({ text: String(text).slice(0, 160), pitch: pitch, rate: rate });
      next();
    }
    function cancel() {
      queue.length = 0;
      speaking = false;
      if (supported) { try { synth.cancel(); } catch (e) { /* noop */ } }
    }
    function setEnabled(on) {
      enabled = !!on && supported;
      if (!enabled) cancel();
    }
    return {
      get supported() { return supported; },
      get enabled() { return enabled; },
      enqueue: enqueue, cancel: cancel, setEnabled: setEnabled,
      hasKoreanVoice: function () { pick(); return !voicesLoaded || koFound; }
    };
  })();

  /* 성별·번호 기반 결정적 목소리 프로필 (여 1.08~1.22 / 남 0.78~0.94 / rate 0.98~1.12) */
  function voiceProfileCreator(c) {
    var p = c.gender === '남' ? 0.78 + ((c.no * 5) % 17) / 100 : 1.08 + ((c.no * 7) % 15) / 100;
    var r = 0.98 + ((c.no * 11) % 15) / 100;
    return { pitch: Math.round(p * 100) / 100, rate: Math.round(r * 100) / 100 };
  }

  /* ───────────────────────── 3. 영상 녹화 — 팝업 0번 Canvas + captureStream + MediaRecorder ─────────────────────────
     · 숨김 <canvas 720×1280 세로 쇼츠>에 회의 장면을 실시간으로 그리고 captureStream(24) → video/webm
     · 브라우저 권한 팝업 0번 · 무음 영상 저장 (목소리 합성본은 별도)
     · 정지 OR 한도(MAX_MESSAGES) 도달 시 neottorang_chattok_{YYYYMMDD_HHMM}.webm 자동 저장 */
  var Rec = (function () {
    var supported = !!(typeof window.MediaRecorder !== 'undefined' && window.HTMLCanvasElement && HTMLCanvasElement.prototype && typeof HTMLCanvasElement.prototype.captureStream === 'function');
    var cRec = { canvas: null, ctx: null, rec: null, stream: null, chunks: [], active: false, loopT: null, t0: 0, lastSec: -1, filename: '', lay: [], layLen: 0, offset: 0, target: 0 };
    var hook = {};
    var imgCache = {};
    var FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR","Pretendard",-apple-system,BlinkMacSystemFont,sans-serif';
    var W = 720, H = 1280, VIEW_Y = 196, VIEW_H = 956;

    function setFont(ctx, weight, size) { ctx.font = weight + ' ' + size + 'px ' + FONT; }
    function rrPath(ctx, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
    function getImg(src) {
      if (!src) return null;
      var o = imgCache[src];
      if (!o) {
        var im = new Image();
        o = imgCache[src] = { img: im, ok: false };
        im.onload = function () { o.ok = true; };
        im.src = src;
      }
      return (o.ok && o.img.naturalWidth > 0) ? o.img : null;
    }
    function wrapLines(ctx, text, maxW) {
      var out = [], line = '';
      for (var i = 0; i < text.length; i++) {
        var ch = text[i];
        if (ch === '\n') { out.push(line); line = ''; continue; }
        if (line.length && ctx.measureText(line + ch).width > maxW) {
          var sp = line.lastIndexOf(' ');
          if (sp > 0 && line.length - sp <= 6) { out.push(line.slice(0, sp)); line = line.slice(sp + 1) + ch; }
          else { out.push(line); line = ch; }
        } else line += ch;
      }
      if (line) out.push(line);
      return out;
    }
    function pickMime() {
      var list = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      for (var i = 0; i < list.length; i++) {
        try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) { /* noop */ }
      }
      return '';
    }
    function layoutItem(ctx, e) {
      var bx = 108, bw = 572, pad = 16, innerW = bw - pad * 2;
      var it = { e: e, bx: bx, bw: bw };
      it.meta = e.type === 'review' ? (e.name + ' 검수관') : e.name;
      it.role = e.role;
      setFont(ctx, '900', 25); it.metaW = ctx.measureText(it.meta).width;
      setFont(ctx, '800', 19); it.roleW = ctx.measureText(it.role).width + 18;
      var text = e.type === 'review' ? ('[' + e.name + ' 검수] ' + e.text) : e.text;
      setFont(ctx, e.type === 'review' ? '700' : '600', 24);
      it.lines = wrapLines(ctx, text, innerW - 4);
      it.lineH = 34;
      it.bubbleH = pad * 2 + it.lines.length * it.lineH;
      it.h = 32 + it.bubbleH + 18;
      return it;
    }
    function syncLayout() {
      var ctx = cRec.ctx; if (!ctx) return;
      if (S.log.length < cRec.layLen) { cRec.lay = []; cRec.layLen = 0; cRec.offset = 0; cRec.target = 0; }
      for (var i = cRec.layLen; i < S.log.length; i++) {
        var e = S.log[i]; if (!e) continue;
        if (e.type !== 'creator' && e.type !== 'review') continue;
        cRec.lay.push(layoutItem(ctx, e));
      }
      cRec.layLen = S.log.length;
      var total = 12;
      for (var k = 0; k < cRec.lay.length; k++) total += cRec.lay[k].h;
      cRec.target = Math.max(0, total - VIEW_H);
    }
    function drawItem(ctx, it, y) {
      var e = it.e, x0 = 40;
      if (e.type === 'review') {
        var m = MASCOT_BY_KEY[e.mascot] || MASCOTS[0];
        var mi = getImg(m.img);
        if (mi) ctx.drawImage(mi, x0, y, 54, 66);
        else { ctx.fillStyle = '#c89d4e'; ctx.beginPath(); ctx.arc(x0 + 27, y + 30, 26, 0, Math.PI * 2); ctx.fill(); }
      } else {
        var ci = getImg(e.img);
        ctx.save();
        ctx.beginPath(); ctx.arc(x0 + 27, y + 27, 27, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
        if (ci) {
          var sw = ci.naturalWidth, sh = ci.naturalHeight, side = Math.min(sw, sh);
          var sx = (sw - side) / 2, sy = Math.min(sh - side, Math.round(sh * 0.12));
          ctx.drawImage(ci, sx, sy, side, side, x0, y, 54, 54);
        } else { ctx.fillStyle = '#20335c'; ctx.fillRect(x0, y, 54, 54); }
        ctx.restore();
        ctx.beginPath(); ctx.arc(x0 + 27, y + 27, 27, 0, Math.PI * 2);
        ctx.strokeStyle = '#c89d4e'; ctx.lineWidth = 3; ctx.stroke();
      }
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      setFont(ctx, '900', 25); ctx.fillStyle = '#f3d28e';
      ctx.fillText(it.meta, it.bx, y + 16);
      var rx = it.bx + it.metaW + 10;
      setFont(ctx, '800', 19);
      ctx.fillStyle = e.type === 'review' ? 'rgba(200,157,78,.34)' : '#20335c';
      rrPath(ctx, rx, y + 1, it.roleW, 30, 15); ctx.fill();
      ctx.strokeStyle = 'rgba(200,157,78,.65)'; ctx.lineWidth = 1.5;
      rrPath(ctx, rx, y + 1, it.roleW, 30, 15); ctx.stroke();
      ctx.fillStyle = '#f3d28e'; ctx.fillText(it.role, rx + 9, y + 17);
      var by = y + 32, bh = it.bubbleH;
      if (e.type === 'review') {
        var bear = e.mascot === 'bear';
        ctx.fillStyle = bear ? '#e7f5f0' : '#fbf3e1';
        rrPath(ctx, it.bx, by, it.bw, bh, 18); ctx.fill();
        ctx.strokeStyle = bear ? '#3f9c8f' : '#c89d4e'; ctx.lineWidth = 3;
        rrPath(ctx, it.bx, by, it.bw, bh, 18); ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        rrPath(ctx, it.bx, by, it.bw, bh, 18); ctx.fill();
      }
      setFont(ctx, e.type === 'review' ? '700' : '600', 24);
      ctx.fillStyle = e.type === 'review' ? (e.mascot === 'bear' ? '#173f39' : '#4a3710') : '#1b2432';
      ctx.textBaseline = 'middle';
      for (var k = 0; k < it.lines.length; k++) {
        ctx.fillText(it.lines[k], it.bx + 16, by + 16 + 17 + k * it.lineH);
      }
    }
    function draw() {
      var ctx = cRec.ctx; if (!ctx) return;
      syncLayout();
      if (cRec.offset < cRec.target) cRec.offset += (cRec.target - cRec.offset) * 0.16;
      else cRec.offset = cRec.target;

      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0d1729'); g.addColorStop(.55, '#16233b'); g.addColorStop(1, '#0d1729');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(200,157,78,.45)'; ctx.lineWidth = 3;
      rrPath(ctx, 14, 14, W - 28, H - 28, 28); ctx.stroke();

      /* 헤더 */
      ctx.fillStyle = 'rgba(22,35,59,.95)'; rrPath(ctx, 28, 28, W - 56, 152, 24); ctx.fill();
      ctx.strokeStyle = '#c89d4e'; ctx.lineWidth = 3; rrPath(ctx, 28, 28, W - 56, 152, 24); ctx.stroke();
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      ctx.fillStyle = '#f3d28e'; setFont(ctx, '900', 42); ctx.fillText('너또랑 선착순 챗톡', 56, 74);
      ctx.fillStyle = '#c9d4e6'; setFont(ctx, '700', 21); ctx.fillText('50인 크리에이터 AI 역할 회의 · LIVE', 56, 112);
      var jt = '참여 ' + S.joined.length + '/50';
      setFont(ctx, '900', 22); var jw = ctx.measureText(jt).width + 28;
      ctx.fillStyle = '#20335c'; rrPath(ctx, W - 52 - jw, 52, jw, 42, 21); ctx.fill();
      ctx.strokeStyle = '#c89d4e'; ctx.lineWidth = 2; rrPath(ctx, W - 52 - jw, 52, jw, 42, 21); ctx.stroke();
      ctx.fillStyle = '#f3d28e'; ctx.textAlign = 'center'; ctx.fillText(jt, W - 52 - jw / 2, 74); ctx.textAlign = 'left';
      var tp = '안건 · ' + S.topicText;
      setFont(ctx, '800', 21); var tw = Math.min(ctx.measureText(tp).width + 28, W - 100);
      ctx.fillStyle = 'rgba(200,157,78,.24)'; rrPath(ctx, 48, 138, tw, 34, 17); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(tp, 62, 156, W - 128);

      /* 대화 영역 */
      ctx.save();
      ctx.beginPath(); ctx.rect(16, VIEW_Y, W - 32, VIEW_H); ctx.clip();
      ctx.translate(0, VIEW_Y + 6 - cRec.offset);
      if (!cRec.lay.length) {
        ctx.fillStyle = '#c9d4e6'; setFont(ctx, '800', 26); ctx.textAlign = 'center';
        ctx.fillText('크리에이터가 선착순으로 입장하는 중…', W / 2, 180); ctx.textAlign = 'left';
      }
      var y = 0;
      for (var i = 0; i < cRec.lay.length; i++) {
        var it = cRec.lay[i];
        var top = y; y += it.h;
        if (top + it.h < cRec.offset - 60) continue;
        if (top > cRec.offset + VIEW_H + 60) break;
        drawItem(ctx, it, top);
      }
      ctx.restore();

      /* 하단 바 */
      ctx.strokeStyle = 'rgba(200,157,78,.7)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(28, 1164); ctx.lineTo(W - 28, 1164); ctx.stroke();
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#c9d4e6'; setFont(ctx, '800', 21); ctx.textAlign = 'left';
      ctx.fillText('너또랑 NEOTTORANG · 51-허브', 36, 1196);
      ctx.textAlign = 'right'; ctx.fillStyle = '#f3d28e';
      ctx.fillText('발언 ' + S.count + '/' + S.max + '건', W - 36, 1196);
      ctx.textAlign = 'left';
      var pw = W - 72, px = 36, py = 1228, ph = 12;
      ctx.fillStyle = 'rgba(255,255,255,.16)'; rrPath(ctx, px, py, pw, ph, 6); ctx.fill();
      var ratio = S.max > 0 ? Math.max(0, Math.min(1, S.count / S.max)) : 0;
      if (ratio > 0) { ctx.fillStyle = '#c89d4e'; rrPath(ctx, px, py, Math.max(14, pw * ratio), ph, 6); ctx.fill(); }
      ctx.fillStyle = '#8fa0b8'; setFont(ctx, '700', 17); ctx.textAlign = 'center';
      ctx.fillText('0원 Canvas 자동 녹화 · 무음 · 세로 9:16', W / 2, 1264);
      ctx.textAlign = 'left';
    }
    function saveChunks() {
      if (!cRec.chunks.length) return;
      try {
        var blob = new Blob(cRec.chunks, { type: (cRec.rec && cRec.rec.mimeType) || 'video/webm' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = cRec.filename; a.style.display = 'none';
        document.body.appendChild(a); a.click();
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* noop */ } if (a.parentNode) a.parentNode.removeChild(a); }, 2000);
      } catch (e) { /* noop */ }
    }
    function start() {
      if (!supported) { if (hook.error) hook.error('이 브라우저는 Canvas 영상 녹화를 지원하지 않아요.'); return; }
      if (cRec.active) return;
      var canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      canvas.id = 'ctRecCanvas'; canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;';
      document.body.appendChild(canvas);
      var ctx = canvas.getContext('2d');
      if (!ctx) { canvas.parentNode.removeChild(canvas); if (hook.error) hook.error('캔버스를 만들지 못했어요.'); return; }
      cRec.canvas = canvas; cRec.ctx = ctx; cRec.chunks = []; cRec.lay = []; cRec.layLen = 0; cRec.offset = 0; cRec.target = 0; cRec.lastSec = -1;
      try { cRec.stream = canvas.captureStream(24); } catch (e) {
        canvas.parentNode.removeChild(canvas); cRec.canvas = null; cRec.ctx = null;
        if (hook.error) hook.error('이 브라우저는 캔버스 스트림 녹화를 지원하지 않아요.');
        return;
      }
      var mime = pickMime();
      try { cRec.rec = mime ? new MediaRecorder(cRec.stream, { mimeType: mime, videoBitsPerSecond: 2500000 }) : new MediaRecorder(cRec.stream); }
      catch (e) { try { cRec.rec = new MediaRecorder(cRec.stream); } catch (e2) {
        try { cRec.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e3) { /* noop */ }
        canvas.parentNode.removeChild(canvas); cRec.canvas = null; cRec.ctx = null; cRec.stream = null; cRec.rec = null;
        if (hook.error) hook.error('녹화를 시작하지 못했어요: ' + (e2 && e2.message ? e2.message : e2));
        return;
      } }
      cRec.rec.ondataavailable = function (e) { if (e.data && e.data.size) cRec.chunks.push(e.data); };
      cRec.rec.onstop = function () {
        cRec.active = false;
        if (cRec.loopT) { clearInterval(cRec.loopT); cRec.loopT = null; }
        var had = cRec.chunks.length > 0;
        if (had) saveChunks();
        try { if (cRec.stream) cRec.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* noop */ }
        if (cRec.canvas && cRec.canvas.parentNode) cRec.canvas.parentNode.removeChild(cRec.canvas);
        cRec.chunks = []; cRec.stream = null; cRec.rec = null; cRec.canvas = null; cRec.ctx = null;
        if (hook.stopped) hook.stopped(cRec.filename, had);
      };
      cRec.filename = 'neottorang_chattok_' + stamp(new Date()) + '.webm';
      try { draw(); } catch (e) { /* noop */ }
      cRec.rec.start(1000);
      cRec.active = true; cRec.t0 = Date.now();
      cRec.loopT = setInterval(function () {
        try { draw(); } catch (e) { /* noop */ }
        var sec = Math.floor((Date.now() - cRec.t0) / 1000);
        if (sec !== cRec.lastSec) { cRec.lastSec = sec; if (hook.tick) hook.tick(sec); }
      }, 42);
      if (hook.started) hook.started(cRec.filename);
    }
    function stop() {
      if (!cRec.active || !cRec.rec) return;
      try { if (cRec.rec.state !== 'inactive') cRec.rec.stop(); } catch (e) { /* noop */ }
    }
    return {
      get supported() { return supported; },
      isActive: function () { return cRec.active; },
      start: start, stop: stop, hook: hook, _drawNow: function () { if (cRec.active) { try { draw(); } catch (e) { /* noop */ } } }
    };
  })();

  /* ───────────────────────── 4. 상태 ───────────────────────── */
  var CREATORS = buildCreators();
  var BY_NO = {};
  CREATORS.forEach(function (c) { BY_NO[c.no] = c; });

  var S = {
    creators: CREATORS, byNo: BY_NO,
    order: shuffle(CREATORS.map(function (c) { return c.no; })),
    joined: [], joinPtr: 0, speakPtr: 0,
    count: 0, max: DEFAULT_MAX, reviewCount: 0,
    state: 'idle',                    /* idle | running | paused | ended */
    topicText: DEFAULT_TOPIC, topicKey: 'collab', freshTopic: 0,
    sinceReview: 0, nextReviewAt: 3, reviewIdx: 0,
    prevSpeaker: null, lastCreator: null, spokeOnce: {},
    joinT: null, talkT: null, drawerOpen: false, t0: 0,
    tickerHidden: false,
    log: [], limitEl: null
  };

  /* ───────────────────────── 5. UI 뼈대 ───────────────────────── */
  /* 데스크톱: 히어로 아래쪽에 살며시 떠오르는 라이브 챗 티커 띠 (hero 안에 absolute로 삽입) */
  var TICKER_HTML =
    '<div id="ctTicker" role="button" tabindex="-1" aria-label="선착순 챗톡 라이브 미리보기 — 클릭하면 전체 회의 열기">' +
      '<div class="ct-tk-head">' +
        '<span class="ct-tk-live"><i aria-hidden="true"></i>LIVE</span>' +
        '<b class="ct-tk-title">💬 선착순 챗톡</b>' +
        '<span class="ct-tk-badge" id="ctTkBadge">0/50</span>' +
        '<span class="ct-tk-state" id="ctTkState">배경 대화 진행 중 · 음소거</span>' +
        '<button type="button" class="ct-tk-hide" id="ctTkHide" title="미리보기 숨기기">숨기기 ✕</button>' +
        '<button type="button" class="ct-tk-open" id="ctTkOpen">전체 열기 ›</button>' +
      '</div>' +
      '<div class="ct-tk-feed" id="ctTkFeed"><span class="ct-tk-empty">50명 크리에이터가 선착순으로 입장해 역할 회의를 시작합니다…</span></div>' +
    '</div>';

  var UI_HTML =
    '<button id="ctToggle" type="button" aria-controls="ctDrawer" aria-expanded="false" aria-label="선착순 챗톡 열기 — 50명 크리에이터 AI 역할 회의">' +
      '<span class="ct-toggle-ico" aria-hidden="true">💬</span><span>선착순 챗톡</span>' +
      '<span class="ct-toggle-badge" id="ctToggleBadge">0/50</span></button>' +
    '<div id="ctScrim" aria-hidden="true"></div>' +
    '<aside id="ctDrawer" role="dialog" aria-modal="false" aria-label="선착순 챗톡 — 50인 AI 역할 회의" aria-hidden="true">' +
      '<div class="ct-head">' +
        '<div class="ct-head-top">' +
          '<div class="ct-title"><b>💬 선착순 챗톡</b><em>50인 크리에이터 · AI 역할 회의</em></div>' +
          '<div class="ct-head-btns">' +
            '<button type="button" class="ct-vbtn" id="ctVoice" aria-pressed="false" title="누르면 새 대화를 소리로 읽어요">🔇 소리 꺼짐</button>' +
            '<button type="button" class="ct-x" id="ctClose" aria-label="선착순 챗톡 닫기">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="ct-status">' +
          '<span class="ct-live"><i aria-hidden="true"></i>참여 중 <b id="ctCount">0</b>/50</span>' +
          '<span class="ct-pill">발언 <b id="ctMsgCount">0</b>/<span id="ctMsgMax">60</span>건</span>' +
          '<span class="ct-pill ct-state-pill" id="ctState">대기</span>' +
        '</div>' +
      '</div>' +
      '<div class="ct-toast" id="ctToast" aria-live="polite"><span>회의를 준비하고 있어요…</span></div>' +
      '<div class="ct-arrived" id="ctArrived" aria-label="선착순 입장한 크리에이터">' +
        '<span class="ct-arrived-empty" id="ctArrivedEmpty">아직 입장한 크리에이터가 없어요 — 선착순으로 곧 들어옵니다!</span></div>' +
      '<div class="ct-controls">' +
        '<button type="button" id="ctPause">▶ 회의 시작</button>' +
        '<button type="button" id="ctAll">⚡ 전원 입장</button>' +
        '<button type="button" id="ctRec">⏺ 녹화</button>' +
        '<button type="button" id="ctReset">↺ 새 회의</button>' +
        '<button type="button" id="ctCopy">📋 게시판용 복사</button>' +
        '<button type="button" id="ctSave">📥 회의록 .json</button>' +
      '</div>' +
      '<div class="ct-chat" id="ctChat" role="log" aria-live="polite" aria-label="선착순 챗톡 회의 대화"></div>' +
      '<div class="ct-topicbox">' +
        '<div class="ct-chips" role="group" aria-label="빠른 안건">' +
          '<button type="button" class="ct-chip" data-topic="오늘 쇼츠">오늘 쇼츠</button>' +
          '<button type="button" class="ct-chip" data-topic="GEO 게시판">GEO 게시판</button>' +
          '<button type="button" class="ct-chip" data-topic="쇼핑 전환">쇼핑 전환</button>' +
          '<button type="button" class="ct-chip" data-topic="KDP 홍보">KDP 홍보</button>' +
          '<button type="button" class="ct-chip" data-topic="50명 협업">50명 협업</button>' +
        '</div>' +
        '<form class="ct-form" id="ctForm" autocomplete="off">' +
          '<input id="ctInput" type="text" maxlength="60" placeholder="회의 안건을 입력하세요 (예: 오늘 쇼츠 주제)" aria-label="회의 안건 입력">' +
          '<button type="submit" id="ctSend">보내기</button>' +
        '</form>' +
        '<div class="ct-limitrow">' +
          '<span class="ct-lset" role="group" aria-label="회의 한도 선택">한도 ' +
            '<button type="button" class="ct-lchip" data-max="30">30</button>' +
            '<button type="button" class="ct-lchip on" data-max="60">60</button>' +
            '<button type="button" class="ct-lchip" data-max="100">100</button>건</span>' +
          '<span class="ct-lnow">남은 발언 <b id="ctLeft">60</b>건</span>' +
        '</div>' +
      '</div>' +
    '</aside>';

  var el = {};   /* 캐시된 DOM */
  var hasMiniMQ = null;

  function cacheEl() {
    el.toggle = $('ctToggle'); el.toggleBadge = $('ctToggleBadge');
    el.ticker = $('ctTicker'); el.tkBadge = $('ctTkBadge'); el.tkFeed = $('ctTkFeed'); el.tkState = $('ctTkState'); el.tkHide = $('ctTkHide'); el.tkOpen = $('ctTkOpen');
    el.scrim = $('ctScrim'); el.drawer = $('ctDrawer');
    el.voice = $('ctVoice'); el.close = $('ctClose');
    el.count = $('ctCount'); el.msgCount = $('ctMsgCount'); el.msgMax = $('ctMsgMax'); el.state = $('ctState');
    el.toast = $('ctToast'); el.arrived = $('ctArrived'); el.arrivedEmpty = $('ctArrivedEmpty');
    el.pause = $('ctPause'); el.all = $('ctAll'); el.rec = $('ctRec'); el.reset = $('ctReset'); el.copy = $('ctCopy'); el.save = $('ctSave');
    el.chat = $('ctChat'); el.form = $('ctForm'); el.input = $('ctInput');
    el.left = $('ctLeft');
    el.limitChips = Array.prototype.slice.call(document.querySelectorAll('.ct-lchip'));
    el.topicChips = Array.prototype.slice.call(document.querySelectorAll('.ct-chip'));
  }

  function updateCounters() {
    var j = S.joined.length;
    if (el.toggleBadge) el.toggleBadge.textContent = j + '/50';
    if (el.tkBadge) el.tkBadge.textContent = j + '/50';
    if (el.count) el.count.textContent = String(j);
    if (el.msgCount) el.msgCount.textContent = String(S.count);
    if (el.msgMax) el.msgMax.textContent = String(S.max);
    if (el.left) el.left.textContent = String(Math.max(0, S.max - S.count));
    if (el.tkState) {
      el.tkState.textContent = Voice.enabled ? '목소리 켜짐 · 대화 진행 중'
        : (S.state === 'running' ? '배경 대화 진행 중 · 음소거 / 눌러서 전체 열기' : '일시정지 · 눌러서 전체 열기');
    }
  }

  function syncTicker() {
    if (!el.ticker) return;
    var show = hasMini() && S.state === 'running' && !S.tickerHidden && !S.drawerOpen;
    el.ticker.classList.toggle('ct-show', show);
  }

  function updateUI() {
    if (!el.state) return;
    syncTicker();
    var st = S.state;
    var label = st === 'running' ? '진행 중' : st === 'paused' ? '일시정지' : st === 'ended' ? '한도 도달' : '대기';
    el.state.textContent = label;
    el.state.className = 'ct-pill ct-state-pill' + (st === 'ended' ? ' ct-state-ended' : st === 'paused' ? ' ct-state-paused' : '');
    el.pause.textContent = st === 'running' ? '⏸ 일시정지' : st === 'paused' ? '▶ 재개' : st === 'ended' ? '🏁 종료됨' : '▶ 회의 시작';
    el.pause.disabled = (st === 'ended');
    var full = S.joined.length >= TOTAL;
    el.all.disabled = (st === 'ended' || full);
    el.all.textContent = full ? '✅ 전원 입장 완료' : '⚡ 전원 입장';
    el.limitChips.forEach(function (b) { b.classList.toggle('on', Number(b.dataset.max) === S.max); });
    updateCounters();
  }

  /* ───────────────────────── 6. 말풍선 렌더링 ───────────────────────── */
  function appendChat(node) {
    el.chat.appendChild(node);
    el.chat.scrollTop = el.chat.scrollHeight;
  }
  function addSystem(text, kind) {
    var d = document.createElement('div');
    d.className = 'ct-sys' + (kind === 'topic' ? ' ct-topic' : kind === 'limit' ? ' ct-limit' : '');
    d.textContent = text;
    el.chat.appendChild(d);
    el.chat.scrollTop = el.chat.scrollHeight;
    if (kind === 'limit') S.limitEl = d;
    return d;
  }
  function showToast(text, img, pop) {
    if (!el.toast) return;
    el.toast.innerHTML = '';
    if (img) { var im = document.createElement('img'); im.src = img; im.alt = ''; el.toast.appendChild(im); }
    var sp = document.createElement('span'); sp.textContent = text; el.toast.appendChild(sp);
    if (pop) { el.toast.classList.remove('ct-pop'); void el.toast.offsetWidth; el.toast.classList.add('ct-pop'); }
  }
  function addMini(c, rank) {
    var emp = $('ctArrivedEmpty');
    if (emp) emp.remove();
    var a = document.createElement('a');
    a.className = 'ct-mini ct-new';
    a.href = 'ambassador.html?id=' + c.no;
    a.target = '_blank'; a.rel = 'noopener';
    a.dataset.no = String(c.no);
    a.title = '#' + rank + '등 입장 · ' + c.name + ' (' + c.role + ') — 개인 페이지 새 창';
    a.setAttribute('aria-label', rank + '등 입장 ' + c.name + ' ' + c.role + ' — 개인 페이지 새 창');
    a.innerHTML = '<img src="' + esc(c.img) + '" alt="' + esc(c.name) + '"><span class="ct-mini-r">' + rank + '</span>';
    el.arrived.appendChild(a);
    el.arrived.scrollLeft = el.arrived.scrollWidth;
    setTimeout(function () { a.classList.remove('ct-new'); }, 520);
  }
  function markSpeaker(no) {
    var ms = el.arrived.querySelectorAll('.ct-mini.ct-speaking');
    for (var i = 0; i < ms.length; i++) ms[i].classList.remove('ct-speaking');
    var cur = el.arrived.querySelector('.ct-mini[data-no="' + no + '"]');
    if (cur) cur.classList.add('ct-speaking');
  }

  function pushMini(e) {
    if (!el.tkFeed) return;
    var ph = el.tkFeed.querySelector('.ct-tk-empty');
    if (ph) ph.remove();
    var d = document.createElement('div');
    if (e.type === 'review') {
      var m = MASCOT_BY_KEY[e.mascot];
      d.className = 'ct-tk-item ct-tk-review';
      d.innerHTML = '<img class="ct-tk-mas" src="' + m.img + '" alt=""><div class="ct-tk-txt"><b>🔔 ' + esc(m.name) + '<em>검수</em></b><span>' + esc(e.text) + '</span></div>';
    } else {
      d.className = 'ct-tk-item';
      d.innerHTML = '<img class="ct-tk-ava" src="' + esc(e.img) + '" alt=""><div class="ct-tk-txt"><b>' + esc(e.name) + '<em>' + esc(e.role) + '</em></b><span>' + esc(e.text) + '</span></div>';
    }
    el.tkFeed.appendChild(d);
    var items = Array.prototype.slice.call(el.tkFeed.children).filter(function (x) { return !x.classList.contains('is-out'); });
    while (items.length > 3) {
      (function (x) {
        x.classList.add('is-out');
        setTimeout(function () { if (x.parentNode) x.parentNode.removeChild(x); }, 360);
      })(items.shift());
    }
    el.tkFeed.scrollLeft = el.tkFeed.scrollWidth;
  }

  function renderCreator(e, rank) {
    var d = document.createElement('div');
    d.className = 'ct-msg';
    d.dataset.no = String(e.no);
    d.innerHTML =
      '<a class="ct-ava" href="ambassador.html?id=' + e.no + '" target="_blank" rel="noopener" title="' + esc(e.name) + ' 개인 페이지 새 창">' +
        '<img src="' + esc(e.img) + '" alt="' + esc(e.name) + '"></a>' +
      '<div class="ct-body">' +
        '<div class="ct-meta"><b class="ct-name">' + esc(e.name) + '</b><span class="ct-role">' + esc(e.role) + '</span>' +
          (rank ? '<span class="ct-rank">#' + rank + '등 입장</span>' : '') + '</div>' +
        '<div class="ct-bubble">' + esc(e.text) + '</div>' +
      '</div>';
    appendChat(d);
  }

  function renderReview(m, body, lc) {
    var d = document.createElement('div');
    d.className = 'ct-review ct-rev-' + m.key;
    d.innerHTML =
      '<img class="ct-mascot" src="' + m.img + '" alt="' + esc(m.name) + ' 검수관" width="42" height="52">' +
      '<div class="ct-body">' +
        '<div class="ct-meta"><b class="ct-name">' + esc(m.name) + '</b><span class="ct-role">' + esc(m.role) + '</span>' +
          (lc ? '<span class="ct-rank">→ ' + esc(lc.name) + '님 발언 검수</span>' : '') + '</div>' +
        '<div class="ct-bubble"><span class="ct-qatag">[' + esc(m.name) + ' 검수]</span> ' + esc(body) + '</div>' +
      '</div>';
    appendChat(d);
  }

  /* ───────────────────────── 7. 대화 생성 엔진 ───────────────────────── */
  function elapsedLabel() {
    var s = S.t0 ? Math.max(0, Math.floor((Date.now() - S.t0) / 1000)) : 0;
    return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
  }

  function composeCreator(c) {
    var L = ROLE_LINES[c.role] || ROLE_LINES['브랜드 스토리'];
    var raw = L[S.topicKey] || L.general || "{t}에 제 역할을 붙이겠습니다";
    var variants = String(raw).split('|');
    var line = variants[Math.abs(c.no * 3 + S.count + S.speakPtr) % variants.length].replace(/\{t\}/g, S.topicText);
    var acts = ROLE_ACTS[c.role] || [];
    var act = acts.length ? acts[Math.abs(c.no + S.count * 3 + S.speakPtr) % acts.length] : '';
    var open = '';
    if (S.freshTopic > 0) {
      open = FRESH_OPENERS[Math.abs(c.no + S.count) % FRESH_OPENERS.length];
      S.freshTopic--;
    } else if (S.prevSpeaker) {
      if (S.prevSpeaker.type === 'mascot') {
        open = REPLY_MASCOT[Math.abs(c.no + S.count) % REPLY_MASCOT.length].replace(/\{n\}/g, S.prevSpeaker.name);
      } else if (S.prevSpeaker.no !== c.no) {
        open = REPLY_CREATOR[Math.abs(c.no + S.count) % REPLY_CREATOR.length].replace(/\{n\}/g, S.prevSpeaker.name);
      }
    }
    var parts = [];
    if (open) parts.push(sentence(open));
    parts.push(sentence(line));
    if (act) parts.push(sentence(act));
    return { text: parts.join(' '), action: act };
  }

  function updateAfterPost() {
    updateUI();
    if (S.count >= S.max) { endByLimit(); return true; }
    return false;
  }

  function postCreatorMsg() {
    if (S.state !== 'running') return false;
    if (S.count >= S.max) { endByLimit(); return true; }
    if (!S.joined.length) return false;
    var c = S.byNo[S.joined[S.speakPtr % S.joined.length]];
    S.speakPtr++;
    if (!c) return false;
    var msg = composeCreator(c);
    var entry = {
      i: S.log.length + 1, at: elapsedLabel(), type: 'creator',
      no: c.no, name: c.name, role: c.role, gender: c.gender, img: c.img,
      text: msg.text, action: msg.action
    };
    S.log.push(entry);
    renderCreator(entry, S.joined.indexOf(c.no) + 1);
    pushMini(entry);
    S.lastCreator = c;
    S.prevSpeaker = { type: 'creator', no: c.no, name: c.name, role: c.role };
    S.count++;
    S.sinceReview++;
    markSpeaker(c.no);
    if (Voice.enabled) {
      var vp = voiceProfileCreator(c);
      var first = !S.spokeOnce[c.no];
      S.spokeOnce[c.no] = 1;
      Voice.enqueue((first ? c.name + '입니다. ' : '') + msg.text, vp.pitch, vp.rate);
    }
    return updateAfterPost();
  }

  function postReview() {
    if (S.state !== 'running') return false;
    if (S.count >= S.max) { endByLimit(); return true; }
    if (!S.lastCreator) return false;
    var m = MASCOTS[S.reviewIdx % MASCOTS.length];
    var tpl = m.lines[Math.abs(Math.floor(S.reviewIdx / 3) + S.count) % m.lines.length];
    var body = tpl.replace(/\{n\}/g, S.lastCreator.name).replace(/\{r\}/g, S.lastCreator.role).replace(/\{t\}/g, S.topicText);
    var entry = { i: S.log.length + 1, at: elapsedLabel(), type: 'review', mascot: m.key, name: m.name, role: m.role, text: body };
    S.log.push(entry);
    renderReview(m, body, S.lastCreator);
    pushMini(entry);
    S.reviewIdx++;
    S.reviewCount++;
    S.sinceReview = 0;
    S.nextReviewAt = 3 + (S.count % 2);        /* 3~4발언마다 검수관 등장 */
    S.prevSpeaker = { type: 'mascot', name: m.name, role: m.role };
    S.count++;
    if (Voice.enabled) Voice.enqueue(m.name + ' 검수. ' + body, m.pitch, m.rate);
    return updateAfterPost();
  }

  /* ───────────────────────── 8. 타이머 · 상태 전환 ───────────────────────── */
  function scheduleTalk(ms) {
    clearTimeout(S.talkT);
    S.talkT = setTimeout(talkTick, ms);
  }
  function scheduleJoin(ms) {
    clearTimeout(S.joinT);
    S.joinT = setTimeout(joinTick, ms);
  }
  function talkTick() {
    S.talkT = null;
    if (S.state !== 'running') return;
    if (S.count >= S.max) { endByLimit(); return; }
    if (!S.joined.length) { scheduleTalk(600); return; }
    var done;
    if (S.sinceReview >= S.nextReviewAt && S.lastCreator) done = postReview();
    else done = postCreatorMsg();
    if (!done && S.state === 'running') scheduleTalk(1700 + Math.floor(Math.random() * 500));
  }
  function joinNext(silent) {
    if (S.joinPtr >= S.order.length) return null;
    var no = S.order[S.joinPtr++];
    var c = S.byNo[no];
    if (!c) return null;
    S.joined.push(no);
    addMini(c, S.joined.length);
    if (!silent) showToast('🎉 ' + S.joined.length + '등 입장! ' + c.name + ' (' + c.role + ')', c.img, true);
    updateUI();
    return c;
  }
  function joinTick() {
    S.joinT = null;
    if (S.state !== 'running') return;
    if (S.joined.length >= TOTAL) return;
    joinNext(false);
    if (S.joined.length < TOTAL) scheduleJoin(600 + Math.floor(Math.random() * 250));
    else showToast('🎉 50명 전원 입장 완료! 이제 역할 회의가 계속됩니다.', null, true);
  }

  function startMeeting() {
    if (S.state === 'running' || S.state === 'ended') return;
    var resuming = S.state === 'paused';
    S.state = 'running';
    if (!S.t0) S.t0 = Date.now();
    if (!S.joined.length) joinNext(false);
    if (S.joined.length < TOTAL) scheduleJoin(resuming ? 450 : 650);
    scheduleTalk(resuming ? 700 : 900);
    updateUI();
  }
  function pauseMeeting() {
    if (S.state !== 'running') return;
    S.state = 'paused';
    clearTimeout(S.joinT); clearTimeout(S.talkT); S.joinT = S.talkT = null;
    Voice.cancel();
    updateUI();
  }
  function admitAll() {
    if (S.state === 'ended') return;
    if (S.state === 'idle' || S.state === 'paused') {
      S.state = 'running';
      if (!S.t0) S.t0 = Date.now();
    }
    clearTimeout(S.joinT); S.joinT = null;
    var added = 0;
    while (S.joined.length < TOTAL) { if (!joinNext(true)) break; added++; }
    showToast('⚡ 50명 전원 입장 완료! (' + added + '명 한 번에)', null, true);
    updateUI();
    if (!S.talkT) scheduleTalk(650);
  }
  function endByLimit() {
    clearTimeout(S.joinT); clearTimeout(S.talkT); S.joinT = S.talkT = null;
    Voice.cancel();
    S.state = 'ended';
    addSystem("🏁 이번 회의 한도(" + S.max + "건) 도달 — 자동 종료됐어요! '↺ 새 회의'로 다시 시작할 수 있어요.", 'limit');
    showToast('🏁 회의 한도 ' + S.max + '건 도달 — 자동 종료됐어요!', null, true);
    if (Rec.isActive()) Rec.stop();
    updateUI();
  }
  function resetMeeting() {
    clearTimeout(S.joinT); clearTimeout(S.talkT); S.joinT = S.talkT = null;
    Voice.cancel();
    if (Rec.isActive()) Rec.stop();
    S.order = shuffle(S.creators.map(function (c) { return c.no; }));
    S.joined = []; S.joinPtr = 0; S.speakPtr = 0;
    S.count = 0; S.reviewCount = 0; S.sinceReview = 0; S.nextReviewAt = 3; S.reviewIdx = 0;
    S.prevSpeaker = null; S.lastCreator = null; S.spokeOnce = {};
    S.topicText = DEFAULT_TOPIC; S.topicKey = 'collab'; S.freshTopic = 0;
    S.t0 = 0; S.log = []; S.limitEl = null;
    S.state = 'idle';
    el.chat.innerHTML = '';
    el.arrived.innerHTML = '<span class="ct-arrived-empty" id="ctArrivedEmpty">아직 입장한 크리에이터가 없어요 — 선착순으로 곧 들어옵니다!</span>';
    if (el.tkFeed) el.tkFeed.innerHTML = '<span class="ct-tk-empty">50명 크리에이터가 선착순으로 입장해 역할 회의를 시작합니다…</span>';
    addSystem('📣 새 회의 시작! 선착순으로 50명이 입장해 역할 회의를 진행합니다.', 'plain');
    updateUI();
    startMeeting();
  }
  function setTopic(raw) {
    var t = sanitizeTopic(raw);
    if (!t) return;
    S.topicText = t; S.topicKey = detectTopic(t); S.freshTopic = 3;
    if (el.input) el.input.value = '';
    S.log.push({ i: S.log.length + 1, at: elapsedLabel(), type: 'topic', text: t });
    addSystem('📌 새 안건: ' + t, 'topic');
    showToast('📌 새 안건 상정: ' + t, null, true);
    if (S.state === 'ended') { updateUI(); return; }
    if (S.state === 'idle') { startMeeting(); return; }
    if (S.state === 'paused') {
      S.state = 'running';
      if (S.joined.length < TOTAL) scheduleJoin(450);
      scheduleTalk(380);
    } else if (S.state === 'running') {
      scheduleTalk(420);
    }
    updateUI();
  }
  function setMax(n) {
    n = Number(n);
    if (!n || n === S.max) return;
    S.max = n;
    if (S.state === 'ended' && S.count < n) {
      if (S.limitEl && S.limitEl.parentNode) S.limitEl.parentNode.removeChild(S.limitEl);
      S.limitEl = null;
      S.state = 'running';
      addSystem('🔁 한도를 ' + n + '건으로 늘려 회의를 이어갑니다.', 'plain');
      scheduleTalk(500);
    } else if (S.state === 'running' && S.count >= n) {
      endByLimit();
      return;
    } else if (S.state === 'running' && S.count < n) {
      /* 다음 발언부터 적용 */
    }
    updateUI();
  }

  /* ───────────────────────── 9. 목소리 토글 · 드로어 ───────────────────────── */
  function setVoice(on) {
    if (!Voice.supported) on = false;
    Voice.setEnabled(on);
    if (!el.voice) return;
    el.voice.setAttribute('aria-pressed', String(!!on));
    el.voice.textContent = on ? '🔊 목소리 켜짐' : '🔇 소리 꺼짐';
    el.voice.title = on ? '누르면 목소리를 끕니다' : (Voice.hasKoreanVoice() ? '누르면 새 대화를 소리로 읽어요' : '한국어 음성팩이 없으면 기본 음성으로 읽어요');
    updateCounters();
  }
  function hasMini() {
    if (!hasMiniMQ) hasMiniMQ = window.matchMedia ? window.matchMedia('(min-width:1024px)') : { matches: false };
    return !!hasMiniMQ.matches;
  }
  function openDrawer() {
    if (S.drawerOpen) return;
    S.drawerOpen = true;
    S.tickerHidden = false;
    el.drawer.classList.add('ct-open');
    el.drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('ct-drawer-open');
    el.toggle.setAttribute('aria-expanded', 'true');
    if (S.state === 'idle') startMeeting();
    updateUI();
    el.chat.scrollTop = el.chat.scrollHeight;
  }
  function closeDrawer() {
    if (!S.drawerOpen) return;
    S.drawerOpen = false;
    el.drawer.classList.remove('ct-open');
    el.drawer.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('ct-drawer-open');
    el.toggle.setAttribute('aria-expanded', 'false');
    if (Voice.enabled) setVoice(false);      /* 닫으면 소리 즉시 꺼짐 */
    Voice.cancel();
    if (S.state === 'running' && !hasMini()) pauseMeeting();   /* 모바일은 닫으면 일시정지 */
    updateUI();
  }

  /* ───────────────────────── 10. 회의록 · 내보내기 ───────────────────────── */
  function downloadText(name, text, mime) {
    try {
      var blob = new Blob([text], { type: (mime || 'text/plain') + ';charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* noop */ } if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
    } catch (e) { /* noop */ }
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function buildActionItems() {
    var seen = {}, out = [];
    S.log.forEach(function (e) {
      if (e.type === 'creator' && e.action && !seen[e.role]) { seen[e.role] = 1; out.push({ role: e.role, by: e.name, action: e.action }); }
    });
    return out;
  }
  function buildMinutes() {
    var now = new Date();
    var L = [];
    L.push('[너또랑 선착순 챗톡 회의록] ' + S.topicText);
    L.push('일시: ' + nowClock(now) + ' · 참여 ' + S.joined.length + '/50명 · 발언 ' + S.count + '건 · 검수 ' + S.reviewCount + '건');
    L.push('안건: ' + S.topicText);
    L.push('');
    L.push('■ 역할 회의 (선착순 입장 순서)');
    var any = false;
    S.log.forEach(function (e) {
      if (e.type === 'creator') { any = true; L.push('[' + e.at + '] #' + pad2(e.no) + ' ' + e.name + ' (' + e.role + ') — ' + e.text); }
      else if (e.type === 'review') { any = true; L.push('[' + e.at + '] [검수 · ' + e.name + '] — ' + e.text); }
      else if (e.type === 'topic') { L.push('[' + e.at + '] 📌 새 안건: ' + e.text); }
    });
    if (!any) L.push('(아직 발언이 없습니다 — 회의를 조금 더 진행한 뒤 다시 내보내 주세요.)');
    L.push('');
    L.push('■ 검수관 3인방 총평');
    MASCOTS.forEach(function (m) {
      var cnt = 0;
      S.log.forEach(function (e) { if (e.type === 'review' && e.mascot === m.key) cnt++; });
      L.push('- ' + m.name + ' (' + m.role + '): 검수 ' + cnt + '건 · ' + m.summary);
    });
    L.push('');
    L.push('■ 역할별 실행 액션 아이템');
    var acts = buildActionItems();
    if (acts.length) acts.forEach(function (a, i) { L.push((i + 1) + '. ' + a.role + ' (' + a.by + '): ' + a.action); });
    else L.push('1. 회의를 시작하면 역할별 액션 아이템이 자동으로 정리됩니다.');
    L.push('');
    L.push('■ 함께 보기');
    L.push('- 51-허브: https://kimyoungho1976.github.io/mongddang-games/neottorang/');
    L.push('- 홍보 게시판: https://kimyoungho1976.github.io/mongddang-games/neottorang/board.html?type=promo');
    L.push('- Q&A 게시판: https://kimyoungho1976.github.io/mongddang-games/neottorang/board.html?type=qna');
    return L.join('\n');
  }
  function buildJsonObj() {
    return {
      title: '너또랑 선착순 챗톡 회의록',
      site: 'https://kimyoungho1976.github.io/mongddang-games/neottorang/',
      topic: S.topicText,
      topicKey: S.topicKey,
      createdAt: new Date().toISOString(),
      participants: S.joined.map(function (no, i) {
        var c = S.byNo[no];
        return { rank: i + 1, no: c.no, name: c.name, role: c.role, gender: c.gender, page: 'ambassador.html?id=' + c.no };
      }),
      totalMessages: S.count, limit: S.max, mascotReviews: S.reviewCount,
      actionItems: buildActionItems(),
      messages: S.log,
      minutesText: buildMinutes()
    };
  }
  function copyMinutes() {
    if (!S.log.some(function (e) { return e.type === 'creator' || e.type === 'review'; })) {
      showToast('아직 회의 발언이 없어요. 조금 진행한 뒤 다시 눌러 주세요.', null, true);
      return;
    }
    var text = buildMinutes();
    var fname = 'neottorang_chattok_minutes_' + stamp(new Date()) + '.txt';
    downloadText(fname, text, 'text/plain');
    var done = function () {
      showToast('📋 게시판용 회의록 복사 완료 + ' + fname + ' 저장!', null, true);
      addSystem('📋 회의록을 클립보드에 복사했고 ' + fname + ' 파일로도 저장했어요.', 'plain');
    };
    var fail = function () { showToast('회의록 .txt는 저장했어요. 클립보드 복사는 브라우저가 막았어요.', null, true); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { if (legacyCopy(text)) done(); else fail(); });
    } else if (legacyCopy(text)) done(); else fail();
  }
  function saveJson() {
    var fname = 'neottorang_chattok_minutes_' + stamp(new Date()) + '.json';
    downloadText(fname, JSON.stringify(buildJsonObj(), null, 2), 'application/json');
    showToast('📥 회의록 ' + fname + ' 저장!', null, true);
  }

  /* ───────────────────────── 11. 이벤트 연결 ───────────────────────── */
  function bind() {
    el.toggle.addEventListener('click', openDrawer);
    if (el.ticker) {
      el.ticker.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('#ctTkHide')) return;
        openDrawer();
      });
      el.ticker.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDrawer(); }
      });
      if (el.tkHide) el.tkHide.addEventListener('click', function (e) {
        e.stopPropagation();
        S.tickerHidden = true;
        syncTicker();
      });
    }
    el.scrim.addEventListener('click', closeDrawer);
    el.close.addEventListener('click', closeDrawer);
    el.voice.addEventListener('click', function () {
      if (!Voice.supported) return;
      setVoice(!Voice.enabled);
    });
    el.pause.addEventListener('click', function () {
      if (S.state === 'running') pauseMeeting();
      else if (S.state === 'paused' || S.state === 'idle') startMeeting();
    });
    el.all.addEventListener('click', admitAll);
    el.reset.addEventListener('click', resetMeeting);
    el.rec.addEventListener('click', function () {
      if (Rec.isActive()) Rec.stop(); else Rec.start();
    });
    el.copy.addEventListener('click', copyMinutes);
    el.save.addEventListener('click', saveJson);
    el.form.addEventListener('submit', function (e) {
      e.preventDefault();
      setTopic(el.input.value);
    });
    el.topicChips.forEach(function (b) {
      b.addEventListener('click', function () { setTopic(b.dataset.topic || ''); });
    });
    el.limitChips.forEach(function (b) {
      b.addEventListener('click', function () { setMax(b.dataset.max); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && S.drawerOpen) closeDrawer();
    });
    if (window.matchMedia) {
      hasMiniMQ = window.matchMedia('(min-width:1024px)');
      var onMQ = function () {
        if (hasMiniMQ.matches && S.state === 'idle') startMeeting();
        updateUI();
      };
      if (hasMiniMQ.addEventListener) hasMiniMQ.addEventListener('change', onMQ);
      else if (hasMiniMQ.addListener) hasMiniMQ.addListener(onMQ);
    }
  }

  function initRec() {
    if (!Rec.supported) {
      el.rec.disabled = true;
      el.rec.textContent = '⏺ 녹화 불가';
      el.rec.title = '이 브라우저는 Canvas 영상 녹화(MediaRecorder + captureStream)를 지원하지 않아요.';
      return;
    }
    el.rec.title = '팝업 0번 · 무음 영상 저장 (목소리 합성본은 별도) — 720×1280 세로 쇼츠 .webm, 정지·한도 도달 시 자동 저장';
    Rec.hook.started = function () {
      el.rec.classList.add('ct-rec-on');
      el.rec.textContent = '⏹ 녹화 저장 0:00';
      showToast('⏺ 팝업 0번 자동 녹화 시작! 720×1280 세로(9:16) 무음 .webm으로 저장됩니다.', null, true);
    };
    Rec.hook.tick = function (sec) {
      el.rec.textContent = '⏹ 녹화 저장 ' + Math.floor(sec / 60) + ':' + pad2(sec % 60);
    };
    Rec.hook.stopped = function (fn, had) {
      el.rec.classList.remove('ct-rec-on');
      el.rec.textContent = '⏺ 녹화';
      if (had) showToast('⏹ 녹화 저장 완료: ' + fn, null, true);
      updateUI();
    };
    Rec.hook.error = function (msg) {
      el.rec.classList.remove('ct-rec-on');
      el.rec.textContent = '⏺ 녹화';
      showToast('⏺ ' + msg, null, true);
      addSystem('⏺ ' + msg, 'plain');
    };
  }

  function initVoiceBtn() {
    if (!Voice.supported) {
      el.voice.disabled = true;
      el.voice.textContent = '🔇 소리 꺼짐';
      el.voice.title = '이 브라우저는 음성 읽기(TTS)를 지원하지 않아요.';
      el.voice.setAttribute('aria-pressed', 'false');
    } else {
      el.voice.title = Voice.hasKoreanVoice() ? '누르면 새 대화를 소리로 읽어요 (기본 꺼짐)' : '한국어 음성팩이 없으면 기본 음성으로 읽어요 (기본 꺼짐)';
    }
  }

  function boot() {
    document.body.insertAdjacentHTML('beforeend', UI_HTML);
    /* 티커 띠는 .hero 안 맨 끝에 absolute로 붙임(hero overflow:hidden → 페이지 스크롤 영향 0) */
    var heroEl = document.querySelector('.hero');
    if (heroEl) heroEl.insertAdjacentHTML('beforeend', TICKER_HTML);
    cacheEl();
    bind();
    initRec();
    initVoiceBtn();
    addSystem('📣 50명 크리에이터가 선착순으로 입장해 역할 회의를 시작합니다. 아래에 안건을 입력해 보세요!', 'plain');
    updateUI();
    /* 데스크톱: 히어로 아래 라이브 티커를 위해 자동 시작(음소거 · 기본 OFF) / 모바일: 알약 버튼을 열 때 시작 */
    if (hasMini()) startMeeting();
    window.CHATTOK = {
      open: openDrawer, close: closeDrawer, start: startMeeting, pause: pauseMeeting,
      admitAll: admitAll, reset: resetMeeting, setTopic: setTopic, setMax: setMax, setVoice: setVoice,
      copyMinutes: copyMinutes, saveJson: saveJson, buildMinutes: buildMinutes, buildJson: buildJsonObj,
      rec: Rec, voice: Voice, state: S, version: '1.0'
    };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
