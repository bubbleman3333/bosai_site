/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { buildItems, condText, normalizeCond, qtyLabel } from './core/build.ts';
import { dueText } from './core/dates.ts';
import type { Cond, Template } from './core/types.ts';
import { TEMPLATES, tplById } from './data/templates.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Mochimono';
export const APP_NAME_JA = 'もちもの';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/mochimono/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Mochimono';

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
  /** 最初の画面（t=テンプレート&n=泊数&a=大人&k=子ども&o=オプション。? なし） */
  init: string;
  /** 本文に例として載せるリスト */
  tpl?: string;
  preset?: Partial<Cond>;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  tables: QuickTable[];
  priority: string;
};

// ---- よく出る質問 ----
const FAQ_FREE: Faq = { q: '無料ですか？ 登録は必要ですか？', a: '無料で、会員登録・ログイン・メールアドレスの入力もいりません。ページを開いたらすぐにリストを作ってチェックできます。ホーム画面に追加すればアプリのように使えます。' };
const FAQ_DATA: Faq = { q: '入力した内容は外部に送信されませんか？', a: 'リストの内容は、この端末のブラウザ（localStorage）にだけ保存し、外部には一切送信しません。運営者のサーバーにも残りません。ブラウザのデータを消すとリストも消えるので、大事なリストは「自分のテンプレートに保存」や共有 URL の控えで残してください。' };
const FAQ_SHARE: Faq = { q: '家族や同行者とリストを共有できますか？', a: '「共有」を押すと、リストの中身を圧縮して入れた URL ができます。LINE やメールで送ると、相手はその URL を開くだけで同じリストを自分の端末に取り込めます。中身は URL の # 以降に入っていて、サーバーには送られません。自動で同期はしないので、変えたらもう一度共有してください。' };
const FAQ_REUSE: Faq = { q: '次の旅行でも使い回せますか？', a: '使い終わったリストを「複製」すると、チェックが外れた状態で同じ中身のリストができます。「自分のテンプレートに保存」しておけば、いつもの出張・帰省の持ち物をワンタップで作れます。毎回忘れる物は ★ を押しておくと、次に同じテンプレートで作るときに最初から入ります。' };
const FAQ_PRINT: Faq = { q: '紙に印刷できますか？', a: '「印刷」を押すと、チェックボックス（□）つきの表にして印刷できます。カテゴリごとに 2 列で並び、数量や期限も入ります。冷蔵庫や玄関に貼っておくと家族も使えます。' };
const FAQ_OFFLINE: Faq = { q: '電波がない所でも使えますか？', a: '一度開いたあとは、オフラインでも開いてチェックできます（ホーム画面に追加しておくと便利です）。キャンプ場や機内、山の中でも使えます。' };
const FAQ_QTY: Faq = { q: '数量（枚数）はどうやって決まりますか？', a: '下着・靴下は「泊数＋1 日ぶん × 人数」（7 泊以上は洗濯する前提で 7 枚まで）、着替えのトップスは泊数ぶん、など項目ごとのきまりで計算します。季節（冬は防寒着・カイロ、夏は日よけ・虫よけ）や、車・飛行機・子ども連れなどの条件で項目が増えたり減ったりします。数量はあとから − ＋ で変えられます。' };
const FAQ_ICS: Faq = { q: 'やることをカレンダーに入れられますか？', a: '引っ越し・入学準備・大掃除のような「やること」のリストは、基準日（引っ越し日など）から「○日前まで」の期限を計算し、「カレンダーに追加」で .ics ファイルにできます。iPhone・Android・Google カレンダー・Outlook で開くと、期限の日に終日の予定として入ります。' };

const BASE_FAQ = [FAQ_FREE, FAQ_DATA, FAQ_SHARE];

/** 初期化の文字列 */
function initOf(tpl: string, p: Partial<Cond> = {}): string {
  const q = new URLSearchParams({ t: tpl });
  if (p.n !== undefined) q.set('n', String(p.n));
  if (p.adults !== undefined) q.set('a', String(p.adults));
  if (p.kids !== undefined) q.set('k', String(p.kids));
  if (p.opts?.length) q.set('o', p.opts.join(','));
  return q.toString();
}

/** 例のリストの条件（季節は春で固定。季節の項目は「条件で変わる物」に載せる） */
export function exampleCond(t: Template, preset: Partial<Cond> = {}): Cond {
  return normalizeCond(t, { ...t.defaults, season: 'spring', opts: t.options.filter((o) => o.on).map((o) => o.id), ...preset });
}

// ---- 早見表 ----
function ryokouTable(): QuickTable {
  const t = tplById('ryokou')!;
  const rows = [0, 1, 2, 3, 4, 5, 7].map((n) => {
    const items = buildItems(t, normalizeCond(t, { n, adults: 1, season: 'spring', opts: [] }));
    const q = (id: string) => {
      const i = items.find((x) => x.id === id);
      return i ? qtyLabel(i) : '—';
    };
    return [n === 0 ? '日帰り' : `${n}泊${n + 1}日`, q('under'), q('socks'), q('tops'), q('bottoms')];
  });
  return { caption: '泊数別の衣類の枚数（1 人あたり）', head: ['日程', '下着', '靴下', 'トップス', 'ボトムス'], rows, note: '7 泊以上は洗濯する前提で、下着・靴下は 7 枚まで。人数ぶん増えます。' };
}

function bousaiTable(): QuickTable {
  const t = tplById('bousai')!;
  const rows = [1, 2, 3, 4, 5].map((p) => {
    const q = (days: number, id: string) => {
      const i = buildItems(t, normalizeCond(t, { n: days, adults: p, season: 'spring', opts: [] })).find((x) => x.id === id)!;
      return qtyLabel(i);
    };
    return [`${p}人`, q(3, 'water'), q(7, 'water'), q(3, 'toilet'), q(7, 'toilet')];
  });
  return { caption: '人数・日数別の水と簡易トイレの量', head: ['人数', '水（3日）', '水（7日）', 'トイレ（3日）', 'トイレ（7日）'], rows, note: '水は 1 人 1 日 3 リットル（飲料・調理用）、簡易トイレは 1 人 1 日 5 回が目安（出典は下に記載）。' };
}

function todoTable(id: string, caption: string): QuickTable {
  const t = tplById(id)!;
  const items = buildItems(t, exampleCond(t, { opts: t.options.map((o) => o.id) }));
  const groups = new Map<number, string[]>();
  for (const i of items) groups.set(i.due!, [...(groups.get(i.due!) ?? []), i.name]);
  const rows = [...groups.entries()].sort((a, b) => b[0] - a[0]).map(([due, names]) => [dueText(due), names.join('、')]);
  return { caption, head: ['いつまでに', 'やること'], rows, note: '時期は目安です。条件（市区町村をまたぐ・車がある など）で項目が変わります。' };
}

function campTable(): QuickTable {
  const t = tplById('camp')!;
  const rows = [2, 3, 4].map((p) => {
    const items = buildItems(t, normalizeCond(t, { n: 1, adults: p, season: 'spring', opts: ['car', 'fire'] }));
    const q = (id: string) => qtyLabel(items.find((x) => x.id === id)!);
    return [`${p}人・1泊`, q('sleeping'), q('chair'), q('dish'), q('water'), q('headlight')];
  });
  return { caption: '人数別の主な数量（1 泊 2 日）', head: ['人数', '寝袋', 'チェア', '食器', '飲み水', 'ヘッドライト'], rows };
}

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: '持ち物チェックリスト',
  title: '持ち物チェックリスト｜旅行・出張・防災・引っ越しのリストを無料で作成｜Mochimono',
  description: '旅行・海外旅行・出張・キャンプ・出産入院・引っ越し・防災備蓄の持ち物・やることリストを、泊数・人数・季節に合わせて自動で作成。タップでチェック、家族と URL で共有、印刷、カレンダー登録。無料・登録なし・オフライン対応。',
  h1: '持ち物・やることのチェックリスト',
  lead: '泊数・人数・季節を選ぶだけで、数量まで入ったリストができます。チェックして、保存して、次も使い回せます。',
  init: '',
  sections: [
    {
      h: 'Mochimono でできること',
      body: [
        '12 種類のテンプレート（国内旅行・海外旅行・出張・キャンプ・温泉・出産入院・引っ越し・大掃除・防災備蓄・非常用持ち出し袋・入学準備・就活）から選び、泊数・人数・季節・オプション（車・飛行機・子ども連れ など）を入れると、項目と数量が入ったリストができます。2 泊なら下着 3 枚、冬なら防寒具とカイロ、という具合です。',
        'タップでチェック、カテゴリ別の進み具合、未チェックだけの表示、並べ替え、項目の追加・削除・数量の変更ができます。毎回忘れる物には ★ をつけておくと、次に作るときも最初から入ります。',
        '家族・同行者には共有 URL や LINE の文面で送れます。印刷用のチェックボックスつきの表、やることの期限をカレンダー（.ics）に入れる機能もあります。リストの内容は端末の中だけに保存し、外部には送信しません。',
      ],
    },
  ],
  steps: ['テンプレートを選ぶ', '泊数・人数・季節・オプションを選んで「このリストで始める」', 'タップでチェック。共有・印刷・保存して次も使う'],
  faq: [FAQ_QTY, FAQ_REUSE, FAQ_PRINT, FAQ_ICS, FAQ_OFFLINE, ...BASE_FAQ],
  tables: [],
  priority: '1.0',
};

type L = Omit<Page, 'init' | 'tables' | 'priority'> & { tables?: QuickTable[]; priority?: string };
const land = (p: L): Page => ({ tables: [], priority: '0.8', ...p, init: initOf(p.tpl!, p.preset) });

export const LANDINGS: Page[] = [
  land({
    id: 'ryokou',
    path: 'ryokou/',
    name: '旅行の持ち物リスト',
    title: '旅行の持ち物リスト｜泊数・人数・季節で枚数がわかるチェックリスト｜Mochimono',
    description: '国内旅行の持ち物リスト。1 泊・2 泊・3 泊など泊数と人数、季節を選ぶと、下着や着替えの枚数まで入ったチェックリストに。車・飛行機・海の条件も。タップでチェック、家族と共有、印刷できる。無料・登録なし。',
    h1: '旅行の持ち物リスト（泊数で枚数がわかる）',
    lead: '泊数と人数を選ぶと、下着・靴下・着替えの枚数まで入った持ち物リストになります。',
    tpl: 'ryokou',
    preset: { n: 2 },
    sections: [
      { h: '旅行の持ち物の考え方', body: ['持ち物は「なくすと困る物（貴重品）」「人数・日数で数が変わる物（衣類）」「現地でも買える物（洗面・日用品）」に分けると忘れにくくなります。まず貴重品を確認し、衣類は泊数で枚数を決め、日用品は宿のアメニティを確認して減らします。', '下着・靴下は 1 日 1 枚で「泊数＋1」、トップスは泊数ぶん、ボトムスは 2 泊に 1 枚が目安です。長い旅行は宿で洗濯する前提にすると荷物が減ります。'] },
    ],
    steps: ['泊数・人数・季節を選ぶ', '車・飛行機・海など当てはまる物を選ぶ', '詰めた物からタップでチェック'],
    faq: [FAQ_QTY, { q: '飛行機に乗るとき気をつける物は？', a: 'モバイルバッテリーは預け入れの荷物に入れられず、機内に持ちこむ必要があります（個数・容量の制限もあります）。リストの「飛行機」を選ぶと、機内で使う物も入ります。最新のきまりは国土交通省と航空会社の案内を確認してください。' }, FAQ_REUSE, ...BASE_FAQ],
    tables: [ryokouTable()],
    priority: '0.9',
  }),
  land({
    id: 'kaigai-ryokou',
    path: 'kaigai-ryokou/',
    name: '海外旅行の持ち物リスト',
    title: '海外旅行の持ち物リスト｜パスポート・変換プラグ・機内持ち込みまで｜Mochimono',
    description: '海外旅行の持ち物チェックリスト。パスポート・ビザ・海外旅行保険・変換プラグ・SIM・機内持ち込みの液体用の袋まで。泊数・人数・行き先の季節で枚数が変わる。印刷・共有・オフライン対応、無料。',
    h1: '海外旅行の持ち物リスト',
    lead: '書類・お金から機内持ち込みまで。泊数と行き先の季節で枚数が変わります。',
    tpl: 'kaigai',
    preset: { n: 4 },
    sections: [
      { h: '出発前に必ず確認すること', body: ['パスポートの残りの有効期間、ビザ・電子渡航認証の要否は行き先によって違います。外務省や大使館の案内で、出発の前に確認してください。外務省の「たびレジ」に登録すると、行き先の安全情報がメールで届きます。', 'パスポートのコピーと顔写真を原本と別の場所に入れておくと、なくしたときの手続きが楽になります。'] },
      { h: '機内持ち込みと預け入れ', body: ['モバイルバッテリーは預け入れの荷物に入れられません。国際線の機内に持ちこむ液体は、100mL 以下の容器に入れて透明な袋にまとめるのが一般的なきまりです。航空会社・空港の案内も確認してください。'] },
    ],
    steps: ['泊数・人数・行き先の季節を選ぶ', 'Wi-Fi・長時間フライトなどを選ぶ', '書類・お金から順にチェック'],
    faq: [{ q: '変換プラグは必要ですか？', a: 'コンセントの形は国・地域によって違います。行き先の形を調べて、合う変換プラグを用意してください。電圧が違う国もあるので、充電器が対応しているか（100-240V など）も確認しましょう。' }, FAQ_OFFLINE, ...BASE_FAQ],
  }),
  land({
    id: 'shucchou',
    path: 'shucchou/',
    name: '出張の持ち物リスト',
    title: '出張の持ち物リスト｜日帰り・1 泊・連泊のチェックリスト｜Mochimono',
    description: '出張の持ち物チェックリスト。名刺・ノート PC・充電器から、泊数ぶんのワイシャツ・下着まで。日帰り・1 泊 2 日・連泊、商談・飛行機の条件で項目が変わる。自分用テンプレートに保存して毎回使える。無料。',
    h1: '出張の持ち物リスト',
    lead: '日帰りから連泊まで。泊数でシャツ・下着の枚数が変わります。いつもの出張は自分のテンプレートに。',
    tpl: 'shucchou',
    preset: { n: 1 },
    sections: [
      { h: '出張の持ち物は「自分のテンプレート」に', body: ['出張は持ち物がだいたい決まっています。一度リストを自分用に直して「自分のテンプレートに保存」しておくと、次からはワンタップで作れます。毎回忘れる物（充電器・名刺など）には ★ を。', '領収書を入れる封筒を 1 つ持っておくと、帰ってからの精算が楽になります。'] },
    ],
    steps: ['泊数を選ぶ（日帰りは 0 泊）', 'ノート PC・スーツ・商談などを選ぶ', '自分用に直して「自分のテンプレートに保存」'],
    faq: [FAQ_REUSE, FAQ_QTY, ...BASE_FAQ],
  }),
  land({
    id: 'camp',
    path: 'camp/',
    name: 'キャンプの持ち物リスト',
    title: 'キャンプの持ち物リスト｜初心者・ファミリー・デイキャンプ対応｜Mochimono',
    description: 'キャンプの持ち物チェックリスト。テント・寝袋・ランタン・調理道具から、人数ぶんのチェア・食器・飲み水まで。デイキャンプ・1 泊・連泊、季節、レンタル・焚き火の条件で変わる。オフラインでも使える。無料。',
    h1: 'キャンプの持ち物リスト',
    lead: 'デイキャンプから連泊まで。人数ぶんの寝袋・チェア・食器が自動で入ります。電波がない所でも使えます。',
    tpl: 'camp',
    preset: { n: 1, adults: 2 },
    sections: [
      { h: '忘れると困るキャンプの道具', body: ['ペグとハンマー、ランタンとヘッドライト、ライター、ゴミ袋は「ないと何もできない」物です。最初にチェックしましょう。夏でも山や川の近くは朝晩が冷えるので、防寒着は季節にかかわらず入れています。', 'テント・寝具をレンタルするときは「レンタル」を選ぶと、それらがリストから外れます。'] },
    ],
    steps: ['泊数（デイキャンプは 0 泊）と人数、季節を選ぶ', 'オートキャンプ・焚き火・レンタルを選ぶ', '車に積んだ物からチェック'],
    faq: [FAQ_OFFLINE, { q: '家族キャンプで増える物は？', a: '人数を入れると、寝袋・マット・チェア・食器・ヘッドライト・飲み水が人数ぶんに増えます。子どもがいるときは遊び道具の項目も入ります。' }, ...BASE_FAQ],
    tables: [campTable()],
  }),
  land({
    id: 'onsen',
    path: 'onsen/',
    name: '温泉旅行の持ち物リスト',
    title: '温泉旅行の持ち物リスト｜旅館・日帰り温泉で忘れがちな物｜Mochimono',
    description: '温泉旅行・日帰り温泉の持ち物チェックリスト。小銭・メイク落とし・ヘアゴム・濡れたタオル用の袋など忘れがちな物まで。泊数・人数・季節で変わる。無料・登録なし。',
    h1: '温泉旅行の持ち物リスト',
    lead: '小銭・ヘアゴム・濡れたタオルの袋など、温泉ならではの忘れ物を防ぎます。',
    tpl: 'onsen',
    preset: { n: 1, adults: 2 },
    sections: [{ h: '旅館にある物・ない物', body: ['多くの旅館にはタオル・浴衣・歯ブラシがありますが、メイク落とし・化粧水・ヘアゴムは置いていないこともあります。宿のページでアメニティを確認して、ある物はリストから消すか、チェックしておきましょう。'] }],
    steps: ['泊数（日帰りは 0 泊）と人数を選ぶ', '湯めぐり・車などを選ぶ', 'かばんに入れた物からチェック'],
    faq: [FAQ_QTY, ...BASE_FAQ],
  }),
  land({
    id: 'kodomo-ryokou',
    path: 'kodomo-ryokou/',
    name: '子連れ旅行の持ち物リスト',
    title: '子連れ旅行の持ち物リスト｜赤ちゃん・子どもとの旅行チェックリスト｜Mochimono',
    description: '子ども連れ・赤ちゃん連れの旅行の持ち物チェックリスト。子どもの予備の着替え、保険証・医療証、おむつ（1 日 8 枚が目安）、おやつ・おもちゃまで。人数と泊数で枚数が変わる。家族と共有できる。無料。',
    h1: '子連れ旅行の持ち物リスト',
    lead: '子どもの人数と泊数で、着替え・おむつの数まで入ります。夫婦で共有して分担できます。',
    tpl: 'ryokou',
    preset: { n: 2, adults: 2, kids: 1 },
    sections: [
      { h: '子ども連れで増える物', body: ['子どもの着替えは汚れたとき用に予備を多めに。保険証・医療証は旅先で病院にかかるときに必要です。赤ちゃん連れは、おむつ（1 日 8 枚が目安・月齢で調整）、おしりふき、ミルク・離乳食、抱っこひも、母子健康手帳が入ります。', 'リストを共有 URL で夫婦それぞれの端末に入れておくと、「誰が何を詰めるか」を分けられます。'] },
    ],
    steps: ['大人と子どもの人数、泊数を選ぶ', '赤ちゃん連れ・車などを選ぶ', '共有 URL を家族に送って分担'],
    faq: [FAQ_SHARE, FAQ_QTY, FAQ_FREE, FAQ_DATA],
  }),
  land({
    id: 'kisei',
    path: 'kisei/',
    name: '帰省の持ち物リスト',
    title: '帰省の持ち物リスト｜年末年始・お盆の実家への帰省チェックリスト｜Mochimono',
    description: '年末年始・お盆の帰省の持ち物チェックリスト。手土産、泊数ぶんの着替え、子どもの物、車・新幹線・飛行機の条件まで。毎年使えるように自分のテンプレートに保存できる。無料・登録なし。',
    h1: '帰省の持ち物リスト',
    lead: '手土産から着替えまで。毎年の帰省は自分のテンプレートにしておくと楽です。',
    tpl: 'ryokou',
    preset: { n: 3, opts: ['kisei'] },
    sections: [{ h: '毎年の帰省を楽にするコツ', body: ['帰省は毎回ほぼ同じ持ち物です。今年のリストを「自分のテンプレートに保存」しておけば、来年はそこからすぐ作れます。実家にある物（パジャマ・タオルなど）は消しておきましょう。毎回忘れる物には ★ を。'] }],
    steps: ['泊数と人数、季節を選ぶ', '車・飛行機・子ども連れを選ぶ', '自分のテンプレートに保存して来年も使う'],
    faq: [FAQ_REUSE, ...BASE_FAQ],
  }),
  land({
    id: 'shussan-nyuin',
    path: 'shussan-nyuin/',
    name: '出産入院の準備リスト',
    title: '出産入院の準備リスト｜入院バッグ・陣痛バッグ・退院の日の持ち物｜Mochimono',
    description: '出産・入院の準備チェックリスト。母子健康手帳・保険証などの書類、陣痛バッグ、入院中のママの物、退院の日の赤ちゃんの服まで。入院日数と季節で枚数が変わる。家族と共有、印刷できる。無料。',
    h1: '出産入院の準備リスト',
    lead: '入院バッグ・陣痛バッグ・退院の日の物を分けて準備。家族と共有しておくと、急な入院でも安心です。',
    tpl: 'shussan',
    preset: { n: 5 },
    sections: [
      { h: '準備のしかた', body: ['妊娠後期に入ったら、早めにバッグにまとめておくと安心です。すぐに持ち出す物（母子健康手帳・保険証・診察券など）は 1 つにまとめ、家族にも場所を伝えておきましょう。リストを共有 URL で家族に送っておくと、入院中に足りない物を頼むときにも便利です。', '病院・産院によって、用意される物（産褥ショーツ・パッド・おむつ・パジャマなど）が違います。病院から渡されるリストを最優先にして、このリストは抜けの確認に使ってください。'] },
    ],
    steps: ['入院の予定日数と季節を選ぶ', '病院のリストと比べて、いらない物を消す・足りない物を足す', '家族に共有 URL を送る'],
    faq: [{ q: '病院のリストと違うときは？', a: '病院・産院のリストを優先してください。このリストは一般的な例です。項目は消したり足したりでき、変えたリストは「自分のテンプレートに保存」できます。体調や医療に関することは、医師・助産師に相談してください。' }, FAQ_SHARE, FAQ_PRINT, FAQ_FREE, FAQ_DATA],
  }),
  land({
    id: 'hikkoshi',
    path: 'hikkoshi/',
    name: '引っ越しのやることリスト',
    title: '引っ越しやることリスト｜手続きの期限と順番がわかるチェックリスト｜Mochimono',
    description: '引っ越しのやること・手続きチェックリスト。引っ越し日を入れると「○日前まで」の期限がわかる。転出届・転入届（14 日以内）・郵便の転居届・電気ガス水道・免許証の住所変更まで。カレンダーに追加できる。無料。',
    h1: '引っ越しのやることリスト（期限つき）',
    lead: '引っ越し日を入れると、やることに「○月○日まで」の期限がつきます。カレンダーにも入れられます。',
    tpl: 'hikkoshi',
    sections: [
      { h: '引っ越しの手続きの順番', body: ['1 か月前までに、賃貸の解約の連絡（解約予告の期限を確認）・業者の予約・インターネットの移転を。2〜3 週間前に粗大ごみの申し込みと荷造りの開始。1 週間前までに、電気・ガス・水道の連絡、郵便の転居届、ほかの市区町村へ引っ越すときは転出届を出します。', '引っ越しのあとは、住み始めてから 14 日以内に転入届（同じ市区町村の中なら転居届）を出し、マイナンバーカードの住所変更も同じ窓口でします。車があれば運転免許証・車検証などの住所変更も。銀行・カード・携帯・保険の住所変更は、郵便の転送（1 年間）が切れる前に済ませましょう。'] },
    ],
    steps: ['引っ越し日を入れる', 'ほかの市区町村へ・車がある・子どもの転校などを選ぶ', '「カレンダーに追加」で期限を予定に入れる'],
    faq: [FAQ_ICS, { q: '転入届はいつまでに出しますか？', a: '住み始めてから 14 日以内です（同じ市区町村の中での引っ越しは転居届）。ほかの市区町村へ引っ越すときは、先に今の市区町村で転出届を出します。必要な物や受付の時期は市区町村によって違うので、ホームページで確認してください。' }, FAQ_SHARE, FAQ_FREE, FAQ_DATA],
    tables: [todoTable('hikkoshi', '引っ越しのやることの時期（すべての条件を選んだとき）')],
    priority: '0.9',
  }),
  land({
    id: 'oosouji',
    path: 'oosouji/',
    name: '大掃除チェックリスト',
    title: '大掃除チェックリスト｜場所別・年末までの順番とスケジュール｜Mochimono',
    description: '大掃除のチェックリスト。キッチン・お風呂・窓・エアコンなど場所別のやることを、年末（好きな日）から逆算して少しずつ。期限をカレンダーに追加、家族と分担して共有できる。無料・登録なし。',
    h1: '大掃除チェックリスト（場所別・期限つき）',
    lead: '年末にまとめてではなく、少しずつ。終わらせたい日から逆算した期限がつきます。',
    tpl: 'oosouji',
    sections: [{ h: '大掃除の順番', body: ['「上から下へ」「奥から手前へ」が基本です。まず不用品を捨てて物を減らし、照明・エアコンなど高い所、窓、キッチン、お風呂、最後に床と玄関の順に進めると、ほこりを何度も掃除せずにすみます。', '家族で分担するときは、リストを共有 URL で送って、それぞれの担当の場所をチェックしましょう。'] }],
    steps: ['終わらせたい日を入れる（既定は 12/30）', 'エアコン・ベランダ・車などを選ぶ', '期限の近い物からチェック。カレンダーにも追加'],
    faq: [{ q: '洗剤で気をつけることは？', a: '塩素系の洗剤と酸性の洗剤（クエン酸など）を混ぜたり、続けて使ったりしないでください。有毒なガスが出ます。使うときは換気をして、ゴム手袋をつけましょう。' }, FAQ_ICS, FAQ_SHARE, FAQ_FREE, FAQ_DATA],
    tables: [todoTable('oosouji', '大掃除の順番の目安')],
  }),
  land({
    id: 'bousai',
    path: 'bousai/',
    name: '防災の備蓄リスト',
    title: '防災備蓄リスト｜家族の人数で水・食料・簡易トイレの量がわかる｜Mochimono',
    description: '防災の備蓄チェックリスト。家族の人数と日数（最低 3 日、できれば 1 週間）を入れると、水（1 人 1 日 3 リットル）・食料・簡易トイレ（1 人 1 日 5 回）の量がわかる。首相官邸・農林水産省などの公的な目安をもとに作成。無料。',
    h1: '防災の備蓄リスト（人数と日数で量がわかる）',
    lead: '家族の人数と備える日数を入れると、水・食料・簡易トイレの量が出ます。公的な目安をもとにしています。',
    tpl: 'bousai',
    preset: { n: 7, adults: 2 },
    sections: [
      { h: '備蓄の目安', body: ['首相官邸の「災害に対するご家庭での備え」では、食料・飲料水は最低 3 日分、大規模な災害に備えて 1 週間分の備蓄が望ましいとされています。水の量は、農林水産省の資料で 1 人 1 日 3 リットル程度（飲料水と調理用水）が目安とされています。', 'トイレは、成人の 1 日の排泄回数が約 5 回とされ、1 週間分（1 人 35 回分）の簡易トイレの備蓄がすすめられています。断水すると水洗トイレが使えなくなるので、水・食料と同じくらい大切です。'] },
      { h: 'ふだんから少し多めに（ローリングストック）', body: ['ふだん食べている物を少し多めに買い、古い物から食べて、食べたら買い足す「ローリングストック」なら、特別な非常食をそろえなくても備えられます。このリストを年に 1〜2 回見直し、期限の近い物を入れ替えましょう。'] },
    ],
    steps: ['家族の人数と備える日数を入れる', '乳幼児・ペット・メガネなどを選ぶ', 'そろえた物からチェック。年に 1〜2 回見直す'],
    faq: [{ q: '水は何リットル必要ですか？', a: '1 人 1 日 3 リットル（飲料水と調理用水）が目安です。4 人家族で 3 日分なら 36 リットル、1 週間分なら 84 リットルです。食器や体を洗う水などの生活用水は別に必要です。' }, { q: '簡易トイレは何回分必要ですか？', a: '1 人 1 日 5 回が目安です。4 人家族で 1 週間分なら 140 回分です。' }, FAQ_PRINT, FAQ_FREE, FAQ_DATA],
    tables: [bousaiTable()],
    priority: '0.9',
  }),
  land({
    id: 'hijou-mochidashi',
    path: 'hijou-mochidashi/',
    name: '非常用持ち出し袋の中身リスト',
    title: '非常用持ち出し袋の中身リスト｜人数ぶんのチェックリスト｜Mochimono',
    description: '非常用持ち出し袋（防災リュック）の中身チェックリスト。人数ぶんの水・非常食・ライト・笛・携帯トイレ・救急用品まで。乳幼児・ペット・メガネの条件で変わる。印刷して袋に入れておける。無料。',
    h1: '非常用持ち出し袋の中身リスト',
    lead: '避難するときにすぐ持ち出す袋の中身を、家族の人数ぶん。印刷して袋に入れておくと点検に便利です。',
    tpl: 'mochidashi',
    preset: { adults: 2 },
    sections: [{ h: '持ち出し袋と備蓄の違い', body: ['持ち出し袋は、避難所へ歩いて行くときに背負う袋です。重すぎると逃げ遅れるので、背負って歩ける重さにします。家で過ごすための 3 日〜1 週間分の食料・水は「防災の備蓄リスト」で別に準備しましょう。', '袋は玄関や寝室など、すぐ持ち出せる場所に置き、年に 1〜2 回、電池・食料・水の期限と子どもの服のサイズを見直します。'] }],
    steps: ['人数を入れる', '乳幼児・ペット・メガネなどを選ぶ', '印刷して袋に入れ、年に 1〜2 回点検'],
    faq: [FAQ_PRINT, FAQ_REUSE, FAQ_FREE, FAQ_DATA],
  }),
  land({
    id: 'nyugaku',
    path: 'nyugaku/',
    name: '小学校の入学準備リスト',
    title: '小学校の入学準備リスト｜いつまでに何をするかがわかるチェックリスト｜Mochimono',
    description: '小学校の入学準備チェックリスト。就学時健康診断・入学説明会・ランドセル・学用品・名前つけ・通学路の練習まで、入学式から逆算した期限つき。カレンダーに追加、夫婦で共有できる。無料・登録なし。',
    h1: '小学校の入学準備リスト（期限つき）',
    lead: '入学式の日から逆算して、手続き・買う物・名前つけ・生活の準備の期限がわかります。',
    tpl: 'nyugaku',
    sections: [{ h: '入学準備の流れ', body: ['前の年の秋〜冬に就学時健康診断があり、そのあと入学通知書が届きます。年明けから 2 月ごろに入学説明会があり、学用品の指定が案内されます。買う物は説明会のあとにそろえると無駄がありません。', '名前つけは量が多いので、お名前シールやスタンプを使うと楽です。入学の 2 週間前ごろには、通学路を一緒に歩いて危ない所を確認しましょう。'] }],
    steps: ['入学式の日を入れる', '学童保育・歩いて通学などを選ぶ', '期限の近い物から。カレンダーにも追加'],
    faq: [{ q: '学校から言われた物と違うときは？', a: '学校・自治体からの案内を最優先にしてください。項目は消したり足したりできます。' }, FAQ_ICS, FAQ_SHARE, FAQ_FREE, FAQ_DATA],
    tables: [todoTable('nyugaku', '入学準備の時期の目安')],
  }),
  land({
    id: 'shukatsu',
    path: 'shukatsu/',
    name: '就活の持ち物リスト',
    title: '就活の持ち物リスト｜面接・説明会・オンライン面接のチェックリスト｜Mochimono',
    description: '就活の持ち物チェックリスト。履歴書・筆記用具・腕時計・モバイルバッテリーから、予備のストッキング・季節の身だしなみ、オンライン面接の準備まで。前日に確認できる。無料・登録なし。',
    h1: '就活の持ち物リスト',
    lead: '面接・説明会・オンライン面接の前日に、さっと確認できます。',
    tpl: 'shukatsu',
    sections: [{ h: '前日にしておくこと', body: ['会場までの道順と時間、担当者の連絡先を確認し、スマホとモバイルバッテリーを充電しておきます。履歴書やエントリーシートはコピーをとっておくと、面接の前に見直せます。オンライン面接は、カメラ・マイク・背景・明るさを前日にテストしましょう。'] }],
    steps: ['面接・オンライン・遠方などを選ぶ', '前日にかばんに入れてチェック', 'いつもの持ち物は自分のテンプレートに保存'],
    faq: [FAQ_REUSE, FAQ_OFFLINE, FAQ_FREE, FAQ_DATA],
  }),
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。リストの内容はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} 持ち物・やることのチェックリスト">`,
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
      name: `${p.id === 'top' ? '持ち物チェックリスト' : p.name}の使い方`,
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

const SEASON_JA = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' } as const;

/** 条件で増える・変わる項目（季節・オプション・子ども） */
export function variationLines(t: Template): string[] {
  const groups = new Map<string, string[]>();
  const add = (k: string, name: string) => groups.set(k, [...(groups.get(k) ?? []), name]);
  for (const i of t.items) {
    const f = i.if;
    if (!f) continue;
    if (f.season && f.season.length < 4) add(`${f.season.map((s) => SEASON_JA[s]).join('・')}`, i.name);
    for (const o of f.opt ?? []) add(t.options.find((x) => x.id === o)!.label, i.name);
    if (f.kids === true && !f.opt) add('子ども連れ', i.name);
    if (f.minN !== undefined && f.minN > 0 && !f.opt && !f.notOpt) add('泊まりのとき', i.name);
  }
  return [...groups.entries()].map(([k, v]) => `${k}: ${[...new Set(v)].join('、')}`);
}

/** 例のリスト（JS なしでも読める本文） */
export function staticListHtml(p: Page): string {
  const t = p.tpl ? tplById(p.tpl) : undefined;
  if (!t) {
    const cards = TEMPLATES.map((x) => `<li><span aria-hidden="true">${x.emoji}</span> <strong>${esc(x.name)}</strong><span class="tpl-desc">${esc(x.desc)}</span></li>`).join('');
    return `<section class="seo-block" aria-labelledby="tpls-h"><h2 id="tpls-h">使えるテンプレート（${TEMPLATES.length} 種類）</h2><ul class="tpl-list">${cards}</ul></section>`;
  }
  const cond = exampleCond(t, p.preset);
  const items = buildItems(t, cond);
  const ctext = condText(t, { ...cond, season: cond.season });
  const label = t.kind === 'todo' ? '' : `（例: ${ctext.replace(/・春/, '')}）`;
  const cats = t.cats
    .map((c) => {
      const mine = items.filter((i) => i.cat === c.id);
      if (!mine.length) return '';
      const lis = mine
        .map((i) => {
          const q = qtyLabel(i);
          const extra = [q ? `×${q}` : '', i.due !== undefined ? dueText(i.due) : '', i.note ?? ''].filter(Boolean).join(' ・ ');
          return `<li>${esc(i.name)}${extra ? `<span class="sl-extra">${esc(extra)}</span>` : ''}</li>`;
        })
        .join('');
      return `<div class="sl-cat"><h3>${esc(c.name)}</h3><ul class="sl">${lis}</ul></div>`;
    })
    .join('');
  const vars = variationLines(t);
  const varHtml = vars.length ? `<h3 class="sl-var-h">条件で増える物</h3><ul class="sl-var">${vars.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>` : '';
  const caution = t.caution ? `<p class="caution">${esc(t.caution)}</p>` : '';
  const sources = t.sources?.length
    ? `<h3 class="sl-var-h">出典・参考</h3><ul class="sources">${t.sources.map((s) => `<li><a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.label)}</a></li>`).join('')}</ul>`
    : '';
  return `<section class="seo-block static-list" aria-labelledby="sl-h"><h2 id="sl-h">${esc(t.name)}${esc(label)}</h2><p>${items.length} 項目。上のツールで条件を変えると、数量や項目が変わります。</p>${caution}<div class="sl-grid">${cats}</div>${varHtml}${sources}</section>`;
}

/** 説明・リスト・表・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const tables = p.tables.length ? `<section class="seo-block" aria-labelledby="quick-h"><h2 id="quick-h">早見表・目安</h2>${p.tables.map(tableHtml).join('')}</section>` : '';
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '持ち物チェックリスト（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${staticListHtml(p)}
${sections}
${tables}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ご注意（入力した内容は送信しません）</h2>
  <p>リストの内容・チェック・自分のテンプレートは、この端末のブラウザ（localStorage）にだけ保存し、外部には一切送信しません。運営者のサーバーにも残りません。共有 URL は、リストの中身を URL の # 以降に入れたもので、開いてもサーバーには送られません。URL を送った相手には中身が見えるので、送り先に気をつけてください。</p>
  <p>数量や時期は一般的な目安です。旅行先・病院・学校・自治体などからの案内がある場合は、そちらを優先してください。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別のチェックリスト</h2>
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
      <li><a href="${base}ryokou/">旅行の持ち物</a></li>
      <li><a href="${base}bousai/">防災の備蓄</a></li>
      <li><a href="${base}hikkoshi/">引っ越しのやること</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">リストの内容はこの端末の中だけに保存し、外部に送信しません。数量・時期は目安です。</p>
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
