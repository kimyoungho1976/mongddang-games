"""series.py - the 1,000-episode story engine for the two channels (0 won, no data).

Channel A (영호 채널)  "로블록스 3배속 탈출"  ROBLOX ESCAPE 3X   - JARA + COB break out
Channel B (모수연 채널) "로블록스 3배속 배달"  ROBLOX DELIVERY 3X - MISO + BONG deliver

Each channel is 20 seasons x 50 episodes = 1,000 episodes. Every episode is built
here, deterministically, from:
  * a season (world / villain / goal / running gag / costume / shopping set)
  * an episode slot (its own gadget, snack, fuel, vehicle, hazard, oddity, reward)
  * 25 dialogue beats that must speak inside a 2.00 s cut (EN <= 6 words / 28 chars,
    KR <= 15 chars), checked by tools/validate_series.py for all 2,000 episodes.

Channel A and channel B share no script, no title, no season order and no palette
order, so the same episode number never produces the same video on both channels.
"""
import json
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "data")

# ============================================================== deterministic rng
def _seed(*parts):
    h = 2166136261
    for ch in "|".join(str(p) for p in parts).encode("utf-8"):
        h = ((h ^ ch) * 16777619) & 0xFFFFFFFF
    return h


def R(*parts):
    return random.Random(_seed(*parts))


def pick(bank, *parts):
    return bank[R(*parts).randrange(len(bank))]


# ===================================================================== channels
CHANNELS = {
    "a": dict(key="a", hero=("jara", "cob"), side="jail",
              series_kr="뉴비 탈출 클럽", series_en="NOOB ESCAPE CLUB",
              names_kr={"jara": "자라", "cob": "코브", "jail": "경비"},
              names_en={"jara": "JARA", "cob": "COB", "jail": "GUARD"},
              handle_kr="영호 채널", verb_kr="탈출", verb_en="ESCAPE",
              tagline_kr="뉴비는 안 배운다. 3배속, 계획 0. 쇼핑 링크는 고정댓글에.",
              tagline_en="Noob never learns. 3x speed, zero plans. Shopping link in the pinned comment.",
              role_kr="조회수 유입 + 쿠팡 파트너스(AF1365167) 쇼핑 제휴 채널",
              role_en="traffic channel with the Coupang Partners (AF1365167) shopping link",
              handle="@noobescapeclub", cid="UCVM82F4AJLfGaXfORk9TbPQ",
              order="a"),
    "b": dict(key="b", hero=("miso", "bong"), side="podo",
              series_kr="트위스트 트랩 블록스", series_en="TWIST TRAP BLOX",
              names_kr={"miso": "미소", "bong": "봉", "podo": "포도"},
              names_en={"miso": "MISO", "bong": "BONG", "podo": "PODO"},
              handle_kr="모수연 채널", verb_kr="탈출", verb_en="ESCAPE",
              tagline_kr="매 화 반전. 블록 친구 셋, 반전 하나.",
              tagline_en="Every short flips. Three blocky besties, one twist.",
              role_kr="유튜브 광고 수익·조회수·쇼핑 제휴 메인 채널",
              role_en="main channel for ad revenue, views and shopping affiliate",
              handle="@twisttrapblox", cid="UCww_dtKx14k2OZkSk56GChA",
              order="b"),
}

# ======================================================================= worlds
# palette + set dressing per world; every season picks one world.
def W(kr, en, wall, floor, sky, far, propsA, propsB, ambient, accent, accent2,
      hazard, vehicle_kr, vehicle_en, level_kr, level_en):
    return dict(kr=kr, en=en, wall=wall, floor=floor, sky=sky, far=far,
                propsA=propsA, propsB=propsB, ambient=ambient, accent=accent,
                accent2=accent2, hazard=hazard, vehicle_kr=vehicle_kr,
                vehicle_en=vehicle_en, level_kr=level_kr, level_en=level_en)


SHORT_EN = dict(prison="prison", vault="vault", space="space", volcano="volcano",
                undersea="sea", cyber="neon city", desert="pyramid", ice="ice fort",
                jungle="temple", sky="sky isles", candy="candy land", ghost="mansion",
                train="train", museum="museum", sewer="sewer", lab="lab", casino="casino",
                hangar="hangar", clock="clocktower", robo="robot lab", park="park",
                pirate="pirate ship", hospital="hospital", dojo="dojo", school="school",
                mall="mall", mart="mart", moon="moon base", bunker="bunker")

WORLDS = dict(
    prison=W("감옥", "the prison",
             dict(style="panel", c1=[24, 26, 58], c2=[30, 33, 72], rim=[56, 78, 160]),
             dict(style="plates", c1=[20, 22, 46], c2=[28, 30, 60], line=[70, 110, 200]),
             dict(style="night", c1=[10, 8, 28], c2=[30, 18, 60]),
             dict(style="skyline", c=[12, 14, 36]),
             [["sign", -430, -600, 1.0, "CELL 03"], ["barrier", 430, 0, 0.62]],
             [["sign", 430, -600, 1.0, "ROOFTOP"], ["beacon", -430, 0, 1.0]],
             ["dust", [150, 200, 255], 22], [90, 240, 255], [255, 60, 90], "laser",
             "탈출차", "the getaway car", "감옥", "the prison"),
    vault=W("은행 금고", "the bank vault",
            dict(style="marble", c1=[38, 40, 52], c2=[58, 60, 78], rim=[210, 190, 120]),
            dict(style="marble", c1=[46, 44, 50], c2=[70, 66, 74], line=[220, 200, 130]),
            dict(style="night", c1=[8, 10, 22], c2=[32, 26, 20]),
            dict(style="skyline", c=[14, 14, 30]),
            [["vault_door", -420, -600, 1.0, "locked"], ["gold", 430, 0, 0.7]],
            [["sign", 0, -600, 1.0, "VAULT 7"], ["crate", 420, 0, 0.8]],
            ["dust", [255, 230, 160], 20], [255, 210, 90], [255, 70, 70], "laser",
            "금고차", "the vault cart", "금고", "the vault"),
    space=W("우주 정거장", "the space station",
            dict(style="metal", c1=[26, 30, 48], c2=[44, 50, 74], rim=[120, 220, 255]),
            dict(style="grid", c1=[16, 20, 36], line=[80, 220, 255]),
            dict(style="space", c1=[4, 4, 18], c2=[16, 10, 44]),
            dict(style="islands", c=[10, 12, 30]),
            [["porthole", -430, -560, 1.0], ["console", 430, 0, 0.8]],
            [["dome", 0, -560, 1.0], ["console", -420, 0, 0.7]],
            ["data", [140, 240, 255], 26], [120, 240, 255], [255, 90, 120], "laser",
            "로켓", "the rocket", "우주", "space"),
    volcano=W("용암 화산", "the volcano",
              dict(style="rock", c1=[54, 26, 22], c2=[80, 40, 30], rim=[255, 150, 60]),
              dict(style="lava", c1=[40, 18, 14], c2=[255, 110, 20], line=[255, 210, 90]),
              dict(style="storm", c1=[40, 12, 10], c2=[90, 30, 16]),
              dict(style="mountains", c=[46, 18, 14]),
              [["lava_fall", -420, -600, 1.0], ["crystal", 430, 0, 0.9]],
              [["rock", 0, -600, 1.0, "S"], ["cart", 430, 0, 0.7]],
              ["ember", [255, 160, 60], 30], [255, 150, 60], [255, 60, 40], "lava",
              "카트", "the mine cart", "화산", "the volcano"),
    undersea=W("해저 기지", "the undersea base",
               dict(style="glass", c1=[14, 40, 60], c2=[20, 70, 96], rim=[120, 255, 230]),
               dict(style="water", c1=[14, 34, 54], c2=[30, 90, 120], line=[140, 255, 240]),
               dict(style="ocean", c1=[8, 30, 60], c2=[30, 90, 130]),
               dict(style="waves", c=[10, 40, 70]),
               [["dome", -420, -600, 1.0], ["pipe", 430, 0, 0.9]],
               [["sail", 0, -600, 1.0], ["pipe", 420, 0, 0.8]],
               ["bubble", [190, 245, 255], 28], [120, 255, 230], [255, 110, 150], "laser",
               "잠수정", "the submarine", "바다", "the sea"),
    cyber=W("사이버 타워", "the neon tower",
            dict(style="server", c1=[18, 20, 40], c2=[30, 40, 70], rim=[255, 60, 200]),
            dict(style="grid", c1=[12, 12, 30], line=[255, 60, 200]),
            dict(style="night", c1=[8, 4, 26], c2=[40, 10, 70]),
            dict(style="skyline", c=[10, 8, 32], win=[255, 90, 220]),
            [["console", -430, -580, 1.0], ["coil", 430, 0, 0.9]],
            [["sign", 0, -600, 1.0, "NEON 88"], ["coil", -420, 0, 0.8]],
            ["data", [255, 120, 240], 30], [255, 80, 220], [90, 240, 255], "laser",
            "호버카", "the hover car", "네온시티", "neon city"),
    desert=W("사막 피라미드", "the desert pyramid",
             dict(style="sand", c1=[70, 54, 30], c2=[96, 76, 44], rim=[255, 210, 130]),
             dict(style="sand", c1=[80, 64, 38], c2=[108, 88, 52], line=[180, 140, 80]),
             dict(style="dusk", c1=[70, 40, 50], c2=[240, 150, 90]),
             dict(style="mountains", c=[60, 44, 30]),
             [["idol", -430, -600, 1.0], ["torch", 430, 0, 0.9]],
             [["palm", 0, -600, 1.0], ["crate", 420, 0, 0.8]],
             ["dust", [255, 220, 150], 24], [255, 210, 120], [255, 80, 70], "laser",
             "낙타카", "the camel cart", "사막", "the desert"),
    ice=W("얼음 요새", "the ice fortress",
          dict(style="ice", c1=[40, 70, 96], c2=[70, 110, 140], rim=[200, 250, 255]),
          dict(style="ice", c1=[50, 80, 108], c2=[90, 140, 170], line=[210, 250, 255]),
          dict(style="storm", c1=[30, 50, 80], c2=[90, 130, 170]),
          dict(style="mountains", c=[44, 66, 90]),
          [["crystal", -430, -600, 1.0], ["crate", 430, 0, 0.8]],
          [["beacon", 0, -600, 1.0], ["crystal", 420, 0, 0.9]],
          ["snow", [230, 245, 255], 30], [180, 240, 255], [255, 120, 160], "ice",
          "썰매", "the sled", "설원", "the snowfield"),
    jungle=W("정글 신전", "the jungle temple",
             dict(style="stone", c1=[30, 50, 34], c2=[46, 70, 44], rim=[190, 240, 120]),
             dict(style="grass", c1=[24, 46, 28], c2=[40, 70, 40]),
             dict(style="clouds", c1=[30, 60, 60], c2=[90, 150, 120]),
             dict(style="trees", c=[20, 40, 26]),
             [["idol", -430, -600, 1.0], ["vine", 430, 0, 0.9]],
             [["vine", 0, -600, 1.0], ["palm", 430, 0, 0.9]],
             ["spore", [200, 255, 150], 26], [170, 250, 110], [255, 90, 90], "vine",
             "오프로드", "the jeep", "정글", "the jungle"),
    sky=W("하늘 섬", "the sky islands",
          dict(style="cloud", c1=[120, 160, 220], c2=[160, 200, 245], rim=[255, 255, 255]),
          dict(style="cloud", c1=[190, 220, 250], c2=[230, 240, 255], line=[255, 255, 255]),
          dict(style="clouds", c1=[90, 150, 230], c2=[250, 220, 240]),
          dict(style="islands", c=[110, 150, 200]),
          [["crate", -430, -600, 1.0], ["sign", 430, -600, 0.9, "SKY 1"]],
          [["sign", 0, -600, 1.0, "EDGE"], ["beacon", 420, 0, 1.0]],
          ["cloud", [255, 255, 255], 22], [150, 220, 255], [255, 120, 180], "wind",
          "글라이더", "the glider", "하늘", "the sky"),
    candy=W("사탕 공장", "the candy factory",
            dict(style="candy", c1=[90, 40, 80], c2=[140, 70, 110], rim=[255, 200, 240]),
            dict(style="tiles", c1=[120, 60, 90], c2=[170, 100, 130], line=[255, 220, 250]),
            dict(style="clouds", c1=[120, 60, 110], c2=[255, 180, 220]),
            dict(style="islands", c=[100, 50, 90]),
            [["lollipop", -430, -600, 1.0], ["lollipop", 430, 0, 0.9]],
            [["lollipop", 0, -600, 1.1], ["crate", 430, 0, 0.8]],
            ["spore", [255, 210, 240], 24], [255, 160, 230], [120, 250, 210], "gum",
            "솜사탕카", "the candy cart", "사탕공장", "the candy factory"),
    ghost=W("유령 저택", "the haunted mansion",
            dict(style="wood", c1=[40, 30, 34], c2=[60, 46, 46], rim=[180, 220, 200]),
            dict(style="wood", c1=[36, 26, 30], c2=[56, 42, 42], line=[120, 100, 90]),
            dict(style="night", c1=[10, 6, 20], c2=[40, 20, 50]),
            dict(style="trees", c=[16, 12, 28]),
            [["portrait", -430, -600, 1.0], ["gurney", 430, 0, 0.8]],
            [["portrait", 0, -600, 1.1], ["crate", 420, 0, 0.8]],
            ["spore", [180, 255, 200], 22], [150, 255, 200], [200, 90, 255], "ghost",
            "유령마차", "the ghost coach", "유령저택", "the mansion"),
    train=W("폭주 기차", "the runaway train",
            dict(style="metal", c1=[36, 34, 40], c2=[58, 54, 62], rim=[255, 190, 90]),
            dict(style="grid", c1=[28, 26, 32], line=[255, 180, 80]),
            dict(style="dusk", c1=[60, 40, 60], c2=[255, 150, 100]),
            dict(style="mountains", c=[40, 34, 44]),
            [["train_window", -430, -600, 1.0], ["crate", 430, 0, 0.8]],
            [["train_window", 0, -600, 1.1], ["barrier", 420, 0, 0.8]],
            ["dust", [255, 220, 180], 20], [255, 190, 90], [255, 80, 80], "train",
            "기차", "the train", "기차", "the train"),
    museum=W("박물관", "the museum",
             dict(style="marble", c1=[54, 52, 58], c2=[80, 78, 86], rim=[220, 210, 160]),
             dict(style="marble", c1=[60, 58, 64], c2=[88, 84, 92], line=[230, 220, 160]),
             dict(style="clouds", c1=[40, 44, 60], c2=[140, 150, 170]),
             dict(style="skyline", c=[30, 30, 44]),
             [["statue", -430, -600, 1.0], ["case", 430, 0, 0.9]],
             [["statue", 0, -600, 1.1], ["case", -420, 0, 0.8]],
             ["dust", [255, 240, 200], 18], [230, 220, 150], [255, 90, 90], "laser",
             "전시카트", "the display cart", "박물관", "the museum"),
    sewer=W("하수도", "the sewer",
            dict(style="brick", c1=[30, 40, 34], c2=[44, 56, 46], rim=[140, 230, 170]),
            dict(style="water", c1=[22, 34, 30], c2=[40, 70, 60], line=[150, 240, 190]),
            dict(style="storm", c1=[16, 24, 22], c2=[60, 90, 70]),
            dict(style="trees", c=[18, 28, 22]),
            [["pipe", -430, -600, 1.0], ["crate", 430, 0, 0.8]],
            [["pipe", 0, -600, 1.1], ["barrier", 420, 0, 0.8]],
            ["bubble", [160, 255, 200], 26], [140, 240, 170], [255, 100, 80], "slime",
            "보트", "the boat", "하수도", "the sewer"),
    lab=W("비밀 연구소", "the secret lab",
          dict(style="tile", c1=[36, 44, 52], c2=[58, 70, 80], rim=[120, 240, 210]),
          dict(style="tiles", c1=[30, 38, 44], c2=[46, 58, 66], line=[120, 240, 210]),
          dict(style="night", c1=[8, 14, 18], c2=[20, 50, 50]),
          dict(style="skyline", c=[12, 20, 24]),
          [["tank", -430, -600, 1.0], ["console", 430, 0, 0.9]],
          [["tank", 0, -600, 1.1], ["coil", 420, 0, 0.9]],
          ["data", [140, 255, 220], 26], [120, 250, 210], [255, 90, 120], "laser",
          "실험카트", "the lab cart", "연구소", "the lab"),
    casino=W("카지노 금고", "the casino vault",
             dict(style="marble", c1=[40, 20, 40], c2=[70, 30, 60], rim=[255, 200, 90]),
             dict(style="marble", c1=[50, 22, 40], c2=[86, 40, 60], line=[255, 210, 110]),
             dict(style="night", c1=[20, 6, 26], c2=[70, 20, 60]),
             dict(style="skyline", c=[24, 10, 30], win=[255, 200, 120]),
             [["roulette", -430, -600, 1.0], ["gold", 430, 0, 0.8]],
             [["roulette", 0, -600, 1.1], ["gold", -420, 0, 0.8]],
             ["dust", [255, 220, 160], 22], [255, 200, 90], [255, 60, 90], "laser",
             "리무진", "the limo", "카지노", "the casino"),
    hangar=W("격납고", "the hangar",
             dict(style="metal", c1=[32, 36, 44], c2=[50, 56, 64], rim=[255, 170, 80]),
             dict(style="grid", c1=[26, 30, 36], line=[255, 170, 80]),
             dict(style="dusk", c1=[50, 34, 30], c2=[255, 160, 90]),
             dict(style="mountains", c=[36, 32, 34]),
             [["hangar_door", -430, -600, 1.0], ["crate", 430, 0, 0.9]],
             [["hangar_door", 0, -600, 1.1], ["barrier", 420, 0, 0.8]],
             ["dust", [255, 210, 160], 22], [255, 180, 90], [255, 90, 70], "laser",
             "전투기", "the jet", "격납고", "the hangar"),
    clock=W("시계탑", "the clock tower",
            dict(style="stone", c1=[44, 40, 36], c2=[66, 60, 52], rim=[255, 200, 120]),
            dict(style="wood", c1=[40, 34, 28], c2=[62, 52, 40], line=[220, 180, 110]),
            dict(style="dusk", c1=[50, 40, 60], c2=[255, 190, 120]),
            dict(style="skyline", c=[36, 32, 40]),
            [["gear", -430, -600, 1.0], ["gear", 430, 0, 0.9]],
            [["gear", 0, -600, 1.1], ["barrier", 420, 0, 0.8]],
            ["dust", [255, 230, 170], 20], [255, 200, 120], [255, 90, 80], "gear",
            "톱니카", "the gear cart", "시계탑", "the tower"),
    robo=W("로봇 공장", "the robot factory",
           dict(style="metal", c1=[30, 32, 40], c2=[52, 56, 68], rim=[140, 220, 255]),
           dict(style="plates", c1=[24, 26, 34], c2=[38, 42, 54], line=[140, 220, 255]),
           dict(style="storm", c1=[14, 18, 26], c2=[60, 80, 110]),
           dict(style="skyline", c=[16, 18, 28]),
           [["robot_arm", -430, -600, 1.0], ["gear", 430, 0, 0.9]],
           [["robot_arm", 0, -600, 1.1], ["crate", 420, 0, 0.8]],
           ["data", [160, 220, 255], 26], [140, 220, 255], [255, 90, 90], "laser",
           "로봇카트", "the robot cart", "로봇공장", "the factory"),
    park=W("놀이공원", "the theme park",
           dict(style="panel", c1=[60, 40, 70], c2=[86, 56, 96], rim=[255, 220, 120]),
           dict(style="tiles", c1=[50, 40, 60], c2=[80, 66, 90], line=[255, 220, 140]),
           dict(style="clouds", c1=[60, 90, 160], c2=[255, 200, 190]),
           dict(style="islands", c=[70, 80, 110]),
           [["ferris", -430, -600, 1.0], ["sign", 430, -600, 0.9, "FUN 3X"]],
           [["ferris", 0, -600, 1.1], ["beacon", 420, 0, 1.0]],
           ["spore", [255, 240, 180], 24], [255, 210, 120], [255, 80, 120], "wind",
           "범퍼카", "the bumper car", "놀이공원", "the park"),
    pirate=W("해적선", "the pirate ship",
             dict(style="wood", c1=[46, 34, 26], c2=[70, 50, 36], rim=[255, 210, 130]),
             dict(style="wood", c1=[50, 38, 28], c2=[74, 54, 38], line=[220, 180, 110]),
             dict(style="ocean", c1=[10, 30, 60], c2=[40, 100, 150]),
             dict(style="waves", c=[12, 40, 70]),
             [["sail", -430, -600, 1.0], ["crate", 430, 0, 0.9]],
             [["sail", 0, -600, 1.1], ["barrier", 420, 0, 0.8]],
             ["bubble", [180, 240, 255], 24], [255, 210, 130], [255, 70, 80], "cannon",
             "해적선", "the pirate ship", "바다", "the sea"),
    hospital=W("폐병원", "the old hospital",
               dict(style="tile", c1=[44, 54, 54], c2=[66, 80, 78], rim=[160, 255, 210]),
               dict(style="tiles", c1=[38, 48, 48], c2=[56, 68, 66], line=[160, 240, 200]),
               dict(style="night", c1=[8, 12, 16], c2=[26, 40, 40]),
               dict(style="trees", c=[14, 20, 22]),
               [["gurney", -430, -600, 1.0], ["tank", 430, 0, 0.8]],
               [["gurney", 0, -600, 1.1], ["pipe", 420, 0, 0.8]],
               ["dust", [200, 255, 220], 22], [160, 255, 200], [255, 90, 120], "ghost",
               "구급차", "the ambulance", "폐병원", "the hospital"),
    dojo=W("닌자 도장", "the ninja dojo",
           dict(style="wood", c1=[40, 30, 26], c2=[62, 46, 34], rim=[255, 160, 90]),
           dict(style="wood", c1=[44, 32, 26], c2=[66, 48, 34], line=[220, 160, 100]),
           dict(style="dusk", c1=[50, 26, 30], c2=[255, 140, 100]),
           dict(style="trees", c=[30, 22, 24]),
           [["torch", -430, -600, 1.0], ["sign", 430, -600, 0.9, "DOJO"]],
           [["torch", 0, -600, 1.1], ["crate", 420, 0, 0.8]],
           ["ember", [255, 170, 90], 20], [255, 150, 80], [255, 70, 70], "shuriken",
           "닌자카트", "the ninja cart", "도장", "the dojo"),
    school=W("학교", "the school",
             dict(style="shelf", c1=[36, 44, 62], c2=[52, 62, 84], rim=[255, 210, 100],
                  b1=[200, 70, 80], b2=[70, 120, 200]),
             dict(style="tiles", c1=[40, 44, 52], c2=[58, 64, 74], line=[220, 210, 160]),
             dict(style="clouds", c1=[70, 110, 170], c2=[220, 220, 240]),
             dict(style="trees", c=[40, 60, 50]),
             [["locker", -430, -600, 1.0], ["desk", 430, 0, 0.9]],
             [["board", 0, -600, 1.1], ["desk", 420, 0, 0.8]],
             ["dust", [255, 235, 200], 20], [255, 210, 100], [255, 90, 90], "ruler",
             "스쿨버스", "the school bus", "학교", "the school"),
    mall=W("쇼핑몰", "the mall",
           dict(style="shelf", c1=[30, 34, 52], c2=[46, 52, 74], rim=[255, 120, 170],
                b1=[255, 90, 120], b2=[90, 200, 255]),
           dict(style="tiles", c1=[48, 48, 60], c2=[70, 70, 86], line=[255, 170, 200]),
           dict(style="clouds", c1=[70, 90, 150], c2=[255, 200, 220]),
           dict(style="skyline", c=[40, 46, 70], win=[255, 180, 220]),
           [["shelf", -430, -600, 1.0], ["cart", 430, 0, 0.9]],
           [["sale", 0, -600, 1.1, "80% OFF"], ["cart", -420, 0, 0.9]],
           ["spore", [255, 230, 240], 22], [255, 120, 180], [90, 220, 255], "price",
           "쇼핑카트", "the shopping cart", "쇼핑몰", "the mall"),
    mart=W("마트", "the super mart",
           dict(style="shelf", c1=[28, 44, 34], c2=[42, 62, 48], rim=[255, 220, 90],
                b1=[255, 200, 60], b2=[90, 200, 140]),
           dict(style="tiles", c1=[44, 44, 48], c2=[62, 62, 68], line=[220, 230, 180]),
           dict(style="clouds", c1=[60, 100, 140], c2=[230, 240, 220]),
           dict(style="skyline", c=[40, 50, 50]),
           [["shelf", -430, -600, 1.0], ["vending", 430, 0, 0.9]],
           [["sale", 0, -600, 1.1, "SALE"], ["cart", -420, 0, 0.9]],
           ["dust", [255, 240, 200], 20], [255, 220, 90], [255, 110, 80], "price",
           "카트", "the cart", "마트", "the mart"),
    moon=W("달 기지", "the moon base",
           dict(style="crater", c1=[46, 44, 52], c2=[66, 64, 74], rim=[200, 230, 255]),
           dict(style="rock", c1=[40, 40, 48], c2=[60, 60, 70], line=[180, 200, 230]),
           dict(style="space", c1=[2, 2, 10], c2=[16, 14, 40]),
           dict(style="islands", c=[24, 24, 34]),
           [["console", -430, -580, 1.0], ["crystal", 430, 0, 0.9]],
           [["dome", 0, -560, 1.1], ["barrier", 420, 0, 0.8]],
           ["dust", [220, 230, 255], 26], [200, 230, 255], [255, 100, 140], "laser",
           "로켓", "the rocket", "달", "the moon"),
    bunker=W("지하 벙커", "the underground bunker",
             dict(style="metal", c1=[32, 34, 30], c2=[50, 54, 48], rim=[200, 255, 140]),
             dict(style="grid", c1=[26, 28, 24], line=[180, 240, 120]),
             dict(style="night", c1=[6, 8, 6], c2=[20, 30, 20]),
             dict(style="mountains", c=[16, 20, 16]),
             [["barrier", -430, 0, 1.0], ["crate", 430, 0, 0.9]],
             [["blast_door", 0, -420, 1.0, "open"], ["crate", -420, 0, 0.9]],
             ["dust", [220, 255, 160], 22], [190, 250, 130], [255, 90, 80], "laser",
             "터널카", "the tunnel cart", "벙커", "the bunker"),
)

# ===================================================================== seasons
def S(world, arc_kr, arc_en, villain_kr, villain_en, goal_kr, goal_en, gag_kr, gag_en,
      look, ppl, chapter_kr, chapter_en):
    return dict(world=world, arc_kr=arc_kr, arc_en=arc_en, villain_kr=villain_kr,
                villain_en=villain_en, goal_kr=goal_kr, goal_en=goal_en,
                gag_kr=gag_kr, gag_en=gag_en, look=look, ppl=ppl,
                chapters_kr=chapter_kr, chapters_en=chapter_en)


# 20 seasons per channel, different worlds, different order, different villains.
SEASONS = {
    "a": [
        S("prison", "감옥 탈출", "JAILBREAK", "경비 로봇", "Guard Bot", "황금 스터드", "the Golden Stud",
          "도넛", "donuts", dict(hat="cap", hat_c=[255, 60, 120], pack=[60, 200, 255]),
          ["headset", "can", "sneaker"],
          ["첫 감방", "해킹 작전", "옥상 추격", "지하 탈출", "마지막 문"],
          ["Cell One", "The Hack", "Rooftop Chase", "Under the Floor", "The Last Door"]),
        S("mall", "쇼핑몰 대소동", "MALL MADNESS", "몰 경비", "Mall Cop", "블록시 한정판", "the Bloxy Limited",
          "카트", "the cart", dict(hat="beanie", hat_c=[90, 220, 255], pack=[255, 170, 60]),
          ["sneaker", "headset", "snack"],
          ["세일 첫날", "카트 질주", "에스컬레이터", "주차장", "마감 세일"],
          ["Sale Day", "Cart Rush", "Escalator Chaos", "The Parking Lot", "Closing Time"]),
        S("space", "우주 정거장", "SPACE STATION", "우주 순경", "Space Cop", "산소 탱크", "the Oxygen Tank",
          "산소", "oxygen", dict(hat="helmet", hat_c=[200, 240, 255], pack=[120, 200, 255]),
          ["headset", "phone", "can"],
          ["발사대", "무중력 복도", "산소 경보", "격납고", "귀환"],
          ["Launch Pad", "Zero-G Hall", "Oxygen Alert", "The Dock", "Coming Home"]),
        S("volcano", "용암 화산", "LAVA OBBY", "화산 지킴이", "Lava Warden", "불꽃 수정", "the Fire Crystal",
          "물", "water", dict(hat="helmet", hat_c=[255, 140, 60], pack=[255, 90, 60]),
          ["can", "tool", "headset"],
          ["분화구", "카트 질주", "용암 다리", "동굴", "정상"],
          ["The Crater", "Cart Run", "Lava Bridge", "The Cave", "The Peak"]),
        S("school", "학교 대탈출", "SCHOOL ESCAPE", "교감 선생님", "Principal", "졸업장", "the Diploma",
          "급식", "lunch", dict(hat="beanie", hat_c=[255, 200, 60], pack=[255, 90, 90]),
          ["snack", "sneaker", "phone"],
          ["1교시", "급식실", "체육관", "옥상", "종례"],
          ["First Period", "The Cafeteria", "The Gym", "The Roof", "Last Bell"]),
        S("undersea", "해저 기지", "UNDERSEA BASE", "심해 순찰대", "Deep Patrol", "산호 열쇠", "the Coral Key",
          "산소", "oxygen", dict(hat="helmet", hat_c=[90, 240, 230], pack=[60, 200, 200]),
          ["phone", "can", "headset"],
          ["잠수정", "산호 정원", "압력 경보", "해구", "부상"],
          ["The Sub", "Coral Garden", "Pressure Alert", "The Trench", "Surface"]),
        S("cyber", "네온 시티", "NEON CITY", "해커 보스", "Hacker Boss", "마스터 키", "the Master Key",
          "배터리", "batteries", dict(hat="visor", hat_c=[255, 60, 220], pack=[90, 240, 255]),
          ["headset", "controller", "phone"],
          ["네온 거리", "서버실", "추격전", "옥상", "출구"],
          ["Neon Street", "Server Room", "The Chase", "Rooftops", "The Exit"]),
        S("desert", "사막 피라미드", "DESERT PYRAMID", "모래 도적", "Sand Bandit", "태양 보석", "the Sun Gem",
          "물", "water", dict(hat="cap", hat_c=[255, 210, 120], pack=[200, 160, 90]),
          ["sneaker", "can", "snack"],
          ["모래 폭풍", "피라미드 입구", "미로", "보물실", "탈출"],
          ["Sandstorm", "The Entrance", "The Maze", "Treasure Room", "Way Out"]),
        S("ice", "얼음 요새", "ICE FORTRESS", "얼음 여왕", "Ice Queen", "불씨", "the Last Spark",
          "핫초코", "hot cocoa", dict(hat="beanie", hat_c=[200, 240, 255], pack=[120, 180, 230]),
          ["headset", "snack", "sneaker"],
          ["빙벽", "미끄럼틀", "동결 경보", "탑", "해빙"],
          ["Ice Wall", "The Slide", "Freeze Alert", "The Tower", "Thaw"]),
        S("jungle", "정글 신전", "JUNGLE TEMPLE", "뱀 숭배자", "Snake Priest", "황금 원숭이", "the Golden Monkey",
          "바나나", "bananas", dict(hat="band", hat_c=[170, 240, 110], pack=[120, 200, 90]),
          ["sneaker", "can", "tool"],
          ["입구", "덩굴 미로", "함정 방", "제단", "탈출"],
          ["The Gate", "Vine Maze", "Trap Room", "The Altar", "Escape"]),
        S("sky", "하늘 섬", "SKY ISLANDS", "구름 해적", "Cloud Pirate", "하늘 나침반", "the Sky Compass",
          "풍선", "balloons", dict(hat="goggles", hat_c=[150, 220, 255], pack=[255, 150, 200]),
          ["headset", "phone", "sneaker"],
          ["첫 섬", "구름 다리", "글라이더", "폭풍", "마지막 섬"],
          ["First Island", "Cloud Bridge", "The Glider", "The Storm", "Last Island"]),
        S("candy", "사탕 공장", "CANDY FACTORY", "젤리 감독", "Jelly Boss", "황금 사탕", "the Golden Candy",
          "솜사탕", "cotton candy", dict(hat="beanie", hat_c=[255, 160, 230], pack=[255, 210, 240]),
          ["snack", "can", "donut"],
          ["입구", "젤리 강", "초콜릿 방", "포장 라인", "출구"],
          ["The Gate", "Jelly River", "Chocolate Room", "Packing Line", "The Exit"]),
        S("ghost", "유령 저택", "HAUNTED MANSION", "유령 집사", "Ghost Butler", "촛불", "the Candle",
          "촛불", "candles", dict(hat="band", hat_c=[190, 255, 210], pack=[120, 160, 200]),
          ["phone", "headset", "snack"],
          ["현관", "거실", "비밀 문", "지하실", "새벽"],
          ["The Foyer", "Living Room", "Secret Door", "Cellar", "Dawn"]),
        S("train", "폭주 기차", "RUNAWAY TRAIN", "차장", "Conductor", "브레이크 열쇠", "the Brake Key",
          "기차표", "tickets", dict(hat="cap", hat_c=[255, 190, 90], pack=[90, 160, 255]),
          ["headset", "snack", "sneaker"],
          ["출발", "화물칸", "지붕", "터널", "정차"],
          ["Departure", "Cargo Car", "The Roof", "The Tunnel", "Full Stop"]),
        S("museum", "박물관", "THE MUSEUM", "큐레이터", "The Curator", "진짜 왕관", "the Real Crown",
          "오디오 가이드", "audio guide", dict(hat="beret", hat_c=[220, 210, 160], pack=[120, 120, 160]),
          ["headset", "phone", "tool"],
          ["입장", "공룡관", "보석관", "경비실", "폐관"],
          ["Entry", "Dino Hall", "Gem Hall", "Security", "Closing"]),
        S("sewer", "하수도", "THE SEWER", "하수 괴물", "Sewer Blob", "맑은 물", "the Clean Water",
          "고무 오리", "rubber duck", dict(hat="band", hat_c=[160, 255, 200], pack=[90, 200, 160]),
          ["tool", "sneaker", "can"],
          ["맨홀", "터널", "펌프실", "탈출구", "지상"],
          ["Manhole", "Tunnel", "Pump Room", "Way Out", "Surface"]),
        S("lab", "비밀 연구소", "SECRET LAB", "박사", "The Doctor", "백신", "the Antidote",
          "실험약", "serum", dict(hat="visor", hat_c=[140, 255, 220], pack=[90, 200, 180]),
          ["headset", "phone", "tool"],
          ["입구", "배양실", "경보", "코어", "폭발"],
          ["Entry", "Culture Room", "Alert", "The Core", "Blast"]),
        S("casino", "카지노 금고", "CASINO VAULT", "딜러", "The Dealer", "잭팟 칩", "the Jackpot Chip",
          "칩", "chips", dict(hat="visor", hat_c=[255, 200, 90], pack=[200, 60, 120]),
          ["headset", "phone", "snack"],
          ["로비", "테이블", "금고", "환전소", "출구"],
          ["Lobby", "The Table", "Vault", "Cashier", "Exit"]),
        S("hangar", "격납고", "THE HANGAR", "비행 단장", "Flight Chief", "연료 카드", "the Fuel Card",
          "연료", "fuel", dict(hat="helmet", hat_c=[255, 170, 80], pack=[120, 120, 140]),
          ["headset", "tool", "phone"],
          ["격납고", "정비실", "활주로", "관제탑", "이륙"],
          ["The Hangar", "Workshop", "Runway", "Control Tower", "Takeoff"]),
        S("clock", "시계탑", "CLOCK TOWER", "시계지기", "Clock Keeper", "태엽 열쇠", "the Wind-Up Key",
          "태엽", "springs", dict(hat="cap", hat_c=[255, 200, 120], pack=[200, 160, 90]),
          ["phone", "tool", "headset"],
          ["1시", "톱니실", "종탑", "자정", "새벽"],
          ["One O'Clock", "Gear Room", "Bell Tower", "Midnight", "Dawn"]),
    ],
    "b": [
        S("mall", "쇼핑몰 함정", "MALL TRAP", "쇼핑 중독자", "Shopaholic", "마지막 한 켤레", "the Last Pair",
          "영수증", "receipts", dict(hat="bow", hat_c=[255, 120, 180], pack=[255, 210, 120]),
          ["sneaker", "headset", "phone"],
          ["주문 접수", "카트 질주", "에스컬레이터", "주차장", "마감"],
          ["Order In", "Cart Dash", "Escalator", "Parking Lot", "Closing"]),
        S("school", "학교 함정", "SCHOOL TRAP", "급식 선생님", "Lunch Lady", "따뜻한 도시락", "the Warm Lunchbox",
          "우유", "milk", dict(hat="bow", hat_c=[255, 200, 80], pack=[255, 120, 160]),
          ["snack", "can", "sneaker"],
          ["1교시", "급식실", "체육관", "옥상", "종례"],
          ["First Period", "Cafeteria", "Gym", "Roof", "Last Bell"]),
        S("ghost", "저택 함정", "MANSION TRAP", "유령 집사", "Ghost Butler", "편지 한 통", "the Last Letter",
          "촛불", "candles", dict(hat="bow", hat_c=[200, 180, 255], pack=[120, 160, 200]),
          ["phone", "headset", "snack"],
          ["현관", "거실", "비밀 문", "지하실", "새벽"],
          ["Foyer", "Living Room", "Secret Door", "Cellar", "Dawn"]),
        S("space", "우주 함정", "SPACE TRAP", "행성 우체부", "Postman", "화성 택배", "the Mars Parcel",
          "산소", "oxygen", dict(hat="helmet", hat_c=[200, 240, 255], pack=[120, 200, 255]),
          ["headset", "phone", "can"],
          ["발사대", "무중력", "소행성", "정거장", "귀환"],
          ["Launch Pad", "Zero-G", "Asteroid", "The Station", "Home"]),
        S("dojo", "도장 함정", "DOJO TRAP", "닌자 사부", "Ninja Master", "비밀 두루마리", "the Secret Scroll",
          "차", "tea", dict(hat="band", hat_c=[255, 140, 90], pack=[90, 200, 160]),
          ["sneaker", "headset", "tool"],
          ["입문", "수련장", "함정", "사부의 방", "하산"],
          ["Entry", "Training Hall", "Traps", "Master's Room", "Descent"]),
        S("undersea", "바다 함정", "SEA TRAP", "심해 순찰대", "Deep Patrol", "진주 상자", "the Pearl Box",
          "산소", "oxygen", dict(hat="bow", hat_c=[120, 240, 230], pack=[80, 200, 200]),
          ["phone", "can", "headset"],
          ["잠수정", "산호", "해구", "부두", "부상"],
          ["The Sub", "Coral", "The Trench", "Dock", "Surface"]),
        S("mart", "마트 함정", "MART TRAP", "야간 매니저", "Night Manager", "1+1 세일표", "the BOGO Coupon",
          "영수증", "receipts", dict(hat="cap", hat_c=[255, 220, 90], pack=[255, 120, 90]),
          ["snack", "can", "phone"],
          ["입구", "장보기", "계산대", "창고", "마감"],
          ["Entry", "Shopping", "Checkout", "Stockroom", "Closing"]),
        S("volcano", "화산 함정", "VOLCANO TRAP", "화산 지킴이", "Lava Warden", "불꽃 케이크", "the Flame Cake",
          "물", "water", dict(hat="bow", hat_c=[255, 150, 80], pack=[255, 90, 60]),
          ["can", "tool", "headset"],
          ["분화구", "카트", "용암 다리", "동굴", "정상"],
          ["Crater", "Cart", "Lava Bridge", "Cave", "Peak"]),
        S("pirate", "해적선 함정", "PIRATE TRAP", "해적 선장", "Captain", "보물 지도", "the Treasure Map",
          "럼", "rum", dict(hat="band", hat_c=[255, 200, 120], pack=[120, 80, 60]),
          ["phone", "headset", "snack"],
          ["갑판", "키친", "돛대", "선창", "섬"],
          ["Deck", "Galley", "Mast", "Hold", "Island"]),
        S("candy", "사탕공장 함정", "CANDY TRAP", "젤리 감독", "Jelly Boss", "생일 케이크", "the Birthday Cake",
          "솜사탕", "cotton candy", dict(hat="bow", hat_c=[255, 160, 230], pack=[255, 210, 240]),
          ["snack", "donut", "can"],
          ["입구", "젤리 강", "초콜릿", "포장", "출구"],
          ["Gate", "Jelly River", "Chocolate", "Packing", "Exit"]),
        S("school", "야간학교 함정", "NIGHT SCHOOL TRAP", "야간 경비", "Night Guard", "숙제 봉투", "the Homework Bag",
          "커피", "coffee", dict(hat="beanie", hat_c=[120, 160, 255], pack=[255, 210, 120]),
          ["phone", "headset", "snack"],
          ["교실", "복도", "도서관", "체육관", "정문"],
          ["Classroom", "Hallway", "Library", "Gym", "Front Gate"]),
        S("sky", "하늘 함정", "SKY TRAP", "구름 해적", "Cloud Pirate", "구름 편지", "the Cloud Letter",
          "풍선", "balloons", dict(hat="bow", hat_c=[150, 220, 255], pack=[255, 150, 200]),
          ["headset", "phone", "sneaker"],
          ["첫 섬", "구름 다리", "글라이더", "폭풍", "마지막 섬"],
          ["First Island", "Cloud Bridge", "Glider", "Storm", "Last Island"]),
        S("train", "기차 함정", "TRAIN TRAP", "차장", "Conductor", "기내식", "the In-Flight Meal",
          "기차표", "tickets", dict(hat="cap", hat_c=[255, 190, 90], pack=[90, 160, 255]),
          ["headset", "snack", "sneaker"],
          ["출발", "화물칸", "지붕", "터널", "정차"],
          ["Departure", "Cargo", "Roof", "Tunnel", "Stop"]),
        S("museum", "박물관 함정", "MUSEUM TRAP", "큐레이터", "The Curator", "전시품 상자", "the Exhibit Crate",
          "오디오 가이드", "audio guide", dict(hat="beret", hat_c=[220, 210, 160], pack=[120, 120, 160]),
          ["headset", "phone", "tool"],
          ["입장", "공룡관", "보석관", "경비실", "폐관"],
          ["Entry", "Dinos", "Gems", "Security", "Closing"]),
        S("hospital", "병원 함정", "HOSPITAL TRAP", "야간 간호사", "Night Nurse", "약 봉투", "the Medicine Bag",
          "붕대", "bandages", dict(hat="bow", hat_c=[160, 255, 210], pack=[255, 120, 160]),
          ["headset", "phone", "snack"],
          ["응급실", "복도", "수술실", "옥상", "새벽"],
          ["ER", "Hallway", "Surgery", "Roof", "Dawn"]),
        S("lab", "연구소 함정", "LAB TRAP", "박사", "The Doctor", "실험 샘플", "the Sample Vial",
          "실험약", "serum", dict(hat="visor", hat_c=[140, 255, 220], pack=[90, 200, 180]),
          ["headset", "phone", "tool"],
          ["입구", "배양실", "경보", "코어", "폭발"],
          ["Entry", "Culture", "Alert", "Core", "Blast"]),
        S("ice", "설원 함정", "SNOW TRAP", "얼음 여왕", "Ice Queen", "핫팩", "the Hot Pack",
          "핫초코", "hot cocoa", dict(hat="bow", hat_c=[200, 240, 255], pack=[120, 180, 230]),
          ["snack", "headset", "sneaker"],
          ["빙벽", "미끄럼틀", "동결", "탑", "해빙"],
          ["Ice Wall", "Slide", "Freeze", "Tower", "Thaw"]),
        S("jungle", "정글 함정", "JUNGLE TRAP", "뱀 숭배자", "Snake Priest", "약초 꾸러미", "the Herb Bundle",
          "바나나", "bananas", dict(hat="band", hat_c=[170, 240, 110], pack=[120, 200, 90]),
          ["sneaker", "can", "tool"],
          ["입구", "덩굴", "함정", "제단", "탈출"],
          ["Gate", "Vines", "Traps", "Altar", "Escape"]),
        S("park", "놀이공원 함정", "PARK TRAP", "퍼레이드 사장", "Parade Boss", "풍선 다발", "the Balloon Bunch",
          "솜사탕", "cotton candy", dict(hat="bow", hat_c=[255, 210, 120], pack=[255, 120, 180]),
          ["phone", "snack", "headset"],
          ["입구", "회전목마", "관람차", "퍼레이드", "폐장"],
          ["Gate", "Carousel", "Ferris Wheel", "Parade", "Closing"]),
        S("moon", "달 함정", "MOON TRAP", "달 관리인", "Moon Keeper", "지구 엽서", "the Earth Postcard",
          "산소", "oxygen", dict(hat="bow", hat_c=[200, 230, 255], pack=[150, 180, 255]),
          ["headset", "phone", "can"],
          ["착륙", "분화구", "기지", "발사대", "귀환"],
          ["Landing", "Crater", "Base", "Pad", "Home"]),
    ],
}

# ============================================================ episode variables
# short, speech-sized nouns: an English line must fit 30 chars / 6 words,
# a Korean line 16 chars, at the +45% / +38% dubbing rate.
GADGETS = [("a pad", "패드"), ("a spoon", "숟가락"), ("a drone", "드론"), ("a duck", "오리"),
           ("a magnet", "자석"), ("a sock", "양말"), ("a clip", "클립"), ("a brush", "붓"),
           ("a pen", "펜"), ("a mop", "대걸레"), ("a broom", "빗자루"), ("a fork", "포크"),
           ("a key", "열쇠"), ("a bell", "종"), ("a can", "캔")]
SNACKS = [("donuts", "도넛"), ("pizza", "피자"), ("tacos", "타코"), ("popcorn", "팝콘"),
          ("ramen", "라면"), ("cookies", "쿠키"), ("pickles", "피클"), ("fries", "감자튀김"),
          ("cereal", "시리얼"), ("hot dogs", "핫도그"), ("gummies", "젤리"), ("cake", "케이크")]
FUELS = [("Bloxy Cola", "블록시콜라"), ("slushie", "슬러시"), ("energy drink", "에너지드링크"),
         ("soda", "탄산수"), ("slime", "슬라임"), ("bubble tea", "버블티"),
         ("hot sauce", "핫소스"), ("ketchup", "케첩"), ("syrup", "시럽"),
         ("lemonade", "레몬에이드")]
VEHICLES = [("a cart", "카트"), ("a scooter", "스쿠터"), ("a bike", "자전거"), ("a rocket", "로켓"),
            ("a boat", "보트"), ("a sled", "썰매"), ("a bumper car", "범퍼카"),
            ("a board", "보드"), ("a van", "밴"), ("a moped", "오토바이")]
HAZARDS = [("lasers", "레이저"), ("spikes", "가시"), ("lava", "용암"), ("drones", "드론"),
           ("saws", "톱날"), ("icicles", "고드름"), ("cannons", "대포"), ("ghosts", "유령"),
           ("robots", "로봇"), ("bees", "벌"), ("traps", "함정"), ("fans", "팬")]
ODDITIES = [("a duck", "오리"), ("a noodle", "수영막대"), ("a banana", "바나나"),
            ("a sock", "양말"), ("a paper hat", "종이모자"), ("a plunger", "뚫어뻥"),
            ("a fish", "물고기"), ("a broom", "빗자루"), ("a pillow", "베개"),
            ("a mustache", "콧수염"), ("a mop", "대걸레"), ("a cone", "라바콘")]
REWARDS = [("a headset", "헤드셋"), ("a pad", "패드"), ("a sneaker", "운동화"),
           ("a case", "폰케이스"), ("snacks", "간식팩"), ("a plushie", "인형"),
           ("a cap", "모자"), ("a keychain", "키링"), ("a sticker", "스티커"),
           ("a fridge", "냉장고")]

# per-world search tags (YouTube Shorts discovery in the US)
WORLD_TAGS = {
    "prison": ["jailbreak", "prisonescape", "obby"], "vault": ["bankheist", "vault", "gold"],
    "space": ["spacestation", "space", "zerogravity"], "volcano": ["lavaobby", "volcano", "lava"],
    "undersea": ["underwater", "submarine", "ocean"], "cyber": ["neoncity", "cyberpunk", "hacker"],
    "desert": ["pyramid", "desert", "treasure"], "ice": ["icefortress", "snow", "freeze"],
    "jungle": ["jungletemple", "jungle", "temple"], "sky": ["skyislands", "clouds", "glider"],
    "candy": ["candyfactory", "candy", "sweet"], "ghost": ["hauntedmansion", "ghost", "spooky"],
    "train": ["runawaytrain", "train", "speedrun"], "museum": ["museum", "heist", "art"],
    "sewer": ["sewer", "underground", "slime"], "lab": ["secretlab", "science", "experiment"],
    "casino": ["casinovault", "jackpot", "heist"], "hangar": ["hangar", "jet", "takeoff"],
    "clock": ["clocktower", "gears", "timing"], "robo": ["robotfactory", "robots", "factory"],
    "park": ["themepark", "ferriswheel", "fun"], "pirate": ["pirateship", "treasure", "ocean"],
    "hospital": ["abandonedhospital", "spooky", "night"], "dojo": ["ninja", "dojo", "training"],
    "school": ["schoolecape", "school", "classroom"], "mall": ["mall", "shopping", "blackfriday"],
    "mart": ["supermarket", "shopping", "sale"], "moon": ["moonbase", "moon", "space"],
    "bunker": ["bunker", "underground", "vault"],
}

WORLD_TAGS_KR = dict(prison="감옥탈출", vault="금고", space="우주", volcano="용암오비",
                     undersea="바다", cyber="네온시티", desert="피라미드", ice="설원",
                     jungle="정글신전", sky="하늘섬", candy="사탕공장", ghost="유령저택",
                     train="기차", museum="박물관", sewer="하수도", lab="연구소",
                     casino="카지노", hangar="격납고", clock="시계탑", robo="로봇공장",
                     park="놀이공원", pirate="해적선", hospital="폐병원", dojo="닌자",
                     school="학교", mall="쇼핑몰", mart="마트", moon="달", bunker="벙커")

QUESTIONS_EN = ["Would you survive this? Comment 1-10 👇", "Rate this escape 1-10 👇",
                "What would YOU do? Comment 👇", "Who is the real noob here? 👇",
                "Tag a friend who would fail this 👇", "Which trap got you? Comment 👇"]
QUESTIONS_KR = ["살아남을 수 있겠어? 1-10 댓글 👇", "탈출 점수 1-10 댓글 👇",
                "너라면 어땠을까? 댓글 👇", "누가 진짜 뉴비야? 👇",
                "같이 못 할 친구 태그 👇", "몇 번 함정에서 걸렸어? 댓글 👇",
                "이거 몇 점짜리 작전 같아? 👇", "다음 화 예상해 봐 👇",
                "너라면 여기서 포기했지 👇", "웃긴 장면 하나만 골라줘 👇"]

# 화마다 다른 도입·상황 한 줄 (설명글이 기계적으로 반복되지 않게)
OPENERS_EN = ["okay, this escalated fast", "no plan survived contact", "we were NOT ready for this",
              "the plan lasted four whole seconds", "peak noob behaviour, honestly",
              "this is why we can't have nice things", "chat, I can explain",
              "speedrun any%, wrong direction", "nobody approved this plan",
              "the budget was zero and it shows", "it worked. no idea how.",
              "one more try, probably"]
OPENERS_KR = ["이건 좀 심했다", "계획은 4초 만에 끝났다", "우린 준비가 안 됐어", "진짜 뉴비의 정석",
              "이래서 좋은 물건을 못 써", "설명할 수 있어", "속도만 3배", "아무도 허락 안 했는데",
              "예산 0원이라 그랬어", "완벽한 계획이었다", "됐다. 왜 됐는지는 몰라",
              "한 번만 더, 그랬다"]
NOTES_EN = ["{villain} had one job.", "{hero} found {prop} and called it a plan.",
            "{chapter} · goal: {goal} · success rate: zero",
            "The {place} run nobody asked for.",
            "Somebody handed {hero} a {prop}. That's the plot.",
            "{villain} is still not over this.",
            "Goal: {goal}. Outcome: total disaster.",
            "No map. No plan. One {prop}."]
NOTES_KR = ["이게 끝인 줄 알았지. {villain}도, 우리도.",
            "{prop} 하나로 이 난리",
            "{chapter} · 목표는 {goal} · 성공 확률 0",
            "아무도 요청하지 않은 {arc} 탈출",
            "{prop} 들고 계획이라고 했어",
            "아직도 정신 못 차린 {villain}",
            "목표는 {goal}. 결과는 대참사.",
            "지도 없음. 계획 없음. {prop} 하나."]

EMOJI = ["😱", "💀", "🤣", "🔥", "😭", "🚨", "🤯", "😳", "👀", "💥", "🫠", "🎯", "🧱", "⚡"]

# ================================================================ PPL catalogue
# US-market shopping items: gaming gear + Roblox-style items, real price points.
PPL_ITEMS = {
    "headset": dict(kr="게이밍 헤드셋", en="Gaming Headset", kr_price="49,000원", en_price="$39.99", icon="headset"),
    "controller": dict(kr="무선 컨트롤러", en="Wireless Controller", kr_price="59,000원", en_price="$44.99", icon="controller"),
    "sneaker": dict(kr="가벼운 스니커즈", en="Light-Up Sneakers", kr_price="59,000원", en_price="$49.99", icon="sneaker"),
    "phone": dict(kr="방수 폰케이스", en="Waterproof Phone Case", kr_price="15,900원", en_price="$12.99", icon="phone"),
    "snack": dict(kr="단백질바 12개", en="Protein Bar 12-Pack", kr_price="18,900원", en_price="$15.99", icon="snack"),
    "can": dict(kr="에너지드링크 6캔", en="Energy Drink 6-Pack", kr_price="12,900원", en_price="$9.99", icon="can"),
    "donut": dict(kr="도넛 10종 세트", en="Donut Box of 10", kr_price="12,900원", en_price="$11.99", icon="donut"),
    "tool": dict(kr="미니 공구 세트", en="Mini Tool Kit", kr_price="22,000원", en_price="$18.99", icon="tool"),
    "bloxy_cola": dict(kr="블록시 콜라 12캔", en="Bloxy Cola 12-Pack", kr_price="18,900원", en_price="$12.99", icon="can"),
    "rgb_mouse": dict(kr="RGB 게이밍 마우스", en="RGB Gaming Mouse", kr_price="39,000원", en_price="$24.99", icon="controller"),
    "mini_fridge": dict(kr="미니 냉장고", en="Mini Fridge for Gamers", kr_price="149,000원", en_price="$89.99", icon="snack"),
    "led_strip": dict(kr="LED 스트립 조명", en="RGB LED Strip Lights", kr_price="25,000원", en_price="$19.99", icon="phone"),
    "plush": dict(kr="로블록스 인형", en="Roblox Plushie", kr_price="29,000원", en_price="$21.99", icon="donut"),
    "gift_card": dict(kr="게임 기프트카드", en="Game Gift Card $25", kr_price="34,000원", en_price="$25.00", icon="sneaker"),
    "backpack": dict(kr="게이밍 백팩", en="Gamer Backpack", kr_price="69,000원", en_price="$49.99", icon="snack"),
    "water_bottle": dict(kr="스포츠 물병", en="Sports Water Bottle", kr_price="19,000원", en_price="$14.99", icon="can"),
    "keyboard": dict(kr="기계식 키보드", en="Mechanical Keyboard", kr_price="89,000원", en_price="$59.99", icon="controller"),
    "chair": dict(kr="게이밍 의자", en="Gaming Chair", kr_price="249,000원", en_price="$149.99", icon="tool"),
    "cap": dict(kr="로블록스 볼캡", en="Roblox Snapback Cap", kr_price="25,000원", en_price="$18.99", icon="headset"),
    "sticker": dict(kr="스티커 30장", en="Sticker Pack 30ct", kr_price="9,900원", en_price="$7.99", icon="donut"),
}

# ================================================================ title hooks
HOOKS_A_EN = [
    "WE ESCAPED {PLACE}?!", "BRO REALLY TRIED THAT", "SKILL ISSUE AT {PLACE}",
    "NOBODY EXPECTED THIS", "WE BROKE {PLACE}", "WAIT—WHY?!", "CERTIFIED NOOB MOMENT",
    "RIP MY ROBUX", "HE ACTUALLY DID IT?!", "HOLD MY BLOXY COLA", "THIS IS FINE. TOTALLY FINE.",
    "3 SECONDS TO ESCAPE", "THE DOOR WAS OPEN?!", "BRO'S COOKED", "NOPE. NOPE. NOPE.",
    "I'M BUILT DIFFERENT", "WE BALL AT {PLACE}", "L + RATIO", "CHAT, IS THIS REAL?",
    "THE {THING} HEIST", "FULL SPEED {PLACE}", "DON'T TRY THIS AT HOME", "ONE MORE TRY. PROBABLY.",
    "WORST ESCAPE EVER", "{VILLAIN} HAD ONE JOB", "WE LOST THE {THING}", "THAT'S CAP",
    "300 IQ, 3 SPEED", "THE {THING} IS GONE?!", "FREE {THING} GLITCH",
]
HOOKS_A_KR = [
    "{PLACE}에서 탈출?!", "쟤 진짜 했다", "{PLACE} 노답 탈출", "아무도 예상 못함",
    "{PLACE} 부쉈다", "잠깐—왜?!", "찐 뉴비 순간", "내 로벅스 돌려줘",
    "진짜 열렸어?!", "블록시 콜라 내려놔", "이건 괜찮아 완전 괜찮아",
    "3초 안에 탈출", "문이 열려 있었어?!", "쟤 이제 끝", "아니야 아니야",
    "나는 다르다", "{PLACE}에서 달린다", "이건 못 참지", "이거 실화야?",
    "{THING} 대소동", "{PLACE} 전속력", "집에서 하지 마세요", "한 번만 더, 아마",
    "최악의 탈출", "{VILLAIN} 일 하나 못함", "{THING} 잃어버림", "그건 뻥이야",
    "300 지능 3배속", "{THING}가 사라졌다?", "공짜 {THING} 꼼수",
]
HOOKS_B_EN = [
    "BESTIE, WRONG ADDRESS?!", "TRAPPED IN 3 SECONDS", "GIRL MATH ON {THING}",
    "THE {THING} TRAP", "NO WAY WE MADE IT", "OBSESSED WITH {PLACE}",
    "WAIT—WHY THO?!", "RIP MY ROBUX AGAIN", "SHE ACTUALLY DID IT?!",
    "HOLD MY SLUSHIE", "THIS IS FINE, BESTIE", "SPEEDRUN TRAP",
    "THE {THING} IS CRYING", "BRO IS COOKED", "NOPE. NOT TODAY.",
    "MAIN CHARACTER TRAP", "TRAPPED AT {PLACE}", "BESTIE SAID YOLO",
    "CHAT, IS THIS LEGIT?", "TRAP REVIEW INCOMING", "{VILLAIN} SAID WHAT?!",
    "{PLACE} TRAP PAIN", "ONE MORE TRY, BESTIE", "TRAP GONE WRONG",
    "CERTIFIED NOOB TRAPPER", "WE DROPPED THE {THING}", "THIS IS GIVING CHAOS",
    "VIBE CHECK FAILED", "FREE {THING}?!", "SLAY, I GUESS",
]
HOOKS_B_KR = [
    "주소 잘못 왔어?!", "3초 함정 탈출", "{THING} 계산은 이렇게",
    "{THING} 함정 대작전", "우리가 해냈어", "{PLACE}에 빠졌어",
    "왜 이래, 진짜?!", "내 로벅스 또?", "쟤 진짜 했네?!",
    "콜라 내려놔, 베프", "이건 괜찮아 베프", "스피드런 탈출",
    "{THING}가 운다", "쟤 진짜 끝났네", "오늘은 아니야",
    "주인공 탈출", "{PLACE}에서 탈출", "베프가 질렀어",
    "이거 뭐야 진짜?", "별점 1점 예정", "{VILLAIN} 뭐래?!",
    "{PLACE} 함정 지옥", "한 번만 더 베프", "함정 대참사",
    "찐 뉴비 탈출러", "{THING} 떨어뜨림", "완전 난장판",
    "분위기 파악 실패", "공짜 {THING}?!", "멋졌다, 인정",
]

# =============================================================== 25-line banks
# 1 where / 2 tool / 3 doubt / 4 door / 5 chased / 6 guard's snack / 7 bomb /
# 8 throw / 9 blast-open / 10 reward gag / 11 vehicle / 12 keys / 13 fuel /
# 14 that's for drinking / 15 punchline / 16 hazard / 17 wrong way / 18 stunt /
# 19 drone down / 20 portal / 21 jump / 22 warp / 23 land huh / 24 back at start /
# 25 subscribe.   {Place} {Gadget} ... are the sentence-initial forms.
BANK_A_EN = [
    ["Bro, not {place} again.", "{Place}?! Again?!", "We are NOT in {place}.",
     "Okay, {place}. Breathe.", "Nope. Not {place}."],
    ["Relax. I brought {gadget}.", "I got {gadget}. Chill.", "Step one: {gadget}.",
     "Trust me, {gadget} works.", "I have {gadget}. No plan."],
    ["Bro, that's {oddity}.", "{Gadget}? That's a toy.", "Skill issue, honestly.",
     "That's just {oddity}.", "Sus. Very sus."],
    ["And... the door is open.", "It's open. Don't ask.", "Door's open. We ball.",
     "No shot. It worked!", "Open! I'm built different."],
    ["Run! {villain} saw us!", "Move! {villain} is here!", "{Villain}?! RUN!",
     "He's behind us! Go!", "Nope. Nope. Run!"],
    ["He brought {snack}!", "{Villain} has {snack}.", "Snacks? Now?!",
     "He's eating {snack}. Rude.", "{Snack}? Now? Rude."],
    ["That's a BOMB, bro!", "Bro. That's a bomb.", "Bomb! That's a bomb!",
     "Why is it ticking?!", "That's cap. It's a bomb."],
    ["Hold my {fuel}.", "Throw it. Now.", "Yeet it, {villain}!", "Catch, {villain}!",
     "Say less. Yeet!"],
    ["BOOM! Door's open!", "That worked?! BOOM!", "Boom. Free door.",
     "Rip my Robux. Boom.", "GG! Door's open!"],
    ["{Reward}! Perfect.", "{Reward}. Called it.", "{Reward}. Worth it.",
     "{Reward}? I'll take it.", "Snacks plus {reward}."],
    ["Look! {vehicle}!", "{Vehicle}?! Up there?!", "We're taking {vehicle}.",
     "{Vehicle} or nothing.", "Over there! {vehicle}!"],
    ["Where are the keys?", "Keys? Anyone? Keys?", "No keys. Of course.",
     "Keys. Please say keys.", "I don't have keys."],
    ["{Fuel} and we're gone!", "{Fuel} is all we need!", "Fuel? {Fuel}!",
     "Pour in {fuel}!", "{Fuel}. Trust me."],
    ["That's for drinking!", "Bro, you DRINK that.", "That's a drink. Not fuel!",
     "That goes in your mouth!", "That's soda, not gas."],
    ["No. It's a rocket!", "Nope. Rocket mode.", "It's not a drink. BOOST.",
     "Watch this. Rocket!", "Soda is fuel. Science."],
    ["{Hazard}! Left side!", "Left! Go left!", "{Hazard} at ten o'clock!",
     "Left! LEFT!", "Duck! {hazard}!"],
    ["That's the wrong way!", "Bro, other left!", "Wrong way, genius.",
     "We went backwards!", "That's a wall, bro."],
    ["Full spin. Here we go!", "360! Hold on!", "Do a barrel roll!",
     "Stunt mode! Go!", "Flip it! Flip it!"],
    ["Drone down! Nice!", "Drone's down. LOL.", "You hit a drone?!",
     "That was personal.", "One drone. Zero problems."],
    ["There! The portal!", "Portal! Twelve o'clock!", "I see the portal!",
     "Portal's open. Go!", "Portal. Don't think."],
    ["Jump! JUMP!", "Go go go!", "Jump, bro!", "Into the portal!", "Last one's a noob!"],
    ["We're warping. Cool.", "Warp time, baby!", "Dimension hop! WOO!",
     "Hold onto something!", "Bye, dimension!"],
    ["We made it! ...Huh?", "Landed! ...Wait.", "Home! ...Oh no.", "Safe! ...Nope.",
     "We're back! ...Why?"],
    ["We're back in {place}.", "{Place}. Again. Cool.", "Same {place}. Great.",
     "It's {place} again.", "Full circle. Literally."],
    ["Subscribe or no door!", "Subscribe for free door!", "Like and the door opens!",
     "Comment DOOR to escape!", "Subscribe. Save a noob."],
]
BANK_A_KR = [
    ["또 {place}!", "{Place}에 또?!", "여기 {place} 맞아?!",
     "좋아, {place}. 가자.", "여기 {place} 아니야."],
    ["진정해. {gadget} 가져왔어.", "{gadget} 있으니까 괜찮아.", "1단계는 {gadget}.",
     "{gadget}면 다 돼.", "{gadget} 있고 계획 없어."],
    ["그거 {oddity}잖아.", "{gadget} 아니잖아.", "{gadget}? 그건 장난감.",
     "그냥 뉴비인데.", "그거 완전 {oddity}야."],
    ["그리고 문 열렸어.", "열렸어. 묻지 마.", "문 열렸어. 간다.",
     "열렸어?! 진짜?", "열렸다! 나는 다르다."],
    ["뛰어! {villain} 봤어!", "{villain} 왔다! 뛰어!", "{villain}?! 뛰어!",
     "뒤에 있어! 가!", "아니야 아니야. 뛰어!"],
    ["{snack} 들고 왔어!", "{villain} 간식 왔어.", "쫓기면서 {snack}?",
     "{snack}?! 지금?!", "쫓기는데 {snack} 먹어."],
    ["그거 폭탄이야!", "야. 그거 폭탄.", "폭탄! 폭탄이야!",
     "왜 째고 있어?!", "뻥이야. 폭탄이야."],
    ["내 {fuel} 들어.", "던져. 지금!", "{villain}아 받아!", "받아라, {villain}!",
     "말 안 해도 알아. 던져!"],
    ["펑! 문 열렸어!", "됐어?! 펑!", "펑. 공짜 문.",
     "로벅스 아깝다. 펑.", "GG! 문 열렸어!"],
    ["{reward}! 완벽해.", "{reward}. 예상대로.", "{reward}. 값어치 있네.",
     "{reward}? 나 좋아.", "간식 확보. {reward}."],
    ["위에 {vehicle} 있어!", "{vehicle}?! 저 위에?!", "봐, {vehicle}!",
     "{vehicle} 타고 간다.", "{vehicle} 아니면 안 가."],
    ["열쇠는 어디 있어?", "열쇠? 누구 있어?", "열쇠 없어. 당연하지.",
     "열쇠. 있어야 해.", "나 열쇠 없어."],
    ["{fuel} 하나면 돼!", "{fuel}만 있으면 가!", "연료? {fuel}!",
     "{fuel} 부어!", "{fuel}. 믿어봐."],
    ["그건 마시는 거야!", "야, 그건 마시는 거야.", "그건 음료야!",
     "그거 입에 넣는 거야!", "그건 탄산수야."],
    ["아니, 로켓이야!", "아니. 로켓 모드.", "음료 아냐. 부스터야.",
     "이거 봐. 로켓!", "탄산은 연료. 과학."],
    ["{hazard}! 왼쪽!", "왼쪽! 왼쪽!", "{hazard} 10시 방향!",
     "숙여!", "피해! {hazard}!"],
    ["그쪽 아니야!", "야, 반대쪽!", "길 잘못 갔어.", "뒤로 가고 있어!",
     "그건 벽이야."],
    ["360도! 간다!", "한 바퀴! 잡아!", "배럴롤! 간다!", "스턴트 모드! 가!",
     "뒤집어! 뒤집어!"],
    ["드론 떨어졌어!", "드론 다운. ㅋㅋ", "드론을 맞췄어?!", "그건 개인적인 거야.",
     "드론 하나. 끝."],
    ["저기! 포털!", "포털! 12시!", "포털 보여!", "포털 열렸어. 가!",
     "포털. 생각 마."],
    ["뛰어! 뛰어!", "가 가 가!", "뛰어!", "포털로!", "마지막은 뉴비!"],
    ["차원 이동. 멋져.", "워프 타임!", "차원 점프! 우!", "뭐든 잡아!",
     "잘 가, 차원!"],
    ["도착! …어?", "착륙! …잠깐.", "집이다! …아니야.", "안전! …아니네.",
     "돌아왔어! …왜?"],
    ["다시 {place}!", "{place}. 또. 좋네.", "또 {place}. 대단해.", "또 {place}야.",
     "완전 한 바퀴."],
    ["구독 안 하면 안 열려!", "구독하면 문 열림!", "좋아요 누르면 열려!",
     "댓글에 문 써!", "구독해. 뉴비 살려."],
]
BANK_B_EN = [
    ["Bestie, not {place}?", "{Place}?! Girl, WHY?", "We are NOT in {place}.",
     "Okay, {place}. Vibe check.", "This {place}?! No."],
    ["I brought {gadget}, duh.", "Relax, I have {gadget}.", "Girl math: {gadget}.",
     "Got {gadget}. We're fine.", "Step one, {gadget}. Duh."],
    ["That's {oddity}, bestie.", "Bestie, that's a toy.", "No shot that's {gadget}.",
     "That's giving nothing.", "Sus. I'm out."],
    ["Door's open. Slay.", "Open! Main character!", "It opened?! Obsessed.",
     "Door's open. Easy.", "No way. It worked?!"],
    ["Run! {villain} is here!", "{Villain}! Move, bestie!", "He saw us! Go!",
     "Not today, {villain}!", "Run first, scream later!"],
    ["{Villain} has {snack}?!", "Snacks? During a chase?", "He's eating {snack}.",
     "{Snack}? Prioritize, sir.", "Sir, this is a chase."],
    ["That's a bomb, bestie!", "Bomb. That's a bomb.", "Why is it ticking?!",
     "Nope, that's a bomb.", "That's not {snack}!"],
    ["Hold my {fuel}. Watch.", "Throw it! Yeet!", "Yeet it, sir!", "Catch, {villain}!",
     "Send it!"],
    ["BOOM! Cute door.", "That worked?! Slay.", "Boom. New door.",
     "Rip my Robux. Boom.", "GG, door."],
    ["Wait—{reward}?! Obsessed.", "{Reward}? For me?", "{Reward}. Worth it.",
     "Okay, {reward}. Nice.", "I deserve {reward}."],
    ["Bestie, {vehicle}!", "{Vehicle}?! Up there?", "We're taking {vehicle}.",
     "Look, {vehicle}!", "{Vehicle} or we walk."],
    ["Keys. Anyone? Hello?", "Where are the keys?", "No keys. Of course.",
     "Who has keys? Nobody?", "Keys would be nice."],
    ["{Fuel} and we fly!", "{Fuel}, bestie! Go!", "Fuel? {Fuel}!", "Pour the {fuel}!",
     "{Fuel} fixes everything."],
    ["That's a drink, bestie.", "Girl, you DRINK that.", "That's not fuel!",
     "That's for sipping.", "Do not pour that."],
    ["No. It's a rocket.", "Nope. Rocket. Watch.", "It's BOOST, bestie.",
     "Soda plus vibes. Rocket.", "Science, bestie."],
    ["Laser! Left, left!", "{Hazard}! Move!", "Duck, bestie!", "Left! Other left!",
     "Lasers. Of course."],
    ["That's the wrong way!", "Bestie, other left!", "Wrong way, genius.",
     "We're going backwards!", "That's a wall. RIP."],
    ["Spin! Hold my hair!", "360, bestie!", "Barrel roll! Go!", "Stunt mode. Slay.",
     "Flip it! Flip it!"],
    ["Drone down! Slay!", "Drone's down. LOL.", "You hit a drone?!",
     "That was personal.", "Bye, drone."],
    ["Portal! Over there!", "Bestie, the portal!", "I see the portal!",
     "Portal's open. Go!", "Portal. No thinking."],
    ["Jump! JUMP, bestie!", "Go go go!", "Jump! Don't look down!", "Into the portal!",
     "Last one's a noob!"],
    ["Warp mode, bestie!", "Dimension hop! Whee!", "Warping. So cool.",
     "Hold my {fuel}!", "Bye, dimension!"],
    ["We made it! ...Huh?", "Landed! ...Wait.", "Home! ...Oh no.", "Safe! ...Nope.",
     "We're back! ...Why?"],
    ["{Place}. Again. Bestie.", "It's {place} again.", "Same {place}. Rude.",
     "We looped. Great.", "Full circle, bestie."],
    ["Subscribe or I scream!", "Subscribe, bestie!", "Like and the door opens!",
     "Comment DOOR for luck!", "Subscribe. Be nice."],
]
BANK_B_KR = [
    ["또 {place}, 베프.", "{place}? 왜?!", "여기 {place} 아니야.",
     "{place} 또?! 싫어.", "좋아, {place}. 체크."],
    ["{gadget} 챙겼어, 당연히.", "괜찮아, {gadget} 있어.", "베프 계산: {gadget}.",
     "{gadget} 있어. 괜찮아.", "1단계, {gadget}. 뻔하지."],
    ["{oddity} 아냐, 베프.", "베프, 그건 장난감이야.", "{gadget}일 리 없어.",
     "이거 완전 별로야.", "수상해. 나 빠질래."],
    ["문 열렸어. 멋져.", "열렸어! 주인공 각.", "열렸어?! 완전 좋아.",
     "문 열렸어. 쉬워.", "진짜? 됐다고?!"],
    ["{villain} 저기!", "{villain}! 움직여!", "봤어! 가!",
     "오늘은 안 돼!", "먼저 뛰고 소리 질러!"],
    ["{villain} 간식 왔어.", "쫓기면서 {snack}?", "{snack} 먹고 있어.",
     "{snack}?! 우선순위 좀!", "지금 쫓는 중이잖아."],
    ["그거 폭탄이야, 베프!", "폭탄. 그거 폭탄.", "왜 째고 있어?!",
     "아니야, 그거 폭탄.", "그거 {snack} 아니야!"],
    ["내 {fuel} 들어!", "던져! 휙!", "휙 던져!", "받아, {villain}!", "그냥 보내!"],
    ["펑! 문 예쁘네.", "됐어?! 멋져.", "펑. 새 문.", "로벅스 아깝다. 펑.", "GG, 문아."],
    ["{reward}?! 완전 좋아.", "{reward}? 내 거?", "{reward}. 고생 값.",
     "좋아, {reward}. 나이스.", "{reward}. 내 거야."],
    ["베프, {vehicle}!", "{vehicle}?! 저 위에?", "{vehicle} 타고 가.",
     "봐, {vehicle}!", "{vehicle} 아니면 걸어."],
    ["열쇠. 누구? 어디?", "열쇠 어디 있어?", "열쇠 없어. 당연하지.",
     "열쇠 든 사람?", "열쇠 있으면 좋겠다."],
    ["{fuel} 하나면 날아!", "{fuel}, 베프! 가!", "연료? {fuel}!", "{fuel} 부어!",
     "{fuel}면 다 돼."],
    ["그건 음료야, 베프.", "야, 그건 마시는 거야.", "그건 연료 아냐!",
     "홀짝홀짝 마시는 거야.", "붓지 마."],
    ["아니야. 로켓이야.", "아니. 로켓. 봐.", "부스터야, 베프.", "탄산+감성. 로켓.",
     "과학이야, 베프."],
    ["레이저! 왼쪽!", "{hazard}! 움직여!", "숙여, 베프!", "왼쪽! 반대쪽!",
     "레이저. 당연하지."],
    ["그쪽 아니야!", "베프, 반대쪽!", "길 잘못 갔어.", "뒤로 가고 있어!",
     "그건 벽이야. 끝."],
    ["돌아! 머리 잡아!", "360, 베프!", "배럴롤! 가!", "스턴트 모드. 멋져.",
     "뒤집어! 뒤집어!"],
    ["드론 다운! 멋져!", "드론 다운. ㅋㅋ", "드론을 맞췄어?!", "그건 개인적이야.",
     "잘 가, 드론."],
    ["포털! 저기!", "베프, 포털!", "포털 보여!", "포털 열렸어. 가!",
     "포털. 생각 금지."],
    ["뛰어! 뛰어, 베프!", "가 가 가!", "뛰어! 아래 보지 마!", "포털로!",
     "마지막은 뉴비!"],
    ["워프 모드, 베프!", "차원 점프! 우!", "워프 중. 멋져.", "내 {fuel} 들어!",
     "잘 가, 차원!"],
    ["도착! …어?", "착륙! …잠깐.", "집이다! …아니야.", "안전! …아니네.",
     "돌아왔어! …왜?"],
    ["또 {place}, 베프.", "{place}?! 한 바퀴.", "또 {place}. 너무해.", "또 {place}!",
     "계속 반복. 좋네."],
    ["구독 안 하면 소리!", "구독해, 베프!", "좋아요 누르면 열려!",
     "댓글에 문 써!", "구독해. 착하게."],
]

BANKS = {("a", "en"): BANK_A_EN, ("a", "kr"): BANK_A_KR,
         ("b", "en"): BANK_B_EN, ("b", "kr"): BANK_B_KR}

# ================================================================ shopping links
LINKS_PATH = os.path.join(DATA, "shopping_links.json")
_DISCLOSURE_KR = ("이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.")
_DISCLOSURE_EN = ("Affiliate disclosure: this description contains affiliate links. "
                  "If you buy through them, the channel may earn a commission at no extra cost to you.")


def shopping_links():
    """the user's own Coupang Partners links (only rows that actually have a link)."""
    try:
        rows = json.load(open(LINKS_PATH, encoding="utf-8"))
    except Exception:
        return []
    return [r for r in rows if r.get("link")]


# ==================================================================== dialogue
SHORT_KR = dict(prison="감옥", vault="금고", space="우주", volcano="화산", undersea="바다",
                cyber="네온시티", desert="피라미드", ice="얼음성", jungle="신전", sky="하늘섬",
                candy="사탕공장", ghost="저택", train="기차", museum="박물관", sewer="하수도",
                lab="연구소", casino="카지노", hangar="격납고", clock="시계탑", robo="로봇공장",
                park="공원", pirate="해적선", hospital="병원", dojo="도장", school="학교",
                mall="쇼핑몰", mart="마트", moon="달", bunker="벙커")


def _cap(t):
    return t[:1].upper() + t[1:] if t else t


def _vars(channel, ep, season):
    w = WORLDS[season["world"]]
    key = season["world"]
    g = pick(GADGETS, channel, ep, "g")
    sn = pick(SNACKS, channel, ep, "s")
    f = pick(FUELS, channel, ep, "f")
    v = pick(VEHICLES, channel, ep, "v")
    h = pick(HAZARDS, channel, ep, "h")
    o = pick(ODDITIES, channel, ep, "o")
    rw = pick(REWARDS, channel, ep, "r")
    vv = dict(place=SHORT_EN[key], place_kr=SHORT_KR[key],
              gadget=g[0], gadget_kr=g[1], snack=sn[0], snack_kr=sn[1],
              fuel=f[0], fuel_kr=f[1], vehicle=v[0], vehicle_kr=v[1],
              hazard=h[0], hazard_kr=h[1], oddity=o[0], oddity_kr=o[1],
              reward=rw[0], reward_kr=rw[1],
              villain=season["villain_en"], villain_kr=season["villain_kr"],
              goal=season["goal_en"], goal_kr=season["goal_kr"])
    for k in ("place", "gadget", "snack", "fuel", "vehicle", "hazard", "oddity",
              "reward", "villain"):
        vv[_cap(k)] = _cap(vv[k])
    return vv


def _fill(text, v, lang):
    keys = ("place", "gadget", "snack", "fuel", "vehicle", "hazard", "oddity",
            "reward", "villain", "Place", "Gadget", "Snack", "Fuel", "Vehicle",
            "Hazard", "Oddity", "Reward", "Villain")
    if lang == "kr":
        return text.format(**{k: (v.get(k + "_kr", v.get(k, ""))) if not k[0].isupper()
                              else _cap(v.get(k.lower() + "_kr", v.get(k.lower(), "")))
                              for k in keys})
    return text.format(**{k: v.get(k, "") for k in keys})


def season_index(channel, ep):
    return (ep - 1) // 50 + 1


def _chapter(season, ep):
    return min(4, ((ep - 1) % 50) // 10)


def episode(channel, ep):
    ch = CHANNELS[channel]
    s = season_index(channel, ep)
    season = SEASONS[channel][s - 1]
    v = _vars(channel, ep, season)
    bank = BANKS[(channel, "en")], BANKS[(channel, "kr")]
    heroes = ch["hero"]
    lines = []
    for slot in range(1, 26):
        who = heroes[(slot - 1) % 2]
        k = R(channel, ep, slot).randrange(5)
        en = _fill(bank[0][slot - 1][k], v, "en")
        kr = _fill(bank[1][slot - 1][k], v, "kr")
        lines.append(dict(i=slot, who=who, en=en, kr=kr))
    w = WORLDS[season["world"]]
    chap = _chapter(season, ep)
    ppl = [season["ppl"][ep % 3], season["ppl"][(ep + 1) % 3], season["ppl"][(ep + 2) % 3]]
    ep_data = dict(
        ep=ep, channel=channel, season=s, theme=season["world"], world=season["world"],
        title_kr=_title(channel, ep, season, v, "kr"),
        title_en=_title(channel, ep, season, v, "en"),
        punch_kr=lines[14]["kr"], punch_en=lines[14]["en"],
        next_kr=f"다음 화: {_title(channel, min(1000, ep + 1), season, v, 'kr')}",
        next_en=f"Next: {_title(channel, min(1000, ep + 1), season, v, 'en')}",
        arc_kr=season["arc_kr"], arc_en=season["arc_en"],
        season_kr=f"시즌 {s} · {season['arc_kr']}", season_en=f"Season {s} · {season['arc_en']}",
        chapter_kr=season["chapters_kr"][chap], chapter_en=season["chapters_en"][chap],
        villain_kr=season["villain_kr"], villain_en=season["villain_en"],
        goal_kr=season["goal_kr"], goal_en=season["goal_en"],
        names_kr=ch["names_kr"], names_en=ch["names_en"],
        look=season["look"], ppl=ppl, lines=lines,
    )
    return ep_data


def _title(channel, ep, season, v, lang):
    """hook first, then the series number - unique for all 1,000 per channel."""
    hooks_en = HOOKS_A_EN if channel == "a" else HOOKS_B_EN
    hooks_kr = HOOKS_A_KR if channel == "a" else HOOKS_B_KR
    hooks = hooks_kr if lang == "kr" else hooks_en
    world = v["place"] if lang == "en" else v["place_kr"]
    thing = v["reward"] if lang == "en" else v["reward_kr"]
    if lang == "en" and thing.startswith(("a ", "an ")):
        thing = thing.split(" ", 1)[1]
    h = hooks[(ep * 7 + ep // 30) % len(hooks)]
    t = h.replace("{PLACE}", world.upper() if lang == "en" else world) \
         .replace("{THING}", thing.upper() if lang == "en" else thing) \
         .replace("{VILLAIN}", v["villain"].upper() if lang == "en" else v["villain_kr"])
    return f"{t} · EP.{ep:03d}" if lang == "en" else f"{t} · {ep}화"


TITLE_TAILS_EN = ["PT.2"]
TITLE_TAILS_KR = ["2탄"]


# ======================================================================= meta
def theme(channel, ep):
    """the full draw_stage theme dict for one episode (season world + episode accent)."""
    e = episode(channel, ep)
    w = WORLDS[e["world"]]
    r = R(channel, ep, "theme")
    def shift(c, k):
        return [max(0, min(255, int(x * k) + r.randint(-6, 6))) for x in c]
    k = 0.92 + 0.16 * ((ep * 7 + (0 if channel == "a" else 5)) % 5) / 5.0
    th = dict(
        wall={**w["wall"], "c1": shift(w["wall"]["c1"], k), "c2": shift(w["wall"]["c2"], k),
              "rim": shift(w["wall"].get("rim", (120, 200, 255)), k)},
        floor={**w["floor"], "c1": shift(w["floor"]["c1"], k),
               "c2": shift(w["floor"].get("c2", w["floor"]["c1"]), k),
               "line": shift(w["floor"].get("line", (120, 170, 220)), k)},
        sky=dict(w["sky"]), far=dict(w["far"]),
        propsA=[list(p) for p in w["propsA"]], propsB=[list(p) for p in w["propsB"]],
        ambient=list(w["ambient"]), accent=shift(w["accent"], k),
        accent2=shift(w["accent2"], k), hazard=w["hazard"],
        vehicle_label=(("ESCAPE RIDE", "탈출 차량") if channel == "a" else ("DELIVERY RIDE", "배달 차량")),
        hazard_label=("HAZARD!", "함정!"),
    )
    # shopping seasons get an on-set price-tag / sale prop
    if w["kr"] in ("쇼핑몰", "마트"):
        th["propsB"] = th["propsB"] + [["sale", 430, -600, 0.9, f"EP.{ep:03d}"]]
    return th


def series_info(channel):
    ch = CHANNELS[channel]
    return dict(series_kr=ch["series_kr"], series_en=ch["series_en"])


def playlist(channel, season):
    ch = CHANNELS[channel]
    s = SEASONS[channel][season - 1]
    return (f"{ch['series_kr']} · 시즌{season} {s['arc_kr']}",
            f"{ch['series_en']} · S{season:02d} {s['arc_en'].title()}")


def meta(channel, ep, base_url="", lang=None):
    """YouTube Shorts upload metadata: hook title, description, tags, playlist, shopping."""
    ch = CHANNELS[channel]
    e = episode(channel, ep)
    s = season_index(channel, ep)
    pf_kr, pf_en = playlist(channel, s)
    season = SEASONS[channel][s - 1]
    ppl = [PPL_ITEMS[i] for i in e["ppl"]]
    links = shopping_links()
    link = ""
    if links:
        it = links[(ep * 7 + (0 if channel == "a" else 3)) % len(links)]
        link = it.get("link", "")
    emoji = EMOJI[(ep * 5 + (0 if channel == "a" else 3)) % len(EMOJI)]
    bare_en = e["title_en"].split(" · EP.")[0]
    bare_kr = e["title_kr"].split(" · ")[0]
    t_en = f"{bare_en} {emoji} EP.{ep:03d}"
    if len(t_en) + 8 <= 60:
        t_en += " #shorts"
    t_kr = f"{bare_kr} {emoji} {ep}화"
    if len(t_kr) + 6 <= 60:
        t_kr += " #쇼츠"
    title_en, title_kr = t_en[:100], t_kr[:100]
    world_tags = WORLD_TAGS.get(e["world"], ["roblox"])
    base_en = ["roblox", "shorts", "robloxshorts", "robloxfunny", "robloxmemes",
               "noob", "obby", "plottwist"]
    if channel == "a":
        base_en += ["escape", "jailbreak", "lego"]
    else:
        base_en += ["twistending", "twist", "survival"]
    base_en += ["gaming"]
    seen, hashtags_en = set(), []
    for t in base_en + world_tags:
        t = t.replace(" ", "")
        if t and t not in seen:
            seen.add(t)
            hashtags_en.append("#" + t)
    hashtags_en = hashtags_en[:15]
    hashtags_kr = ["#로블록스", "#쇼츠", "#로블록스쇼츠", "#로블록스웃긴영상", "#로블록스밈",
                   "#뉴비", "#오비", "#반전", "#게임", "#웃긴영상", "#3배속", "#블록시"]
    hashtags_kr.append("#" + WORLD_TAGS_KR.get(e["world"], "로블록스"))
    hashtags_kr = [h for h in dict.fromkeys(hashtags_kr) if len(h) > 2][:15]
    question_en = pick(QUESTIONS_EN, channel, ep, "q")
    question_kr = pick(QUESTIONS_KR, channel, ep, "q")
    open_en = pick(OPENERS_EN, channel, ep, "open")
    open_kr = pick(OPENERS_KR, channel, ep, "open")
    _f = dict(villain=e["villain_en"], goal=e["goal_en"], chapter=e["chapter_en"],
              place=e["world"].replace("_", " ").title(),
              hero=e["names_en"][ch["hero"][0]],
              prop=PPL_ITEMS[e["ppl"][0]]["en"])
    _f_kr = dict(villain=e["villain_kr"], goal=e["goal_kr"], chapter=e["chapter_kr"],
                 arc=e["arc_kr"], hero=e["names_kr"][ch["hero"][0]],
                 prop=PPL_ITEMS[e["ppl"][0]]["kr"])
    note_en = pick(NOTES_EN, channel, ep, "note").format(**_f)
    note_kr = pick(NOTES_KR, channel, ep, "note").format(**_f_kr)
    hook_line_en = f"{emoji} {bare_en} — {open_en}"
    hook_line_kr = f"{emoji} {bare_kr} — {open_kr}"
    ch_url = "https://www.youtube.com/" + ch["handle"]
    desc_en = "\n".join([
        hook_line_en,
        f"EP.{ep:03d} · {note_en}",
        question_en,
        f"{ch['tagline_en']} New episode every day.",
        "",
        "👇 Gear we used in this chaos (affiliate link)",
        "[SHOPPING_LINK]",
        "",
        f"👉 Subscribe and the door opens: {ch_url}",
        "",
        " ".join(hashtags_en),
    ])
    desc_kr = "\n".join([
        hook_line_kr,
        f"EP.{ep:03d} · {note_kr}",
        question_kr,
        f"{ch['tagline_kr']} 매일 새 화 공개.",
        "",
        "👇 이 영상에 나온 아이템 (제휴 링크)",
        "[SHOPPING_LINK]",
        "",
        f"👉 구독하면 문이 열립니다: {ch_url}",
        "",
        " ".join(hashtags_kr),
    ]).replace("[SHOPPING_LINK]", link or "[SHOPPING_LINK]")
    if link:
        desc_en = desc_en.replace("[SHOPPING_LINK]", link)
        desc_kr = desc_kr.replace("[SHOPPING_LINK]", link)
    pinned_en = (f"POV: you're the noob who didn't subscribe 👀\n"
                 f"Gear in this video 👉 {link or '[SHOPPING_LINK]'}\n{_DISCLOSURE_EN}")
    pinned_kr = (f"구독 안 한 뉴비는 여기 앉아 👀\n"
                 f"영상 속 아이템 👉 {link or '[SHOPPING_LINK]'}\n{_DISCLOSURE_KR}")
    # Algorithm-optimized YouTube search tags (up to 480 chars within 500-char limit)
    algo_pool = [
        "roblox", "roblox shorts", "roblox funny", "roblox comedy",
        "roblox animation", "roblox story", "roblox noob", "roblox memes",
        "roblox obby", "gaming shorts", "funny gaming shorts", "roblox 2026",
        "noob vs pro", "roblox skit", "lego roblox", "shorts",
    ]
    if channel == "a":
        algo_pool += ["roblox escape", "roblox jailbreak", "noob escape club",
                      "prison escape roblox", "obby challenge"]
    else:
        algo_pool += ["roblox twist", "plot twist shorts", "twist trap blox",
                      "roblox trap", "funny survival"]
    algo_pool += [w.replace("_", " ") for w in world_tags]
    algo_pool += [e["world"].replace("_", " "), f"roblox {e['world'].replace('_', ' ')}"]
    algo_pool += [h.lstrip("#") for h in hashtags_en]
    algo_tags, tag_chars = [], 0
    seen_tags = set()
    for tg in algo_pool:
        tg = " ".join(str(tg).split()).strip()
        low = tg.lower()
        if not tg or low in seen_tags or len(tg) > 40:
            continue
        add_len = len(tg) + (1 if algo_tags else 0)
        if tag_chars + add_len > 480:
            continue
        seen_tags.add(low)
        algo_tags.append(tg)
        tag_chars += add_len
    return dict(
        channel=channel, channel_name=ch["handle_kr"], ep=ep, season=s,
        channel_handle=ch["handle"], channel_id=ch["cid"],
        channel_url="https://www.youtube.com/" + ch["handle"],
        channel_role_kr=ch["role_kr"], channel_role_en=ch["role_en"],
        series_kr=ch["series_kr"], series_en=ch["series_en"],
        title_en=title_en, title_kr=title_kr,
        description_en=desc_en, description_kr=desc_kr,
        hashtags_en=hashtags_en, hashtags_kr=hashtags_kr,
        tags=algo_tags,
        playlist_kr=pf_kr, playlist_en=pf_en,
        pinned_comment_en=pinned_en, pinned_comment_kr=pinned_kr,
        shopping=dict(slot="[SHOPPING_LINK]", link=link,
                      products=[dict(id=e["ppl"][i], en=PPL_ITEMS[e["ppl"][i]]["en"],
                                     kr=PPL_ITEMS[e["ppl"][i]]["kr"],
                                     price_en=PPL_ITEMS[e["ppl"][i]]["en_price"],
                                     price_kr=PPL_ITEMS[e["ppl"][i]]["kr_price"]) for i in range(3)],
                      disclosure_en=_DISCLOSURE_EN, disclosure_kr=_DISCLOSURE_KR),
        category_id="20", made_for_kids=False, default_language="en",
        publish_slots_kst=["09:00", "18:00"],
        thumbnail_text_en=e["title_en"], thumbnail_text_kr=e["title_kr"],
        files=dict(mp4=f"ep{ep:03d}.mp4", srt=f"ep{ep:03d}.srt",
                   thumb=f"ep{ep:03d}_thumb.png"),
    )


if __name__ == "__main__":
    import sys
    ch = sys.argv[1] if len(sys.argv) > 1 else "a"
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 1
    e = episode(ch, n)
    print(json.dumps(dict(title_en=e["title_en"], title_kr=e["title_kr"],
                          theme=e["theme"], season=e["season"]), ensure_ascii=False))
    for ln in e["lines"]:
        print(ln["i"], ln["who"], "|", ln["en"], "|", ln["kr"])
