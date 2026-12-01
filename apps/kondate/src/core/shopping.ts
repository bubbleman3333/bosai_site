/**
 * 買い物リスト: 献立の材料を合算する。
 * - 同じ材料（表記ゆれもそろえる）をまとめ、体積（大さじ・小さじ・カップ・mL）は mL、重さは g、数は単位ごとに合計
 * - 体積と重さがまざる食品は、重さの目安がわかれば g にそろえる（例: 砂糖 大さじ1 ＋ 50g → 59g）
 * - 「少々」「適量」は数えず、そのまま 1 回だけ出す
 */
import { foodForIngredient } from '../data/foods.ts';
import { aisleOf, type AisleId } from '../data/aisles.ts';
import { gramText, householdVolume, parseAmount, countText } from './units.ts';
import type { Recipe } from './types.ts';

export type ShopItem = {
  /** そろえた材料名（チェック・除外のキー） */
  key: string;
  name: string;
  amount: string;
  aisle: AisleId;
  /** 使う料理 */
  from: string[];
  seasoning: boolean;
};

/** 表記ゆれをそろえる（全角スペース・括弧の補足・ひらがな/漢字のよくある違い） */
const SYN: [RegExp, string][] = [
  [/^(醤油|しょう油)$/, 'しょうゆ'],
  [/^(玉葱|たまねぎ|タマネギ)$/, '玉ねぎ'],
  [/^(人参|ニンジン)$/, 'にんじん'],
  [/^(じゃが芋|ジャガイモ|馬鈴薯)$/, 'じゃがいも'],
  [/^(葱|ねぎ|白ねぎ|ネギ)$/, '長ねぎ'],
  [/^(生姜|ショウガ)$/, 'しょうが'],
  [/^(大蒜|ニンニク)$/, 'にんにく'],
  [/^(たまご|玉子|鶏卵)$/, '卵'],
  [/^(さとう|上白糖)$/, '砂糖'],
  [/^(しお|食塩)$/, '塩'],
  [/^(料理酒|日本酒)$/, '酒'],
  [/^(油|植物油)$/, 'サラダ油'],
  [/^(胡椒|コショウ)$/, 'こしょう'],
  [/^(薄力粉)$/, '小麦粉'],
  [/^(きゃべつ)$/, 'キャベツ'],
  [/^(豆腐)$/, '豆腐（木綿）'],
  [/^(だし|出汁)$/, 'だし汁'],
  [/^(ケチャップ)$/, 'トマトケチャップ'],
];

export function normalizeName(raw: string): string {
  let n = raw.replace(/[\s　]+/g, '').replace(/^[・●○]/, '');
  // 「（分量外）」「(お好みで)」のような補足は落とす。種類を表す括弧（木綿・絹ごし・顆粒）は残す
  n = n.replace(/[（(](分量外|お好みで|あれば|好みで|飾り用|冷凍でも可)[)）]/g, '');
  for (const [re, to] of SYN) if (re.test(n)) return to;
  return n;
}

type Acc = { name: string; ml: number; g: number; counts: Map<string, number>; texts: Set<string>; from: Set<string> };

/** 調味料（買い物で「家にある」になりやすい物） */
export function isSeasoning(name: string): boolean {
  return aisleOf(name) === 'seasoning' || name === '水' || name === '揚げ油' || name === '湯';
}

export type ShopRow = { name: string; amount: string; from?: string };

export function aggregate(rows: ShopRow[]): ShopItem[] {
  const map = new Map<string, Acc>();
  for (const row of rows) {
    const key = normalizeName(row.name);
    if (!key || key === '水' || key === '湯') continue;
    let a = map.get(key);
    if (!a) {
      a = { name: key, ml: 0, g: 0, counts: new Map(), texts: new Set(), from: new Set() };
      map.set(key, a);
    }
    if (row.from) a.from.add(row.from);
    const amt = parseAmount(row.amount);
    if (amt.kind === 'vol') a.ml += amt.ml;
    else if (amt.kind === 'mass') a.g += amt.g;
    else if (amt.kind === 'count') a.counts.set(amt.unit, (a.counts.get(amt.unit) ?? 0) + amt.n);
    else if (amt.text) a.texts.add(amt.text);
  }
  return [...map.values()].map((a) => ({
    key: a.name,
    name: a.name,
    amount: totalText(a),
    aisle: aisleOf(a.name),
    from: [...a.from],
    seasoning: isSeasoning(a.name),
  }));
}

function totalText(a: Acc): string {
  const parts: string[] = [];
  let { ml, g } = a;
  // 体積と重さがまざるときは、食品の目安で g にそろえる
  if (ml > 0 && g > 0) {
    const f = foodForIngredient(a.name);
    if (f) {
      g += (ml / 15) * f.tbsp;
      ml = 0;
    }
  }
  if (g > 0) parts.push(gramText(g));
  if (ml > 0) parts.push(ml >= 1000 ? `${Math.round(ml / 100) / 10}L` : ml >= 300 && !isSpoonish(a.name) ? `${Math.round(ml / 10) * 10}mL` : householdVolume(ml));
  for (const [unit, n] of a.counts) parts.push(countText(n, unit));
  if (!parts.length && a.texts.size) parts.push([...a.texts][0]);
  return parts.join(' ＋ ');
}

/** 大さじで量る物（調味料）はカップ表記、だし汁・牛乳のような物は mL 表記 */
const isSpoonish = (name: string) => aisleOf(name) === 'seasoning';

/** 献立の料理から買い物リストを作る（人数に合わせて換算。丸める前の値で合算して誤差を少なく） */
export function shoppingFromRecipes(recipes: Recipe[], servings: number): ShopItem[] {
  const rows: ShopRow[] = [];
  for (const r of recipes) {
    const f = servings / (r.serves || 2);
    for (const [name, amount] of r.ings) {
      const a = parseAmount(amount);
      if (a.kind === 'vol') rows.push({ name, amount: `${a.ml * f}ml`, from: r.title });
      else if (a.kind === 'mass') rows.push({ name, amount: `${a.g * f}g`, from: r.title });
      else if (a.kind === 'count') rows.push({ name, amount: `${a.n * f}${a.unit}`, from: r.title });
      else rows.push({ name, amount, from: r.title });
    }
  }
  return aggregate(rows);
}

export function sortByAisle(items: ShopItem[], order: AisleId[]): ShopItem[] {
  const idx = (a: AisleId) => {
    const i = order.indexOf(a);
    return i < 0 ? 99 : i;
  };
  return items.slice().sort((a, b) => idx(a.aisle) - idx(b.aisle) || a.name.localeCompare(b.name, 'ja'));
}

/** 冷蔵庫の在庫の名前に、材料名が含まれるか（「玉ねぎ」の在庫で「玉ねぎ」を除外） */
export function inStock(name: string, stockNames: string[]): boolean {
  const n = normalizeName(name);
  return stockNames.some((s) => {
    const m = normalizeName(s);
    return !!m && (m === n || n.startsWith(m) || m.startsWith(n));
  });
}

/** 共有用のテキスト（LINE・メモ帳に貼る） */
export function shareText(title: string, groups: { name: string; items: { name: string; amount: string; checked: boolean }[] }[]): string {
  const lines = [title];
  for (const g of groups) {
    if (!g.items.length) continue;
    lines.push('', `【${g.name}】`);
    for (const i of g.items) lines.push(`${i.checked ? '☑' : '□'} ${i.name}${i.amount ? ` … ${i.amount}` : ''}`);
  }
  return lines.join('\n');
}
