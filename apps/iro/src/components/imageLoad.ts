/**
 * 画像ファイルを読み込んで、縮小した ImageData にする（ブラウザ内だけで処理）。
 */
export async function loadImageData(file: Blob, maxSide: number): Promise<{ data: ImageData; url: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, w, h);
    return { data: g.getImageData(0, 0, w, h), url };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}
