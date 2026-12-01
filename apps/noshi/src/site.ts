/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）とアプリの両方から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
import { MUSUBI, COLORS, SCENES, omotegakiFor, rangeText, sceneById } from './data/scenes.ts';
import { toDaiji, toKansuuji } from './lib/daiji.ts';
import { returnAmount } from './lib/okaeshi.ts';
import type { Tab } from './tabs.ts';
export { TABS, type Tab } from './tabs.ts';

export const APP_NAME = 'Noshi';
export const APP_NAME_JA = 'のし';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/noshi/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Noshi';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
export type Sample = { h: string; text: string };
export type Table = { caption: string; head: string[]; rows: string[][] };

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  tab: Tab;
  /** 最初に選ぶ場面（scenes.ts の id） */
  scene?: string;
  /** タブの中のモード（お返しの種類・のし紙のプリセットなど） */
  mode?: string;
  sections: Section[];
  table?: Table;
  samples: Sample[];
  points: string[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

// ---- 共通 ----
export const DIFF_NOTE =
  '金額・表書き・水引の色や結び方は、地域（関東・関西・北陸など）・宗教・宗派・家の考え方によって違います。このサイトの金額は一般的な目安で、正解を決めるものではありません。迷ったときは、親族や地域の年長者、式場・葬儀社に確かめてください。';
const PRIVACY_FAQ: Faq = {
  q: '入力した金額や名前は送信されますか？',
  a: '送信されません。目安の表示・大字の変換・のし紙の作成・お返しの計算はすべてお使いの端末の中で行います。お返しの一覧や記録帳は端末のブラウザ（localStorage）にだけ保存されます。',
};
const FREE_FAQ: Faq = { q: '無料で使えますか？', a: '無料で、登録も不要です。のし紙の印刷・PDF 保存、お返しの一覧の CSV 書き出しもすべて無料です。' };
const DIFF_FAQ: Faq = { q: '地域や宗教によって違いますか？', a: DIFF_NOTE };
const PRINT_FAQ: Faq = {
  q: 'のし紙はどうやって印刷・PDF 保存しますか？',
  a: '「のし紙印刷」タブで表書きと名前を入れ、紙の大きさ（A4・B5・A3・短冊）を選んで「印刷する」を押します。ブラウザの印刷画面で用紙を同じ大きさにし、余白を「なし」、倍率を 100% にして印刷します。送り先を「PDF に保存」にすれば PDF にできます。',
};

const SOBA_STEPS = ['「金額の目安」で場面（ご祝儀・香典など）を選ぶ', '相手との関係と、あなたの年代（または子どもの学年）を選ぶ', '目安の幅と注意を確かめ、包む金額を入れる（避けたい数字は自動で知らせます）', '「書き方を見る」で大字（壱萬圓など）と表書きへ進む'];
const KAKIKATA_STEPS = ['「書き方」タブで場面と宗教を選ぶ', '包む金額を入れると、大字（金 参萬圓也）に変わる', '表書きの候補から選び、名前と住所を入れて中袋・外袋の図で確かめる', '必要なら「のし紙を作る」で印刷へ'];
const NOSHI_STEPS = ['「のし紙印刷」タブで用途（御祝・内祝・志など）を選ぶ', '表書きと名前（連名・会社名も）を入れる', '紙の大きさ（A4・B5・A3・短冊）を選び、画面で仕上がりを確かめる', '「印刷する」から印刷、または PDF に保存する'];
const OKAESHI_STEPS = ['「お返し」タブで種類（内祝い・香典返し・快気祝い）を選ぶ', 'いただいた日（または命日・退院日）を入れて、贈る時期を確かめる', 'いただいた人の名前と金額を入れて一覧に追加する（半返し・3 分の 1 を自動で計算）', '合計を確かめ、CSV に書き出して手配に使う'];

const sobaTable = (id: string): Table => {
  const s = sceneById(id)!;
  const head = s.axis.length === 1 ? ['相手との関係', '金額の目安'] : ['相手との関係', ...s.axis];
  return { caption: `${s.label}の金額の目安${s.axisLabel ? `（関係 × ${s.axisLabel}）` : '（関係別）'}`, head, rows: s.relations.map((r) => [r.label, ...r.ranges.map(rangeText)]) };
};
const daijiSamples = (list: number[]): Sample => ({ h: '大字で書いた金額の例', text: list.map((n) => `${n.toLocaleString('ja-JP')}円 → ${toDaiji(n)}（${toDaiji(n, { jitai: 'shin', nari: false })}）`).join('\n') });
const omoteSample = (id: string, h?: string): Sample => {
  const s = sceneById(id)!;
  return { h: h ?? `${s.short}の表書き`, text: omotegakiFor(id).map((o) => `${o.text}: ${o.note}`).join('\n') };
};
const lines = (h: string, l: string[]): Sample => ({ h, text: l.join('\n') });
const sceneSections = (id: string): Section[] => {
  const s = sceneById(id)!;
  return [
    { h: '渡す時期と渡し方', body: [s.timing] },
    { h: '袋と水引', body: [s.fukuro, `水引は「${MUSUBI[s.musubi].label}」（${MUSUBI[s.musubi].meaning}）。${s.noshi ? 'のしをつけます。' : 'のしはつけません。'}${s.usuzumi ? '表書きと名前は薄墨で書きます。' : ''}`] },
    { h: 'お返し', body: [s.okaeshi] },
  ];
};

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  title: `ご祝儀・香典の相場と書き方、のし紙の無料印刷 | ${SITE_NAME}`,
  description: 'ご祝儀・香典・出産祝い・お年玉などの金額の目安（関係・年代別）、金額の大字（壱萬圓）変換と中袋の書き方、表書き・水引の選び方、のし紙の無料印刷、内祝い・香典返しの半返し計算と記録帳。無料・登録不要。',
  h1: 'ご祝儀・香典・のし・お返しの便利帳',
  lead: '金額の目安、大字の書き方と表書き、のし紙の印刷、お返しの計算と記録をひとつに。入力した内容は外部に送信しません。',
  tab: 'soba',
  sections: [
    {
      h: 'Noshi でできること',
      body: [
        '「金額の目安」では、結婚式のご祝儀・香典・出産祝い・入学祝い・お見舞い・お年玉・新築祝い・餞別など 14 の場面について、相手との関係とあなたの年代から一般的な目安の幅を表示します。包む金額を入れると、4・9 や偶数など避けたい数字を自動で知らせます。',
        '「書き方」では、金額を大字（金 参萬圓也）に変換し、中袋・外袋の書き方を図で確かめられます。場面と宗教から表書き（御祝・御霊前・御仏前・御花料など）を選び、水引の種類（蝶結び・結び切り・あわじ結び）と薄墨の要否も分かります。',
        '「のし紙印刷」では、表書きと名前（連名・会社名も）を入れたのし紙を A4・B5・A3・短冊で印刷・PDF 保存できます。「お返し」では内祝い・香典返し・快気祝いの金額（半返し・3 分の 1）と時期を計算し、「記録帳」でいただいた・贈ったお祝いを残せます。',
      ],
    },
    { h: '地域・宗教による違い', body: [DIFF_NOTE] },
  ],
  table: {
    caption: '主な場面の金額の目安（30 代の場合の一例）',
    head: ['場面', '相手', '目安'],
    rows: [
      ['結婚式のご祝儀', '友人', rangeText(sceneById('goshugi')!.relations[0].ranges[1])],
      ['結婚式のご祝儀', '兄弟姉妹', rangeText(sceneById('goshugi')!.relations[3].ranges[1])],
      ['香典', '友人・知人', rangeText(sceneById('kouden')!.relations[5].ranges[1])],
      ['香典', '祖父母', rangeText(sceneById('kouden')!.relations[2].ranges[1])],
      ['出産祝い', '友人', rangeText(sceneById('shussan')!.relations[0].ranges[1])],
      ['お見舞い', '友人・知人', rangeText(sceneById('omimai')!.relations[2].ranges[1])],
      ['お年玉', '小学校高学年', rangeText(sceneById('otoshidama')!.relations[0].ranges[2])],
    ],
  },
  samples: [daijiSamples([5000, 10000, 30000, 50000, 100000])],
  points: ['お祝いは新札、香典は新札を避ける（新札なら折り目をつける）。', '4（死）・9（苦）を連想させる金額は避ける。結婚と弔事では偶数も避けることが多い。', '何度あってもうれしいお祝いは蝶結び、一度きりがよいもの（結婚・弔事・お見舞い）は結び切り。', '香典の表書きは、宗教が分からなければ「御霊前」（浄土真宗・プロテスタントを除く）。'],
  steps: ['使いたい機能のタブ（目安・書き方・のし紙・お返し・記録）を選ぶ', '場面と相手との関係を選ぶ', '金額や名前を入れて、大字・表書き・のし紙を確かめる', '印刷・コピー・CSV 書き出しで使う。記録は端末に残せます'],
  faq: [
    { q: '結婚式のご祝儀はいくら包めばいいですか？', a: '友人・同僚なら 3 万円が一般的な目安です。兄弟姉妹・甥・姪は 5 万〜10 万円、上司として部下の式に出るときは 3 万〜5 万円が多いとされます。夫婦で出席するときは 5 万円とすることが多いです。' },
    { q: '香典の相場はいくらですか？', a: '友人・知人や職場の人は 5,000〜1 万円、祖父母は 1 万〜5 万円、両親は 5 万〜10 万円が一般的な目安です。年代が上がるほど多めになります。4・9 と偶数は避けるのが一般的です。' },
    { q: '金額を大字で書くのはなぜですか？', a: '「一」「二」「三」は線を書き足して書き換えられるため、改ざんしにくい大字（壱・弐・参）で書く習慣があります。中袋の表に「金 参萬圓也」のように縦書きで書きます。' },
    DIFF_FAQ,
    PRIVACY_FAQ,
    FREE_FAQ,
  ],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'goshugi',
    path: 'goshugi/',
    name: 'ご祝儀の相場（結婚式）',
    title: `ご祝儀の相場はいくら？ 友人・兄弟・上司・年代別の早見表 | ${SITE_NAME}`,
    description: '結婚式のご祝儀の相場を、友人・同僚・兄弟姉妹・いとこ・甥姪・取引先と 20〜50 代の年代別に早見表で。偶数・4・9 の注意、2 万円の扱い、祝儀袋と表書き、新札の準備まで。',
    h1: '結婚式のご祝儀の相場（関係・年代別）',
    lead: '友人なら 3 万円が目安。関係と年代を選ぶと、目安の幅と注意をすぐに表示します。',
    tab: 'soba',
    scene: 'goshugi',
    sections: [
      { h: 'ご祝儀の考え方', body: ['ご祝儀は、お祝いの気持ちに、披露宴の料理と引出物の代金（1 人 2 万円前後）を合わせた額と考えられています。そのため友人・同僚でも 3 万円が一般的で、1 万円だと少ないと受け取られることがあります。', '偶数は「割り切れる（別れる）」として避けるのが一般的です。ただし 2 万円は「ペア」として許容されることが増えています。8 万円は「末広がり」として使われることもあります。'] },
      ...sceneSections('goshugi'),
    ],
    table: sobaTable('goshugi'),
    samples: [omoteSample('goshugi', 'ご祝儀袋の表書き'), daijiSamples([30000, 50000, 100000])],
    points: ['友人・同僚は 3 万円、兄弟姉妹は 5 万円〜が目安。', '偶数（2 万円は例外とされることも）・4・9 は避ける。', '新札を用意し、紅白か金銀の結び切り（あわじ結び）の袋に。'],
    steps: SOBA_STEPS,
    faq: [
      { q: '友人の結婚式のご祝儀は 2 万円でもいいですか？', a: '2 万円は「ペア」として許容されることが増えていますが、偶数を気にする人もいます。20 代前半などで 3 万円が難しいときは、1 万円札 1 枚と 5 千円札 2 枚にしてお札を奇数枚にする方法もあります。' },
      { q: '夫婦で出席するときのご祝儀は？', a: '2 人で 5 万円が一般的です。3 万円 ×2 の 6 万円は偶数になるため、5 万円か 7 万円にすることが多いです。' },
      { q: 'ご祝儀袋の中袋には何を書きますか？', a: '表の中央に「金 参萬圓也」のように大字で金額を、裏の左下に住所と名前を書きます。「書き方」タブで、金額を大字に変換して図で確かめられます。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'kouden',
    path: 'kouden/',
    name: '香典の相場',
    title: `香典の相場はいくら？ 両親・祖父母・友人・職場・年代別の早見表 | ${SITE_NAME}`,
    description: '香典の相場を、両親・兄弟姉妹・祖父母・おじおば・友人・職場・取引先・近所と 20〜50 代の年代別に早見表で。偶数・4・9 を避ける理由、新札の扱い、表書き（御霊前・御仏前）と薄墨も。',
    h1: '香典の相場（関係・年代別）',
    lead: '友人・職場は 5,000〜1 万円が目安。関係と年代を選ぶと、目安と注意をすぐに表示します。',
    tab: 'soba',
    scene: 'kouden',
    sections: [
      { h: '香典の金額の決め方', body: ['香典は、故人との関係が近いほど、また自分の年代が上がるほど多めにするのが一般的です。高すぎる額は遺族の香典返しの負担になるため、目安の範囲に収めるのが無難です。', '4（死）・9（苦）と偶数は避けるのが一般的です。2 万円は許容されることもありますが、1 万円か 3 万円が無難です。新札は「準備していた」と受け取られるため、新札しかないときは折り目をつけて入れます。'] },
      ...sceneSections('kouden'),
    ],
    table: sobaTable('kouden'),
    samples: [lines('香典袋の表書き（宗教別）', ['仏式: 御霊前・御香典（浄土真宗は御仏前）', '神式: 御玉串料・御榊料', 'キリスト教: 御花料', '分からないとき: 御霊前（浄土真宗・プロテスタントを除く）']), daijiSamples([3000, 5000, 10000, 30000])],
    points: ['友人・職場は 5,000〜1 万円、祖父母は 1 万〜5 万円、両親は 5 万〜10 万円が目安。', '4・9・偶数は避け、新札は使わない（折り目をつける）。', '表書きと名前は薄墨で。宗教が分からなければ「御霊前」。'],
    steps: SOBA_STEPS,
    faq: [
      { q: '香典に 2 万円はだめですか？', a: '偶数は避けるのが一般的ですが、2 万円は許容されることもあります。気になる場合は 1 万円か 3 万円にするのが無難です。' },
      { q: '香典は新札でもいいですか？', a: '新札は「不幸を予期して準備していた」と受け取られるため避けるのが一般的です。新札しかないときは、一度折り目をつけてから入れます。' },
      { q: '夫婦で参列するときの香典は？', a: '夫婦で 1 つにまとめ、夫の名前（または夫婦の連名）で包むのが一般的です。金額は 1 人分より多め（1 人 5,000 円なら 1 万円など）にします。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'kouden-kakikata',
    path: 'kouden-kakikata/',
    name: '香典袋の書き方（中袋・外袋）',
    title: `香典袋の書き方｜中袋の金額（大字）・住所・名前、外袋の表書きを図で | ${SITE_NAME}`,
    description: '香典袋の中袋の書き方（金額は大字で「金 伍阡圓也」）、住所と名前の位置、外袋の表書きと名前、薄墨、お札の向き、連名の書き方を図で解説。金額を入れると大字に変換します。',
    h1: '香典袋の書き方（中袋・外袋）',
    lead: '金額を入れると大字に変換し、中袋・外袋の書き方を図で示します。表書きは宗教から選べます。',
    tab: 'kakikata',
    scene: 'kouden',
    sections: [
      { h: '中袋（中包み）の書き方', body: ['表の中央に、金額を縦書きの大字で「金 伍阡圓也」「金 壱萬圓也」のように書きます。裏の左下に、郵便番号・住所・名前を縦書きで書きます。住所の番地も漢数字（一・二・三）で書くと読みやすくなります。', '中袋に金額の欄が印刷されている場合は、その欄に従います。横書きの欄なら算用数字（10,000 円）でもかまいません。'] },
      { h: '外袋（上包み）の書き方', body: ['水引の上の中央に表書き（御霊前・御仏前・御香典など）を、水引の下の中央に、表書きより少し小さくフルネームを書きます。通夜・葬儀の香典は薄墨の筆ペンで書くのが一般的です。', '外袋の裏は、上側の折り返しを下側にかぶせます（悲しみで頭を下げる・涙が流れ落ちる）。お札は肖像が裏側（下）になるように入れます。'] },
    ],
    samples: [daijiSamples([3000, 5000, 10000, 30000]), lines('連名の書き方', ['3 人まで: 右から目上の順に並べて書く', '4 人以上: 代表者の名前と「外一同」と書き、全員の名前と金額を書いた紙を中に入れる', '会社名: 名前の右に小さく書く'])],
    points: ['中袋の表に大字で金額、裏の左下に住所と名前。', '外袋は薄墨で、表書きは上・名前は下。', '外袋の裏は上側を下側にかぶせる。'],
    steps: KAKIKATA_STEPS,
    faq: [
      { q: '香典袋の中袋に金額はどう書きますか？', a: '表の中央に「金 伍阡圓也」「金 壱萬圓也」のように縦書きの大字で書きます。「也」はつけてもつけなくてもかまいません。旧字体（萬・圓）でも新字体（万・円）でもよいとされます。' },
      { q: '中袋がない香典袋の場合は？', a: '外袋の裏の左下に、住所と金額を書きます。' },
      { q: '薄墨はいつまで使いますか？', a: '通夜・葬儀・告別式の香典は薄墨で書くのが一般的です。四十九日以降の法要は、普通の濃い墨で書くことが多いです。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'kansuuji',
    path: 'kansuuji/',
    name: '金額の漢数字（大字）変換',
    title: `金額の漢数字（大字）変換｜壱萬圓・参萬圓・旧字体の書き方 | ${SITE_NAME}`,
    description: '金額を入れるだけで、ご祝儀袋・香典袋の中袋に書く大字（金 壱萬圓也・金 参萬圓也・金 拾萬圓也）に変換。旧字体と新字体の切り替え、すべて大字（肆・陸・漆・捌・玖）、一覧表つき。',
    h1: '金額の漢数字（大字）変換',
    lead: '金額を入れると「金 参萬圓也」のような大字に変換します。旧字体・新字体を切り替えてコピーできます。',
    tab: 'kakikata',
    sections: [
      { h: '大字（だいじ）とは', body: ['大字は、壱（一）・弐（二）・参（三）・拾（十）のように、画数が多く書き換えにくい漢数字です。「一」は「二」や「十」に書き足せるため、お金を扱う書類やご祝儀袋・香典袋の中袋の金額に使われます。', '旧字体では 万を「萬」、円を「圓」、千を「阡」（または仟）と書きます。最後の「也」は「ちょうど」の意味で、つけてもつけなくてもかまいません。'] },
      { h: '書き方の決まり', body: ['10 万円は「拾萬圓」、1 万円は「壱萬圓」と書きます。十の位・百の位の 1 は「壱」を省き、萬・億の前の 1 は「壱」を書くのが一般的です。0 の位は書きません（10 万 1 円 → 拾萬壱圓）。'] },
    ],
    table: {
      caption: '漢数字と大字の対応',
      head: ['漢数字', '大字（よく使う）', '大字（すべて大字）'],
      rows: [
        ['一', '壱', '壱'], ['二', '弐', '弐'], ['三', '参', '参'], ['四', '四', '肆'], ['五', '伍', '伍'], ['六', '六', '陸'], ['七', '七', '漆'], ['八', '八', '捌'], ['九', '九', '玖'], ['十', '拾', '拾'], ['百', '百', '佰'], ['千', '阡（新字体は千）', '阡'], ['万', '萬（新字体は万）', '萬'], ['円', '圓（新字体は円）', '圓'],
      ],
    },
    samples: [daijiSamples([1000, 3000, 5000, 10000, 20000, 30000, 50000, 100000, 150000, 1000000]), lines('普通の漢数字（縦書きの手紙などに）', [10000, 15000, 30000, 100000].map((n) => `${n.toLocaleString('ja-JP')}円 → ${toKansuuji(n)}`))],
    points: ['1 万円は「壱萬圓」、10 万円は「拾萬圓」。', '旧字体（萬・圓）でも新字体（万・円）でもよい。', '「也」はつけてもつけなくてもよい。'],
    steps: ['「書き方」タブの金額の欄に数字を入れる（3万・30,000 のどちらでも）', '字体（旧字体・新字体）と「也」の有無を選ぶ', '縦書きの見本と図で確かめる', 'コピーして使う'],
    faq: [
      { q: '3 万円の大字は？', a: '「金 参萬圓也」です。新字体なら「金 参万円也」。「也」はつけなくてもかまいません。' },
      { q: '10 万円は「壱拾萬圓」ですか？', a: 'ご祝儀袋・香典袋では「拾萬圓」と書くのが一般的です。改ざん防止を重視する書類では「壱拾萬圓」と書くこともあります。' },
      { q: '5 千円は「伍千円」と「伍阡圓」のどちら？', a: 'どちらでもかまいません。旧字体でそろえるなら「伍阡圓」、新字体なら「伍千円」です。' },
      { q: '「也」は必要ですか？', a: '昔は円の下に銭の位がないことを示すためにつけましたが、今はつけてもつけなくてもよいとされています。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'omotegaki',
    path: 'omotegaki/',
    name: 'のしの表書き一覧',
    title: `のし・袋の表書き一覧｜御祝・御霊前・御仏前・御花料・内祝・志の使い分け | ${SITE_NAME}`,
    description: 'のし紙・祝儀袋・不祝儀袋の表書きを場面別に一覧に。御祝・寿・御霊前・御仏前・御玉串料・御花料・内祝・快気祝・志・満中陰志の使い分けと、宗教による違い、4 文字を避ける理由まで。',
    h1: 'のし・袋の表書き一覧（場面・宗教別）',
    lead: '場面と宗教を選ぶと、使える表書きの候補を出します。選んだ表書きでそのままのし紙を作れます。',
    tab: 'kakikata',
    sections: [
      { h: '表書きの書き方', body: ['表書きは水引の上の中央に、名前より少し大きく書きます。お祝いは濃い墨、通夜・葬儀の香典は薄墨で書くのが一般的です。', '結婚のお祝いでは、「死」を連想する 4 文字（結婚御祝）を避け、「寿」「御結婚御祝」とする人が多いです。'] },
      { h: '弔事の表書きは宗教で変わる', body: ['仏式は「御霊前」「御香典」、四十九日以降の法要は「御仏前」。浄土真宗は通夜・葬儀から「御仏前」。神式は「御玉串料」「御榊料」、キリスト教は「御花料」です。宗教が分からないときは「御霊前」が広く使えますが、浄土真宗とプロテスタントでは使わないとされます。'] },
    ],
    table: {
      caption: '場面別の表書き',
      head: ['場面', '表書き', '水引'],
      rows: [
        ...SCENES.map((s) => [s.label, omotegakiFor(s.id).map((o) => o.text).join('・'), `${COLORS[s.color].label}・${MUSUBI[s.musubi].label}${s.noshi ? '' : '（のしなし）'}`]),
        ['結婚・出産などのお返し', '内祝・結婚内祝・出産内祝', '紅白・蝶結び（結婚は結び切り）'],
        ['お見舞いのお返し', '快気祝・快気内祝', '紅白・結び切り'],
        ['香典返し', '志・満中陰志（関西など）・偲草（神式・キリスト教）', '黒白・黄白・結び切り（のしなし）'],
        ['お中元・お歳暮', '御中元・御歳暮（時期を過ぎたら暑中御見舞・御年賀など）', '紅白・蝶結び'],
      ],
    },
    samples: [lines('香典の表書き（宗教別）', ['仏式: 御霊前・御香典・御香料', '浄土真宗: 御仏前・御香典', '神式: 御玉串料・御榊料', 'カトリック: 御花料・御ミサ料', 'プロテスタント: 御花料・献花料'])],
    points: ['迷ったらお祝いは「御祝」、香典は「御霊前」。', '四十九日以降の法要は「御仏前」。', '香典返しは「志」、関西などでは「満中陰志」。'],
    steps: KAKIKATA_STEPS,
    faq: [
      { q: '御霊前と御仏前の違いは？', a: '仏式では、亡くなってから四十九日までは霊であるとして「御霊前」、四十九日以降は仏になったとして「御仏前」を使います。浄土真宗では亡くなるとすぐ仏になると考えるため、通夜・葬儀でも「御仏前」です。' },
      { q: '宗教が分からないときの表書きは？', a: '「御霊前」が広く使えます。ただし浄土真宗とプロテスタントでは使わないとされるため、分かれば宗教に合わせます。' },
      { q: '内祝と御礼の違いは？', a: '内祝は結婚・出産などのお祝いをいただいたお返しや、身内のおめでたいことの記念に贈るもの。御礼はお世話になった人へのお礼に使います。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'noshigami',
    path: 'noshigami/',
    name: 'のし紙の無料印刷（テンプレート）',
    title: `のし紙を無料で印刷｜名入れ・連名・A4/B5/A3・短冊、PDF 保存も | ${SITE_NAME}`,
    description: '表書きと名前を入れるだけで、のし紙を無料で作成・印刷・PDF 保存。御祝・寿・内祝・快気祝・志・御供・御中元・御歳暮など 20 種類。連名・会社名、紅白・黒白・黄白、A4・B5・A3・短冊に対応。',
    h1: 'のし紙の無料印刷（名入れ・連名）',
    lead: '用途を選んで名前を入れるだけ。家庭のプリンターで印刷するか、PDF に保存してコンビニで印刷できます。',
    tab: 'noshi',
    sections: [
      { h: 'のし紙の作り方', body: ['用途（御祝・内祝・志・御供など）を選ぶと、表書き・水引の結び方と色・のしの有無が自動で選ばれます。名前は 3 人まで連名にでき、4 人以上は代表者と「外一同」になります。会社名を入れると名前の右に小さく入ります。', '紙の大きさは A4・B5・A3 と、A4 に 3 枚並べる短冊（60×200mm）から選べます。印刷するときは、用紙を同じ大きさにし、余白を「なし」、倍率を 100% にします。'] },
      { h: '内のし・外のし', body: ['品物に直接のし紙をかけ、その上から包装するのが「内のし」、包装の上からのし紙をかけるのが「外のし」です。内祝いや香典返しなど控えめにしたいときは内のし、手渡しで贈り物だとすぐ分かってほしいときは外のしが一般的です。'] },
    ],
    samples: [lines('用途とのし紙の組み合わせ', ['御祝・御出産御祝・御入学御祝: 紅白・蝶結び・のしあり', '寿・内祝（結婚）・快気祝: 紅白・結び切り・のしあり', '御見舞: 紅白・結び切り・のしなし', '志・御供: 黒白（関西などは黄白）・結び切り・のしなし'])],
    points: ['弔事（志・御供など）にはのしをつけない。', '印刷は余白なし・倍率 100%。', '香典返しは「内のし」が一般的。'],
    steps: NOSHI_STEPS,
    faq: [
      PRINT_FAQ,
      { q: '連名で作れますか？', a: '3 人まで連名にできます（右が目上）。4 人以上のときは代表者の名前と「外一同」になります。会社名を入れると名前の右に小さく入ります。' },
      { q: '白黒プリンターでも印刷できますか？', a: '印刷できます。水引は濃淡の線で描かれるので、白黒でも結び方は分かります。弔事用の黒白はそのままきれいに印刷できます。' },
      { q: '短冊のしとは？', a: '品物の右上などに貼る細長いのしで、簡易的な贈り物に使います。このサイトでは 60×200mm を A4 に 3 枚並べて印刷し、切り取り線で切り分けます。' },
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'mizuhiki',
    path: 'mizuhiki/',
    name: '水引の種類と選び方',
    title: `水引の種類と選び方｜蝶結び・結び切り・あわじ結び、色の意味 | ${SITE_NAME}`,
    description: '水引の結び方（蝶結び・結び切り・あわじ結び）と色（紅白・金銀・黒白・双銀・黄白）の意味と使い分けを図で。結婚・出産・お見舞い・香典・香典返しなど、場面ごとにどれを選ぶかが分かります。',
    h1: '水引の種類と選び方（結び方・色）',
    lead: '何度あってもうれしいことは蝶結び、一度きりがよいことは結び切り。場面を選ぶと合う水引を示します。',
    tab: 'kakikata',
    sections: [
      { h: '結び方の種類', body: Object.values(MUSUBI).map((m) => `${m.label}（${m.reading}）: ${m.meaning} 使う場面: ${m.use}。`) },
      { h: '色の種類', body: [Object.values(COLORS).map((c) => `${c.label}: ${c.use}`).join('。') + '。', '水引は、向かって右側に濃い色（紅・黒など）が来るように結びます。本数は 5 本が基本で、結婚では 10 本（両家・夫婦が手を結ぶ）を使います。'] },
    ],
    table: { caption: '場面と水引', head: ['場面', '結び方', '色', 'のし'], rows: SCENES.map((s) => [s.label, MUSUBI[s.musubi].label, COLORS[s.color].label, s.noshi ? 'あり' : 'なし']) },
    samples: [lines('迷いやすい例', ['お見舞い: 紅白の結び切り（蝶結びは「繰り返す」ので使わない）', '結婚の内祝い: 紅白の結び切り', '出産の内祝い: 紅白の蝶結び', '香典返し: 黒白か黄白の結び切り、のしなし'])],
    points: ['蝶結び = 何度あってもよい。結び切り・あわじ結び = 一度きり。', 'お見舞い・快気祝いは結び切り。', '弔事は黒白・双銀・黄白で、のしなし。'],
    steps: KAKIKATA_STEPS,
    faq: [
      { q: 'あわじ結びと結び切りの違いは？', a: 'どちらもほどけない結び方で「一度きり」の場面に使います。あわじ結びは両端を引くとさらに固く結ばれることから「末永いお付き合い」の意味もあり、関西では慶事全般に使うこともあります。' },
      { q: 'お見舞いに蝶結びはだめですか？', a: '蝶結びは「何度あってもよい」意味になるため、病気やけがのお見舞いには結び切りを使うのが一般的です。' },
      { q: '黄白の水引はいつ使いますか？', a: '関西・北陸などで、法要や香典返しに使うことが多いです。地域の習慣に合わせます。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'uchiiwai',
    path: 'uchiiwai/',
    name: '内祝いの相場（半返し）計算',
    title: `内祝いの相場と半返しの計算｜結婚・出産・新築のお返し一覧 | ${SITE_NAME}`,
    description: '結婚・出産・新築などの内祝いの相場（半返し・3 分の 1）を、いただいた人ごとに自動計算。合計の確認、CSV 書き出し、贈る時期、表書き（内祝）とのしの選び方まで。一覧は端末に保存されます。',
    h1: '内祝いの相場と半返しの計算',
    lead: 'いただいた金額を入れるだけで、半返し・3 分の 1 の目安を一覧に。合計と CSV もすぐに出せます。',
    tab: 'okaeshi',
    mode: 'uchiiwai',
    sections: [
      { h: '内祝いの金額', body: ['内祝いは、いただいたお祝いの半分（半返し）が目安です。親族などから高額のお祝いをいただいたときは、3 分の 1 程度でもよいとされます。目上の人から高額をいただいたときに半返しをすると、かえって気を使わせることもあります。', `たとえば 1 万円なら ${returnAmount(10000, '1/2').toLocaleString()} 円、3 万円なら ${returnAmount(30000, '1/2').toLocaleString()} 円（3 分の 1 なら ${returnAmount(30000, '1/3').toLocaleString()} 円）前後の品物が目安です。`] },
      { h: '時期とのし', body: ['いただいてから 1 か月以内に贈ります。出産内祝いは生後 1 か月頃（お宮参りの頃）に、赤ちゃんの名前で贈るのが一般的です。', 'のし紙は紅白で、出産・新築は蝶結び、結婚は結び切り。表書きは「内祝」（「結婚内祝」「出産内祝」も）で、名前は結婚なら新しい姓か夫婦の名前、出産なら赤ちゃんの名前にします。'] },
    ],
    table: { caption: '内祝いの目安（いただいた額別）', head: ['いただいた額', '半返し（2 分の 1）', '3 分の 1'], rows: [5000, 10000, 20000, 30000, 50000, 100000].map((n) => [`${n.toLocaleString('ja-JP')}円`, `${returnAmount(n, '1/2').toLocaleString('ja-JP')}円`, `${returnAmount(n, '1/3').toLocaleString('ja-JP')}円`]) },
    samples: [lines('内祝いののし', ['結婚内祝い: 紅白・結び切り・表書き「内祝」・名前は新しい姓や夫婦の名前', '出産内祝い: 紅白・蝶結び・表書き「内祝」・名前は赤ちゃんの名前（ふりがなつき）', '新築内祝い: 紅白・蝶結び・表書き「内祝」'])],
    points: ['半返し（2 分の 1）が目安。高額なら 3 分の 1 でも。', 'いただいて 1 か月以内に。', '出産内祝いは赤ちゃんの名前で。'],
    steps: OKAESHI_STEPS,
    faq: [
      { q: '内祝いは必ず半返しですか？', a: '半返しが目安ですが、親族や目上の人から高額をいただいたときは 3 分の 1 程度でもよいとされます。相手との関係や地域の習慣に合わせてください。' },
      { q: '連名でいただいたお祝いのお返しは？', a: '1 人あたりの額を出し、その半分程度の品物を 1 人ずつに贈るのが一般的です。職場の連名なら、みんなで分けられるお菓子などにすることもあります。' },
      { q: '一覧は保存されますか？', a: 'この端末のブラウザに自動で保存されます。CSV に書き出して表計算ソフトで開くこともできます。外部には送信しません。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'koudengaeshi',
    path: 'koudengaeshi/',
    name: '香典返しの相場と時期',
    title: `香典返しの相場と時期｜半返し・3 分の 1 の計算、四十九日の日付 | ${SITE_NAME}`,
    description: '香典返しの相場（半返し〜3 分の 1）を人ごとに自動計算し、命日から四十九日（忌明け）の日付と贈る時期を表示。仏式・神式・キリスト教の違い、表書き（志・満中陰志）とのし紙、CSV 書き出しも。',
    h1: '香典返しの相場と時期',
    lead: '命日を入れると四十九日の日付を、いただいた香典を入れると半返しの目安を、一覧で計算します。',
    tab: 'okaeshi',
    mode: 'koudengaeshi',
    sections: [
      { h: '香典返しの金額', body: ['いただいた香典の半分（半返し）〜3 分の 1 が目安です。高額（3 万円以上）の香典や、一家の働き手を亡くしたときは 3 分の 1〜4 分の 1 でもよいとされます。', '葬儀の当日に一律の品物（2,000〜3,000 円程度）を渡す「即日返し（当日返し）」をした場合は、高額の香典をいただいた人にだけ、あらためて差額分を贈ることが多いです。'] },
      { h: '時期と表書き', body: ['仏式では四十九日（命日を 1 日目として数えて 49 日目）の法要を終えて忌明けとなってから、1 か月以内に贈ります。神式は五十日祭のあと、キリスト教は 1 か月後の追悼ミサ・召天記念日のあとが目安です。', '表書きは「志」が全国で使え、関西・西日本では「満中陰志」、神式・キリスト教では「偲草」とすることもあります。のし紙は黒白（関西などは黄白）の結び切りで、のしはつけません。'] },
    ],
    table: { caption: '香典返しの目安（いただいた額別）', head: ['いただいた香典', '半返し（2 分の 1）', '3 分の 1'], rows: [3000, 5000, 10000, 30000, 50000, 100000].map((n) => [`${n.toLocaleString('ja-JP')}円`, `${returnAmount(n, '1/2').toLocaleString('ja-JP')}円`, `${returnAmount(n, '1/3').toLocaleString('ja-JP')}円`]) },
    samples: [lines('香典返しの表書き', ['志: 宗教・地域を問わず使える', '満中陰志: 関西・西日本など（仏式）', '偲草: 神式・キリスト教', '粗供養: 関西などの法要の引き物'])],
    points: ['半返し〜3 分の 1 が目安。', '四十九日（忌明け）から 1 か月以内に。', '表書きは「志」、のしはつけない。'],
    steps: OKAESHI_STEPS,
    faq: [
      { q: '四十九日はいつですか？', a: '亡くなった日を 1 日目として数えて 49 日目です（命日の 48 日後）。「お返し」タブで命日を入れると日付を表示します。地域によっては三十五日で忌明けとすることもあります。' },
      { q: '香典返しに挨拶状は必要ですか？', a: '品物を郵送するときは、無事に法要を終えたことの報告とお礼を書いた挨拶状を添えるのが一般的です。' },
      { q: '香典返しにふさわしい品物は？', a: 'お茶・海苔・お菓子・洗剤・タオルなど「あとに残らない（消えもの）」品物や、カタログギフトがよく選ばれます。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'otoshidama',
    path: 'otoshidama/',
    name: 'お年玉の相場',
    title: `お年玉の相場はいくら？ 年齢・学年別の早見表（未就学〜大学生） | ${SITE_NAME}`,
    description: 'お年玉の相場を、未就学児・小学校低学年・高学年・中学生・高校生・大学生の年齢別、子ども・孫・甥姪・知人の子の関係別に早見表で。ぽち袋の書き方、お札の折り方、目上の人の子への渡し方も。',
    h1: 'お年玉の相場（年齢・学年別）',
    lead: '小学校高学年なら 3,000〜5,000 円が目安。子どもの年齢と関係を選ぶと、目安をすぐに表示します。',
    tab: 'soba',
    scene: 'otoshidama',
    sections: [
      { h: 'お年玉の決め方', body: ['年齢が上がるにつれて少しずつ増やすのが一般的です。「学年 ÷ 2 × 1,000 円」を目安にする家庭もあります。親戚どうしで額をそろえておくと、子どもどうしで比べても気まずくなりません。', '目上の人（上司など）の子どもに現金を渡すのは失礼とされることがあり、「御年賀」「文具料」として渡すのがよいとされます。'] },
      { h: 'ぽち袋の書き方と入れ方', body: ['表に子どもの名前、裏に自分の名前を書きます。お札は肖像が内側になるよう、表を上にして左から右へ三つ折りにして入れます。硬貨は表（絵柄のある面）を上にして入れます。'] },
    ],
    table: sobaTable('otoshidama'),
    samples: [lines('ぽち袋の書き方', ['表: 〇〇ちゃんへ', '裏: 〇〇より', 'お札: 三つ折り（肖像を内側に）'])],
    points: ['年齢とともに少しずつ増やす。', '親戚どうしで額をそろえると安心。', '目上の人の子には「御年賀」「文具料」。'],
    steps: SOBA_STEPS,
    faq: [
      { q: '小学生のお年玉はいくら？', a: '低学年は 1,000〜3,000 円、高学年は 3,000〜5,000 円が一般的な目安です。' },
      { q: '中学生・高校生のお年玉は？', a: '中学生は 5,000 円、高校生は 5,000〜1 万円が一般的な目安です。' },
      { q: 'お年玉はいつまでに渡しますか？', a: '松の内（関東は 1 月 7 日、関西は 15 日）までに渡すのが一般的です。それより後になるときは「御年賀」とすることもあります。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'shussan-iwai',
    path: 'shussan-iwai/',
    name: '出産祝いの相場',
    title: `出産祝いの相場はいくら？ 友人・兄弟・同僚・親戚の早見表 | ${SITE_NAME}`,
    description: '出産祝いの相場を、友人・職場の同僚・兄弟姉妹・親戚・孫と年代別に早見表で。贈る時期（お七夜〜お宮参り）、のし（紅白蝶結び）と表書き、内祝い（お返し）の目安まで。',
    h1: '出産祝いの相場（関係・年代別）',
    lead: '友人なら 5,000〜1 万円が目安。関係と年代を選ぶと、目安と注意をすぐに表示します。',
    tab: 'soba',
    scene: 'shussan',
    sections: sceneSections('shussan'),
    table: sobaTable('shussan'),
    samples: [omoteSample('shussan', '出産祝いの表書き')],
    points: ['友人は 5,000〜1 万円、兄弟姉妹は 1 万〜3 万円が目安。', '生後 7 日〜1 か月頃までに。', '紅白の蝶結び、のしつき。'],
    steps: SOBA_STEPS,
    faq: [
      { q: '出産祝いを贈る時期は？', a: '生後 7 日（お七夜）から 1 か月頃（お宮参り）までが一般的です。退院直後は母子の体調を考えて、訪問は相手の都合を聞いてからにします。' },
      { q: '職場の同僚への出産祝いは？', a: '個人で贈るなら 3,000〜1 万円、部署で出し合うなら 1 人 1,000〜3,000 円ほどで品物を贈ることが多いです。' },
      { q: '出産祝いのお返し（内祝い）は？', a: 'いただいた額の半分〜3 分の 1 程度を、生後 1 か月頃に赤ちゃんの名前で贈るのが一般的です。「お返し」タブで計算できます。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'omimai',
    path: 'omimai/',
    name: 'お見舞いの相場と表書き',
    title: `お見舞いの相場と表書き｜金額・のし袋・避けたい品物と数字 | ${SITE_NAME}`,
    description: '病気・けがのお見舞いの相場を、親族・友人・職場の人と年代別に早見表で。表書き（御見舞・祈御全快・御伺）、紅白結び切りの袋、4・9 を避ける理由、目上の人へのお見舞い、快気祝いの目安まで。',
    h1: 'お見舞いの相場と表書き',
    lead: '友人・知人なら 3,000〜1 万円が目安。4（死）・9（苦）は特に避けます。',
    tab: 'soba',
    scene: 'omimai',
    sections: sceneSections('omimai'),
    table: sobaTable('omimai'),
    samples: [omoteSample('omimai', 'お見舞いの表書き')],
    points: ['4・9 を含む金額は特に避ける。', '紅白の結び切りで、のしはつけない。', '目上の人には「御伺」や品物で。'],
    steps: SOBA_STEPS,
    faq: [
      { q: 'お見舞いの表書きは？', a: '「御見舞」が一般的です。回復を願う「祈御全快」、目上の人には「御伺」とします。' },
      { q: 'お見舞いの袋は？', a: '紅白の結び切りで、のしはつけないのが一般的です。水引のない白い封筒（左側に赤い帯があるもの）も使います。' },
      { q: 'お見舞いのお返しは？', a: '退院後 10 日〜1 か月ほどで、いただいた額の 3 分の 1〜半分程度の「快気祝い」を贈るのが一般的です。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'nyuugaku-iwai',
    path: 'nyuugaku-iwai/',
    name: '入学祝いの相場',
    title: `入学祝いの相場はいくら？ 孫・甥姪・知人の子 × 小中高大の早見表 | ${SITE_NAME}`,
    description: '入学祝いの相場を、孫・甥姪・友人知人の子どもと、小学校・中学校・高校・大学の入学先別に早見表で。贈る時期、のし（紅白蝶結び）と表書き（御入学御祝）、お返しの考え方まで。',
    h1: '入学祝いの相場（関係・学校別）',
    lead: '甥・姪の中学入学なら 1 万円が目安。関係と学校を選ぶと、目安をすぐに表示します。',
    tab: 'soba',
    scene: 'nyuugaku',
    sections: sceneSections('nyuugaku'),
    table: sobaTable('nyuugaku'),
    samples: [omoteSample('nyuugaku', '入学祝いの表書き')],
    points: ['孫には 1 万〜3 万円（大学は多め）、甥・姪には 5,000〜1 万円が目安。', '3 月中、入学式の 1 週間前までに。', '子どもへのお祝いには基本的にお返し不要。'],
    steps: SOBA_STEPS,
    faq: [
      { q: '入学祝いはいつ渡しますか？', a: '入学が決まってから入学式の 1 週間前くらいまで（3 月中）が一般的です。' },
      { q: '入学祝いのお返しは必要ですか？', a: '子どもへのお祝いには基本的にお返しは不要です。子ども本人からお礼を伝えます。高額をいただいたときは 3 分の 1〜半分程度の内祝いを贈ることもあります。' },
      { q: '友人の子どもにも入学祝いを贈りますか？', a: '入学祝いは身内で贈ることが多く、友人・知人の子どもには贈らないことも一般的です。贈るなら 3,000〜5,000 円程度が目安です。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'shinchiku-iwai',
    path: 'shinchiku-iwai/',
    name: '新築祝いの相場',
    title: `新築祝いの相場はいくら？ 兄弟・親戚・友人・職場の早見表 | ${SITE_NAME}`,
    description: '新築祝い・引っ越し祝いの相場を、子ども・兄弟姉妹・親戚・友人・職場の人と年代別に早見表で。贈る時期、避けたい品物（火を連想するもの）、表書き（御新築御祝・御新居御祝）とのし、内祝いまで。',
    h1: '新築祝いの相場（関係・年代別）',
    lead: '友人なら 5,000〜1 万円が目安。関係と年代を選ぶと、目安と注意をすぐに表示します。',
    tab: 'soba',
    scene: 'shinchiku',
    sections: sceneSections('shinchiku'),
    table: sobaTable('shinchiku'),
    samples: [omoteSample('shinchiku', '新築祝いの表書き')],
    points: ['友人・職場は 5,000〜1 万円、兄弟姉妹は 1 万〜5 万円が目安。', '火を連想させる品物は避ける。', '賃貸・マンションは「御新居御祝」。'],
    steps: SOBA_STEPS,
    faq: [
      { q: '新築祝いはいつ贈りますか？', a: '新居に移ってから 2 か月以内が一般的です。お披露目に招かれたら当日持参します。' },
      { q: '新築祝いで避ける品物は？', a: 'ライター・灰皿・キャンドル・赤いものなど、火事を連想させる品物は避けるのが一般的です。' },
      { q: 'マンションや賃貸への引っ越しの場合は？', a: '表書きを「御新居御祝」「御引越御祝」とし、「新築」は使いません。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'senbetsu',
    path: 'senbetsu/',
    name: '餞別の相場',
    title: `餞別の相場はいくら？ 転勤・退職・引っ越し、上司・同僚・部下別 | ${SITE_NAME}`,
    description: '転勤・退職・引っ越しの餞別の相場を、上司・同僚・部下・友人・親族・近所の人の関係別に。目上の人への表書き（御礼）、職場で出し合うときの目安、のし袋の選び方、渡す時期まで。',
    h1: '餞別の相場（転勤・退職・引っ越し）',
    lead: '同僚なら 3,000〜5,000 円が目安。目上の人には「御餞別」ではなく「御礼」とします。',
    tab: 'soba',
    scene: 'senbetsu',
    sections: sceneSections('senbetsu'),
    table: sobaTable('senbetsu'),
    samples: [omoteSample('senbetsu', '餞別の表書き')],
    points: ['同僚は 3,000〜5,000 円、部下・友人は 5,000〜1 万円が目安。', '目上の人には「御礼」「おはなむけ」。', '職場では出し合って品物にすることが多い。'],
    steps: SOBA_STEPS,
    faq: [
      { q: '上司に餞別を渡してもいいですか？', a: '「餞別」は目下の人に贈る言葉とされるため、目上の人には表書きを「御礼」「おはなむけ」とします。個人より、部署で出し合って品物にするのが無難です。' },
      { q: '定年退職の場合は？', a: '「御祝」「御礼」とすることが多いです。紅白の蝶結びの袋を使います。' },
      { q: '餞別のお返しは必要ですか？', a: '基本的に不要です。新しい場所に落ち着いたら、お礼の手紙や近況を送ります。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'shuugibukuro-kakikata',
    path: 'shuugibukuro-kakikata/',
    name: 'ご祝儀袋の書き方（中袋・外袋）',
    title: `ご祝儀袋の書き方｜中袋の金額（金 参萬圓也）・住所・名前、連名を図で | ${SITE_NAME}`,
    description: 'ご祝儀袋の中袋の書き方（金額は大字で「金 参萬圓也」）、裏の住所と名前、外袋の表書き（寿・御結婚御祝）と名前、夫婦・連名・会社名の書き方、お札の向き、裏の折り返しを図で解説。',
    h1: 'ご祝儀袋の書き方（中袋・外袋）',
    lead: '金額を入れると大字に変換し、中袋・外袋の書き方を図で示します。',
    tab: 'kakikata',
    scene: 'goshugi',
    sections: [
      { h: '中袋の書き方', body: ['表の中央に、金額を縦書きの大字で「金 参萬圓也」のように書きます。裏の左下に郵便番号・住所・名前を書きます。お札は肖像が表側の上に来るように入れます。'] },
      { h: '外袋の書き方', body: ['水引の上の中央に表書き（寿・御結婚御祝・御祝）、水引の下の中央に、表書きより少し小さくフルネームを書きます。濃い墨の筆ペンで、楷書ではっきり書きます。', '外袋の裏は、下側の折り返しを上側にかぶせます（喜びを受け止める）。夫婦で出すときは、中央に夫のフルネーム、その左に妻の名前だけを書きます。'] },
    ],
    samples: [daijiSamples([10000, 30000, 50000, 100000]), lines('連名の書き方', ['夫婦: 中央に夫のフルネーム、左に妻の名前', '3 人まで: 右から目上の順に', '4 人以上: 代表者と「外一同」、中に全員の名前を書いた紙', '会社名: 名前の右に小さく'])],
    points: ['中袋の表に大字で金額、裏に住所と名前。', '外袋は濃い墨で、表書きは上・名前は下。', '外袋の裏は下側を上側にかぶせる。'],
    steps: KAKIKATA_STEPS,
    faq: [
      { q: '3 万円は中袋にどう書きますか？', a: '「金 参萬圓也」（新字体なら「金 参万円也」）と、縦書きで中央に書きます。' },
      { q: 'ボールペンで書いてもいいですか？', a: '毛筆か筆ペンで書くのが正式です。中袋の住所など細かい字は、サインペンでもかまわないとされます。' },
      { q: 'ご祝儀袋の裏の折り返しは？', a: 'お祝いでは、下側の折り返しを上側にかぶせます（喜びを受け止める・幸せが上を向く）。弔事は逆に、上側を下側にかぶせます。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'kaiki-iwai',
    path: 'kaiki-iwai/',
    name: '快気祝いの相場と時期',
    title: `快気祝いの相場と時期｜お見舞いのお返しの計算・のし・表書き | ${SITE_NAME}`,
    description: '快気祝い（お見舞いのお返し）の相場（3 分の 1〜半返し）を人ごとに計算し、退院日から贈る時期を表示。のし紙（紅白結び切り）と表書き（快気祝・快気内祝）、品物の選び方、CSV 書き出しも。',
    h1: '快気祝いの相場と時期',
    lead: '退院日といただいた金額を入れると、贈る時期とお返しの目安を一覧で計算します。',
    tab: 'okaeshi',
    mode: 'kaiki',
    sections: [
      { h: '快気祝いの金額と時期', body: ['いただいたお見舞いの 3 分の 1〜半分が目安です。退院や床上げから 10 日〜1 か月ほどで贈ります。', '「病気が残らないように」という意味で、お菓子・洗剤・タオルなど「あとに残らないもの」を選ぶのが一般的です。'] },
      { h: 'のしと表書き', body: ['紅白の結び切りで、のしつき。表書きは「快気祝」、まだ通院が続くときは「快気内祝」や「御見舞御礼」とします。'] },
    ],
    table: { caption: '快気祝いの目安（いただいた額別）', head: ['いただいたお見舞い', '3 分の 1', '半返し（2 分の 1）'], rows: [3000, 5000, 10000, 30000].map((n) => [`${n.toLocaleString('ja-JP')}円`, `${returnAmount(n, '1/3').toLocaleString('ja-JP')}円`, `${returnAmount(n, '1/2').toLocaleString('ja-JP')}円`]) },
    samples: [lines('快気祝いの表書き', ['快気祝: 全快したとき', '快気内祝: 退院したが療養・通院が続くとき', '御見舞御礼: 亡くなった場合や、全快の見込みが立たないとき'])],
    points: ['3 分の 1〜半返しが目安。', '退院から 10 日〜1 か月で。', '紅白の結び切り、のしつき。'],
    steps: OKAESHI_STEPS,
    faq: [
      { q: '快気祝いはいつ贈りますか？', a: '退院や床上げから 10 日〜1 か月ほどが目安です。' },
      { q: '快気祝いの品物は？', a: 'お菓子・お茶・洗剤・石けん・タオルなど、使ってなくなる「消えもの」が一般的です。' },
      { q: '快気祝いと快気内祝の違いは？', a: '快気祝は全快したとき、快気内祝は退院したが通院や療養が続くときに使うことが多いです。' },
      DIFF_FAQ,
      PRIVACY_FAQ,
    ],
    priority: '0.7',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。金額の目安・表書き・書き方は一般的な目安で、正確性を保証するものではありません。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力した金額・名前・一覧はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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

/** <head> に入れる title・description・canonical・OGP・構造化データ */
export function headHtml(o: { siteUrl: string; path: string; title: string; description: string; noindex: boolean; page?: Page }): string {
  const url = o.siteUrl + o.path;
  const og = `${o.siteUrl}og.png`;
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
    `<meta property="og:image" content="${esc(og)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${SITE_NAME} ご祝儀・香典の相場と書き方、のし紙の印刷">`,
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
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: `${p.id === 'top' ? 'Noshi（ご祝儀・香典・のし・お返しの便利帳）' : p.name}の使い方`,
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
    p.id === 'top'
      ? ''
      : `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${SITE_NAME}</a></li><li aria-current="page">${esc(p.name)}</li></ol></nav>`;
  return `${crumb}<h1 id="hero-h">${esc(p.h1)}</h1>
        <p class="lead">${esc(p.lead)}</p>`;
}

function tableHtml(t: Table): string {
  const head = t.head.map((h) => `<th scope="col">${esc(h)}</th>`).join('');
  const rows = t.rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('');
  return `<section class="seo-block" aria-labelledby="table-h">
  <h2 id="table-h">${esc(t.caption)}</h2>
  <div class="table-wrap" tabindex="0" role="region" aria-labelledby="table-h"><table class="table"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>
  <p class="table-note">金額は一般的な目安です。地域・家の考え方・相手との付き合いの深さで変わります。</p>
</section>`;
}

/** 説明・表・例・ポイント・地域と宗教の違い・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const samples = p.samples.length
    ? `<section class="seo-block" aria-labelledby="samples-h">
  <h2 id="samples-h">書き方の例</h2>
  <div class="samples">${p.samples.map((s) => `<figure class="sample"><figcaption>${esc(s.h)}</figcaption><p class="sample-text">${esc(s.text).replace(/\n/g, '<br>')}</p></figure>`).join('')}</div>
</section>`
    : '';
  const points = p.points.map((m) => `<li>${esc(m)}</li>`).join('');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'ご祝儀・香典・のし・お返しの便利帳（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${p.table ? tableHtml(p.table) : ''}
${samples}
<section class="seo-block" aria-labelledby="point-h">
  <h2 id="point-h">ポイント</h2>
  <ul class="points">${points}</ul>
  <p class="diff-note"><strong>地域・宗教による違い:</strong> ${esc(DIFF_NOTE)}</p>
</section>
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">入力内容の扱い</h2>
  <p>目安の表示・大字の変換・のし紙の作成・お返しの計算はすべてお使いの端末の中で行います。入力した金額・名前・住所と、お返しの一覧・記録帳は端末のブラウザ（localStorage）にだけ保存し、運営者を含む第三者には送信しません。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">ご祝儀・香典・のしのページ</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(`<footer class="site-footer">
  <p class="foot-disclaimer">金額・表書き・書き方は一般的な目安です。地域・宗教・家の考え方によって違うことがあります。</p>
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="copy">© ${year} ${OPERATOR_PLACEHOLDER} ／ ${SITE_NAME}</p>
</footer>`, appsRoot);
}

export function contactHtml(email: string): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  return mail ? `<a href="${esc(mail)}">${esc(email)}</a>（件名「${MAIL_SUBJECT}」）` : CONTACT_PLACEHOLDER;
}

/** ページの HTML（テンプレートのプレースホルダーを埋める） */
export function renderPage(template: string, p: Page, o: { siteUrl: string; base: string; noindex: boolean; appsRoot?: string }): string {
  const attrs = [`data-page="${p.id}"`, `data-tab="${p.tab}"`, p.scene ? `data-scene="${esc(p.scene)}"` : '', p.mode ? `data-mode="${esc(p.mode)}"` : ''].filter(Boolean).join(' ');
  return template
    .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: p.path, title: p.title, description: p.description, noindex: o.noindex, page: p }))
    .replace('<!--HERO-->', heroHtml(p, o.base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(p, o.base, o.appsRoot))
    .replace(/data-page="[^"]*"/, attrs);
}
