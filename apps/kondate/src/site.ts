/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { AISLES } from './data/aisles.ts';
import { FOODS, GROUPS, foodById, gramsPer, type Food } from './data/foods.ts';
import { KEEP_GUIDE, KEEP_NOTE, KEEP_RULES, OVEN_GUIDE, OVEN_NOTE, RENJI_GUIDE, RENJI_NOTE } from './data/guides.ts';
import { BUILTIN_RECIPES } from './data/recipes.ts';
import { addDays, dayLabel, dishesForShopping, generateWeek } from './core/menu.ts';
import { shoppingFromRecipes, sortByAisle } from './core/shopping.ts';
import { CAT_JA, GENRE_JA, type Cat, type GenOpts } from './core/types.ts';
import { cToF, gramsToHousehold, mmss, moldRatio, ratioText, roundText, scaleText, wattSeconds } from './core/units.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Kondate';
export const APP_NAME_JA = 'こんだて';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/kondate/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Kondate';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
export type QuickTable = { caption: string; head: string[]; rows: string[][]; note?: string };

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 最初の画面（tab=convert&m=spoon&food=satou など。? なし） */
  init: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  tables: QuickTable[];
  /** JS なしでも読める本文の追加（例の献立・買い物リスト・レシピ一覧） */
  extra?: string;
  caution?: string;
  priority: string;
};

// ---------- 早見表 ----------
const g = (x: number) => `${roundText(x)}g`;

function spoonTable(caption: string, cols: [string, (f: Food) => number][], foods: Food[] = FOODS, note?: string): QuickTable {
  return { caption, head: ['食品', ...cols.map((c) => c[0])], rows: foods.map((f) => [f.name, ...cols.map(([, fn]) => g(fn(f)))]), note };
}

const NOTE_DATA = '数値は家庭で量ったときの一般的な目安を、このツールのために独自にまとめたものです。商品・粒の大きさ・湿り気・詰め方で変わります（大さじ 15 mL・小さじ 5 mL・カップ 200 mL、すりきり）。';

function foodTables(ids: string[], label: string): QuickTable[] {
  const fs = ids.map((id) => foodById(id)!).filter(Boolean);
  const byAmount: QuickTable = {
    caption: `${label}の計量スプーン・カップ 1 杯の重さ`,
    head: ['量', ...fs.map((f) => f.name)],
    rows: [
      ['小さじ1/2', ...fs.map((f) => g(gramsPer(f, 'tsp') / 2))],
      ['小さじ1', ...fs.map((f) => g(gramsPer(f, 'tsp')))],
      ['大さじ1/2', ...fs.map((f) => g(gramsPer(f, 'tbsp') / 2))],
      ['大さじ1', ...fs.map((f) => g(gramsPer(f, 'tbsp')))],
      ['大さじ2', ...fs.map((f) => g(gramsPer(f, 'tbsp') * 2))],
      ['大さじ3', ...fs.map((f) => g(gramsPer(f, 'tbsp') * 3))],
      ['カップ1/2', ...fs.map((f) => g(gramsPer(f, 'cup') / 2))],
      ['カップ1', ...fs.map((f) => g(gramsPer(f, 'cup')))],
    ],
    note: NOTE_DATA,
  };
  const main = fs[0];
  const grams = main.tbsp >= 15 ? [5, 10, 15, 20, 30, 50, 100] : [3, 5, 10, 15, 20, 30, 50, 100];
  const reverse: QuickTable = {
    caption: `${main.name}のグラムを大さじ・小さじで量るには`,
    head: ['重さ', '計量スプーン・カップ'],
    rows: grams.map((x) => [`${x}g`, gramsToHousehold(main, x)]),
    note: '小さじ 1/4 きざみに丸めています。カップは大さじ・小さじと同じ密度で計算しています。',
  };
  return [byAmount, reverse];
}

function peopleTable(): QuickTable {
  const items: [string, string][] = [
    ['小さじ1/2', '小さじ1/2'],
    ['小さじ1', '小さじ1'],
    ['大さじ1/2', '大さじ1/2'],
    ['大さじ1', '大さじ1'],
    ['大さじ1と1/2', '大さじ1と1/2'],
    ['大さじ2', '大さじ2'],
    ['カップ1/2', 'カップ1/2'],
    ['200g', '200g'],
    ['1個', '1個'],
  ];
  const ns = [1, 3, 4, 5, 6];
  return {
    caption: '2 人分の分量を、ほかの人数にすると（家庭の単位で）',
    head: ['2 人分', ...ns.map((n) => `${n} 人分`)],
    rows: items.map(([label, raw]) => [label, ...ns.map((n) => scaleText(raw, n / 2))]),
    note: '大さじ・小さじは小さじ 1/4 きざみ、個数は 1/4 きざみに丸めています。',
  };
}

function moldTable(): QuickTable {
  const ds = [12, 15, 18, 21, 24];
  return {
    caption: '丸型の大きさを変えたときの材料の倍率（横の型 → 縦の型）',
    head: ['元の型', ...ds.map((d) => `${d}cm`)],
    rows: ds.map((from) => [`${from}cm`, ...ds.map((to) => `×${ratioText(moldRatio({ shape: 'round', a: from }, { shape: 'round', a: to }))}`)]),
    note: '高さが同じとして、底の面積の比で計算しています。',
  };
}

function squareTable(): QuickTable {
  return {
    caption: '角型・パウンド型との置きかえ（18cm 丸型を 1 とする）',
    head: ['型', '底の面積', '倍率'],
    rows: [
      ['18cm 丸型', '約 254cm²', '×1'],
      ['15cm 角型', '225cm²', `×${ratioText(moldRatio({ shape: 'round', a: 18 }, { shape: 'square', a: 15 }))}`],
      ['18cm 角型', '324cm²', `×${ratioText(moldRatio({ shape: 'round', a: 18 }, { shape: 'square', a: 18 }))}`],
      ['21cm 角型', '441cm²', `×${ratioText(moldRatio({ shape: 'round', a: 18 }, { shape: 'square', a: 21 }))}`],
      ['天板 30×25cm', '750cm²', `×${ratioText(moldRatio({ shape: 'round', a: 18 }, { shape: 'rect', a: 30, b: 25 }))}`],
    ],
  };
}

function wattTable(): QuickTable {
  const ws = [500, 600, 700, 800, 1000];
  const secs = [30, 60, 90, 120, 180, 240, 300];
  return {
    caption: '電子レンジのワット数と加熱時間の早見表',
    head: ['500W', '600W', '700W', '800W', '1000W'],
    rows: secs.map((s) => ws.map((w) => mmss(wattSeconds(s, 500, w)))),
    note: '左の 500W の時間を基準に、ワット数に反比例させて 10 秒きざみ（1 分未満は 5 秒）に丸めています。',
  };
}

function renjiTable(): QuickTable {
  return { caption: 'よく温める物の目安', head: ['物', '500W', '600W', '700W'], rows: RENJI_GUIDE.map((r) => [r.item, mmss(wattSeconds(r.sec600, 600, 500)), mmss(r.sec600), mmss(wattSeconds(r.sec600, 600, 700))]), note: RENJI_NOTE };
}

function ovenTables(): QuickTable[] {
  return [
    { caption: 'オーブンの温度と時間の一般的な目安（電気・予熱あり）', head: ['料理', '温度', '時間'], rows: OVEN_GUIDE.map((o) => [o.item, o.temp, o.time]), note: OVEN_NOTE },
    {
      caption: '電気オーブン・ガスオーブン・華氏（℉）の対応',
      head: ['電気（℃）', 'ガスの目安（℃）', '華氏（℉）'],
      rows: [150, 160, 170, 180, 190, 200, 220, 250].map((c) => [`${c}℃`, `${c - 20}〜${c - 10}℃`, `${Math.round(cToF(c))}℉`]),
    },
  ];
}

function keepTable(): QuickTable {
  return { caption: '作り置きの保存日数の一般的な目安', head: ['料理', '冷蔵', '冷凍'], rows: KEEP_GUIDE.map((k) => [k.kind, k.fridge, k.freezer]), note: KEEP_NOTE };
}

// ---------- 例の献立・買い物リスト ----------
const EX_START = '2026-12-07';
const EX_SEED = 2026;

export function exampleWeek(opts: Partial<GenOpts> = {}) {
  return generateWeek(BUILTIN_RECIPES, opts, EX_SEED, EX_START).week;
}

const byId = new Map(BUILTIN_RECIPES.map((r) => [r.id, r]));

function weekHtml(opts: Partial<GenOpts>, caption: string): string {
  const w = exampleWeek(opts);
  const rows = w.days
    .map((d, i) => {
      const t = (id: string | null) => (id ? esc(byId.get(id)?.title ?? '') : '—');
      return `<tr><th scope="row">${esc(dayLabel(addDays(w.start, i)).replace(/^\d+\/\d+/, '').replace(/[（）]/g, ''))}曜日</th><td>${t(d.main)}</td><td>${t(d.side)}</td><td>${t(d.soup)}</td></tr>`;
    })
    .join('');
  return `<div class="quick-wrap" role="region" aria-labelledby="ex-week-cap" tabindex="0"><table class="quick ex-week"><caption id="ex-week-cap">${esc(caption)}</caption><thead><tr><th scope="col">曜日</th><th scope="col">主菜</th><th scope="col">副菜</th><th scope="col">汁物</th></tr></thead><tbody>${rows}</tbody></table></div><p class="quick-note">上のツールで「1週間の献立を作る」を押すと、毎回ちがう組み合わせ（献立番号つき）ができます。</p>`;
}

function shoppingHtml(): string {
  const w = exampleWeek();
  const items = sortByAisle(shoppingFromRecipes(dishesForShopping(BUILTIN_RECIPES, w), 2), AISLES.map((a) => a.id)).filter((i) => !i.seasoning);
  const groups = AISLES.map((a) => {
    const xs = items.filter((i) => i.aisle === a.id);
    return xs.length ? `<div class="sl-cat"><h3>${esc(a.name)}</h3><ul class="sl">${xs.map((i) => `<li>${esc(i.name)}<span class="sl-extra">${esc(i.amount)}</span></li>`).join('')}</ul></div>` : '';
  }).join('');
  return `<section class="seo-block static-list" aria-labelledby="ex-shop-h"><h2 id="ex-shop-h">例: 1 週間の献立から作った買い物リスト（2 人分・調味料を除く）</h2><p>${items.length} 品。同じ材料は単位をそろえて合計し、売り場ごとに並べています。</p><div class="sl-grid">${groups}</div></section>`;
}

function recipeListHtml(filter?: (r: (typeof BUILTIN_RECIPES)[number]) => boolean, h = '最初から使えるレシピ'): string {
  const rs = BUILTIN_RECIPES.filter(filter ?? (() => true));
  const cats: Cat[] = ['main', 'side', 'soup'];
  const body = cats
    .map((c) => {
      const xs = rs.filter((r) => r.cat === c);
      return xs.length ? `<div class="sl-cat"><h3>${CAT_JA[c]}（${xs.length} 品）</h3><ul class="sl">${xs.map((r) => `<li>${esc(r.title)}<span class="sl-extra">${GENRE_JA[r.genre]}・${r.time}分${r.keep ? `・冷蔵${r.keep}日目安` : ''}</span></li>`).join('')}</ul></div>` : '';
    })
    .join('');
  return `<section class="seo-block static-list" aria-labelledby="rl-h"><h2 id="rl-h">${esc(h)}（${rs.length} 品）</h2><p>すべてこのツールのために書いた、身近な材料で作れる家庭料理です。分量は 2 人分で、人数を変えると材料が換算されます。</p><div class="sl-grid">${body}</div></section>`;
}

function popularTable(): QuickTable {
  const ids = ['satou', 'shio', 'shouyu', 'miso', 'mirin', 'sake', 'su', 'abura', 'butter', 'hakurikiko', 'katakuriko', 'mayo', 'ketchup', 'hachimitsu', 'gyunyu'];
  return spoonTable('よく使う調味料の重さ（目安）', [['小さじ1', (f) => gramsPer(f, 'tsp')], ['大さじ1', (f) => gramsPer(f, 'tbsp')], ['カップ1', (f) => gramsPer(f, 'cup')]], ids.map((i) => foodById(i)!), NOTE_DATA);
}

// ---------- よく出る質問 ----------
const FAQ_FREE: Faq = { q: '無料ですか？ 登録は必要ですか？', a: '無料で、会員登録・ログイン・メールアドレスの入力もいりません。ページを開いたらすぐに換算や献立づくりができます。ホーム画面に追加すればアプリのように使えます。' };
const FAQ_DATA: Faq = { q: '入力した内容は外部に送信されませんか？', a: '献立・自分のレシピ・買い物リスト・冷蔵庫の在庫は、この端末のブラウザ（localStorage）にだけ保存し、外部には一切送信しません。運営者のサーバーにも残りません。ブラウザのデータを消すと消えるので、設定の「バックアップを書き出す」で JSON ファイルに保存できます。' };
const FAQ_GRAM: Faq = { q: '大さじ 1 は何グラムですか？', a: '大さじ 1 は 15 mL で、重さは食品によって違います。水・酒・酢は約 15 g、しょうゆ・みりん・みそ・塩（精製塩）は約 18 g、砂糖（上白糖）・小麦粉・片栗粉は約 9 g、油・バター・マヨネーズは約 12 g が一般的な目安です。' };
const FAQ_TSP: Faq = { q: '小さじ 1 は何グラムですか？', a: '小さじ 1 は 5 mL で、大さじ 1 のちょうど 3 分の 1 です。水は約 5 g、塩・しょうゆは約 6 g、砂糖は約 3 g、油は約 4 g が目安です。小さじ 1/2 は「スプーンの半分の深さ」ではなく、すりきってから半分をかき出して量ります。' };
const FAQ_CUP: Faq = { q: '計量カップ 1 杯は何グラム？ 1 合とは違いますか？', a: '料理の計量カップ 1 杯は 200 mL で、水なら約 200 g、小麦粉は約 110 g、砂糖（上白糖）は約 130 g が目安です。お米を量る炊飯器のカップ（1 合）は 180 mL で、計量カップとは大きさが違います。' };
const FAQ_ACCURACY: Faq = { q: '数値はどのくらい正確ですか？', a: '家庭で計量スプーン・カップにすりきりで量ったときの一般的な目安を、このツールのために独自にまとめた値です。商品や粒の大きさ、湿り気、詰め方で 1〜2 割ほど変わることがあります。お菓子づくりなど正確さが大事なときは、はかりで量ってください。' };
const FAQ_PEOPLE: Faq = { q: '人数を変えると調味料も同じ倍率でいいですか？', a: '材料は人数に比例させるのが基本ですが、塩・しょうゆなどの調味料や煮汁は、量が増えると蒸発する割合が減るため、ちょうど比例させると濃く感じることがあります。換算した量の 8〜9 割から入れて、味を見ながら足すと失敗しにくくなります。' };
const FAQ_HOUSEHOLD: Faq = { q: '「大さじ1と小さじ1/2」のような表示はどう計算していますか？', a: '大さじ・小さじ・カップを mL（大さじ 15・小さじ 5・カップ 200）に直して倍率をかけ、大さじで量れる分を大さじに、残りを小さじ 1/4 きざみに丸めて表示します。100 mL 以上はカップ（1/4 きざみ）を使います。' };
const FAQ_MENU_HOW: Faq = { q: '献立の自動作成はどうやって組み合わせていますか？', a: '最初から入っている 60 品以上の家庭料理と、自分で追加したレシピから、主菜・副菜・汁物を選びます。主菜の主材料（鶏肉・豚肉・魚など）が前の日と続かないこと、同じ主菜を 1 週間で 2 回使わないこと、和洋中が 3 日続かないこと、調理時間の上限などの条件を守ります。副菜と汁物は主菜と主材料がかぶらないようにします。' };
const FAQ_SEED: Faq = { q: '気に入らない日だけ変えられますか？ 同じ献立をもう一度出せますか？', a: '「この日を入れ替え」を押すと、その日だけを条件に合うほかの料理に変えます。ほかの日はそのままです。主菜だけ・副菜だけ・汁物だけの入れ替えもできます。献立には番号がつき、同じ番号と条件ならいつでも同じ献立になります。' };
const FAQ_SHOP: Faq = { q: '買い物リストはどう作られますか？', a: '献立の料理の材料を、人数に合わせて換算して合計します。同じ材料は表記ゆれ（醤油・しょうゆ など）もそろえて 1 行にまとめ、大さじ・小さじ、g、個のように単位ごとに合計します。売り場（野菜・肉・魚・卵…）ごとに並び、家にある物や冷蔵庫の在庫を除けます。' };
const FAQ_PRINT: Faq = { q: '献立表や買い物リストを印刷できますか？', a: '献立は A4 縦 1 枚の 1 週間献立表（主菜・副菜・汁物・メモ欄）に、買い物リストは売り場ごとのチェックボックスつきの表にして印刷できます。広告やボタンは印刷されません。ダークモードでも白い紙に黒い文字で出ます。' };
const FAQ_KEEP: Faq = { q: '作り置きは何日もちますか？', a: '冷蔵でおおむね 2〜4 日ほどが一般的な目安ですが、料理・季節・冷蔵庫の温度・保存のしかたで大きく変わり、安全を保証するものではありません。清潔な容器で、粗熱を取ってから保存し、においや見た目に少しでも変化があれば食べないでください。' };
const FAQ_ALLERGY: Faq = { q: 'アレルギーに対応していますか？', a: '献立の条件で「使わない主材料」（卵・えび・魚など）を選べますが、これは料理の中心になる材料だけでのしぼりこみです。調味料や加工品に含まれる原材料までは判断できないので、アレルギーのある方は材料と商品の表示をひとつずつ確かめてください。' };
const FAQ_OFFLINE: Faq = { q: '電波が弱いスーパーでも使えますか？', a: '一度開いたあとは、通信が切れても開いて買い物リストのチェックができます（ホーム画面に追加しておくと便利です）。データは端末の中にあるので、通信は使いません。' };

const BASE_FAQ = [FAQ_FREE, FAQ_DATA];

// ---------- ページ ----------
export const TOP: Page = {
  id: 'top',
  path: '',
  name: '献立と分量換算のツール',
  title: '献立・分量換算・買い物リスト｜大さじ何グラム・1週間の献立自動作成｜Kondate',
  description: '大さじ・小さじ・カップのグラム換算（100 種類以上の食品）、レシピの人数換算、ケーキ型・電子レンジのワット数換算、1 週間の献立の自動作成、材料を合計した買い物リストまで。無料・登録なし・データは端末の中だけ。',
  h1: '献立づくりと分量換算のツール',
  lead: '「大さじ1は何グラム？」から「今週なに作ろう」「何を買えばいい？」まで、台所の計算をひとつに。',
  init: '',
  sections: [
    {
      h: 'Kondate でできること',
      body: [
        '分量の換算: 大さじ・小さじ・カップとグラムを、砂糖・塩・しょうゆ・小麦粉・バターなど 100 種類以上の食品ごとに換算します。レシピの人数換算は「大さじ1と小さじ1/2」のような家庭の計量で表示し、ケーキ型の大きさ・電子レンジのワット数・オーブンの温度も換算できます。',
        '献立: 主菜・副菜・汁物の家庭料理 60 品以上が最初から入っていて、条件（調理時間・和洋中のバランス・作り置き・苦手な主材料）から 1 週間の献立を自動で作ります。主菜の主材料は前の日と続きません。気に入らない日だけ入れ替えられ、自分のレシピも追加できます。',
        '買い物リスト: 献立の材料を人数に合わせて合計し、売り場ごとに並べます。チェック、家にある物の除外、冷蔵庫の在庫メモとの連動、LINE などへの共有、印刷ができます。データはすべて端末の中に保存し、外部には送信しません。',
      ],
    },
  ],
  steps: ['「換算」で食品と量を選ぶと、グラムや大さじ・小さじがすぐわかる', '「献立」で条件を選んで「1週間の献立を作る」。気に入らない日は入れ替え', '「買い物」で合計された材料をチェックしながら買う'],
  faq: [FAQ_GRAM, FAQ_MENU_HOW, FAQ_SEED, FAQ_SHOP, FAQ_PRINT, FAQ_OFFLINE, ...BASE_FAQ],
  tables: [popularTable()],
  priority: '1.0',
};

type L = Omit<Page, 'tables' | 'priority'> & { tables?: QuickTable[]; priority?: string };
const land = (p: L): Page => ({ tables: [], priority: '0.8', ...p });

const FOOD_SPOON_STEPS = ['食品を選ぶ（「さとう」のように、よみでもさがせる）', '量を入れて、大さじ・小さじ・カップ・g から単位を選ぶ', 'グラムと、家庭の計量（大さじ1と小さじ1/2 など）がすぐ出る'];

export const LANDINGS: Page[] = [
  land({
    id: 'oosaji-gram',
    path: 'oosaji-gram/',
    name: '大さじ1は何グラム（食品別の一覧）',
    title: '大さじ1は何グラム？ 調味料・粉・油 100種類の早見表と換算｜Kondate',
    description: '大さじ 1（15 mL）は何グラム？ 砂糖 9g・塩 18g・しょうゆ 18g・小麦粉 9g・油 12g など、調味料・粉・油・乳製品 100 種類以上の重さを一覧に。グラムから大さじ・小さじへの逆換算も。無料・登録なし。',
    h1: '大さじ1は何グラム？（食品別の早見表）',
    lead: '大さじ 1 は 15 mL。重さは食品で変わります。食品を選ぶと、グラム ⇔ 大さじ・小さじ・カップをすぐ換算します。',
    init: 'tab=convert&m=spoon&food=satou',
    sections: [
      { h: '大さじ 1 の重さが食品で違う理由', body: ['計量スプーンが量るのは「体積（かさ）」です。大さじ 1 はどの食品でも 15 mL ですが、同じ 15 mL でも、塩やしょうゆのように中身が詰まった物は重く、砂糖・小麦粉のようにすき間の多い粉や、水より軽い油は軽くなります。', 'そのため「大さじ 1 ＝ 15 g」が当てはまるのは水・酒・酢くらいです。しょうゆ・みりん・みそは約 18 g、砂糖（上白糖）や小麦粉は約 9 g、油やバターは約 12 g と覚えておくと便利です。'] },
      { h: '正しい量り方（すりきり）', body: ['粉や砂糖は、ふんわりと山盛りにすくってから、へらやスプーンの柄で表面を平らにすりきります。押し詰めると重くなるので注意します。', 'しょうゆなどの液体は、表面張力で少し盛り上がるくらいまで入れたのが 1 杯です。大さじ 1/2 は、液体ならスプーンの深さの 2/3 くらい、粉ならすりきったあと半分をかき出します。'] },
    ],
    steps: FOOD_SPOON_STEPS,
    faq: [FAQ_GRAM, FAQ_TSP, FAQ_CUP, FAQ_ACCURACY, ...BASE_FAQ],
    tables: GROUPS.map((gr) => spoonTable(`${gr.name}: 大さじ 1・1/2 と小さじ 1 の重さ`, [['大さじ1', (f) => gramsPer(f, 'tbsp')], ['大さじ1/2', (f) => gramsPer(f, 'tbsp') / 2], ['小さじ1', (f) => gramsPer(f, 'tsp')]], FOODS.filter((f) => f.group === gr.id), gr.id === 'other' ? NOTE_DATA : undefined)),
    priority: '0.9',
  }),
  land({
    id: 'kosaji-gram',
    path: 'kosaji-gram/',
    name: '小さじ1は何グラム（食品別の一覧）',
    title: '小さじ1は何グラム？ 塩・砂糖・しょうゆなど食品別の早見表｜Kondate',
    description: '小さじ 1（5 mL）は何グラム？ 塩 6g・砂糖 3g・しょうゆ 6g・油 4g など、100 種類以上の食品の重さを小さじ 1・1/2・1/4 で一覧に。グラムから小さじへの換算もすぐできる。無料。',
    h1: '小さじ1は何グラム？（食品別の早見表）',
    lead: '小さじ 1 は 5 mL（大さじ 1 の 1/3）。塩・だしの素・スパイスなど、少量の調味料の重さがわかります。',
    init: 'tab=convert&m=spoon&food=shio',
    sections: [
      { h: '小さじで量る物の目安', body: ['小さじは塩・砂糖・だしの素・スパイスなど、少しの量で味が大きく変わる物を量るのに使います。塩は小さじ 1 で約 6 g と重く、小さじ 1/2 でも約 3 g あります。減塩を心がけるときは、小さじで量ってから入れると目安がつかみやすくなります。', '「少々」は親指と人さし指の 2 本でつまんだ量（約 0.5 g）、「ひとつまみ」は親指・人さし指・中指の 3 本でつまんだ量（約 1 g）がよく使われる目安です。'] },
    ],
    steps: FOOD_SPOON_STEPS,
    faq: [FAQ_TSP, FAQ_GRAM, { q: '小さじ 1/4 や 1/8 はどう量りますか？', a: '小さじ 1/2 からさらに半分をかき出すと小さじ 1/4 です。小さじ 1/4・1/8 のついた計量スプーンのセットを使うと手早く量れます。このツールでは小さじ 1/8 より少ない量は「少々」と表示します。' }, FAQ_ACCURACY, ...BASE_FAQ],
    tables: [spoonTable('小さじ 1・1/2・1/4 の重さ（食品別）', [['小さじ1', (f) => gramsPer(f, 'tsp')], ['小さじ1/2', (f) => gramsPer(f, 'tsp') / 2], ['小さじ1/4', (f) => gramsPer(f, 'tsp') / 4]], FOODS, NOTE_DATA)],
    priority: '0.9',
  }),
  land({
    id: 'cup-gram',
    path: 'cup-gram/',
    name: '計量カップ1杯は何グラム',
    title: '計量カップ1杯は何グラム？ 小麦粉・砂糖・牛乳・米の早見表｜Kondate',
    description: '計量カップ 1 杯（200 mL）は何グラム？ 小麦粉 110g・砂糖 130g・牛乳 210g・米 170g など、食品別のカップ 1・1/2 の重さを一覧に。1 合（180 mL）との違いも。グラムからカップへの換算も無料で。',
    h1: '計量カップ1杯は何グラム？',
    lead: '料理の計量カップは 200 mL。粉・砂糖・液体のカップ 1 杯の重さと、グラムからの換算がわかります。',
    init: 'tab=convert&m=spoon&food=hakurikiko',
    sections: [
      { h: 'カップと大さじの関係', body: ['カップ 1（200 mL）は大さじ 13 と小さじ 1 ぶん、カップ 1/2（100 mL）は大さじ 6 と小さじ 2 ぶんです。粉や砂糖はカップに入れると自分の重さで少し詰まるため、大さじから単純に計算した値と、カップで量った値が少し違うことがあります。', 'お米を量る 1 合（180 mL・米約 150 g）は、料理の計量カップとは別のものです。炊飯器についているカップで量りましょう。'] },
    ],
    steps: FOOD_SPOON_STEPS,
    faq: [FAQ_CUP, FAQ_ACCURACY, { q: '海外のレシピの 1 cup は何 mL ですか？', a: 'アメリカのレシピの 1 cup は約 240 mL で、日本の計量カップ（200 mL）より大きめです。海外のレシピを日本のカップで量るときは、1 cup ＝ カップ 1 と大さじ 2 と小さじ 2 くらいが目安です。' }, ...BASE_FAQ],
    tables: [spoonTable('カップ 1・1/2・1/4 の重さ（食品別）', [['カップ1', (f) => gramsPer(f, 'cup')], ['カップ1/2', (f) => gramsPer(f, 'cup') / 2], ['カップ1/4', (f) => gramsPer(f, 'cup') / 4]], FOODS.filter((f) => f.cup), NOTE_DATA)],
    priority: '0.8',
  }),
  land({
    id: 'ninzuu-kansan',
    path: 'ninzuu-kansan/',
    name: 'レシピの人数換算',
    title: 'レシピの人数換算｜2人分→5人分を「大さじ1と小さじ1/2」で表示｜Kondate',
    description: 'レシピの分量を人数に合わせて換算。材料を貼りつけるだけで、2 人分 → 3・4・5 人分などに。大さじ・小さじは「大さじ1と小さじ1/2」のように家庭の計量スプーンで量れる形で、個数は 1/2 個きざみで表示。無料・登録なし。',
    h1: 'レシピの人数換算（家庭の計量で表示）',
    lead: '材料を貼りつけて人数を選ぶだけ。「大さじ 3.75」ではなく「大さじ3と小さじ2と1/4」のように、そのまま量れる形で出します。',
    init: 'tab=convert&m=people',
    sections: [
      { h: '人数換算のコツ', body: ['肉・野菜などの材料は人数に比例させます。2 人分 → 3 人分なら 1.5 倍、4 人分 → 1 人分なら 1/4 です。卵のように半端になりやすい物は、溶いてから重さ（1 個 約 50 g）で合わせると作りやすくなります。', '煮物の煮汁や、炒め物の調味料は、ちょうど比例させると濃くなりがちです。換算した量の 8〜9 割を入れ、味を見ながら足すと失敗しにくくなります。鍋やフライパンの大きさが変わると、火の通りや加熱時間も変わります。'] },
    ],
    steps: ['元のレシピの人数と、作りたい人数を選ぶ', '材料を 1 行に 1 つ貼りつける（「玉ねぎ 1/2個」「しょうゆ 大さじ2」）', '換算された分量をそのまま量る'],
    faq: [FAQ_PEOPLE, FAQ_HOUSEHOLD, { q: '最初から入っているレシピも換算できますか？', a: 'できます。「レシピ」で料理を開き、人数を変えると材料がその人数分に換算されます。献立の人数を変えると、買い物リストの分量もいっしょに変わります。' }, ...BASE_FAQ],
    tables: [peopleTable()],
    priority: '0.9',
  }),
  land({
    id: 'kata-size',
    path: 'kata-size/',
    name: 'ケーキ型のサイズ換算',
    title: 'ケーキ型のサイズ換算｜18cm→21cm・15cmの材料の倍率早見表｜Kondate',
    description: 'ケーキ型の大きさを変えたときの材料の倍率を計算。18cm の丸型 → 21cm は約 1.36 倍、15cm は約 0.69 倍。丸型・角型・長方形（天板）に対応し、材料を入れれば換算後の分量も出ます。無料。',
    h1: 'ケーキ型のサイズ換算（材料の倍率）',
    lead: '型の形と大きさを選ぶと、底の面積の比から材料の倍率を出します。材料を入れれば、そのまま換算します。',
    init: 'tab=convert&m=mold',
    sections: [
      { h: '型の大きさと材料の考え方', body: ['同じ高さに焼くなら、材料は底の面積に比例させます。丸型の面積は「半径 × 半径 × 円周率」なので、直径が 18 cm → 21 cm になると、(21 ÷ 18)² ≒ 1.36 倍の材料が必要です。直径の比（約 1.17 倍）ではないので注意します。', '大きい型は火が通るまで時間がかかり、小さい型は早く焼けます。焼き時間はレシピを目安に、竹串を刺して生地がついてこないかで確かめてください。'] },
    ],
    steps: ['レシピの型と、使う型の形・大きさを選ぶ', '材料の倍率が出る', '材料を入れると、換算した分量が出る'],
    faq: [{ q: '18cm のレシピを 15cm の型で作るには？', a: '材料を約 0.69 倍にします（(15 ÷ 18)² ≒ 0.69）。卵 3 個のレシピなら約 2 個です。焼き時間はやや短めにしてようすを見てください。' }, { q: '丸型のレシピを角型で作れますか？', a: '作れます。18 cm の丸型（約 254 cm²）と 15 cm の角型（225 cm²）はほぼ同じ大きさで、材料は約 0.88 倍が目安です。「型」の換算で形を選ぶと計算できます。' }, ...BASE_FAQ],
    tables: [moldTable(), squareTable()],
  }),
  land({
    id: 'renji-watt',
    path: 'renji-watt/',
    name: '電子レンジのワット数換算',
    title: '電子レンジのワット数換算｜500W→600W・700W の時間早見表｜Kondate',
    description: '電子レンジのワット数と加熱時間を換算。500W 2 分は 600W で 1 分 40 秒、700W で 1 分 30 秒。500・600・700・800・1000W の早見表と、ごはん・牛乳など温める物の目安も。無料。',
    h1: '電子レンジのワット数換算（加熱時間）',
    lead: 'レシピやお弁当の「500W で 2 分」を、家のレンジのワット数の時間に換算します。',
    init: 'tab=convert&m=watt',
    sections: [
      { h: 'ワット数と時間の関係', body: ['電子レンジのワット数（W）は、1 秒あたりに出す熱の量です。同じだけ温めるのに必要な時間は、ワット数に反比例します。「500W で 2 分」なら、600W では 2 分 × 500 ÷ 600 ＝ 1 分 40 秒が目安です。', '実際の温まり方は、量・容器・食品の温度・機種で変わります。少し短めに設定して、足りなければ 10 秒ずつ追加すると温めすぎを防げます。'] },
    ],
    steps: ['レシピや表示のワット数を選ぶ', '時間（分・秒）を入れる', '500〜1000W それぞれの時間が出る'],
    faq: [{ q: '500W と 600W ではどれくらい違いますか？', a: '600W は 500W の 1.2 倍の出力なので、時間は約 0.83 倍になります。500W で 1 分なら 600W で 50 秒、500W で 3 分なら 600W で 2 分 30 秒が目安です。' }, { q: '温めてはいけない物はありますか？', a: '殻つきの卵やゆで卵は、加熱中や取り出したあとに破裂することがあり危険です。金属の容器・アルミホイル、密閉した容器も使わないでください。くわしくはお使いの電子レンジの取扱説明書を確かめてください。' }, ...BASE_FAQ],
    tables: [wattTable(), renjiTable()],
  }),
  land({
    id: 'oven',
    path: 'oven/',
    name: 'オーブンの温度と時間の目安',
    title: 'オーブンの温度と時間の目安｜ガスと電気・華氏の換算｜Kondate',
    description: 'オーブンの温度と焼き時間の一般的な目安（クッキー・ケーキ・グラタン・ロースト）。電気オーブンのレシピをガスオーブンで焼くときの温度、海外レシピの華氏（℉）⇔ 摂氏（℃）の換算も。無料。',
    h1: 'オーブンの温度と時間の目安',
    lead: '電気とガスの温度の違い、華氏の換算、よく作る料理の温度と時間の目安をまとめました。',
    init: 'tab=convert&m=oven',
    sections: [
      { h: '電気オーブンとガスオーブンの違い', body: ['ガスオーブンは熱風で一気に温めるため、電気オーブンより火力が強く、焼き色がつきやすい傾向があります。電気オーブン向けのレシピをガスで焼くときは、温度を 10〜20℃ 下げるのが一般的な目安です。', 'どちらも予熱をしてから入れるのが基本です。機種による差が大きいので、はじめて作るものはレシピの時間より少し早めにようすを見ましょう。'] },
      { h: '華氏（℉）の換算', body: ['海外のレシピの温度は華氏（℉）のことがあります。℃ ＝（℉ − 32）× 5 ÷ 9 で、350℉ は約 177℃、400℉ は約 204℃ です。日本のオーブンでは 10℃ きざみの近い温度に合わせます。'] },
    ],
    steps: ['電気オーブンのレシピの温度を入れる', 'ガスオーブンの目安が出る', '海外のレシピは ℉ を入れて ℃ に換算'],
    faq: [{ q: '予熱は必要ですか？', a: 'お菓子やパン、グラタンなど焼き色や膨らみが大事な料理は、予熱してから入れるのが基本です。予熱が終わる前に入れると、レシピの時間では焼き上がらないことがあります。' }, { q: 'オーブントースターで代わりにできますか？', a: '温度の設定ができないトースターは、表面が先に焦げやすいので、アルミホイルをかぶせるなどの工夫が要ります。グラタンのように中身に火が通っている物の焼き色づけには向いています。' }, ...BASE_FAQ],
    tables: ovenTables(),
  }),
  land({
    id: 'kondate-1shuukan',
    path: 'kondate-1shuukan/',
    name: '1週間の献立表',
    title: '1週間の献立表を無料で作成｜主菜・副菜・汁物・印刷用A4｜Kondate',
    description: '1 週間の献立表を自動で作成。主菜・副菜・汁物の組み合わせを、主材料が続かないように、和洋中のバランスをとって提案。気に入らない日だけ入れ替え、買い物リストも自動、A4 の献立表を印刷。無料・登録なし。',
    h1: '1週間の献立表（自動作成・印刷）',
    lead: '条件を選んでボタンを押すだけで、1 週間分の主菜・副菜・汁物が決まります。A4 1 枚に印刷して冷蔵庫に貼れます。',
    init: 'tab=menu',
    sections: [
      { h: '1 週間の献立を決めておくと', body: ['毎日「今日なに作ろう」と考える時間が減り、買い物も 1 回にまとめやすくなります。週末に 1 週間分を決めて買い出しし、平日は献立表を見て作るだけにすると、食材のむだも減ります。', 'Kondate では、主菜の主材料（鶏・豚・牛・ひき肉・魚・卵・豆腐）が前の日と続かないように、和・洋・中が 3 日続かないように組みます。家族の予定に合わせて、気に入らない日だけ入れ替えられます。'] },
    ],
    steps: ['日数・人数・調理時間・作り置きなどの条件を選ぶ', '「1週間の献立を作る」を押す', '気に入らない日は「この日を入れ替え」。決まったら印刷・買い物リストへ'],
    faq: [FAQ_MENU_HOW, FAQ_SEED, FAQ_PRINT, FAQ_SHOP, FAQ_ALLERGY, ...BASE_FAQ],
    extra: weekHtml({}, '例: 1 週間の献立（献立番号 2026）'),
    priority: '0.9',
  }),
  land({
    id: 'kondate-jidou',
    path: 'kondate-jidou/',
    name: '献立の自動作成',
    title: '献立の自動作成｜条件を選ぶだけで1週間分を提案（無料）｜Kondate',
    description: '献立を自動で作成する無料ツール。調理時間 15 分以内・和洋中のバランス・作り置き・苦手な主材料を除くなどの条件で、主菜・副菜・汁物を 1 週間分提案。献立番号で同じ献立を再現、自分のレシピも候補に。',
    h1: '献立の自動作成（条件を選んでワンタップ）',
    lead: '開いた瞬間に 1 週間の献立の例ができます。条件を変えて作り直したり、1 日ずつ入れ替えたりできます。',
    init: 'tab=menu&auto=1',
    sections: [
      { h: '自動作成の条件', body: ['調理時間（15・20・30・45 分以内）、和洋中のバランス、副菜を作り置きにするか、汁物をつけるか、ジャンルのしぼりこみ、使わない主材料（魚・卵 など）を選べます。条件に合う料理が少ないときは、一部の条件をゆるめてお知らせします。', '献立には「献立番号」がつきます。同じ番号と条件ならいつでも同じ献立になるので、家族と共有したり、気に入った週をもう一度作ったりできます。'] },
    ],
    steps: ['条件を選ぶ（時間・ジャンル・作り置き・使わない主材料）', '「新しい献立を作る」を押す', '料理名を押すと、人数分の材料と作り方が出る'],
    faq: [FAQ_MENU_HOW, FAQ_SEED, FAQ_ALLERGY, { q: '自分のレシピを候補に入れられますか？', a: '「レシピ」の「自分のレシピを追加」で、料理名・種類（主菜・副菜・汁物）・主材料・調理時間・材料・作り方を入れると、献立の自動作成の候補に入ります。最初からあるレシピを複製して、家の味に書きかえることもできます。' }, ...BASE_FAQ],
    extra: weekHtml({ maxTime: 20 }, '例: 調理時間 20 分以内の 1 週間の献立'),
    priority: '0.9',
  }),
  land({
    id: 'kondate-kimaranai',
    path: 'kondate-kimaranai/',
    name: '献立が決まらないときに',
    title: '献立が決まらない・思いつかないときに｜今日の献立を自動で提案｜Kondate',
    description: '献立が決まらない、毎日考えるのが大変なときに。主菜・副菜・汁物の組み合わせを自動で提案し、気に入らなければワンタップで入れ替え。冷蔵庫の期限が近い食材から作れるレシピもわかる。無料・登録なし。',
    h1: '献立が決まらないときに',
    lead: '考える前にボタンを押すだけ。主菜を決めれば、合う副菜と汁物は自動で選びます。',
    init: 'tab=menu&auto=1',
    sections: [
      { h: '献立を決めやすくするコツ', body: ['まず主菜（メインのおかず）を決め、次に主菜と主材料がかぶらない副菜（野菜のおかず）、最後に汁物を決めると迷いにくくなります。主菜が和食なら副菜と汁物も和食に寄せると、味がまとまります。', '「冷蔵庫」に期限の近い食材を入れておくと、それを使うレシピが出ます。週の前半に傷みやすい魚や葉物、後半に日持ちする根菜や卵を使う献立にすると、買い物のむだが減ります。'] },
    ],
    steps: ['「新しい献立を作る」で 1 週間分を提案', '気に入らない料理は「↻」で入れ替え', '冷蔵庫の在庫を入れると、使い切りのレシピも出る'],
    faq: [FAQ_MENU_HOW, FAQ_SEED, { q: '1 日分だけ決めたいときは？', a: '条件の「日数」を 1 日にすると、その日の主菜・副菜・汁物だけを提案します。気に入らなければ「新しい献立を作る」か「↻」で何度でも変えられます。' }, ...BASE_FAQ],
    extra: weekHtml({ maxTime: 30 }, '例: 調理時間 30 分以内の 1 週間の献立'),
  }),
  land({
    id: 'tsukurioki',
    path: 'tsukurioki/',
    name: '作り置きの献立と保存日数の目安',
    title: '作り置きの献立と保存日数の目安｜冷蔵何日もつ？一覧表｜Kondate',
    description: '作り置きおかずの冷蔵・冷凍の保存日数の一般的な目安を一覧に（煮物・きんぴら・マリネ・ポテトサラダなど）。副菜を作り置きにした 1 週間の献立を自動で作成し、保存のポイントも。無料。',
    h1: '作り置きの献立と保存日数の目安',
    lead: '副菜を 2〜3 日続けて食べる献立を自動で作ります。料理ごとの保存の目安と、安全に保存するためのポイントも。',
    init: 'tab=menu&tk=1&auto=1',
    caution: KEEP_NOTE,
    sections: [
      { h: '作り置きを安全に食べるために', body: KEEP_RULES },
      { h: '作り置きに向くおかず', body: ['汁気を飛ばした炒め煮（きんぴら・ひじき）、酢を効かせた甘酢漬けやマリネ、しっかり火を通した煮物は、作り置きに向いています。一方、マヨネーズであえたサラダや水分の多いあえ物は傷みやすいので、早めに食べきりましょう。', 'Kondate で「副菜は作り置き」を選ぶと、作り置きに向く副菜を、保存の目安の日数（最大 3 日）続けて出す献立になります。買い物リストでは、続けて食べる副菜の材料を 1 回分だけ数えます。'] },
    ],
    steps: ['献立の条件で「副菜は作り置き」を選ぶ', '「1週間の献立を作る」で、同じ副菜が 2〜3 日続く献立ができる', '週末にまとめて作り、「冷蔵庫」に作った日と期限を入れておく'],
    faq: [FAQ_KEEP, { q: '冷凍すれば長くもちますか？', a: '冷凍すると冷蔵より長く保存できますが、家庭の冷凍庫では 2〜3 週間ほどで食べきるのが一般的な目安です。じゃがいもやこんにゃく、マヨネーズあえなどは食感が変わりやすく、冷凍に向きません。解凍は冷蔵庫か電子レンジで行い、再冷凍は避けましょう。' }, FAQ_MENU_HOW, ...BASE_FAQ],
    tables: [keepTable()],
    extra: weekHtml({ tsukurioki: true }, '例: 副菜を作り置きにした 1 週間の献立') + recipeListHtml((r) => !!r.keep, '作り置きに向くレシピ'),
    priority: '0.9',
  }),
  land({
    id: 'kaimono-list',
    path: 'kaimono-list/',
    name: '買い物リスト（献立から自動作成）',
    title: '買い物リストを献立から自動作成｜売り場順・チェック・共有（無料アプリ）｜Kondate',
    description: '1 週間の献立から買い物リストを自動作成する無料ツール。材料を人数分に換算して合計し、野菜・肉・魚など売り場順に並べ替え。チェック、家にある物の除外、LINE で共有、印刷。登録なし・データは端末の中だけ。',
    h1: '買い物リスト（献立から自動で作成）',
    lead: '献立の材料を合計して、売り場の順に並べます。スーパーでチェックしながら買えます。',
    init: 'tab=shop',
    sections: [
      { h: '買い物リストの便利な使い方', body: ['調味料は家にあることが多いので、はじめから「家にある物」として除いています（表示もできます）。卵や牛乳のように家にある物は「家にある」を押すと除けます。冷蔵庫の在庫メモに入れた物も自動で除けます。', '献立にない物（パン・洗剤など）も足せます。「共有・コピー」で LINE やメモに貼れるテキストになり、家族に買い物を頼むときに便利です。電波の弱い店内でも、一度開いていればチェックできます。'] },
    ],
    steps: ['献立を作る（または買う物を足す）', '売り場ごとに並んだリストを、買った物からチェック', '家族に送るときは「共有・コピー」'],
    faq: [FAQ_SHOP, FAQ_OFFLINE, FAQ_PRINT, { q: '分量の合計はどう表示されますか？', a: '大さじ・小さじ・カップで量る物は合計して「大さじ2と小さじ1」のように、肉や魚は g で、野菜は「1と1/2個」のように表示します。同じ材料が g と個でまざるときは「100g ＋ 1個」のように並べ、砂糖のように重さの目安がわかる物は g にそろえます。' }, ...BASE_FAQ],
    extra: shoppingHtml(),
    priority: '0.9',
  }),
  land({
    id: 'shoumi-kigen',
    path: 'shoumi-kigen/',
    name: '冷蔵庫の在庫と賞味期限の管理',
    title: '冷蔵庫の在庫・賞味期限の管理｜期限の近い順に並べて使い切り｜Kondate',
    description: '冷蔵庫・冷凍庫の食材と賞味期限・消費期限をメモして、期限の近い順に表示。期限が近い食材を使うレシピも提案。賞味期限と消費期限の違いも解説。無料・登録なし・データは端末の中だけ。',
    h1: '冷蔵庫の在庫と期限の管理',
    lead: '食材と期限を入れておくと、期限の近い順に並び、使い切れるレシピがわかります。',
    init: 'tab=fridge',
    sections: [
      { h: '賞味期限と消費期限の違い', body: ['消費期限は、お弁当・生肉・生菓子など傷みやすい食品に表示される「安全に食べられる期限」です。期限を過ぎたら食べないようにしましょう。賞味期限は、缶詰・スナック・乳製品など比較的傷みにくい食品の「おいしく食べられる期限」で、過ぎてもすぐに食べられなくなるわけではありません。', 'どちらも、袋や容器を開けずに、表示の方法で保存したときの期限です。開けたあとは期限に関係なく早めに食べきり、においや見た目がおかしいときは食べないでください。'] },
      { h: '使い切りのコツ', body: ['買ってきたらすぐに在庫メモに入れ、期限の近い物から献立に使います。作り置きも「作った日＋保存の目安」を期限として入れておくと、食べ忘れを防げます。買い物リストでは、在庫にある物を自動で除けます。'] },
    ],
    steps: ['食品・量・期限・場所（冷蔵・冷凍・常温）を入れる', '期限の近い順に並び、過ぎた物・今日まで・あと 2 日以内がひと目でわかる', '期限が近い物を使うレシピから献立を決める'],
    faq: [{ q: '賞味期限が過ぎた物は食べられますか？', a: '賞味期限は「おいしく食べられる期限」で、未開封で正しく保存していれば、過ぎてすぐ食べられなくなるわけではありません。ただし、においや見た目、味に変化がないかを確かめ、少しでもおかしければ食べないでください。消費期限が過ぎた物は食べないようにしましょう。' }, FAQ_KEEP, ...BASE_FAQ],
    tables: [keepTable()],
    caution: '期限・保存の日数は一般的な説明・目安です。食品の表示と、保存の状態を優先してください。',
  }),
  land({
    id: 'satou',
    path: 'satou/',
    name: '砂糖の大さじ・小さじ・カップのグラム',
    title: '砂糖 大さじ1は何グラム？ 小さじ・カップの早見表（上白糖・グラニュー糖）｜Kondate',
    description: '砂糖（上白糖）大さじ 1 は約 9g、小さじ 1 は約 3g、カップ 1 は約 130g。グラニュー糖・三温糖・きび砂糖・粉砂糖も一覧に。砂糖 10g・30g・50g・100g を大さじ・小さじで量るには？ 換算ツールつき。',
    h1: '砂糖の大さじ・小さじ・カップは何グラム？',
    lead: '上白糖は大さじ 1 で約 9 g。グラニュー糖は粒が詰まって約 12 g と重めです。',
    init: 'tab=convert&m=spoon&food=satou',
    sections: [{ h: '砂糖の種類で重さが違う', body: ['家庭でよく使う上白糖は、しっとりしていてすき間が多く、大さじ 1 で約 9 g です。お菓子によく使うグラニュー糖はさらさらで粒が詰まりやすく、大さじ 1 で約 12 g と重めになります。', 'レシピに「砂糖 30 g」とあれば、上白糖なら大さじ 3 と小さじ 1 ほど。お菓子づくりは重さの差が仕上がりに出やすいので、できればはかりで量りましょう。'] }],
    steps: FOOD_SPOON_STEPS,
    faq: [{ q: '砂糖大さじ 1 は何グラム？', a: '上白糖は約 9 g、グラニュー糖は約 12 g、三温糖・きび砂糖は約 9 g が一般的な目安です。小さじ 1 はその 1/3 で、上白糖なら約 3 g です。' }, { q: '砂糖 100 g は大さじ何杯？', a: '上白糖なら大さじ約 11 杯（カップ 3/4 強）、グラニュー糖なら大さじ約 8 杯が目安です。量が多いときはカップやはかりを使うと手早く量れます。' }, FAQ_ACCURACY, ...BASE_FAQ],
    tables: foodTables(['satou', 'granulated', 'sanontou', 'kibi', 'kona-zatou'], '砂糖'),
    priority: '0.7',
  }),
  land({
    id: 'shio',
    path: 'shio/',
    name: '塩の大さじ・小さじのグラム',
    title: '塩 小さじ1は何グラム？ 大さじ・少々・ひとつまみの早見表｜Kondate',
    description: '塩（精製塩）小さじ 1 は約 6g、大さじ 1 は約 18g。あら塩は小さじ 1 で約 5g と軽め。少々・ひとつまみの目安、塩 1g・2g・5g を小さじで量るには？ 換算ツールつき・無料。',
    h1: '塩の小さじ・大さじは何グラム？',
    lead: 'さらさらの精製塩は小さじ 1 で約 6 g。粒のあらい塩は軽く、同じ小さじでも約 5 g です。',
    init: 'tab=convert&m=spoon&food=shio',
    sections: [{ h: '塩の量り方と目安', body: ['食卓塩のようなさらさらの精製塩は、小さじ 1 で約 6 g、大さじ 1 で約 18 g です。粒があらく湿り気のある天然塩（あら塩）は、すき間が多いぶん軽く、小さじ 1 で約 5 g です。', '「少々」は親指と人さし指でつまんだ量で約 0.5 g、「ひとつまみ」は 3 本の指でつまんだ量で約 1 g が目安です。塩分を控えたいときは、小さじで量ってから入れると、使っている量がわかりやすくなります。'] }],
    steps: FOOD_SPOON_STEPS,
    faq: [{ q: '塩小さじ 1 は何グラム？', a: '精製塩（食卓塩）は約 6 g、あら塩（天然塩）は約 5 g が目安です。小さじ 1/2 なら精製塩で約 3 g です。' }, { q: '塩少々・ひとつまみは何グラム？', a: '少々は約 0.5 g（2 本の指でつまむ）、ひとつまみは約 1 g（3 本の指でつまむ）が一般的な目安です。手の大きさで変わるので、一度はかりで確かめておくと安心です。' }, FAQ_ACCURACY, ...BASE_FAQ],
    tables: foodTables(['shio', 'arajio'], '塩'),
    priority: '0.7',
  }),
  land({
    id: 'shouyu',
    path: 'shouyu/',
    name: 'しょうゆの大さじ・小さじのグラム',
    title: 'しょうゆ 大さじ1は何グラム？ 小さじ・カップと塩分の目安｜Kondate',
    description: 'しょうゆ大さじ 1 は約 18g、小さじ 1 は約 6g、カップ 1 は約 230g。うすくち・減塩しょうゆ、みりん・みそ・酒・酢との比較も。しょうゆ 10g・30g を大さじで量るには？ 換算ツールつき。',
    h1: 'しょうゆの大さじ・小さじは何グラム？',
    lead: 'しょうゆは水より少し重く、大さじ 1 で約 18 g。みりん・みそも同じくらいです。',
    init: 'tab=convert&m=spoon&food=shouyu',
    sections: [{ h: 'しょうゆ・みりん・酒の重さ', body: ['しょうゆ・うすくちしょうゆ・みりん・みそは、大さじ 1 で約 18 g と、水（15 g）より少し重めです。酒・酢・ワインは水とほぼ同じで約 15 g です。', '液体は、計量スプーンのふちいっぱい、表面が少し盛り上がるまで入れたのが 1 杯です。大さじ 1/2 は深さの 2/3 くらいまで入れると、ちょうど半分になります。'] }],
    steps: FOOD_SPOON_STEPS,
    faq: [{ q: 'しょうゆ大さじ 1 は何グラム？', a: '約 18 g です。小さじ 1 は約 6 g、カップ 1 は約 230 g が目安です。うすくちしょうゆ・減塩しょうゆもほぼ同じ重さです。' }, { q: 'うすくちしょうゆは塩分が少ないのですか？', a: 'うすくちしょうゆは色がうすいだけで、塩分は濃口しょうゆと同じくらいか、やや多めのものが一般的です。塩分を控えたいときは、減塩と表示されたしょうゆを選び、商品の表示を確かめてください。' }, FAQ_ACCURACY, ...BASE_FAQ],
    tables: foodTables(['shouyu', 'usukuchi', 'mirin', 'sake', 'miso', 'su'], 'しょうゆと液体調味料'),
    priority: '0.7',
  }),
  land({
    id: 'komugiko',
    path: 'komugiko/',
    name: '小麦粉の大さじ・カップのグラム',
    title: '小麦粉 大さじ1は何グラム？ カップ1・片栗粉・強力粉の早見表｜Kondate',
    description: '小麦粉（薄力粉）大さじ 1 は約 9g、小さじ 1 は約 3g、カップ 1 は約 110g。強力粉・片栗粉・米粉・パン粉・ホットケーキミックスも一覧に。小麦粉 100g をカップで量るには？ 換算ツールつき。',
    h1: '小麦粉の大さじ・カップは何グラム？',
    lead: '薄力粉は大さじ 1 で約 9 g、カップ 1 で約 110 g。片栗粉は少し重く、カップ 1 で約 130 g です。',
    init: 'tab=convert&m=spoon&food=hakurikiko',
    sections: [{ h: '粉の量り方', body: ['粉はふるってから、スプーンやカップにふんわりと入れて、表面をすりきります。袋からカップで直接すくったり、トントンと詰めたりすると、1〜2 割ほど重くなります。', 'パン粉はとても軽く、大さじ 1 で約 3 g です。片栗粉は小麦粉よりきめが細かく詰まりやすいため、カップ 1 では約 130 g と重めになります。'] }],
    steps: FOOD_SPOON_STEPS,
    faq: [{ q: '小麦粉 100 g はカップ何杯？', a: '薄力粉ならカップ約 1 杯弱（カップ 1 で約 110 g）、大さじなら約 11 杯が目安です。お菓子やパンは粉の量で仕上がりが変わるので、はかりで量るのがおすすめです。' }, { q: '片栗粉大さじ 1 は何グラム？', a: '約 9 g です。とろみづけの水溶き片栗粉は、片栗粉 1 に対して水 2 くらいで溶くのが一般的です。' }, FAQ_ACCURACY, ...BASE_FAQ],
    tables: foodTables(['hakurikiko', 'kyourikiko', 'katakuriko', 'komeko', 'panko', 'hotcake'], '粉'),
    priority: '0.7',
  }),
  land({
    id: 'bata',
    path: 'bata/',
    name: 'バター・油の大さじ・小さじのグラム',
    title: 'バター 大さじ1は何グラム？ 10gの切り方・油・マーガリンの早見表｜Kondate',
    description: 'バター大さじ 1 は約 12g、小さじ 1 は約 4g。200g の箱なら 1cm 幅で約 10g。サラダ油・ごま油・オリーブ油・マーガリンも大さじ 1 で約 12g。バター 10g・20g の量り方と換算ツール。無料。',
    h1: 'バター・油の大さじ・小さじは何グラム？',
    lead: 'バター・油・マーガリンは水より軽く、大さじ 1 で約 12 g。バターは箱で切り分けると量りやすくなります。',
    init: 'tab=convert&m=spoon&food=butter',
    sections: [{ h: 'バターを量るコツ', body: ['かたいバターを計量スプーンで量るのは大変なので、重さで切り分けるのがおすすめです。200 g の箱入りなら、長い辺を 20 等分（約 1 cm 幅）にすると 1 切れ約 10 g です。買ってきたら切り分けて冷凍しておくと便利です。', '油は大さじ 1 で約 12 g、小さじ 1 で約 4 g です。炒め物の「油 大さじ 1」は、ふだんフライパンに回し入れている量より多いことがあるので、一度量ってみると目安がつかめます。'] }],
    steps: FOOD_SPOON_STEPS,
    faq: [{ q: 'バター 10 g は大さじ何杯？', a: '大さじ約 1 杯弱（大さじ 1 で約 12 g）、小さじなら約 2 と 1/2 杯です。200 g の箱なら 1 cm 幅に切ると約 10 g です。' }, { q: 'オリーブ油やごま油も同じ重さですか？', a: 'サラダ油・ごま油・オリーブ油は、どれも大さじ 1 で約 12 g が目安です。マヨネーズも約 12 g です。' }, FAQ_ACCURACY, ...BASE_FAQ],
    tables: foodTables(['butter', 'margarine', 'abura', 'gomaabura', 'olive', 'mayo'], 'バター・油'),
    priority: '0.7',
  }),
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。献立・レシピ・買い物リストはサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
];

export function normalizeSiteUrl(url: string | undefined): string {
  const u = (url || DEFAULT_SITE_URL).trim();
  return u.endsWith('/') ? u : `${u}/`;
}

export function normalizeBase(base: string): string {
  if (base === './' || base === '') return '/';
  let b = base.startsWith('/') ? base : `/${base}`;
  if (!b.endsWith('/')) b += '/';
  return b;
}

export function mailtoHref(email: string, subject: string): string {
  return email ? `mailto:${email}?subject=${encodeURIComponent(subject)}` : '';
}

export function sitemapXml(siteUrl: string, lastmod: string): string {
  const all = [...ALL_PAGES.map((p) => ({ path: p.path, priority: p.priority })), ...LEGAL_PAGES];
  const urls = all.map((p) => `  <url>\n    <loc>${siteUrl}${p.path}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${p.priority}</priority>\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(siteUrl: string, noindex: boolean): string {
  return noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n`;
}

export function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
const jsonLd = (obj: unknown) => JSON.stringify(obj).replace(/</g, '\\u003c');

/** <head> に入れるタグ（title・description・canonical・OGP・構造化データ） */
export function headHtml(o: { siteUrl: string; path: string; title: string; description: string; noindex: boolean; page?: Page }): string {
  const url = o.siteUrl + o.path;
  const tags = [
    `<title>${esc(o.title)}</title>`,
    `<meta name="description" content="${esc(o.description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    o.noindex ? '<meta name="robots" content="noindex,nofollow">' : '<meta name="robots" content="index,follow,max-image-preview:large">',
    `<meta property="og:type" content="${o.path ? 'article' : 'website'}">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:locale" content="ja_JP">`,
    `<meta property="og:title" content="${esc(o.title)}">`,
    `<meta property="og:description" content="${esc(o.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(o.siteUrl)}og.png">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${SITE_NAME} 分量の換算・献立・買い物リスト">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ];
  const p = o.page;
  if (p) {
    const ld: unknown[] = [];
    if (p.id === 'top') {
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: SITE_NAME,
        url: o.siteUrl,
        description: p.description,
        applicationCategory: 'LifestyleApplication',
        operatingSystem: 'Web ブラウザ（iOS・Android・PC）',
        inLanguage: 'ja',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
      });
    } else {
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: SITE_NAME, item: o.siteUrl },
          { '@type': 'ListItem', position: 2, name: p.name, item: url },
        ],
      });
    }
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: `${p.id === 'top' ? 'Kondate' : p.name}の使い方`,
      step: p.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s })),
    });
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: p.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    });
    for (const x of ld) tags.push(`<script type="application/ld+json">${jsonLd(x)}</script>`);
  }
  return tags.join('\n    ');
}

export function heroHtml(p: Page, base: string): string {
  const crumb =
    p.id === 'top' ? '' : `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${SITE_NAME}</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>`;
  return `${crumb}<h1 id="hero-h">${esc(p.h1)}</h1>
        <p class="lead">${esc(p.lead)}</p>`;
}

function tableHtml(t: QuickTable, i: number): string {
  const head = t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('');
  const rows = t.rows.map((r) => `<tr>${r.map((c, j) => (j === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('');
  return `<div class="quick-wrap" role="region" aria-labelledby="qt-${i}" tabindex="0"><table class="quick"><caption id="qt-${i}">${esc(t.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>${t.note ? `<p class="quick-note">${esc(t.note)}</p>` : ''}`;
}

/** 説明・表・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const caution = p.caution ? `<p class="caution">${esc(p.caution)}</p>` : '';
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const tables = p.tables.length ? `<section class="seo-block" aria-labelledby="quick-h"><h2 id="quick-h">早見表・目安</h2>${p.tables.map(tableHtml).join('')}</section>` : '';
  const extra = p.extra ? (p.extra.startsWith('<section') ? p.extra : `<section class="seo-block" aria-labelledby="ex-h"><h2 id="ex-h">例</h2>${p.extra}</section>`) : '';
  const recipes = p.id === 'top' || p.id === 'kondate-1shuukan' ? recipeListHtml() : '';
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '献立と分量換算のツール（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${caution}
${sections}
${tables}
${extra}
${recipes}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ご注意（入力した内容は送信しません）</h2>
  <p>献立・自分のレシピ・買い物リスト・冷蔵庫の在庫は、この端末のブラウザ（localStorage）にだけ保存し、外部には一切送信しません。運営者のサーバーにも残りません。</p>
  <p>重さ・時間・温度・保存日数は一般的な目安で、このツールのために独自にまとめたものです。食品の表示や機器の説明書、医師・栄養士などの指示がある場合はそちらを優先してください。食物アレルギーのある方は、材料と商品の表示を必ず確かめてください。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別のページ</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

/** 全ページ共通のフッター */
export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(
    `<footer class="site-footer">
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li><a href="${base}oosaji-gram/">大さじ1は何グラム</a></li>
      <li><a href="${base}kondate-1shuukan/">1週間の献立表</a></li>
      <li><a href="${base}kaimono-list/">買い物リスト</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">入力した内容はこの端末の中だけに保存し、外部に送信しません。重さ・時間・保存日数は一般的な目安です。</p>
  <p class="copy">© ${year} ${OPERATOR_PLACEHOLDER} ／ ${SITE_NAME}</p>
</footer>`,
    appsRoot,
  );
}

export function contactHtml(email: string): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  return mail ? `<a href="${esc(mail)}">${esc(email)}</a>（件名「${MAIL_SUBJECT}」）` : CONTACT_PLACEHOLDER;
}

/** ページの HTML（テンプレートのプレースホルダーを埋める） */
export function renderPage(template: string, p: Page, o: { siteUrl: string; base: string; noindex: boolean; appsRoot?: string }): string {
  return template
    .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: p.path, title: p.title, description: p.description, noindex: o.noindex, page: p }))
    .replace('<!--HERO-->', heroHtml(p, o.base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(p, o.base, o.appsRoot))
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-init="${esc(p.init)}"`);
}

