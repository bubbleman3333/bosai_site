/**
 * 不動産の換算: 坪単価 ⇔ 平米単価、畳数 ⇔ 平米、土地の広さの例え。
 * 1 坪 = 400/121 m²（≈ 3.30579 m²）を厳密に使う。
 */
import { type Q, div, mul, q } from './rational.ts';
import { TATAMI, TSUBO } from './units.ts';

/** 坪単価（円/坪）→ 平米単価（円/m²） */
export const tsuboToM2Price = (perTsubo: Q) => div(perTsubo, TSUBO);
/** 平米単価（円/m²）→ 坪単価（円/坪） */
export const m2ToTsuboPrice = (perM2: Q) => mul(perM2, TSUBO);

export const tsuboToM2 = (t: Q) => mul(t, TSUBO);
export const m2ToTsubo = (m: Q) => div(m, TSUBO);

export const tatamiArea = (id: string) => (TATAMI.find((t) => t.id === id) ?? TATAMI[0]).area;
export const jouToM2 = (n: Q, type: string) => mul(n, tatamiArea(type));
export const m2ToJou = (m: Q, type: string) => div(m, tatamiArea(type));

/** 広さの例え（大きさは一般的な規格。施設によって違う） */
export const LANDMARKS: { id: string; name: string; area: Q; basis: string }[] = [
  { id: 'parking', name: '駐車場 1 台分', area: q('12.5'), basis: '2.5 m × 5 m' },
  { id: 'tennis', name: 'テニスコート（ダブルス）', area: q('260.7569'), basis: '23.77 m × 10.97 m（ラインの内側）' },
  { id: 'volley', name: 'バレーボールコート', area: q('162'), basis: '18 m × 9 m' },
  { id: 'basket', name: 'バスケットボールコート', area: q('420'), basis: '28 m × 15 m' },
  { id: 'pool', name: '学校の 25 m プール', area: q('325'), basis: '25 m × 13 m（7 コース）' },
  { id: 'soccer', name: 'サッカーのピッチ', area: q('7140'), basis: '105 m × 68 m（国際試合の推奨）' },
  { id: 'dome', name: '東京ドーム', area: q('46755'), basis: '建築面積 46,755 m²（よく使われる値）' },
];

/** 間取りの目安（帖数から、ひとり暮らし〜家族向けの部屋のイメージ） */
export const ROOM_HINTS: { jou: number; text: string }[] = [
  { jou: 4.5, text: '4.5 畳: ベッドと机でほぼいっぱい。書斎・子ども部屋の小さめ' },
  { jou: 6, text: '6 畳: ひとり暮らしのワンルームでよくある広さ。シングルベッド＋ソファ' },
  { jou: 8, text: '8 畳: ダブルベッドの寝室、ゆったりしたワンルーム' },
  { jou: 10, text: '10 畳: 2〜3 人のリビング、ダイニングテーブルが置ける' },
  { jou: 12, text: '12 畳: 家族のリビング（LDK だと 15〜20 畳がよくある）' },
  { jou: 20, text: '20 畳: 広めの LDK' },
];
