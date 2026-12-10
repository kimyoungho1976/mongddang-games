#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
궁금증을 해결합니다 — 게시판 생성기

입력 : qna/content/*.py   (질문·답변 원본)
출력 : qna/index.html     (게시판)
       qna/data.json      (검색·추가용 데이터)
       qna/drafts/index.html (복사용 목록)
       qna/tool/index.html   (지식iN 수집·글 생성기)

실행 (저장소 맨 위에서):
    python3 qna/build.py
"""
import html
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from content import CATS, ITEMS, UPDATED          # noqa: E402

SITE = "https://kimyoungho1976.github.io/mongddang-games/qna/"
V = "20261210a"


def esc(s):
    return html.escape(str(s if s is not None else ""), quote=True)


def rich(s):
    """<b>, <br>, <strong>만 허용."""
    return re.sub(r"&lt;(/?)(b|strong|br)&gt;", r"<\1\2>", esc(s))


def plain(s):
    return html.unescape(re.sub(r"<[^>]+>", "", str(s if s is not None else ""))).strip()


def norm(s):
    return re.sub(r"\s+", " ", str(s if s is not None else "")).strip().lower()


def key_for(it):
    return norm(" ".join([it["q"], " ".join(it.get("tags", [])), it["one"]]))


def cat_map():
    return {c["key"]: c for c in CATS}


def counts():
    c = {x["key"]: 0 for x in CATS}
    for it in ITEMS:
        c[it["cat"]] += 1
    return c


def card(it, cm):
    cat = cm[it["cat"]]
    num = it["id"][1:]
    secs = []
    for h, ps in it.get("secs", []):
        body = "".join("<p>%s</p>" % rich(p) for p in ps)
        secs.append('<div class="sec"><h3>%s</h3>%s</div>' % (esc(h), body))
    check = ""
    if it.get("check"):
        lis = "".join("<li>%s</li>" % rich(x) for x in it["check"])
        check = '<div class="check"><b>체크리스트</b><ul>%s</ul></div>' % lis
    note = '<p class="note">%s</p>' % rich(it["note"]) if it.get("note") else ""
    rel = ""
    if it.get("rel"):
        rel = '<div class="rel">%s</div>' % "".join(
            '<a href="%s">%s <span>%s</span></a>' % (esc(u), esc(t), esc(d))
            for t, u, d in it["rel"]
        )
    return (
        '<article class="qa" id="%s" data-cat="%s" data-key="%s">\n'
        '  <h2 class="qh"><button class="qt" type="button" aria-expanded="false" aria-controls="a-%s">'
        '<span class="qmeta"><span class="badge" style="--c:%s">%s</span><span class="num">%s</span></span>'
        '<span class="qtext">%s</span><span class="chev" aria-hidden="true"></span></button></h2>\n'
        '  <div class="ans" id="a-%s" hidden>\n'
        '    <p class="one"><span>한 줄 답</span>%s</p>\n'
        "    %s\n    %s\n    %s\n    %s\n"
        '    <div class="share"><button type="button" data-link="%s">이 답변 링크 복사</button></div>\n'
        "  </div>\n</article>"
    ) % (
        it["id"], it["cat"], esc(key_for(it)), it["id"], cat["color"], esc(cat["name"]), esc(num),
        esc(it["q"]), it["id"], rich(it["one"]), "".join(secs), check, note, rel, it["id"],
    )


def faq_json():
    qs = []
    for it in ITEMS:
        ans = [plain(it["one"])]
        for h, ps in it.get("secs", []):
            ans.append(plain(h) + ". " + " ".join(plain(p) for p in ps))
        if it.get("check"):
            ans.append("체크리스트: " + ", ".join(plain(x) for x in it["check"]))
        if it.get("note"):
            ans.append(plain(it["note"]))
        qs.append({
            "@type": "Question",
            "name": plain(it["q"]),
            "acceptedAnswer": {"@type": "Answer", "text": " ".join(ans)},
        })
    data = {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "url": SITE,
        "name": "궁금증을 해결합니다",
        "inLanguage": "ko",
        "mainEntity": qs,
    }
    return json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def build_index(cm, cnt):
    chips = ['<button class="chip" type="button" data-cat="all" aria-pressed="true" aria-label="전체 %d개">전체 <em>%d</em></button>' % (len(ITEMS), len(ITEMS))]
    for c in CATS:
        chips.append(
            '<button class="chip" type="button" data-cat="%s" aria-pressed="false" aria-label="%s %d개">'
            '<span aria-hidden="true">%s</span> %s <em>%d</em></button>'
            % (c["key"], esc(c["name"]), cnt[c["key"]], c["emoji"], esc(c["name"]), cnt[c["key"]])
        )
    tpl = open(os.path.join(HERE, "template.html"), encoding="utf-8").read()
    out = (tpl.replace("{{FAQ_JSON}}", faq_json())
              .replace("{{CHIPS}}", "".join(chips))
              .replace("{{CARDS}}", "\n".join(card(it, cm) for it in ITEMS))
              .replace("{{COUNT}}", str(len(ITEMS)))
              .replace("{{CAT_COUNT}}", str(len(CATS)))
              .replace("{{UPDATED}}", UPDATED)
              .replace("20261210a", V))
    open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(out)


def public_items():
    keep = ("id", "cat", "q", "one", "tags", "secs", "check", "note", "rel")
    return [{k: it[k] for k in keep if k in it} for it in ITEMS]


def build_data(cm, cnt):
    data = {
        "updated": UPDATED,
        "site": SITE,
        "total": len(ITEMS),
        "cats": [{"key": c["key"], "name": c["name"], "emoji": c["emoji"],
                  "color": c["color"], "count": cnt[c["key"]]} for c in CATS],
        "items": public_items(),
    }
    open(os.path.join(HERE, "data.json"), "w", encoding="utf-8").write(
        json.dumps(data, ensure_ascii=False, indent=1))
    return data


def build_page(tpl_name, out_path, data, extra=None):
    tpl = open(os.path.join(HERE, tpl_name), encoding="utf-8").read()
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    out = (tpl.replace("/*__DATA__*/null", blob)
              .replace("{{COUNT}}", str(len(ITEMS)))
              .replace("{{UPDATED}}", UPDATED)
              .replace("20261210a", V))
    if extra:
        for k, v in extra.items():
            out = out.replace(k, v)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    open(out_path, "w", encoding="utf-8").write(out)


def validate():
    ids = [it["id"] for it in ITEMS]
    assert len(ids) == len(set(ids)), "id 중복: %s" % ids
    keys = {c["key"] for c in CATS}
    for it in ITEMS:
        assert it["cat"] in keys, "%s: 알 수 없는 분야 %s" % (it["id"], it["cat"])
        assert it.get("secs"), "%s: secs 없음" % it["id"]
        assert it.get("one"), "%s: one 없음" % it["id"]
    for f in ("template.html", "style.css", "app.js", "gen.js",
              "drafts_template.html", "tool_template.html"):
        p = os.path.join(HERE, f)
        assert os.path.exists(p), "필요한 파일이 없습니다: %s" % p


def main():
    validate()
    cm, cnt = cat_map(), counts()
    build_index(cm, cnt)
    data = build_data(cm, cnt)
    build_page("drafts_template.html", os.path.join(HERE, "drafts", "index.html"), data)
    build_page("tool_template.html", os.path.join(HERE, "tool", "index.html"), data)
    print("OK  질문 %d개 / 분야 %d개" % (len(ITEMS), len(CATS)))
    for c in CATS:
        print("    %-8s %d" % (c["name"], cnt[c["key"]]))


if __name__ == "__main__":
    main()
