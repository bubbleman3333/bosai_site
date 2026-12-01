/**
 * サイトの文言と SEO 用のデータ（用途別ランディング・祝日や六曜の一覧・FAQ・構造化データ）。
 * vite.config.ts（ビルド時の HTML 生成）とアプリの両方から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
import { fromSerial, toSerial, weekday, daysInMonth } from './lib/date.ts';
import { HOLIDAY_SOURCE, holidaysOfYear, isForecastYear, isHoliday } from './lib/holidays.ts';
import { ROKUYOU, rokuyou, sekki, warekiYear } from './lib/koyomi.ts';
import type { Settings } from './lib/settings.ts';

export const APP_NAME = 'Koyomi';
export const APP_NAME_JA = 'こよみ';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/koyomi/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Koyomi';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
/** 本文の下に載せる一覧（祝日・六曜など）。html は esc 済みのものを作る */
export type Extra = 'holidays' | 'rokuyou' | 'renkyu' | 'wareki' | 'sekki' | 'paper' | 'gomi';

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** ツールの最初の設定（保存した設定がなければこれを使う） */
  preset: Partial<Settings>;
  /** 一覧を載せる年 */
  year: number;
  extras: Extra[];
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const WD = ['日', '月', '火', '水', '木', '金', '土'];
const md = (s: number) => {
  const d = fromSerial(s);
  return `${d.m}月${d.d}日（${WD[weekday(s)]}）`;
};

/* ---------- 一覧（静的 HTML） ---------- */

export function holidayRows(y: number) {
  return holidaysOfYear(y).map((h) => ({ date: md(h.serial), name: h.name, kind: h.kind, serial: h.serial }));
}

/** 土日・祝日が 3 日以上続く連休 */
export function renkyu(y: number): { from: number; to: number; days: number }[] {
  const off = (s: number) => weekday(s) === 0 || weekday(s) === 6 || isHoliday(s);
  const out: { from: number; to: number; days: number }[] = [];
  const first = toSerial(y, 1, 1);
  const last = toSerial(y, 12, 31);
  let s = first;
  while (s <= last) {
    if (!off(s)) {
      s++;
      continue;
    }
    let e = s;
    while (e + 1 <= last + 3 && off(e + 1)) e++;
    if (e - s + 1 >= 3 && [...Array(e - s + 1)].some((_, i) => isHoliday(s + i))) out.push({ from: s, to: e, days: e - s + 1 });
    s = e + 1;
  }
  return out;
}

export function rokuyouDays(y: number, m: number, name: string): number[] {
  const out: number[] = [];
  for (let d = 1; d <= daysInMonth(y, m); d++) if (rokuyou(toSerial(y, m, d)) === name) out.push(d);
  return out;
}

export function sekkiRows(y: number) {
  const out: { date: string; name: string }[] = [];
  for (let s = toSerial(y, 1, 1); s <= toSerial(y, 12, 31); s++) {
    const n = sekki(s);
    if (n) out.push({ date: md(s), name: n });
  }
  return out;
}

const ETO = ['申', '酉', '戌', '亥', '子', '丑', '寅', '卯', '辰', '巳', '午', '未'];
const ETO_YOMI: Record<string, string> = { 申: 'さる', 酉: 'とり', 戌: 'いぬ', 亥: 'い', 子: 'ね', 丑: 'うし', 寅: 'とら', 卯: 'う', 辰: 'たつ', 巳: 'み', 午: 'うま', 未: 'ひつじ' };
export const etoOf = (y: number) => ETO[y % 12];

function extraHtml(x: Extra, y: number): string {
  switch (x) {
    case 'holidays': {
      const rows = holidayRows(y).map((h) => `<tr><td>${h.date}</td><td>${esc(h.name)}</td></tr>`).join('');
      const note = isForecastYear(y)
        ? `${y} 年の春分の日・秋分の日は計算による推定です。正式には前年 2 月の官報（暦要項）で確定します。祝日法が改正された場合も変わることがあります。`
        : `${y} 年の春分の日・秋分の日は官報（暦要項）で確定済みです。`;
      return `<section class="seo-block" aria-labelledby="hol-h"><h2 id="hol-h">${y} 年（${warekiYear(y)}）の祝日・休日一覧（${holidaysOfYear(y).length} 日）</h2>
<table class="list"><thead><tr><th scope="col">日付</th><th scope="col">祝日・休日</th></tr></thead><tbody>${rows}</tbody></table>
<p class="note">出典: <a href="${HOLIDAY_SOURCE.url}" rel="noopener">${esc(HOLIDAY_SOURCE.title)}</a>（内閣府）。振替休日（祝日が日曜のときは、その後の最初の平日）と国民の休日（祝日に挟まれた平日）は法律の規則で計算しています。${note}</p></section>`;
    }
    case 'renkyu': {
      const rows = renkyu(y)
        .map((r) => `<tr><td>${md(r.from)}〜${md(r.to)}</td><td>${r.days} 連休</td></tr>`)
        .join('');
      return `<section class="seo-block" aria-labelledby="renkyu-h"><h2 id="renkyu-h">${y} 年の 3 連休以上（土日・祝日の連なり）</h2>
<table class="list"><thead><tr><th scope="col">期間</th><th scope="col">日数</th></tr></thead><tbody>${rows}</tbody></table>
<p class="note">年末年始やお盆の休み、会社・学校の休みは含みません。</p></section>`;
    }
    case 'rokuyou': {
      const rows = Array.from({ length: 12 }, (_, i) => i + 1)
        .map((m) => `<tr><th scope="row">${m}月</th><td>${rokuyouDays(y, m, '大安').join('・')}</td><td>${rokuyouDays(y, m, '友引').join('・')}</td><td>${rokuyouDays(y, m, '仏滅').join('・')}</td></tr>`)
        .join('');
      return `<section class="seo-block" aria-labelledby="rok-h"><h2 id="rok-h">${y} 年の大安・友引・仏滅の日（六曜カレンダー）</h2>
<div class="table-scroll"><table class="list"><thead><tr><th scope="col">月</th><th scope="col">大安</th><th scope="col">友引</th><th scope="col">仏滅</th></tr></thead><tbody>${rows}</tbody></table></div>
<p class="note">六曜は旧暦の月と日から決まります（旧暦の月＋日を 6 で割った余りが 0 なら大安、1 赤口、2 先勝、3 友引、4 先負、5 仏滅）。旧暦は朔（新月）と中気の時刻を天文計算で求めて作り、国立天文台の暦要項の日付と照合しています。</p></section>`;
    }
    case 'wareki': {
      const rows = [2026, 2027, 2028]
        .map((yy) => `<tr><td>${yy} 年</td><td>${warekiYear(yy)}</td><td>${etoOf(yy)}（${ETO_YOMI[etoOf(yy)]}）年</td><td>${holidaysOfYear(yy).length} 日</td></tr>`)
        .join('');
      return `<section class="seo-block" aria-labelledby="wa-h"><h2 id="wa-h">西暦と和暦（令和）の早見表</h2>
<table class="list"><thead><tr><th scope="col">西暦</th><th scope="col">和暦</th><th scope="col">干支（十二支）</th><th scope="col">祝日・休日の数</th></tr></thead><tbody>${rows}</tbody></table></section>`;
    }
    case 'sekki': {
      const rows = sekkiRows(y).map((r) => `<tr><td>${r.date}</td><td>${r.name}</td></tr>`).join('');
      return `<section class="seo-block" aria-labelledby="sek-h"><h2 id="sek-h">${y} 年の二十四節気</h2>
<details class="more"><summary>24 の節気の日付を見る</summary><table class="list"><thead><tr><th scope="col">日付</th><th scope="col">節気</th></tr></thead><tbody>${rows}</tbody></table></details></section>`;
    }
    case 'paper':
      return `<section class="seo-block" aria-labelledby="paper-h"><h2 id="paper-h">用紙の大きさ</h2>
<table class="list"><thead><tr><th scope="col">用紙</th><th scope="col">大きさ（mm）</th><th scope="col">向いている使い方</th></tr></thead><tbody>
<tr><td>A4</td><td>210 × 297</td><td>年間・月間・2〜3 か月。家庭のプリンターで</td></tr>
<tr><td>A3</td><td>297 × 420</td><td>壁に貼る年間・月間。コンビニのマルチコピー機で</td></tr>
<tr><td>B5・B4</td><td>182 × 257・257 × 364</td><td>ノートや掲示板の大きさに合わせるとき</td></tr>
<tr><td>はがき・L 判・A5</td><td>100 × 148・89 × 127・148 × 210</td><td>卓上（スタンドや写真立てに立てる）</td></tr>
<tr><td>A5・バイブル・M5</td><td>148 × 210・95 × 171・62 × 105</td><td>システム手帳のリフィル</td></tr>
</tbody></table></section>`;
    case 'gomi':
      return `<section class="seo-block" aria-labelledby="gomi-h"><h2 id="gomi-h">ゴミの日の入れ方の例</h2>
<ul class="manners"><li>「毎週 月・木」: 燃えるごみなど、毎週決まった曜日</li><li>「第 2・第 4 水曜」: 資源ごみなど、月に 2 回</li><li>「第 1 金曜」: 不燃ごみなど、月に 1 回</li><li>「祝日は収集しない」地域は、予定ごとに「祝日を除く」をオンに</li></ul></section>`;
  }
}

/* ---------- ページ ---------- */

const FREE: Faq = { q: '無料で使えますか？ 登録は必要ですか？', a: '無料で、登録も不要です。作ったカレンダーは家庭・学校・職場で自由に印刷して使えます（販売・再配布はご遠慮ください）。' };
const PRIVACY: Faq = { q: '入れた予定や写真はどこかに送信されますか？', a: '送信されません。カレンダーの作成と印刷はすべてお使いの端末の中で行い、設定・予定・表紙の写真は端末のブラウザ（localStorage）にだけ保存します。' };
const PRINT: Faq = { q: 'きれいに印刷するには？', a: '「印刷・PDF 保存」を押し、印刷の画面で用紙サイズを選んだ用紙（A4 など）に、倍率を「100%」または「実際のサイズ」にし、余白は「なし」（なければ「最小」）、「背景のグラフィック」をオンにします。PDF に保存するときは、送信先で「PDF に保存」を選びます。' };
const SHUKUJITSU: Faq = { q: '祝日は何をもとにしていますか？', a: '内閣府の「国民の祝日」についての公表と、祝日法の規則（振替休日・国民の休日）をもとに計算しています。春分の日・秋分の日は前年 2 月の官報で確定し、2028 年の値は計算による推定です。' };
const ROKU: Faq = { q: '六曜はどうやって計算していますか？', a: '旧暦（朔＝新月と中気の時刻から作る太陰太陽暦）の月と日から決めています。旧暦は天文計算で作り、国立天文台の暦要項の日付や旧正月・中秋の名月の日付と照合しています。' };

const STEPS = ['レイアウト（年間・月間・2〜3 か月・週間・卓上・手帳）と用紙を選ぶ', '年と始まりの月、祝日・六曜・和暦などの表示を選ぶ', '予定・記念日・ゴミの日を入れる（毎週・第 n ○曜・月末の繰り返しも）', '色のテーマと表紙を決めて「印刷・PDF 保存」'];

type Def = Omit<Page, 'steps' | 'priority'> & { steps?: string[]; priority?: string };
const page = (d: Def): Page => ({ steps: STEPS, priority: '0.8', ...d });

const yearPage = (y: number, path: string, priority: string): Page =>
  page({
    id: `y${y}`,
    path,
    name: `${y}年カレンダー`,
    title: `${y}年（${warekiYear(y)}）カレンダー 無料 印刷｜祝日・六曜入り A4・A3｜Koyomi`,
    description: `${y}年（${warekiYear(y)}）のカレンダーを無料で作って印刷。年間・月間・卓上・手帳リフィルを A4・A3 で。祝日（${holidaysOfYear(y).length} 日）・六曜・旧暦・週番号入り、予定やゴミの日も書き込めます。${y} 年の祝日一覧と 3 連休も掲載。`,
    h1: `${y}年（${warekiYear(y)}）のカレンダーを作って印刷`,
    lead: `祝日・六曜入りの ${y} 年のカレンダーを、年間・月間・卓上などから選んで、そのまま印刷・PDF 保存できます。`,
    year: y,
    preset: { year: y },
    extras: ['holidays', 'renkyu', 'rokuyou', 'sekki'],
    sections: [
      {
        h: `${y} 年のカレンダーの特徴`,
        body: [
          `${y} 年は ${warekiYear(y)}、${etoOf(y)}（${ETO_YOMI[etoOf(y)]}）年です。1 月 1 日は${WD[weekday(toSerial(y, 1, 1))]}曜日、祝日・休日は ${holidaysOfYear(y).length} 日あります。`,
          '年間・月間・2 か月・3 か月・週間・卓上・手帳リフィルのレイアウトから選び、祝日・六曜・旧暦・二十四節気・週番号・前後の月の日付を表示できます。',
        ],
      },
    ],
    faq: [
      { q: `${y} 年の祝日はいくつありますか？`, a: `振替休日・国民の休日を含めて ${holidaysOfYear(y).length} 日です（このページの一覧を参照）。${isForecastYear(y) ? '春分の日・秋分の日は推定で、前年 2 月の官報で確定します。' : ''}` },
      PRINT,
      SHUKUJITSU,
      FREE,
    ],
    priority,
  });

export const TOP: Page = page({
  id: 'top',
  path: '',
  name: 'トップ',
  title: 'カレンダー 2027 無料 印刷｜年間・月間・六曜・書き込み・卓上を作成｜Koyomi',
  description: '2026〜2028 年のカレンダーを無料で作成・印刷。年間（A4・A3）、月間（書き込み欄）、2〜3 か月、週間、卓上（はがき・L 判）、手帳リフィル。祝日・六曜・和暦・旧暦・週番号、予定やゴミの日（毎週・第 n ○曜）も。入力は外部に送信しません。',
  h1: '書き込めるカレンダーを、作ってすぐ印刷。',
  lead: '年間・月間・卓上・手帳まで。祝日と六曜入り、予定やゴミの日も入れて A4・A3 に。入力した内容は外部に送りません。',
  year: 2027,
  preset: {},
  extras: ['holidays', 'renkyu', 'paper'],
  sections: [
    {
      h: '印刷して使う、無料のカレンダー作成ツール',
      body: [
        'Koyomi（こよみ）は、2026〜2028 年のカレンダーを、レイアウト・用紙・表示を選んで作り、そのまま印刷や PDF 保存ができる無料のツールです。',
        '祝日（振替休日・国民の休日）、六曜、和暦、週番号、旧暦、二十四節気を表示でき、予定・記念日・ゴミの日を入れて家族ごとに色分けできます。色のテーマは 12 種類、白黒印刷向けの表示もあります。',
      ],
    },
  ],
  faq: [FREE, PRINT, PRIVACY, SHUKUJITSU, ROKU],
  priority: '1.0',
});

export const LANDINGS: Page[] = [
  yearPage(2027, '2027/', '0.9'),
  page({
    id: 'a4-2027',
    path: '2027-a4/',
    name: '2027年カレンダー A4',
    title: '2027年カレンダー A4 無料 印刷｜年間・月間（縦・横）祝日入り｜Koyomi',
    description: '2027 年（令和 9 年）のカレンダーを A4 で無料印刷。年間は 1 枚に 12 か月、月間は 12 枚。縦・横、日曜/月曜始まり、祝日・六曜入り。家庭のプリンターで余白なしでもきれいに収まる寸法です。',
    h1: '2027 年のカレンダー（A4 で印刷）',
    lead: 'A4 の縦・横に合わせて余白と文字の大きさを調整済み。家庭のプリンターでそのまま印刷できます。',
    year: 2027,
    preset: { year: 2027, paper: 'A4', layout: 'month', orient: 'landscape' },
    extras: ['holidays', 'paper'],
    sections: [{ h: 'A4 のカレンダーの選び方', body: ['壁に貼るなら月間（A4 横）、1 年を見渡すなら年間（A4 縦）、冷蔵庫に貼るなら 2 か月（A4 縦）が使いやすい大きさです。', '印刷の画面で用紙を A4、倍率を 100% にすると、画面のプレビューと同じ寸法で印刷されます。'] }],
    faq: [PRINT, { q: 'A4 で余白が切れてしまいます', a: 'プリンターによっては端の数ミリが印刷できません。このツールは 9 mm の余白を取っているので、倍率を 100%（実際のサイズ）にすれば切れません。「用紙に合わせる」にすると少し縮小されます。' }, FREE],
  }),
  page({
    id: 'nenkan-2027',
    path: '2027-nenkan/',
    name: '2027年 年間カレンダー',
    title: '2027年 年間カレンダー 無料 印刷｜1枚に12か月 A4・A3 祝日入り｜Koyomi',
    description: '2027 年の年間カレンダー（1 枚に 12 か月）を無料で作成・印刷。A4・A3 の縦横、4 月始まり（年度）にも。祝日・六曜・週番号入り、2027 年の祝日一覧と 3 連休もまとめています。',
    h1: '2027 年の年間カレンダー（1 枚に 12 か月）',
    lead: '1 年を 1 枚で見渡せる年間カレンダー。4 月始まりにすれば年度のカレンダーにもなります。',
    year: 2027,
    preset: { year: 2027, layout: 'year' },
    extras: ['holidays', 'renkyu'],
    sections: [{ h: '年間カレンダーの使い方', body: ['休みの予定や年間行事の確認に便利です。始まりの月を 4 月にすると、2027 年 4 月〜2028 年 3 月の年度カレンダーになります。', '書き込みたいときは A3 にすると 1 日のマスが大きくなります。'] }],
    faq: [{ q: '年度（4 月始まり）の年間カレンダーは作れますか？', a: '作れます。「始まりの月」を 4 月にすると、4 月〜翌年 3 月の 12 か月を 1 枚に並べます。' }, PRINT, FREE],
    priority: '0.9',
  }),
  page({
    id: 'gekkan-2027',
    path: '2027-gekkan/',
    name: '2027年 月間カレンダー',
    title: '2027年 月間カレンダー 無料 印刷｜書き込み欄・メモ欄つき A4｜Koyomi',
    description: '2027 年の月間カレンダー（1 か月 1 枚）を無料で印刷。書き込みしやすい大きなマス、メモ欄（下・右）、六曜・祝日入り。1 月から 12 か月分、または好きな月だけ印刷できます。',
    h1: '2027 年の月間カレンダー（1 か月 1 枚）',
    lead: '予定を書き込みやすい大きなマスとメモ欄。必要な月だけ印刷できます。',
    year: 2027,
    preset: { year: 2027, layout: 'month', orient: 'landscape' },
    extras: ['holidays', 'rokuyou'],
    sections: [{ h: '月間カレンダーの設定', body: ['メモ欄は「下」「右」「なし」から選べます。月数を 1 にすると、その月だけを印刷できます。', '入れた予定は該当の日のマスに印刷されます。家族ごとに色を分けられます。'] }],
    faq: [{ q: '1 か月だけ印刷できますか？', a: 'できます。「始まりの月」をその月に、「月数」を 1 にして印刷してください。' }, PRINT, PRIVACY],
    priority: '0.9',
  }),
  yearPage(2026, '2026/', '0.8'),
  yearPage(2028, '2028/', '0.8'),
  page({
    id: 'rokuyou',
    path: 'rokuyou/',
    name: '六曜カレンダー',
    title: '六曜カレンダー 2027 無料 印刷｜大安・友引・仏滅の日一覧｜Koyomi',
    description: '六曜（大安・赤口・先勝・友引・先負・仏滅）入りのカレンダーを無料で印刷。2027 年の大安・友引・仏滅の日を月ごとに一覧で掲載。旧暦は天文計算で作り、国立天文台の暦要項と照合しています。',
    h1: '六曜入りのカレンダー（2027 年）',
    lead: '結婚式・引っ越し・お葬式の日取りの確認に。六曜と旧暦の日付を表示して印刷できます。',
    year: 2027,
    preset: { year: 2027, layout: 'month', orient: 'landscape', show: { rokuyou: true, kyureki: true } as Settings['show'] },
    extras: ['rokuyou', 'holidays'],
    sections: [{ h: '六曜とは', body: ['六曜は、先勝・友引・先負・仏滅・大安・赤口の 6 つを日ごとに割り当てる暦の注記です。大安は結婚式など祝い事に、友引はお葬式を避ける日として、今も日取りの目安に使われます。', '六曜は旧暦の月の 1 日が月ごとに決まった六曜から始まり、順番に進みます。そのため、新暦のカレンダーでは途中で順番が飛ぶ日があります。'] }],
    faq: [ROKU, { q: '六曜の順番が途中で飛ぶのはなぜですか？', a: '旧暦の月が変わる日（朔日）に、その月の決まった六曜にリセットされるためです。例えば旧暦の 1 月 1 日は必ず先勝になります。' }, PRINT, FREE],
    priority: '0.9',
  }),
  page({
    id: 'shukujitsu-2027',
    path: 'shukujitsu-2027/',
    name: '2027年の祝日',
    title: '2027年（令和9年）の祝日一覧｜振替休日・3連休とカレンダー印刷｜Koyomi',
    description: '2027 年（令和 9 年）の祝日・休日は 17 日。春分の日（3 月 21 日・日曜）の振替休日 3 月 22 日を含む一覧と、3 連休以上の連休、祝日入りカレンダーの印刷。出典は内閣府「国民の祝日」について。',
    h1: '2027 年（令和 9 年）の祝日一覧',
    lead: '2027 年の祝日・振替休日と 3 連休を一覧に。祝日入りのカレンダーもそのまま印刷できます。',
    year: 2027,
    preset: { year: 2027, layout: 'year' },
    extras: ['holidays', 'renkyu', 'wareki'],
    sections: [{ h: '2027 年の祝日のポイント', body: ['2027 年の祝日・休日は 17 日です。春分の日（3 月 21 日）が日曜日のため、翌日の 3 月 22 日（月）が振替休日になります。', '国民の休日（祝日に挟まれた平日）は 2027 年にはありません。シルバーウィークの 9 月は、敬老の日（20 日）と秋分の日（23 日）の間が平日です。'] }],
    faq: [
      { q: '2027 年の祝日は何日ありますか？', a: '振替休日を含めて 17 日です。' },
      { q: '2027 年の振替休日はいつですか？', a: '3 月 22 日（月）です。春分の日（3 月 21 日）が日曜日のためです。' },
      { q: '2027 年のゴールデンウィークは何連休ですか？', a: '祝日は 4 月 29 日（木）と 5 月 3 日（月）〜5 日（水）で、土日と合わせると 5 月 1 日（土）〜5 日（水）が 5 連休です。4 月 30 日を休むと 4 月 29 日から 7 連休になります。' },
      SHUKUJITSU,
    ],
    priority: '0.9',
  }),
  page({
    id: 'kakikomi',
    path: 'kakikomi/',
    name: '書き込みカレンダー',
    title: '書き込み カレンダー 印刷 無料｜予定・家族の色分け・メモ欄つき｜Koyomi',
    description: '書き込みやすいカレンダーを無料で印刷。大きなマスとメモ欄の月間、家族ごとの色分け、予定・記念日・ゴミの日の繰り返し（毎週・第 n ○曜・月末）を入れて印刷。A4・A3、2026〜2028 年。',
    h1: '書き込みやすいカレンダー（予定入りで印刷）',
    lead: '手で書き込むためのマスの大きさ、メモ欄、決まった予定はあらかじめ印刷しておけます。',
    year: 2027,
    preset: { layout: 'month', orient: 'landscape', memo: 'bottom', font: 'm' },
    extras: ['gomi', 'holidays'],
    sections: [{ h: '書き込みやすくするコツ', body: ['A3 の月間にするとマスが約 2 倍になります。メモ欄を「右」にすると、To Do や買い物のリストを書けます。', '家族の予定は「誰の予定か」を選ぶと色分けされます。白黒で印刷するときは「白黒印刷向け」にすると、色の代わりに記号で区別できます。'] }],
    faq: [{ q: '家族ごとに色を分けられますか？', a: '分けられます。予定ごとに「家族・わたし・パートナー・子ども」などを選ぶと、その色で印刷されます。名前と色は変更できます。' }, PRIVACY, PRINT],
    priority: '0.9',
  }),
  page({
    id: 'takujou',
    path: 'takujou/',
    name: '卓上カレンダー',
    title: '卓上カレンダー 印刷 無料 2027｜はがき・L判・A5 折り目つき｜Koyomi',
    description: '卓上カレンダーを無料で作って印刷。はがき・L 判・A5 サイズ、A4 に 2 か月ずつ印刷して山折りにする折り目つきも。表紙に端末の写真を入れられます（写真は外部に送信しません）。',
    h1: '卓上カレンダー（はがき・L 判・A5）',
    lead: '写真立てやカードスタンドに立てられる大きさ。A4 で印刷して折るだけのテント型にもできます。',
    year: 2027,
    preset: { layout: 'desk', paper: 'hagaki', orient: 'landscape' },
    extras: ['paper'],
    sections: [{ h: '卓上カレンダーの作り方', body: ['はがき・L 判の写真用紙に印刷して、カードスタンドや写真立てに入れて使えます。', '「A4 に 2 面・折り目つき」にすると、A4 の紙の上下に 1 か月ずつ（上は逆さま）印刷します。真ん中の折り目で山折りにすると、表と裏で 2 か月の卓上カレンダーになります。'] }],
    faq: [{ q: 'はがきに印刷するには？', a: '印刷の画面で用紙サイズを「はがき（100 × 148 mm）」に、倍率を 100% にします。プリンターの手差しトレイにはがきを入れてください。' }, { q: '表紙の写真はどこかに送られますか？', a: '送られません。写真は端末の中で縮小して、ブラウザ（localStorage）に保存するだけです。' }, FREE],
  }),
  page({
    id: 'techou-refill',
    path: 'techou-refill/',
    name: '手帳リフィル',
    title: '手帳 リフィル 無料 印刷 2027｜A5・バイブル・M5 月間 穴位置ガイド｜Koyomi',
    description: 'システム手帳の月間リフィルを無料で印刷。A5・バイブル・M5 サイズ、穴位置のガイドつき。祝日・六曜・週番号入り、13 か月分（12 月始まり）にも。予定を入れて印刷できます。',
    h1: '手帳の月間リフィル（A5・バイブル・M5）',
    lead: '穴の位置の目安を印刷してパンチで開けられます。12 月始まり・13 か月分にもできます。',
    year: 2027,
    preset: { layout: 'refill', paper: 'bible', startMonth: 1, count: 12 },
    extras: ['paper'],
    sections: [{ h: 'リフィルの印刷と切り方', body: ['A4 の紙にそのサイズで印刷し、外側の線に沿って切ってから、穴位置のガイドに合わせて 6 穴（M5 は 5 穴）のパンチで穴を開けます。', '穴の位置は市販のバインダーの一般的な目安（間隔 19 mm）です。お使いのバインダーに合わせて確かめてください。'] }],
    faq: [{ q: 'バイブルサイズの大きさは？', a: '95 × 171 mm です。A5 は 148 × 210 mm、M5 は 62 × 105 mm です。' }, { q: '手帳用紙に直接印刷できますか？', a: 'プリンターが対応していれば、印刷の画面でユーザー定義の用紙サイズ（例: 95 × 171 mm）を選んで印刷できます。' }, PRINT],
  }),
  page({
    id: 'gomi-calendar',
    path: 'gomi-calendar/',
    name: 'ゴミ出しカレンダー',
    title: 'ゴミ出しカレンダー 作成 無料 印刷｜毎週・第2第4曜日の収集日を入れて｜Koyomi',
    description: 'ゴミ出しカレンダーを無料で作成して印刷。燃えるごみ（毎週）、資源ごみ（第 2・第 4 水曜）など収集日を繰り返しで入れ、祝日を除く設定も。冷蔵庫に貼れる 2 か月・月間、A4 で。',
    h1: 'ゴミ出しカレンダーを作る',
    lead: '収集日のルール（毎週○曜・第 n ○曜）を入れるだけで 1 年分のゴミの日が入ります。',
    year: 2027,
    preset: { layout: 'two', paper: 'A4', orient: 'portrait' },
    extras: ['gomi', 'holidays'],
    sections: [{ h: 'ゴミ出しカレンダーの作り方', body: ['「予定」で「ゴミ出しカレンダー」のテンプレートを入れ、お住まいの地域の収集日に合わせて曜日を直します。', '祝日に収集しない地域は、その予定の「祝日を除く」をオンにすると、祝日には印刷されません。収集日は自治体のお知らせで確かめてください。'] }],
    faq: [{ q: '第 2・第 4 水曜日のような収集日も入れられますか？', a: '入れられます。「毎月 第 n ○曜」を選び、第 2 と第 4、水曜を選びます。最終○曜も選べます。' }, { q: '年末年始の収集の休みは？', a: '自治体ごとに違うため自動では入りません。「1 回だけ」の予定で「収集なし」などと入れてください。' }, PRIVACY],
    priority: '0.9',
  }),
  page({
    id: 'shuukan',
    path: 'shuukan/',
    name: '週間カレンダー',
    title: '週間カレンダー 印刷 無料 2027｜バーチカル（時間軸）A4・A5｜Koyomi',
    description: '週間カレンダー（バーチカル・時間軸つき）を無料で印刷。1 週間 1 枚、A4・A5・B5、時間の範囲を選べます。祝日・週番号入り、予定を入れて印刷。',
    h1: '週間カレンダー（バーチカル）',
    lead: '1 週間を時間軸で見る週間レイアウト。勉強や仕事の時間の計画に。',
    year: 2027,
    preset: { layout: 'week', paper: 'A4', orient: 'landscape', weekStart: 1, count: 1, show: { weekNo: true } as Settings['show'] },
    extras: ['holidays'],
    sections: [{ h: '週間（バーチカル）の使い方', body: ['縦に時間、横に 7 日を並べたレイアウトです。時間の範囲（例: 7〜22 時）を選べます。', '月数を 1 にすると、その月にかかる週（4〜6 枚）を印刷します。'] }],
    faq: [{ q: '何週分印刷できますか？', a: '選んだ月数にかかるすべての週を 1 週 1 枚で印刷します。1 年分なら 53 枚ほどです。' }, PRINT, FREE],
  }),
  page({
    id: 'getsuyou',
    path: 'getsuyou-hajimari/',
    name: '月曜始まりカレンダー',
    title: '月曜始まり カレンダー 2027 無料 印刷｜週番号・土日が並ぶ｜Koyomi',
    description: '月曜始まりのカレンダーを無料で印刷。土日が週末に並び、ISO 週番号も表示できます。年間・月間・手帳、A4・A3、2026〜2028 年。',
    h1: '月曜始まりのカレンダー',
    lead: '仕事の予定と週末が見やすい月曜始まり。週番号（ISO）も入れられます。',
    year: 2027,
    preset: { weekStart: 1, layout: 'month', orient: 'landscape', show: { weekNo: true } as Settings['show'] },
    extras: ['holidays'],
    sections: [{ h: '月曜始まりと週番号', body: ['月曜始まりでは土曜・日曜が週の終わりに並ぶので、週末の予定がまとめて見られます。', '週番号は ISO 8601（月曜始まり・その年の最初の木曜を含む週が第 1 週）で表示します。2027 年 1 月 1 日（金）は 2026 年の第 53 週です。'] }],
    faq: [{ q: '週番号はどの数え方ですか？', a: '月曜始まりでは ISO 8601 の週番号、日曜始まりでは「1 月 1 日を含む週を第 1 週」とする数え方で表示します。' }, PRINT, FREE],
  }),
  page({
    id: 'wareki',
    path: 'wareki/',
    name: '和暦入りカレンダー',
    title: '和暦入り カレンダー 令和9年（2027年）無料 印刷｜早見表つき｜Koyomi',
    description: '和暦（令和）入りのカレンダーを無料で印刷。令和 8 年（2026 年）〜令和 10 年（2028 年）、西暦と和暦の早見表・干支つき。年間・月間を A4・A3 で。',
    h1: '和暦（令和）入りのカレンダー',
    lead: '見出しに「2027 年（令和 9 年）」のように和暦を入れて印刷できます。',
    year: 2027,
    preset: { show: { wareki: true } as Settings['show'] },
    extras: ['wareki', 'holidays'],
    sections: [{ h: '和暦の表示', body: ['見出しの年に和暦を添えて印刷します。役所の書類や学校の予定表など、和暦で書くことが多い場面で便利です。', '2026 年は令和 8 年、2027 年は令和 9 年、2028 年は令和 10 年です。'] }],
    faq: [{ q: '2027 年は令和何年ですか？', a: '令和 9 年です。2026 年は令和 8 年、2028 年は令和 10 年です。' }, { q: '和暦と西暦の換算をもっと詳しく知りたい', a: '同じサイトの「日付・年齢・和暦の計算」（Hizuke）で、生年月日や明治〜令和の換算ができます。' }, FREE],
  }),
  page({
    id: 'a3',
    path: 'a3/',
    name: 'A3 カレンダー',
    title: 'A3 カレンダー 無料 印刷 2027｜壁に貼る年間・月間 大きな文字｜Koyomi',
    description: 'A3 サイズのカレンダーを無料で印刷。壁に貼る年間カレンダー、書き込みやすい月間カレンダーを大きな文字で。コンビニのマルチコピー機で印刷する PDF の保存方法も。',
    h1: 'A3 のカレンダー（壁に貼る大きさ）',
    lead: '大きな文字と大きなマスで、離れても見やすく、たくさん書き込めます。',
    year: 2027,
    preset: { paper: 'A3', layout: 'year', orient: 'landscape', font: 'l' },
    extras: ['paper', 'holidays'],
    sections: [{ h: 'A3 で印刷するには', body: ['A3 に対応したプリンターで、用紙サイズを A3 にして印刷します。家にない場合は「PDF に保存」して、コンビニのマルチコピー機（ネットプリント）で A3 を選んで印刷できます。'] }],
    faq: [{ q: 'A4 のプリンターで A3 を印刷できますか？', a: 'そのままではできません。PDF に保存してコンビニのマルチコピー機で印刷するか、A4 の設定で作り直してください。' }, PRINT, FREE],
  }),
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。祝日・六曜などの情報は目安で、正確性を保証するものではありません。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力した予定・写真・設定はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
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
    `<meta property="og:image:alt" content="${SITE_NAME} カレンダーの作成と印刷">`,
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
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Web ブラウザ（スマートフォン・パソコン）',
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
    ld.push({ '@context': 'https://schema.org', '@type': 'HowTo', name: `${p.id === 'top' ? 'カレンダー' : p.name}の作り方`, step: p.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, text: s })) });
    ld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
    for (const x of ld) tags.push(`<script type="application/ld+json">${jsonLd(x)}</script>`);
  }
  return tags.join('\n    ');
}

export function heroHtml(p: Page, base: string): string {
  const crumb = p.id === 'top' ? '' : `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${SITE_NAME}</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>`;
  return `${crumb}<h1 id="hero-h">${esc(p.h1)}</h1>
        <p class="lead">${esc(p.lead)}</p>`;
}

/** 説明・一覧・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const extras = p.extras.map((x) => extraHtml(x, p.year)).join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'カレンダー作成（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${extras}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">入力内容の扱い</h2>
  <p>カレンダーの作成・印刷はすべてお使いの端末の中で行います。入れた予定・家族の名前・表紙の写真・設定は端末のブラウザ（localStorage）にだけ保存し、運営者を含む第三者には送信しません。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別のカレンダー</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(
    `<footer class="site-footer">
  <p class="foot-disclaimer">祝日は内閣府「国民の祝日」についての公表と祝日法の規則によります。2028 年の春分・秋分の日は推定で、官報で確定します。六曜・旧暦・節気は天文計算による目安です。</p>
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-preset="${esc(JSON.stringify(p.preset))}"`);
}

export const ROKUYOU_NAMES = ROKUYOU;
