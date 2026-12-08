#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
영어 카테고리 10개 페이지를 만듭니다 (GitHub Pages용).

  mall/en/index.html      ← 영어 허브(템플릿). 이 파일을 고치면 10개 페이지에 모두 반영됩니다.
  mall/en/<slug>/index.html ← 이 스크립트가 만드는 카테고리 페이지 10개
  mall/data-en.json       ← 카테고리 이름·설명·주소의 원본

사용법 (저장소 맨 위에서):
    python3 mall/en/build_shelves.py

index.html(허브)을 고친 뒤에는 이 스크립트를 한 번 돌려 주세요.
스크립트는 <title>, 설명(description), 상단 브랜드 이름, canonical 주소만
카테고리에 맞게 바꿔 넣고, 나머지는 허브 파일과 똑같이 복사합니다.
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
MALL = os.path.dirname(HERE)
DATA = os.path.join(MALL, "data-en.json")
TEMPLATE = os.path.join(HERE, "index.html")
BASE = "https://kimyoungho1976.github.io/mongddang-games/mall/en/"


def esc(s):
    return (str(s).replace("&", "&amp;").replace("<", "&lt;")
            .replace(">", "&gt;").replace('"', "&quot;"))


def main():
    data = json.load(open(DATA, encoding="utf-8"))
    tpl = open(TEMPLATE, encoding="utf-8").read()
    made = []

    for site in data["sites"]:
        slug = site["slug"]
        name = site["name"]
        url = site.get("url") or (BASE + slug + "/")

        html = tpl
        html = re.sub(r"<title>.*?</title>",
                      "<title>%s — Mongddang</title>" % esc(name), html, count=1, flags=re.S)
        html = re.sub(r'(<meta name="description" content=")[^"]*(")',
                      lambda m: m.group(1) + esc(site.get("blurb", "")) + m.group(2),
                      html, count=1)
        html = html.replace(
            '<b id="siteName">Mongddang</b>',
            '<b id="siteName">%s</b>' % esc(name), 1)
        html = html.replace(
            '<span id="siteSub">Everyday picks worth buying</span>',
            '<span id="siteSub">Mongddang · English picks</span>', 1)
        html = html.replace(
            '<link rel="icon"',
            '<link rel="canonical" href="%s" />\n<link rel="icon"' % esc(url), 1)

        out_dir = os.path.join(HERE, slug)
        os.makedirs(out_dir, exist_ok=True)
        with open(os.path.join(out_dir, "index.html"), "w", encoding="utf-8") as f:
            f.write(html)
        made.append((slug, name, url))

    for slug, name, url in made:
        print("OK  %-18s %-32s %s" % (slug, name, url))
    print("총 %d개 카테고리 페이지를 만들었습니다." % len(made))


if __name__ == "__main__":
    main()
