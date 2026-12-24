"""
把 Codex 畫的角色圖去掉白底（從四邊往內把相連的白色變透明），縮成 400×400。
repo 根目錄執行：python mandarin/arcade/tools/cutout.py           # 全部
                  python mandarin/arcade/tools/cutout.py 主角 木板  # 只做指定的
原圖（白底）在 images/raw/，去背後的圖在 images/（網站用這個）。raw 不進 repo。
"""
import sys
from collections import deque
from pathlib import Path

from PIL import Image

D = Path(__file__).resolve().parent.parent / 'images'
RAW = D / 'raw'
SIZE = 400
# 被圖案圍起來、碰不到邊的白色區域：從這些點（比例）往外挖
HOLES = {'終點': [(0.5, 0.55), (0.5, 0.35)]}


def cut(src: Path, dst: Path):
    im = Image.open(src).convert('RGBA')
    w, h = im.size
    px = im.load()

    def white(p):
        r, g, b, _ = p
        return r > 236 and g > 236 and b > 236

    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    for fx, fy in HOLES.get(src.stem, []):   # 圖中間被圍起來的白色（例：拱門中間）也要挖空
        q.append((int(w * fx), int(h * fy)))
    while q:
        x, y = q.popleft()
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        if not white(px[x, y]):
            continue
        px[x, y] = (255, 255, 255, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                q.append((nx, ny))
    # 邊緣半透明一點，比較不會有白邊
    a = im.getchannel('A')
    from PIL import ImageFilter
    a = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    im.putalpha(a)
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    s = max(im.size)
    sq = Image.new('RGBA', (s, s), (255, 255, 255, 0))
    sq.paste(im, ((s - im.width) // 2, (s - im.height) // 2))
    sq = sq.resize((SIZE, SIZE), Image.LANCZOS)
    sq.save(dst, 'WEBP', quality=85, method=6)


if __name__ == '__main__':
    RAW.mkdir(exist_ok=True)
    only = set(sys.argv[1:])
    # gen_cards 存在 images/ 的白底圖先搬到 raw/
    for p in D.glob('*.webp'):
        r = RAW / p.name
        if not r.exists():
            p.replace(r)
    for r in sorted(RAW.glob('*.webp')):
        if only and r.stem not in only:
            continue
        cut(r, D / r.name)
        print('去背：', r.stem)
