# 4 上南一 6～10 單元（期末前）共用：示範藍字、答案收集、數線圖、小數定位板
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "scripts"))
from lib import *
import lib
import figs

ANS = {}


def ans(key, *lines):
    ANS.setdefault(key, []).extend(lines)


def E(s):
    """示範用的藍字答案（含括號）"""
    return ("（", (s, "ex"), "）")


def check(cond, msg):
    assert cond, msg


def H(text):
    """同一頁裡的小標題（頁首用 title()）"""
    return para((text, "b"), size=15, before=8, after=2, keep=True)


def P(*parts, indent=0.4, size=13, after=3, keep=False):
    return para(*parts, size=size, indent=indent, after=after, keep=keep)


def room(n, pt=12):
    """留計算空間"""
    for _ in range(n): spacer(pt)


def numline(lo, hi, parts, marks, labels=None, unit=2.4):
    """數線：lo～hi，每個整數之間平分成 parts 格；marks＝[(值, 字)] 畫箭頭和字；labels＝要寫在下面的整數"""
    L = (hi - lo) * unit
    cv = figs.Canvas(L + 1.6, 2.4, 0.8, 0.9)
    cv.line((0, 0), (L, 0), 0.035)
    for i in range((hi - lo) * parts + 1):
        x = i * unit / parts
        big = i % parts == 0
        cv.line((x, -0.22 if big else -0.12), (x, 0.22 if big else 0.12), 0.03 if big else 0.018)
        if big and (labels is None or lo + i // parts in labels):
            cv.text((x, -0.55), str(lo + i // parts), 11)
    for v, ch in marks:
        x = (v - lo) * unit
        cv.line((x, 0.35), (x, 0.9), 0.025)
        cv.line((x, 0.35), (x - 0.12, 0.55), 0.025); cv.line((x, 0.35), (x + 0.12, 0.55), 0.025)
        cv.text((x, 1.2), ch, 12)
    return cv.save()


def dec_board(nums, size=15):
    """小數定位板：個位｜．｜十分位｜百分位，nums＝[(標籤, '2.04' 或 '')]"""
    t = lib.doc.add_table(rows=len(nums) + 1, cols=5)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    borders(t, sz=6, color="808080")
    for j, h in enumerate(["", "個位", "", "十分位", "百分位"]):
        cell_text(t.cell(0, j), h, size=10, fill=GE if h else None)
    for i, (lab, s) in enumerate(nums, 1):
        cell_text(t.cell(i, 0), lab, size=13)
        if s:
            a, b = s.split(".")
            vals = [a, "．", b[0], b[1] if len(b) > 1 else ""]
        else:
            vals = ["", "．", "", ""]
        for j, v in enumerate(vals, 1):
            cell_text(t.cell(i, j), v, size=size, color=EX if lab.startswith("示範") else None)
        row_h(t.rows[i], 0.85)
    for r in t.rows:
        r.cells[0].width = Cm(2.6); r.cells[2].width = Cm(0.6)
        for j in (1, 3, 4): r.cells[j].width = Cm(1.5)
    no_split(t)
    spacer()
    return t


def kmtable(rows, ex=False):
    """公里｜公尺 兩欄直式（rows＝[(符號, 公里, 公尺, 下面畫線)]）"""
    t = lib.doc.add_table(rows=len(rows) + 1, cols=3)
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    borders(t, sz=4, color="BFBFBF")
    for j, h in enumerate(["", "公里", "公尺"]):
        cell_text(t.cell(0, j), h, size=11, fill=GE if h else None)
    for i, (op, a, b, line) in enumerate(rows, 1):
        for j, v in enumerate((op, a, b)):
            cell_text(t.cell(i, j), v, size=15, color=EX if ex else None)
            if line: cell_border(t.cell(i, j), bottom=(18, "000000"))
        row_h(t.rows[i], 0.8)
    for r in t.rows:
        r.cells[0].width = Cm(0.9); r.cells[1].width = Cm(1.8); r.cells[2].width = Cm(2.2)
    no_split(t)
    spacer()
    return t


def dgrid(rows, n=5, ex=False):
    """小數直式（沒有萬千百表頭）：d 字串含小數點，靠右對齊、位數不夠右邊補空白"""
    return vgrid(n, [dict(r, ex=ex) if ex else r for r in rows], header=False, h=0.75, size=16, cw=0.8)
