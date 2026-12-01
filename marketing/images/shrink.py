# make-images.mjs のあとに実行すると、PNG を 256 色に減色して容量を小さくする（見た目はほぼ同じ）。
# 実行: python3 marketing/images/shrink.py   （Pillow が必要）
import glob, os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
for f in sorted(glob.glob(os.path.join(here, '*.png'))):
    im = Image.open(f)
    if im.mode == 'P':
        continue
    im.convert('RGB').quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(f, optimize=True)
    print(os.path.basename(f), os.path.getsize(f) // 1024, 'KB')
