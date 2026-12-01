"""E2E 用のテスト PDF・画像を e2e/fixtures/ に作る（Python + pypdf + Pillow）。
使い方: npm run gen:fixtures
"""
import io
import os
import random

from PIL import Image, ImageDraw
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, DecodedStreamObject, DictionaryObject, NameObject, NumberObject

OUT = os.path.join(os.path.dirname(__file__), '..', 'e2e', 'fixtures')
os.makedirs(OUT, exist_ok=True)
A4 = (595.28, 841.89)


def font_res(w):
    font = DictionaryObject({
        NameObject('/Type'): NameObject('/Font'),
        NameObject('/Subtype'): NameObject('/Type1'),
        NameObject('/BaseFont'): NameObject('/Helvetica'),
        NameObject('/Encoding'): NameObject('/WinAnsiEncoding'),
    })
    return DictionaryObject({NameObject('/Font'): DictionaryObject({NameObject('/F1'): w._add_object(font)})})


def text_page(w, size, label, color):
    page = w.add_blank_page(width=size[0], height=size[1])
    r, g, b = color
    ops = (
        f'{r} {g} {b} rg 0 {size[1] - 60:.2f} {size[0]:.2f} 60 re f '
        f'0 0 0 rg BT /F1 64 Tf 60 {size[1] / 2:.2f} Td ({label}) Tj ET '
        f'BT /F1 14 Tf 60 {size[1] / 2 - 40:.2f} Td (Tojiru test fixture) Tj ET'
    )
    cs = DecodedStreamObject()
    cs.set_data(ops.encode('latin-1'))
    page[NameObject('/Resources')] = font_res(w)
    page[NameObject('/Contents')] = w._add_object(cs)
    return page


def save(w, name):
    with open(os.path.join(OUT, name), 'wb') as f:
        w.write(f)


COLORS = [(0.85, 0.2, 0.2), (0.2, 0.6, 0.3), (0.2, 0.35, 0.85), (0.9, 0.6, 0.1), (0.5, 0.3, 0.7), (0.2, 0.6, 0.7)]

# 1) A4 縦 3 ページ
w = PdfWriter()
for i in range(3):
    text_page(w, A4, f'Page {i + 1}', COLORS[i])
w.add_metadata({'/Title': 'Sample A4', '/Author': 'Tojiru Test'})
save(w, 'a4-3p.pdf')

# 2) 横向き 2 ページ
w = PdfWriter()
for i, lab in enumerate(['Land A', 'Land B']):
    text_page(w, (A4[1], A4[0]), lab, COLORS[3 + i])
save(w, 'land-2p.pdf')

# 3) しおり付き 6 ページ
w = PdfWriter()
for i in range(6):
    text_page(w, A4, f'Chapter page {i + 1}', COLORS[i])
w.add_outline_item('第1章 はじめに', 0)
w.add_outline_item('第2章 方法', 2)
w.add_outline_item('第3章 結果', 4)
save(w, 'chapters-6p.pdf')

# 4) /Rotate 90 が付いたページ
w = PdfWriter()
p = text_page(w, A4, 'Rotated', COLORS[1])
p[NameObject('/Rotate')] = NumberObject(90)
save(w, 'rotated.pdf')

# 5) パスワード付き（開くパスワード: tojiru）
w = PdfWriter()
for i in range(2):
    text_page(w, A4, f'Secret {i + 1}', COLORS[i])
w.encrypt(user_password='tojiru', owner_password='owner-pass', algorithm='AES-128')
save(w, 'secret.pdf')

# 6) 大きな写真（高画質 JPEG）が入ったスキャン風の PDF（軽量化の確認用）
random.seed(7)
img = Image.new('RGB', (1200, 1700), 'white')
d = ImageDraw.Draw(img)
for _ in range(500):
    x, y = random.randint(0, 1200), random.randint(0, 1700)
    rr = random.randint(10, 120)
    d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(random.randint(0, 255), random.randint(0, 255), random.randint(0, 255)))
noise = Image.effect_noise((1200, 1700), 40).convert('RGB')
img = Image.blend(img, noise, 0.25)
buf = io.BytesIO()
img.save(buf, 'PDF', resolution=150, quality=95)
with open(os.path.join(OUT, 'scan.pdf'), 'wb') as f:
    f.write(buf.getvalue())

# 7) 画像: 横長 JPEG・縦長 PNG・EXIF の向きが 6 の JPEG
im = Image.new('RGB', (1200, 800), (40, 110, 180))
ImageDraw.Draw(im).rectangle([0, 0, 600, 800], fill=(220, 60, 60))
im.save(os.path.join(OUT, 'photo.jpg'), quality=90)
im = Image.new('RGBA', (600, 900), (30, 160, 90, 255))
ImageDraw.Draw(im).rectangle([0, 0, 600, 300], fill=(240, 200, 40, 255))
im.save(os.path.join(OUT, 'tall.png'))
# 保存されている画素は横長（800×600）。向き 6（90 度回して表示）なので見た目は縦長 600×800
im = Image.new('RGB', (800, 600), (200, 200, 200))
ImageDraw.Draw(im).rectangle([0, 0, 400, 600], fill=(220, 30, 30))
exif = Image.Exif()
exif[0x0112] = 6
im.save(os.path.join(OUT, 'exif6.jpg'), quality=90, exif=exif.tobytes())

# 8) PDF ではないファイル・壊れた PDF
with open(os.path.join(OUT, 'not-pdf.txt'), 'w') as f:
    f.write('これは PDF ではありません\n')
with open(os.path.join(OUT, 'broken.pdf'), 'wb') as f:
    f.write(b'%PDF-1.4\n%garbage only\n1 0 obj << /Type /Catalog >>\n%%EOF\n')

for n in sorted(os.listdir(OUT)):
    print(n, os.path.getsize(os.path.join(OUT, n)))
r = PdfReader(os.path.join(OUT, 'chapters-6p.pdf'))
print('outline', [o.title for o in r.outline])
