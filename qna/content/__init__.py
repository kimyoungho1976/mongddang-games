# -*- coding: utf-8 -*-
"""궁금증을 해결합니다 — 질문·답변 모음."""

from . import life, money, shop, travel, car
from . import it as it_mod

UPDATED = "2026-12-10"

CATS = [
    dict(key="life",   name="생활·건강",     emoji="🏠", color="#5FE3B0"),
    dict(key="money",  name="재테크·세금",   emoji="💰", color="#FFC45E"),
    dict(key="it",     name="IT·컴퓨터",     emoji="💻", color="#7FB3FF"),
    dict(key="shop",   name="쇼핑·가전",     emoji="🛒", color="#FF9A76"),
    dict(key="travel", name="여행·나들이",   emoji="🧳", color="#66D9E8"),
    dict(key="car",    name="자동차·운전",   emoji="🚗", color="#C0A6FF"),
]

ITEMS = life.ITEMS + money.ITEMS + it_mod.ITEMS + shop.ITEMS + travel.ITEMS + car.ITEMS
