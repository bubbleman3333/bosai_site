/**
 * 証明写真のサイズ（各申請先が公表している規格を参考にした目安）と、印刷する用紙。
 * 申請の可否は申請先の基準で決まるため、画面とページでは「申請先の最新の案内を確認」と必ず添える。
 * 寸法はすべて mm（w: 横、h: 縦）。
 */

export type Range = [number, number];

export type PhotoSpec = {
  id: string;
  /** 一覧に出す名前 */
  name: string;
  /** 短い名前（面付けのサイズ表記・ファイル名の説明） */
  short: string;
  group: 'japan' | 'exam' | 'visa' | 'custom';
  w: number;
  h: number;
  /** 顔の縦の長さ（頭頂からあごまで）の目安（mm）。無ければ写真の高さから目安を出す */
  head?: Range;
  /** 頭頂から写真の上端までの余白の目安（mm） */
  top?: Range;
  /** 規格の出典（機関名と資料名。URL は書かない） */
  source: string;
  /** 補足（撮影からの期間・背景など） */
  note: string;
};

/** 申請の可否について、どの画面にも添える注意書き */
export const SPEC_DISCLAIMER = '寸法と顔の大きさは各機関の公表している規格を参考にした目安です。受け付けられるかどうかは申請先の基準で決まります。申請先の最新の案内を確認してください。';

export const SPECS: PhotoSpec[] = [
  {
    id: 'rirekisho',
    name: '履歴書',
    short: '履歴書',
    group: 'japan',
    w: 30,
    h: 40,
    source: '厚生労働省「履歴書様式例」（写真欄 縦 36〜40 mm・横 24〜30 mm）、JIS 規格の様式例',
    note: '一般的な履歴書の写真欄は縦 40 × 横 30 mm です。用紙の写真欄の大きさを確認してください。3 か月以内に撮影したものが目安です。',
  },
  {
    id: 'passport',
    name: 'パスポート',
    short: 'パスポート',
    group: 'japan',
    w: 35,
    h: 45,
    head: [32, 36],
    top: [2, 6],
    source: '外務省「パスポート申請用写真の規格」（縦 45 × 横 35 mm、頭頂からあごまで 34 mm ± 2 mm、頭頂から上端まで 4 mm ± 2 mm）',
    note: '6 か月以内に撮影、無帽・正面・無背景（淡い色の無地）。影や加工にも細かい基準があります。',
  },
  {
    id: 'mynumber',
    name: 'マイナンバーカード',
    short: 'マイナンバー',
    group: 'japan',
    w: 35,
    h: 45,
    head: [32, 36],
    top: [2, 6],
    source: '地方公共団体情報システム機構（J-LIS）「マイナンバーカード総合サイト」の顔写真の規格（縦 4.5 × 横 3.5 cm）。顔の大きさはパスポートの規格を目安にしています',
    note: '6 か月以内に撮影、無帽・正面・無背景。スマホやパソコンでの申請は、紙に印刷せず画像を送ります。',
  },
  {
    id: 'menkyo',
    name: '運転免許証',
    short: '運転免許',
    group: 'japan',
    w: 24,
    h: 30,
    source: '警察庁・各都道府県警察の運転免許の申請写真の案内（縦 3.0 × 横 2.4 cm）',
    note: '6 か月以内に撮影、無帽・正面・上三分身・無背景。更新では会場で撮影する場合が多いので、持参が必要かを確認してください。',
  },
  {
    id: 'zairyu',
    name: '在留カード',
    short: '在留カード',
    group: 'japan',
    w: 30,
    h: 40,
    source: '出入国在留管理庁「提出写真の規格」（縦 4 × 横 3 cm）',
    note: '3 か月以内に撮影、無帽・正面・無背景。16 歳未満の方は写真の提出が不要な場合があります。',
  },
  {
    id: 'juken-40',
    name: '受験票・資格試験（4 × 3 cm）',
    short: '受験票 4×3',
    group: 'exam',
    w: 30,
    h: 40,
    source: '各試験の受験案内（多くの国家試験・検定で縦 4 × 横 3 cm）',
    note: '試験ごとに大きさ・撮影時期・裏面の記入が決まっています。受験案内を確認してください。',
  },
  {
    id: 'juken-45',
    name: '受験票・願書（4.5 × 3.5 cm）',
    short: '受験票 4.5×3.5',
    group: 'exam',
    w: 35,
    h: 45,
    source: '各試験・学校の募集要項（縦 4.5 × 横 3.5 cm を指定する試験・願書の例）',
    note: '入試の願書は学校ごとに大きさが違います。募集要項を確認してください。',
  },
  {
    id: 'juken-30',
    name: '受験票（3 × 2.4 cm）',
    short: '受験票 3×2.4',
    group: 'exam',
    w: 24,
    h: 30,
    source: '各試験の受験案内（縦 3 × 横 2.4 cm を指定する試験の例）',
    note: '試験ごとに大きさが決まっています。受験案内を確認してください。',
  },
  {
    id: 'visa-us',
    name: 'ビザ（2 × 2 インチ・51 × 51 mm）',
    short: 'ビザ 51×51',
    group: 'visa',
    w: 51,
    h: 51,
    head: [25, 35],
    source: '米国国務省の査証用写真の規格（2 × 2 インチ、あごから頭頂まで 1〜1⅜ インチ）',
    note: '6 か月以内に撮影、白またはオフホワイトの背景、眼鏡は外します。多くはオンライン申請で画像も提出します。',
  },
  {
    id: 'visa-50',
    name: 'ビザ・各国の申請（50 × 50 mm）',
    short: 'ビザ 50×50',
    group: 'visa',
    w: 50,
    h: 50,
    source: '各国大使館・領事館の査証申請の案内（50 × 50 mm を指定する国の例）',
    note: '国ごとに大きさ・背景色・顔の大きさが違います。大使館の案内を確認してください。',
  },
  {
    id: 'visa-cn',
    name: 'ビザ（48 × 33 mm）',
    short: 'ビザ 48×33',
    group: 'visa',
    w: 33,
    h: 48,
    head: [28, 33],
    source: '中国ビザ申請サービスセンターの写真の案内（縦 48 × 横 33 mm、頭頂からあごまで 28〜33 mm）',
    note: '白い背景、6 か月以内に撮影。案内は変わることがあるので確認してください。',
  },
  {
    id: 'shuukatsu',
    name: '就活・エントリーシート（4 × 3 cm）',
    short: '就活 4×3',
    group: 'exam',
    w: 30,
    h: 40,
    source: '一般的なエントリーシート・履歴書の写真欄（縦 4 × 横 3 cm）',
    note: '企業ごとに指定がある場合があります。Web で提出するときは「写真 1 枚を保存」で画像にできます。',
  },
];

export const CUSTOM_ID = 'custom';

/** 自由サイズ（mm）の範囲 */
export const CUSTOM_MIN = 10;
export const CUSTOM_MAX = 120;

export function clampMm(v: number, def: number): number {
  if (!Number.isFinite(v)) return def;
  return Math.min(CUSTOM_MAX, Math.max(CUSTOM_MIN, Math.round(v * 10) / 10));
}

export function customSpec(w: number, h: number): PhotoSpec {
  const W = clampMm(w, 30);
  const H = clampMm(h, 40);
  return {
    id: CUSTOM_ID,
    name: `自由サイズ（${fmt(W)} × ${fmt(H)} mm）`,
    short: '自由サイズ',
    group: 'custom',
    w: W,
    h: H,
    source: '申請先の案内で指定された大きさを入力してください',
    note: '横と縦を mm で入力します（10〜120 mm）。',
  };
}

export const fmt = (n: number) => (Math.round(n * 10) / 10).toString();

export function findSpec(id: string, custom: { w: number; h: number }): PhotoSpec {
  if (id === CUSTOM_ID) return customSpec(custom.w, custom.h);
  return SPECS.find((s) => s.id === id) ?? SPECS[0];
}

/** 頭頂とあごのガイド（mm、写真の上端から）。規格に無いときは写真の高さから目安を出す */
export function headGuide(s: PhotoSpec): { top: Range; chin: Range; estimated: boolean } {
  if (s.head && s.top) return { top: s.top, chin: [s.top[0] + s.head[0], s.top[1] + s.head[1]], estimated: false };
  if (s.head) {
    // 頭頂の余白が無い規格: 顔が中央よりやや上に来るように置く
    const mid = (s.h - (s.head[0] + s.head[1]) / 2) * 0.42;
    const top: Range = [Math.max(1, mid - 2), mid + 2];
    return { top, chin: [top[0] + s.head[0], top[1] + s.head[1]], estimated: true };
  }
  // 目安: 頭頂は上端から高さの 8〜15%、顔の長さは高さの 55〜68%
  const top: Range = [s.h * 0.08, s.h * 0.15];
  return { top, chin: [top[0] + s.h * 0.55, top[1] + s.h * 0.68], estimated: true };
}

export function specLabel(s: PhotoSpec): string {
  return `${s.short} 縦${fmt(s.h)}×横${fmt(s.w)}mm`;
}

export type Paper = { id: string; name: string; w: number; h: number };

export const PAPERS: Paper[] = [
  { id: 'l', name: 'L 判（89 × 127 mm）', w: 89, h: 127 },
  { id: '2l', name: '2L 判（127 × 178 mm）', w: 127, h: 178 },
  { id: 'hagaki', name: 'はがき（100 × 148 mm）', w: 100, h: 148 },
  { id: 'a4', name: 'A4（210 × 297 mm）', w: 210, h: 297 },
];

export const findPaper = (id: string) => PAPERS.find((p) => p.id === id) ?? PAPERS[0];

/** mm → px（dpi 指定）。端数は四捨五入 */
export const mmToPx = (mm: number, dpi: number) => Math.round((mm / 25.4) * dpi);
/** px → mm */
export const pxToMm = (px: number, dpi: number) => (px / dpi) * 25.4;

/** 印刷に十分な解像度の目安 */
export const DPI_GOOD = 300;
export const DPI_MIN = 200;

export type DpiLevel = 'good' | 'fair' | 'low';
export function dpiLevel(dpi: number): DpiLevel {
  if (dpi >= DPI_GOOD) return 'good';
  if (dpi >= DPI_MIN) return 'fair';
  return 'low';
}
