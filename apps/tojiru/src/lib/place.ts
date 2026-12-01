/**
 * 回転したページに、見た目どおりの位置・向きで文字や画像を置くための座標変換。
 * PDF のページは /Rotate で「時計回りに」回して表示される。描くのは回す前の座標（ユーザー空間）なので、
 * 見た目の座標（左下原点、右が x・上が y）からユーザー空間へ変換し、文字の向きも回転に合わせる。
 */
export type Box = { x: number; y: number; w: number; h: number };

/** 回転後の見た目の幅・高さ */
export function visualSize(box: Box, rotation: number): [number, number] {
  return rotation % 180 === 0 ? [box.w, box.h] : [box.h, box.w];
}

/** 見た目の座標（vx, vy）→ ユーザー空間の座標 */
export function visualToUser(box: Box, rotation: number, vx: number, vy: number): [number, number] {
  const { x, y, w, h } = box;
  switch (((rotation % 360) + 360) % 360) {
    case 90:
      return [x + w - vy, y + vx];
    case 180:
      return [x + w - vx, y + h - vy];
    case 270:
      return [x + vy, y + h - vx];
    default:
      return [x + vx, y + vy];
  }
}

/** 見た目で「右向き」の文字を書くときの、ユーザー空間での文字の角度（反時計回り、度） */
export const textAngle = (rotation: number) => (((rotation % 360) + 360) % 360);

export type NumPos = 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left';

/**
 * ページ番号の文字列（幅 tw・高さ th）の左下（ベースライン）の見た目の座標。
 * margin は用紙の端から文字までの距離。
 */
export function numberAnchor(vw: number, vh: number, pos: NumPos, tw: number, th: number, margin: number): [number, number] {
  const [v, hpos] = pos.split('-') as ['top' | 'bottom', 'left' | 'center' | 'right'];
  const vx = hpos === 'left' ? margin : hpos === 'right' ? vw - margin - tw : (vw - tw) / 2;
  const vy = v === 'bottom' ? margin : vh - margin - th;
  return [vx, vy];
}

/**
 * 見た目の中心 (cx, cy) に、幅 w・高さ h の画像を見た目で angle 度（反時計回り）傾けて置くときの、
 * 画像の「回す前の左下の角」（drawImage の x, y）。drawImage は左下の角を中心に回す。
 */
export function centeredCorner(cx: number, cy: number, w: number, h: number, angleDeg: number): [number, number] {
  const a = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  // 角 → 中心のベクトル (w/2, h/2) を回したもの
  const dx = (w / 2) * cos - (h / 2) * sin;
  const dy = (w / 2) * sin + (h / 2) * cos;
  return [cx - dx, cy - dy];
}

/** ページ番号の書式 */
export type NumFormat = 'n' | 'n/total' | '-n-' | 'page-n' | 'p.n' | '(n)';

export const NUM_FORMATS: { id: NumFormat; label: string }[] = [
  { id: 'n', label: '1' },
  { id: 'n/total', label: '1 / 10' },
  { id: '-n-', label: '- 1 -' },
  { id: '(n)', label: '(1)' },
  { id: 'p.n', label: 'p. 1' },
  { id: 'page-n', label: 'Page 1' },
];

export function formatPageNumber(fmt: NumFormat, n: number, total: number): string {
  switch (fmt) {
    case 'n/total':
      return `${n} / ${total}`;
    case '-n-':
      return `- ${n} -`;
    case '(n)':
      return `(${n})`;
    case 'p.n':
      return `p. ${n}`;
    case 'page-n':
      return `Page ${n}`;
    default:
      return String(n);
  }
}

export type NumberingPlan = { index: number; text: string }[];

/**
 * どのページにどの番号を振るか。skipFirst なら 1 ページ目（表紙）には振らず、
 * countSkipped=false のときは 2 ページ目を start から数える。total は振る番号の最後。
 */
export function planNumbers(pageCount: number, o: { start: number; skipFirst: boolean; countSkipped: boolean; format: NumFormat }): NumberingPlan {
  const out: NumberingPlan = [];
  const first = o.skipFirst ? 1 : 0;
  const offset = o.skipFirst && !o.countSkipped ? -1 : 0;
  const last = pageCount - 1 + offset + o.start;
  for (let i = first; i < pageCount; i++) out.push({ index: i, text: formatPageNumber(o.format, i + offset + o.start, last) });
  return out;
}
