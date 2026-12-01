/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULTS_AS_OF_LABEL } from './core/config.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Tedori';
export const APP_NAME_JA = 'てどり';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/tedori/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Tedori';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

export type Page = {
  id: string;
  path: string;
  /** パンくず・関連リンクでの名前 */
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 最初に開くタブ */
  view: string;
  /** 最初に選ぶ出品先（無ければ設定の既定） */
  pf?: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const ASOF = `料率・送料は ${DEFAULTS_AS_OF_LABEL}時点の初期値です。改定されることがあるので、出品前に各サービスの公式ページで確認してください（「設定」で直せます）。`;

const COMMON_FAQ: Faq[] = [
  {
    q: '無料で使えますか？ 登録は必要ですか？',
    a: '無料で、会員登録・ログイン・アプリのインストールなしで使えます。スマホでもパソコンでも、ブラウザで開くだけです。',
  },
  {
    q: '入力した金額や商品名はどこかに送信されますか？',
    a: '送信されません。計算はすべてお使いのブラウザの中で行い、履歴・まとめて計算の表・設定は端末のブラウザ（localStorage）にだけ保存します。共有 URL も入力内容を「#」より後ろに入れているので、開いたときにサーバーへ送られません。',
  },
  {
    q: 'メルカリ・ラクマ・Yahoo!フリマの公式ツールですか？',
    a: 'いいえ。Tedori は各サービスとは関係のない、個人が運営する非公式の計算ツールです。料率や送料は改定されることがあるため、最終的な金額は各サービスの公式ページ・取引画面で確認してください。',
  },
  {
    q: '料率や送料が変わったらどうなりますか？',
    a: `初期値は ${DEFAULTS_AS_OF_LABEL}時点のもので、送料には「要確認」の印を付けています。「設定」タブで料率・端数の扱い・各配送方法の送料を自分で直せて、直した値は次からも使われます。`,
  },
];

const TOP_FAQ: Faq[] = [
  {
    q: '手取りと利益の違いは？',
    a: '手取りは、販売価格から販売手数料と送料（出品者負担のとき）を引いた、売上金として受け取る金額です。利益は、手取りからさらに仕入れ値と梱包材などのその他経費を引いた、実際のもうけです。',
  },
  {
    q: '販売手数料の 1 円未満はどう計算していますか？',
    a: '初期値は 1 円未満切り捨てです。「設定」で出品先ごとに四捨五入・切り上げにも変えられます。',
  },
  {
    q: '振込手数料も入れられますか？',
    a: '「その他経費」に振込（振込申請）手数料や梱包材の代金を入れると、利益の計算に含まれます。',
  },
  ...COMMON_FAQ,
];

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  view: 'calc',
  title: 'フリマ手数料・利益計算ツール｜メルカリ・ラクマ・Yahoo!フリマ｜Tedori',
  description:
    'メルカリ・楽天ラクマ・Yahoo!フリマの販売手数料・送料・手取り・利益を一瞬で計算する無料ツール。3 サービスの比較、目標利益からの販売価格の逆算、送料の比較表、値下げシミュレーション、まとめて計算と CSV。登録不要・入力内容は送信しません。',
  h1: 'フリマの手取りと利益を、出品前に一瞬で。',
  lead: '販売価格を入れるだけで、手数料・送料・手取り・利益がわかります。メルカリ・ラクマ・Yahoo!フリマを並べて比較、目標利益からの逆算、値下げの下限まで。',
  sections: [
    {
      h: '出品前の「結局いくら残るの？」に答えます',
      body: [
        'Tedori（てどり）は、フリマアプリの出品者のための計算ツールです。販売価格・仕入れ値・配送方法を選ぶと、販売手数料、送料、手取り（売上金）、利益、利益率を値札のようなカードで表示します。',
        '同じ条件でメルカリ・楽天ラクマ・Yahoo!フリマを並べて比べられるので、どこに出品するといちばん手元に残るかがすぐわかります。送料は各サービスの同じ大きさの配送方法（ネコポス、ゆうパケット、宅急便コンパクトなど）の料金で比べます。',
      ],
    },
    {
      h: '価格決めから値下げ、まとめての管理まで',
      body: [
        '「逆算」では、ほしい利益（円）や利益率（%）から必要な販売価格を出します。「値下げ」では、いくらまで下げても黒字かと、100 円・10% などよくある値下げ幅ごとの利益を一覧にします。',
        '「まとめて」では複数の商品を表にして、合計の売上・手数料・利益を出せます。表計算ソフトからの貼り付けと CSV の書き出しにも対応しています。',
      ],
    },
  ],
  steps: [
    '出品先（メルカリ・ラクマ・Yahoo!フリマ）を選びます。',
    '販売価格と仕入れ値を入れ、配送方法を選びます。',
    '値札のカードで手取りと利益を確かめ、下の比較表でほかのサービスと比べます。',
    '必要なら「逆算」「値下げ」で価格を決め、「履歴に保存」や「URL をコピー」で残します。',
  ],
  faq: TOP_FAQ,
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'mercari-tesuryo',
    path: 'mercari-tesuryo/',
    name: 'メルカリの手数料計算',
    view: 'calc',
    pf: 'mercari',
    title: 'メルカリ 手数料 計算｜販売手数料 10%・送料・利益がすぐわかる｜Tedori',
    description:
      'メルカリの販売手数料（10%）と送料（らくらくメルカリ便・ゆうゆうメルカリ便）を引いた手取り・利益を計算する無料ツール。仕入れ値を入れれば利益率も。登録不要・入力内容は送信しません。',
    h1: 'メルカリの手数料・手取り計算',
    lead: '販売価格を入れるだけで、販売手数料 10% と送料を引いた手取り・利益がわかります。',
    sections: [
      {
        h: 'メルカリの販売手数料のしくみ',
        body: [
          'メルカリでは、商品が売れたときに販売価格の 10% が販売手数料としてかかります（初期値。1 円未満は切り捨てで計算しています）。たとえば 3,000 円で売れたときの手数料は 300 円です。',
          '送料込み（出品者負担）で出品した場合は、さらに配送方法の送料が引かれます。らくらくメルカリ便のネコポスや宅急便コンパクト、ゆうゆうメルカリ便のゆうパケットポストmini・ゆうパケットなど、配送方法を選ぶとその送料で計算します。',
        ],
      },
      { h: '料率・送料の基準日', body: [ASOF] },
    ],
    steps: ['出品先「メルカリ」を選ぶ', '販売価格と仕入れ値を入れる', '配送方法を選ぶ（送料込みのとき）', '手取り・利益・利益率を確認する'],
    faq: [
      { q: 'メルカリで 1,000 円の商品が売れたら手取りはいくら？', a: '販売手数料 10%（100 円）を引いて 900 円です。送料込みでネコポス（初期値 210 円）を使うと 690 円になります。送料は改定されることがあるので公式で確認してください。' },
      { q: 'メルカリの最低価格は？', a: '初期値として 300 円を最低出品価格にしています。値下げシミュレーションでは 300 円未満の価格に印を付けます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'rakuma-tesuryo',
    path: 'rakuma-tesuryo/',
    name: 'ラクマの手数料計算',
    view: 'calc',
    pf: 'rakuma',
    title: 'ラクマ 手数料 計算｜料率 4.5〜10% を切り替えて手取り・利益｜Tedori',
    description:
      '楽天ラクマの販売手数料（販売実績により 4.5〜10%）と送料（かんたんラクマパック）を引いた手取り・利益を計算。料率を選んで比べられます。無料・登録不要。',
    h1: 'ラクマ（楽天ラクマ）の手数料・手取り計算',
    lead: '料率を 4.5%〜10% から選んで、手取りと利益を計算。メルカリ・Yahoo!フリマとの比較も。',
    sections: [
      {
        h: 'ラクマの販売手数料は料率が変わります',
        body: [
          '楽天ラクマの販売手数料は、販売実績などによって変わることがあります。Tedori では 4.5%・6%・7%・8%・9%・10% から自分の料率を選べ、選んだ料率は端末に保存されて次からも使われます（初期値は 10%）。',
          'かんたんラクマパック（日本郵便・ヤマト運輸）の配送方法を選ぶと、その送料を引いた手取りを計算します。',
        ],
      },
      { h: '料率・送料の基準日', body: [ASOF] },
    ],
    steps: ['出品先「ラクマ」を選ぶ', '自分の料率を選ぶ', '販売価格・仕入れ値・配送方法を入れる', '手取りと利益、ほかのサービスとの差を見る'],
    faq: [
      { q: 'ラクマの料率はどこで確認できますか？', a: 'ラクマのアプリ・公式サイトのヘルプで確認してください。Tedori では確認した料率を選ぶだけで計算に使われます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'yahoo-flea-tesuryo',
    path: 'yahoo-flea-tesuryo/',
    name: 'Yahoo!フリマの手数料計算',
    view: 'calc',
    pf: 'yahoo',
    title: 'Yahoo!フリマ 手数料 計算｜販売手数料 5%・おてがる配送の送料・利益｜Tedori',
    description:
      'Yahoo!フリマ（旧 PayPayフリマ）の販売手数料（5%）とおてがる配送の送料を引いた手取り・利益を計算する無料ツール。メルカリ・ラクマとの比較も。',
    h1: 'Yahoo!フリマの手数料・手取り計算',
    lead: '販売手数料 5% とおてがる配送の送料を引いて、手取りと利益を計算します。',
    sections: [
      {
        h: 'Yahoo!フリマの手数料は 5%（初期値）',
        body: [
          'Yahoo!フリマ（旧 PayPayフリマ）の販売手数料は、初期値として販売価格の 5% で計算しています。手数料が低いぶん、同じ価格で売ったときの手取りはメルカリ・ラクマより多くなりやすいです。',
          'おてがる配送のネコポス・ゆうパケット・宅急便コンパクトなどの送料を選ぶと、その分を引いた手取りを出します。',
        ],
      },
      { h: '料率・送料の基準日', body: [ASOF] },
    ],
    steps: ['出品先「Yahoo!フリマ」を選ぶ', '販売価格と仕入れ値を入れる', 'おてがる配送の配送方法を選ぶ', '手取り・利益と、ほかのサービスとの差を見る'],
    faq: [{ q: 'PayPayフリマと同じですか？', a: 'はい。PayPayフリマは Yahoo!フリマに名称が変わりました。Tedori では Yahoo!フリマとして計算します。' }, ...COMMON_FAQ],
    priority: '0.9',
  },
  {
    id: 'rieki-keisan',
    path: 'rieki-keisan/',
    name: 'フリマの利益計算',
    view: 'calc',
    title: 'フリマ 利益 計算｜仕入れ値・送料・手数料から利益と利益率｜Tedori',
    description:
      'フリマアプリ・せどりの利益計算ツール。販売価格・仕入れ値・送料・梱包材などの経費から、手数料を引いた利益と利益率を計算。メルカリ・ラクマ・Yahoo!フリマ対応。',
    h1: 'フリマの利益計算（仕入れ値・送料・経費から）',
    lead: '仕入れ値と経費を入れれば、利益と利益率がひと目で。赤字なら赤で知らせます。',
    sections: [
      {
        h: '利益 ＝ 販売価格 − 手数料 − 送料 − 仕入れ値 − 経費',
        body: [
          'フリマの利益は、販売価格から販売手数料と送料（出品者負担のとき）を引いた「手取り」から、さらに仕入れ値と梱包材・振込手数料などの経費を引いたものです。Tedori はこの計算を入力のたびに自動で行い、利益率（利益 ÷ 販売価格）も表示します。',
          '仕入れて売る「せどり」や、ハンドメイド作品の材料費の回収など、販売価格だけではわからない本当のもうけを出品前に確かめられます。',
        ],
      },
    ],
    steps: ['販売価格を入れる', '仕入れ値（材料費）とその他経費を入れる', '配送方法を選ぶ', '利益と利益率を確認し、履歴に保存する'],
    faq: [
      { q: '利益率の目安は？', a: '商品やジャンルによりますが、利益率がマイナス（赤字）にならないことが最低ラインです。目標の利益率から販売価格を出したいときは「逆算」タブの % を使ってください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'hikaku',
    path: 'hikaku/',
    name: 'フリマアプリの手数料比較',
    view: 'calc',
    title: 'フリマアプリ 手数料 比較｜メルカリ・ラクマ・Yahoo!フリマの手取り比較｜Tedori',
    description:
      '同じ商品をメルカリ・楽天ラクマ・Yahoo!フリマで売ったら、どこがいちばん手取りが多い？ 販売手数料と各社の送料で手取り・利益を並べて比較する無料ツール。',
    h1: 'フリマアプリの手数料・手取り比較',
    lead: '同じ価格・同じ大きさの配送方法で、3 サービスの手取りと利益を並べて比べます。',
    sections: [
      {
        h: '手数料だけでなく、送料まで含めて比べる',
        body: [
          'フリマアプリの手数料は、メルカリ 10%、楽天ラクマ 4.5〜10%、Yahoo!フリマ 5%（いずれも初期値）と違いがあります。さらに送料も各社の配送サービスで少しずつ違うため、Tedori は「同じ大きさの配送方法」（ネコポス同士、宅急便コンパクト同士など）の料金で比べます。',
          'いちばん手取りが多いサービスには印が付き、差額も表示します。',
        ],
      },
      { h: '料率・送料の基準日', body: [ASOF] },
    ],
    steps: ['販売価格と仕入れ値を入れる', '配送方法を選ぶ', '比較表で 3 サービスの手取り・利益を見る', 'いちばん残るサービスを選ぶ'],
    faq: [
      { q: '同じ配送方法がないサービスは？', a: 'たとえばゆうパケットポストmini はメルカリだけの配送方法です。その場合は入力した送料と同じ金額で比べ、表に注記を出します。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'gyakusan',
    path: 'gyakusan/',
    name: '販売価格の逆算',
    view: 'reverse',
    title: '販売価格 逆算｜目標利益・利益率からいくらで売ればいいか｜Tedori',
    description:
      '「利益を 1,000 円残したい」「利益率 30% にしたい」から、手数料と送料を考えた最低の販売価格を逆算。メルカリ・ラクマ・Yahoo!フリマをまとめて計算し、キリのいい価格も表示します。',
    h1: '販売価格の逆算（目標利益・利益率から）',
    lead: 'ほしい利益（円）か利益率（%）を入れると、必要な最低の販売価格を 3 サービス分まとめて出します。',
    sections: [
      {
        h: '手数料の端数まで考えた「最低の価格」',
        body: [
          '販売手数料は販売価格に対してかかるので、ほしい利益に手数料を足すだけでは計算が合いません。Tedori は 1 円未満の端数の扱いまで含めて、目標を満たすいちばん安い販売価格を求めます。',
          'あわせて 10 円単位・100 円単位に切り上げた「キリのいい価格」と、そのときの利益も表示します。「この価格で計算」を押すと、計算タブにそのまま移れます。',
        ],
      },
    ],
    steps: ['「逆算」タブで目標を円か % で入れる', '仕入れ値・配送方法・経費を入れる', '3 サービスの必要な販売価格を見る', 'キリのいい価格を選んで計算タブで確かめる'],
    faq: [
      { q: '利益率で逆算するときの利益率とは？', a: '利益 ÷ 販売価格です。たとえば利益率 30% なら、販売価格の 30% が利益として残る最低の価格を出します。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'soryo-hikaku',
    path: 'soryo-hikaku/',
    name: 'フリマの送料比較',
    view: 'shipping',
    title: 'フリマ 送料 比較｜ネコポス・ゆうパケット・宅急便コンパクトの送料と利益｜Tedori',
    description:
      'メルカリ・ラクマ・Yahoo!フリマの配送方法ごとの送料を一覧で比較。販売価格を入れると、配送方法ごとの手取り・利益も表示。送料は設定で直せます。',
    h1: 'フリマの送料比較（配送方法ごと）',
    lead: '配送方法ごとの送料を安い順に。販売価格を入れると、それぞれの手取りと利益もわかります。',
    sections: [
      {
        h: '小さく送るほど利益が残る',
        body: [
          '同じ商品でも、ネコポス・ゆうパケットで送れるか、宅急便コンパクトや 60 サイズが必要かで送料が数百円変わります。送料込みで出品するなら、その差はそのまま利益の差です。',
          'Tedori の送料比較は、各サービスの配送方法を大きさの目安とあわせて安い順に並べ、販売価格・仕入れ値から配送方法ごとの手取りと利益を出します。',
        ],
      },
      { h: '送料は「要確認」の初期値です', body: [`送料の初期値は ${DEFAULTS_AS_OF_LABEL}時点のもので、公式で再確認できていないため「要確認」の印を付けています。出品前に各サービスの公式ページで確認し、違っていたら「設定」で直してください。直した送料は端末に保存され、印が外れます。`] },
    ],
    steps: ['「送料」タブを開く', 'サービスを選ぶ（すべても可）', '販売価格・仕入れ値を入れる', '配送方法ごとの送料と利益を比べ、「この送料で計算」を押す'],
    faq: [
      { q: '送料が実際と違います', a: '送料は改定されることがあります。「設定」タブの送料一覧で金額を直すと、その金額で計算されます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'nesage',
    path: 'nesage/',
    name: '値下げシミュレーション',
    view: 'nesage',
    title: 'フリマ 値下げ 計算｜いくらまで下げても黒字か・値下げ後の利益｜Tedori',
    description:
      '値下げ交渉の前に。いまの価格から 100 円・500 円・10% などで値下げしたときの手取り・利益と、赤字にならない下限の価格を計算。メルカリ・ラクマ・Yahoo!フリマ対応。',
    h1: '値下げシミュレーション（赤字にならない下限）',
    lead: 'いくらまで下げても黒字か、値下げ幅ごとの利益を一覧に。残したい最低利益も指定できます。',
    sections: [
      {
        h: '値下げ交渉に、すぐ答えられる',
        body: [
          '「◯◯円になりませんか？」と聞かれたとき、その価格で利益が残るかをすぐ確かめられます。Tedori は、いまの価格から 100 円・200 円・300 円・500 円・1,000 円・5%・10%・20% などで下げたときの手取りと利益を一覧にし、赤字になる価格を色で示します。',
          '「最低でも 300 円は残したい」のように最低利益を入れると、その利益を守れる下限の価格を 3 サービス分出します。',
        ],
      },
    ],
    steps: ['「値下げ」タブでいまの価格を入れる', '仕入れ値・配送方法・経費を入れる', '残したい最低利益を入れる（任意）', '下限の価格と値下げ幅ごとの利益を見る'],
    faq: [{ q: '最低出品価格より下になったら？', a: 'メルカリ・ラクマは 300 円、Yahoo!フリマは 100 円を最低価格の初期値にしていて、それより下の価格には印を付けます。' }, ...COMMON_FAQ],
    priority: '0.8',
  },
  {
    id: 'matome-keisan',
    path: 'matome-keisan/',
    name: 'まとめて利益計算（複数商品）',
    view: 'batch',
    title: 'フリマ 売上 利益 まとめて計算｜複数商品の表・合計・CSV｜Tedori',
    description:
      '複数の商品の販売価格・仕入れ値・送料を表にして、手数料・手取り・利益と合計をまとめて計算。表計算ソフトからの貼り付けと CSV 書き出しに対応。月の売上管理や確定申告の準備に。',
    h1: 'まとめて利益計算（複数の商品）',
    lead: '商品を表に並べて、手取り・利益と合計をまとめて計算。貼り付けで一括入力、CSV で書き出し。',
    sections: [
      {
        h: '月の売上と利益をひとつの表で',
        body: [
          '「まとめて」タブでは、商品名・出品先・販売価格・仕入れ値・送料・経費を行ごとに入れると、販売手数料・手取り・利益・利益率を計算し、合計と赤字の件数を表示します。',
          'Excel や Google スプレッドシートの範囲をコピーして貼り付ければ一度に入力でき、結果は CSV（Excel でそのまま開ける形式）で書き出せます。表は端末のブラウザに保存されます。',
        ],
      },
    ],
    steps: ['「まとめて」タブを開く', '行を追加するか、表計算ソフトから貼り付ける', '合計の売上・手数料・利益を確認する', 'CSV で書き出す'],
    faq: [
      { q: '貼り付けの形式は？', a: '1 行に「商品名・販売価格・仕入れ値・送料・その他経費」の順で、タブ区切り（表計算ソフトからのコピー）かカンマ区切りで入れてください。どこかの列に「メルカリ」「ラクマ」「Yahoo」とあれば出品先として読みます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}（Web 版）のプライバシーポリシーです。入力内容はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} フリマの手数料・送料・利益の計算">`,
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
        applicationCategory: 'FinanceApplication',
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
      name: `${p.id === 'top' ? 'フリマの手取り・利益計算' : p.name}の使い方`,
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

/** 説明・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '手数料・利益の計算（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ご注意（非公式ツール・入力内容は送信しません）</h2>
  <p>Tedori はメルカリ・楽天ラクマ・Yahoo!フリマとは関係のない非公式の計算ツールです。${esc(ASOF)}</p>
  <p>計算はブラウザの中だけで行い、入力した金額・商品名は外部に送信しません。履歴と設定は端末のブラウザ（localStorage）にだけ保存されます。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別の計算</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

/** 全ページ共通のフッター */
export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(`<footer class="site-footer">
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li><a href="${base}soryo-hikaku/">送料比較</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">Tedori はメルカリ・楽天ラクマ・Yahoo!フリマの公式ツールではありません（非公式）。各社の名称は各社の商標です。</p>
  <p class="copy">© ${year} ${OPERATOR_PLACEHOLDER} ／ ${SITE_NAME}</p>
</footer>`, appsRoot);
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-view="${p.view}"${p.pf ? ` data-pf="${p.pf}"` : ''}`);
}
