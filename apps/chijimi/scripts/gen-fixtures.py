"""E2E 用のテスト画像を e2e/fixtures/ に作る（生成物はリポジトリに入れる）。
前提: Python 3 + Pillow + pillow-heif（pip install pillow pillow-heif）
使い方: npm run gen:fixtures
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter
import pillow_heif

pillow_heif.register_heif_opener()
out = Path(__file__).resolve().parent.parent / "e2e" / "fixtures"
out.mkdir(parents=True, exist_ok=True)
random.seed(7)


def photo(w, h):
    """写真らしい画像（グラデーション + 形 + ノイズ）。圧縮で容量が変わるように細部を入れる"""
    im = Image.new("RGB", (w, h))
    px = im.load()
    for y in range(h):
        for x in range(w):
            r = int(120 + 100 * math.sin(x / 97) * math.cos(y / 131))
            g = int(140 + 90 * math.sin((x + y) / 173))
            b = int(170 + 70 * math.cos(y / 89))
            n = random.randint(-22, 22)
            px[x, y] = (max(0, min(255, r + n)), max(0, min(255, g + n)), max(0, min(255, b + n)))
    d = ImageDraw.Draw(im)
    for i in range(40):
        x, y = random.randint(0, w), random.randint(0, h)
        s = random.randint(20, w // 6)
        d.ellipse([x, y, x + s, y + s], fill=(random.randint(0, 255), random.randint(0, 255), random.randint(0, 255)))
    # 左上に赤い印（向き・反転の確認用）
    d.rectangle([0, 0, w // 8, h // 8], fill=(230, 20, 20))
    return im.filter(ImageFilter.GaussianBlur(0.6))


def gps_exif(orientation=1):
    exif = Image.Exif()
    exif[0x010F] = "TestCam"  # Make
    exif[0x0110] = "Model X"  # Model
    exif[0x0112] = orientation
    exif[0x0132] = "2026:11:30 10:20:30"
    ifd = exif.get_ifd(0x8769)
    ifd[0x9003] = "2026:11:30 10:20:30"
    gps = exif.get_ifd(0x8825)
    gps[1] = "N"
    gps[2] = (35.0, 39.0, 29.16)
    gps[3] = "E"
    gps[4] = (139.0, 44.0, 28.8)
    return exif


# 1) 写真（JPEG・位置情報あり）2400×1600
p = photo(2400, 1600)
p.save(out / "photo-gps.jpg", quality=95, exif=gps_exif())

# 2) 縦向き（EXIF の向き=6: 時計回りに 90 度回して表示）。保存は 600×400、表示は 400×600
photo(600, 400).save(out / "rotated-exif6.jpg", quality=90, exif=gps_exif(6))

# 3) 透明な PNG 800×600（左半分が透明）
a = Image.new("RGBA", (800, 600), (40, 110, 220, 255))
ImageDraw.Draw(a).rectangle([0, 0, 399, 599], fill=(0, 0, 0, 0))
a.save(out / "alpha.png")

# 4) 写真の PNG 1200×800（PNG→JPEG で大きく小さくなる）
photo(1200, 800).save(out / "photo.png")

# 5) HEIC 640×480
photo(640, 480).save(out / "sample.heic", quality=80)

# 6) 画像ではないファイル
(out / "not-image.txt").write_text("これは画像ではありません\n", encoding="utf-8")

for f in sorted(out.iterdir()):
    print(f.name, f.stat().st_size)
