/**
 * 画像から QR コードを読み取る（jsQR を使う。Apache License 2.0, Copyright (c) Cosmo Wolfe）。
 * 中身のバイト列は UTF-8 として解釈し、だめなら Shift_JIS を試す。
 */
import jsQR from 'jsqr';

export type Decoded = { text: string; version: number; corners: { x: number; y: number }[] };

export function bytesToText(bytes: number[] | Uint8Array): string {
  const u8 = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(u8);
  } catch {
    try {
      return new TextDecoder('shift_jis').decode(u8);
    } catch {
      return new TextDecoder('utf-8').decode(u8);
    }
  }
}

type ImageLike = { data: Uint8ClampedArray; width: number; height: number };

export function decodeImageData(img: ImageLike): Decoded | null {
  const r = jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' });
  if (!r) return null;
  // jsQR は数字・英数字・漢字モードの部分も binaryData に入れるので、Byte モードだけなら binaryData を自前で UTF-8 として解釈する
  const onlyByte = r.chunks.every((c) => c.type === 'byte');
  const text = onlyByte ? bytesToText(r.binaryData) : r.data;
  const L = r.location;
  return { text, version: r.version, corners: [L.topLeftCorner, L.topRightCorner, L.bottomRightCorner, L.bottomLeftCorner] };
}
