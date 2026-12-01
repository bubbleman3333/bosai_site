/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
import type { Tool } from './lib/state.ts';
import { FEATURED, WAIRO, wairoBySlug } from './data/wairo.ts';
import { CSS_COLORS, JIS_FOREIGN } from './data/named.ts';
import { formatColor, hexToRgb, rgbToHex } from './lib/color.ts';
import { scheme } from './lib/harmony.ts';
import { contrastRatio, ratioText } from './lib/contrast.ts';
import { nearestNames } from './lib/names.ts';

export const APP_NAME = 'Iro';
export const APP_NAME_JA = 'いろ';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/iro/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Iro';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

export type Page = {
  id: string;
  path: string;
  kind: 'top' | 'landing' | 'wairo';
  /** パンくず・関連リンクでの名前 */
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 最初に開くタブ */
  tool: Tool;
  /** 最初の色（和色のページ） */
  color?: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const COMMON_FAQ: Faq[] = [
  {
    q: '無料で使えますか？ 登録は必要ですか？',
    a: '無料で使えます。会員登録・ログイン・アプリのインストールは不要で、スマホ・タブレット・パソコンのブラウザで開くだけです。',
  },
  {
    q: '入力した色や画像はサーバーに送信されますか？',
    a: '送信されません。変換・配色・コントラストの計算や画像からの色の抽出は、すべてお使いの端末のブラウザの中で行います。お気に入りやパレットは端末のブラウザ（localStorage）にだけ保存されます。共有 URL も色の情報を「#」より後ろに入れているので、ページを開いてもサーバーには届きません。',
  },
  {
    q: 'どんな書き方の色を入力できますか？',
    a: '#165e83 のような HEX（3 桁・6 桁・8 桁、# なしも可）、rgb(22, 94, 131)、22 94 131 のような数字 3 つ、hsl()、hsv()・hsb()、cmyk()、oklch()、「藍色」「あいいろ」のような和色名、「tomato」のような CSS の色名を入れられます。',
  },
];

export const TOP: Page = {
  id: 'top',
  path: '',
  kind: 'top',
  name: 'トップ',
  tool: 'convert',
  title: 'カラーコード変換・配色・コントラストチェック｜無料の色ツール｜Iro',
  description:
    'HEX・RGB・HSL・HSV・CMYK・OKLCH のカラーコード変換、補色やトライアドの配色、50〜950 のグラデーション、WCAG のコントラストチェック、色覚シミュレーション、和色・色名の一覧、画像からの色抽出まで無料・登録なし。CSS 変数や Tailwind に書き出し。入力内容は外部に送信しません。',
  h1: 'カラーコードと配色、ぜんぶここで。',
  lead: 'HEX・RGB の変換から、配色づくり、コントラストのチェック、和色の色見本、画像の色の抽出、CSS への書き出しまで。',
  sections: [
    {
      h: '色の仕事を、ひとつの画面で',
      body: [
        'Iro（いろ）は、カラーコードの変換・配色・グラデーション・コントラストのチェック・色覚シミュレーション・色見本・画像からの色の抽出・コードの書き出しをまとめた無料の Web ツールです。上の「いまの色」を変えると、すべてのタブがその色を基準に切り替わります。',
        'デザイナーの配色づくりだけでなく、ブログの文字色選び、学校の課題やプレゼン資料の色決め、Web アクセシビリティの確認にも使えます。お気に入りの色・最近使った色・名前をつけたパレットは端末に保存され、次に開いたときもそのまま使えます。',
      ],
    },
    {
      h: '見た目の明るさがそろう OKLCH にも対応',
      body: [
        'HEX・RGB・HSL・HSV に加えて、CSS で使える新しい色空間 OKLCH の値も表示します。グラデーションや 50〜950 のカラースケールは OKLCH・OKLab で計算しているので、明るさが自然に変わり、中間の色が濁りにくくなります。',
      ],
    },
  ],
  steps: ['上の入力欄に色を入れる（カラーピッカー・スポイト・色名でも可）', 'タブで変換・配色・コントラストなどを選ぶ', '気に入った色を「パレットに追加」', '「出力」タブで CSS 変数・Tailwind・PNG に書き出す'],
  faq: [
    ...COMMON_FAQ,
    { q: 'スマホでも使えますか？', a: 'スマホ・タブレット・パソコンのどれでも使えます。ホーム画面に追加すると、アプリのようにワンタップで開け、電波の弱い場所でも開けます。' },
    { q: 'スポイト（画面の色を拾う機能）は使えますか？', a: 'Chrome・Edge など EyeDropper API に対応したパソコンのブラウザでは「スポイト」ボタンで画面上の色を拾えます。対応していないブラウザでは「画像から」タブに画像を読み込み、画像を押してその位置の色を拾えます。' },
  ],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'color-code',
    path: 'color-code/',
    kind: 'landing',
    name: 'カラーコード変換',
    tool: 'convert',
    title: 'カラーコード変換・確認ツール｜HEX・RGB・HSL・CMYK・OKLCH｜Iro',
    description:
      'カラーコードを HEX・RGB・HSL・HSV・CMYK・OKLCH に一度に変換。カラーピッカーやスポイト、色名（和色・CSS）からも入力でき、近い色の名前と白黒の文字とのコントラストもわかります。無料・登録なし。',
    h1: 'カラーコード変換（HEX・RGB・HSL・CMYK）',
    lead: 'どの形式で入れても、6 つの形式に一度に変換。スライダーで微調整もできます。',
    sections: [
      {
        h: '1 つ入れれば、6 つの形式に',
        body: [
          'カラーコードの入力欄に #165e83 や rgb(22, 94, 131) を入れると、HEX・RGB・HSL・HSV（HSB）・CMYK・OKLCH の値が並びます。どの形式の欄に入力しても、ほかの形式がすぐに変わります。それぞれコピーボタンで 1 クリックでコピーできます。',
          'RGB と HSL のスライダーで少しずつ色を動かしたり、白や黒を混ぜた明るい色・暗い色（ティント・シェード）を選んだりもできます。',
        ],
      },
      {
        h: '近い色の名前もわかる',
        body: ['入力した色に近い和色（日本の伝統色）と CSS の色名を、見た目の差の小さい順に表示します。「この色は何という色？」と思ったときや、色の名前を資料に書きたいときに便利です。'],
      },
    ],
    steps: ['色を入れる（HEX・RGB・色名・カラーピッカー）', '「変換」タブで各形式の値を確認', 'コピーボタンで値をコピー', 'スライダーで微調整'],
    faq: [
      { q: 'カラーコードとは何ですか？', a: '色を数値で表したものです。Web では #ff0000 のような 16 進数の HEX がよく使われ、赤・緑・青の強さを 00〜ff（0〜255）の 2 桁ずつで表します。同じ色を rgb(255, 0, 0) や hsl(0, 100%, 50%) と書くこともできます。' },
      { q: '3 桁のカラーコード（#f00 など）も使えますか？', a: '使えます。#f00 は #ff0000 と同じ意味です。透明度つきの 8 桁（#rrggbbaa）も読み込めますが、透明度は無視して色だけを扱います。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'rgb-hex',
    path: 'rgb-hex/',
    kind: 'landing',
    name: 'RGB・HEX 変換',
    tool: 'convert',
    title: 'RGB ⇔ HEX 変換｜16 進数カラーコードと RGB 値を相互変換｜Iro',
    description:
      'RGB 値（0〜255）と 16 進数のカラーコード（#rrggbb）を相互に変換。「22, 94, 131」のような数字 3 つを貼るだけで HEX に、HEX を入れれば RGB に。CSS の rgb() 表記もコピーできます。無料・登録なし。',
    h1: 'RGB ⇔ HEX 変換',
    lead: '数字 3 つを貼るだけで 16 進数に。#rrggbb を入れれば RGB に。',
    sections: [
      {
        h: 'RGB を HEX に、HEX を RGB に',
        body: [
          'RGB は赤（R）・緑（G）・青（B）の光の強さを 0〜255 の数で表したもの、HEX はそれぞれを 16 進数 2 桁（00〜ff）で並べたものです。たとえば RGB(22, 94, 131) は #165e83 になります。',
          '入力欄には「22, 94, 131」「22 94 131」「rgb(22 94 131)」のどれでも入れられます。Excel やデザインツールからコピーした値をそのまま貼り付けてください。',
        ],
      },
      {
        h: '変換のしくみ',
        body: ['10 進数の 0〜255 を 16 で割った商と余りを、それぞれ 0〜9・a〜f の 1 文字にします。22 なら 16×1＋6 なので「16」、94 は 16×5＋14 なので「5e」、131 は 16×8＋3 なので「83」で、#165e83 です。'],
      },
    ],
    steps: ['RGB の数字 3 つ、または HEX を入力', '「変換」タブで HEX・RGB を確認', 'コピーボタンで CSS にそのまま貼れる形でコピー'],
    faq: [
      { q: 'RGB の値に小数や % は使えますか？', a: 'rgb(100%, 0%, 0%) のような % の書き方も読み込めます。小数は四捨五入して HEX にします。' },
      { q: 'HEX の大文字と小文字に違いはありますか？', a: '違いはありません。#165E83 と #165e83 は同じ色です。このツールは小文字で表示します。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'cmyk',
    path: 'cmyk/',
    kind: 'landing',
    name: 'CMYK 変換',
    tool: 'convert',
    title: 'CMYK ⇔ RGB・HEX 変換（印刷向けの近似）｜Iro',
    description:
      'CMYK（シアン・マゼンタ・イエロー・ブラック）と RGB・HEX のカラーコードを相互に変換。印刷物と Web で色をそろえたいときの目安に。ICC プロファイルを使わない近似値であることも明記しています。無料・登録なし。',
    h1: 'CMYK ⇔ RGB・HEX 変換（印刷向けの近似）',
    lead: '印刷用の CMYK 値と Web 用の HEX・RGB を行き来する目安に。',
    sections: [
      {
        h: 'CMYK の値の目安を出す',
        body: [
          'CMYK は印刷のインキ（シアン・マゼンタ・イエロー・ブラック）の量を 0〜100% で表したものです。入力欄に cmyk(100%, 30%, 0%, 40%) のように入れると HEX と RGB に、HEX を入れると CMYK の値に変換します。',
        ],
      },
      {
        h: '印刷の色とは一致しません（近似値です）',
        body: [
          'このツールの CMYK は、RGB から単純な式で計算した近似値です。実際の印刷の色は、用紙・インキ・印刷機と、Japan Color などのカラープロファイル（ICC プロファイル）によって変わります。入稿データの色は、印刷会社の指定やデザインソフトのカラー設定で確認してください。',
          'また、モニターで表示できる鮮やかな色（RGB）の中には、印刷では再現できない色があります。とくに鮮やかな青・緑・オレンジは、印刷するとくすんで見えることがあります。',
        ],
      },
    ],
    steps: ['CMYK の値、または HEX・RGB を入力', '「変換」タブで CMYK と HEX・RGB を確認', '印刷では印刷会社の色指定・プロファイルで最終確認'],
    faq: [
      { q: 'Illustrator や Photoshop の CMYK 値と違うのはなぜですか？', a: 'デザインソフトは Japan Color 2011 Coated などのカラープロファイルを使って変換し、黒の作り方（墨版の量）も設定によって変わります。このツールはプロファイルを使わない単純な式なので、値が異なります。' },
      { q: 'K（黒）だけの色はどうなりますか？', a: '灰色や黒は C・M・Y が 0% で K だけの値になります。たとえば #808080 は cmyk(0%, 0%, 0%, 50%) です。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'haishoku',
    path: 'haishoku/',
    kind: 'landing',
    name: '配色ツール',
    tool: 'scheme',
    title: '配色ツール｜補色・類似色・トライアド・テトラッド・モノクロ｜Iro',
    description:
      '1 色を決めるだけで、補色・分裂補色・類似色・トライアド・テトラッド・スクエア・モノクロマティックの配色を自動で作成。サイトやボタンに当てはめた見本で確認して、パレットに保存・CSS や Tailwind に書き出せます。無料・登録なし。',
    h1: '配色ツール（補色・トライアドなど）',
    lead: '基準の色を 1 つ決めると、色相環の関係から 7 種類の配色を作ります。',
    sections: [
      {
        h: '色相環から、調和する配色を作る',
        body: [
          '「配色」タブでは、いまの色を基準に、色相環の反対側の補色、両隣の類似色、3 等分のトライアド、4 色のテトラッド・スクエア、明るさだけを変えるモノクロマティックなどの配色を作ります。すべての配色を一覧で見比べることもできます。',
          'ヘッダー・ボタン・ラベルに当てはめた小さな見本で、実際に使ったときの雰囲気を確かめられます。気に入った配色は「この配色をパレットに追加」で保存し、「出力」タブで CSS 変数や Tailwind の設定に書き出せます。',
        ],
      },
      {
        h: '配色のコツ',
        body: ['色の面積は「ベース 70%・メイン 25%・アクセント 5%」が目安といわれます。補色やトライアドの色を同じ面積で使うと強すぎるので、1 色をアクセントとして小さく使うとまとまります。文字を載せる色は「コントラスト」タブで読みやすさを確認しましょう。'],
      },
    ],
    steps: ['基準の色を入れる', '「配色」タブで配色の種類を選ぶ', '見本で雰囲気を確かめる', 'パレットに追加して書き出す'],
    faq: [
      { q: '補色とは何ですか？', a: '色相環で正反対（180°）にある色の組み合わせです。赤と青緑、青と橙のように、互いを最も引き立て合います。強い印象になるので、片方を小さな面積で使うのが一般的です。' },
      { q: 'トライアドとテトラッドの違いは？', a: 'トライアドは色相環を 3 等分した 3 色、テトラッドは長方形を描く 4 色（2 組の補色）です。テトラッドは色数が多いので、1 色を主役にして残りを控えめに使うとまとまります。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'gradation',
    path: 'gradation/',
    kind: 'landing',
    name: 'グラデーション・カラースケール',
    tool: 'gradation',
    title: 'カラースケール生成（50〜950）とグラデーション作成｜Tailwind 風｜Iro',
    description:
      '1 色から Tailwind CSS 風の 50〜950 の 11 段階のカラースケールを自動生成。2 色のグラデーション（OKLab・sRGB）の中間色と CSS の linear-gradient も作れます。Tailwind の設定・CSS 変数に書き出し可能。無料・登録なし。',
    h1: 'グラデーション・カラースケール（50〜950）',
    lead: 'ブランドカラー 1 色から、明るさのそろった 11 段階を。2 色の中間色も。',
    sections: [
      {
        h: 'Tailwind 風の 50〜950 を 1 色から',
        body: [
          '「グラデーション」タブでは、いまの色から 50・100・200 … 900・950 の 11 段階のカラースケールを作ります。見た目の明るさがそろう OKLCH で計算しているので、黄色と青のように明るさの違う色でも、段階ごとの明るさが自然にそろいます。',
          'いまの色は明るさが最も近い段階（★）にそのまま入ります。各段階に「白文字 OK」「黒文字 OK」の目安も表示するので、ボタンや背景に使う段階を選びやすくなっています。',
        ],
      },
      {
        h: '2 色のグラデーション',
        body: ['始まりと終わりの色、段数（2〜20）を決めると、中間色の HEX と CSS の linear-gradient を作ります。OKLab で混ぜると、補色どうしでも中間が灰色に濁りにくくなります。'],
      },
    ],
    steps: ['基準の色を入れる', '「グラデーション」タブで 50〜950 を確認', '2 色のグラデーションは終わりの色と段数を決める', 'Tailwind 設定や CSS に書き出す'],
    faq: [
      { q: 'Tailwind CSS の公式の色と同じになりますか？', a: '同じにはなりません。Tailwind の既定パレットの明るさの傾向に合わせて作った近い段階です。いまの色そのものは、明るさが最も近い段階に変えずに入ります。' },
      { q: 'OKLab と sRGB の混ぜ方の違いは？', a: 'sRGB は数値をそのまま平均するため、補色どうしを混ぜると中間が灰色にくすみがちです。OKLab は人の見え方に近い色空間で、明るさと色みが自然に移り変わります。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'contrast',
    path: 'contrast/',
    kind: 'landing',
    name: 'コントラストチェッカー',
    tool: 'contrast',
    title: 'コントラスト比チェッカー｜WCAG 2.x の AA・AAA 判定と文字色の提案｜Iro',
    description:
      '文字色と背景色のコントラスト比を WCAG 2.x の基準で判定（通常の文字・大きな文字・UI 部品、AA・AAA）。基準を満たす文字色を色相そのままで自動提案し、色覚シミュレーションでも確認できます。無料・登録なし。',
    h1: 'コントラスト比チェッカー（WCAG 2.x）',
    lead: '文字色と背景色を入れると、AA・AAA の合否と読みやすい色の提案が出ます。',
    sections: [
      {
        h: 'WCAG の基準で、文字の大きさ別に判定',
        body: [
          'Web コンテンツのアクセシビリティの国際的なガイドライン WCAG 2.x では、文字と背景のコントラスト比を、通常の文字で 4.5:1 以上（AA）、7:1 以上（AAA）、大きな文字（18pt 以上、または太字 14pt 以上）で 3:1 以上（AA）、4.5:1 以上（AAA）と定めています。アイコンや入力欄の枠などの UI 部品は 3:1 以上です。',
          'このツールは相対輝度から比を計算し、それぞれの合否を表で示します。比は小数第 2 位で切り捨てて表示するので、4.499:1 を 4.50:1 と見せて合格に見えることはありません。',
        ],
      },
      {
        h: '基準を満たす色を自動で提案',
        body: ['不合格のときは、文字色の色相を保ったまま明るさだけを変えて、AA（4.5:1）・AAA（7:1）を満たす最も近い色を提案します。「使う」を押すとその色に置きかわります。背景色を調整する提案や、白黒のどちらが読みやすいかもわかります。'],
      },
    ],
    steps: ['文字色と背景色を入れる（いまの色からも設定できる）', '比と AA・AAA の合否を確認', '不合格なら提案の色を「使う」', '色覚シミュレーションでも確認'],
    faq: [
      { q: 'コントラスト比はどう計算していますか？', a: 'WCAG 2.x の定義どおり、明るいほうの相対輝度に 0.05 を足したものを、暗いほうの相対輝度に 0.05 を足したもので割って求めます。白と黒は 21:1、同じ色どうしは 1:1 です。' },
      { q: 'JIS X 8341-3 にも使えますか？', a: 'JIS X 8341-3:2016 は WCAG 2.0 と同じ内容なので、同じ基準で確認できます。ただし最終的な適合の判断は、文章の内容や画面全体で行ってください。' },
      { q: 'WCAG 3 の APCA には対応していますか？', a: '現在は WCAG 2.x のコントラスト比だけに対応しています。APCA は検討中の新しい計算方法で、まだ正式な基準ではありません。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'shikikaku',
    path: 'shikikaku/',
    kind: 'landing',
    name: '色覚シミュレーション',
    tool: 'cvd',
    title: '色覚シミュレーション｜P 型・D 型・T 型の見え方を確認｜Iro',
    description:
      '配色や画像が、P 型（1 型）・D 型（2 型）・T 型（3 型）の色覚や明暗のみの見え方でどう見えるかをシミュレーション。見分けにくい色の組み合わせも自動で警告します。画像はブラウザ内で処理。無料・登録なし。',
    h1: '色覚シミュレーション（P 型・D 型・T 型）',
    lead: '配色や画像が、色覚のタイプによってどう見えるかの目安を確かめられます。',
    sections: [
      {
        h: '配色と画像の見え方を並べて比べる',
        body: [
          '「色覚」タブでは、いまの色とパレットの色を、P 型（1 型）・D 型（2 型）・T 型（3 型）の 2 色覚と、明暗だけの見え方に変換して並べます。文字色と背景色の組み合わせや、読み込んだ画像も同じように変換できます。',
          'パレットの中で、どれかの色覚で極端に近く見える組み合わせがあれば「見分けにくい組み合わせ」として表示します。グラフの色分けや、地図・路線図の配色の確認に役立ちます。',
        ],
      },
      {
        h: 'シミュレーションについて',
        body: ['変換には Machado・Oliveira・Fernandes（2009）の生理学的モデルの行列（重さ 1.0）を、線形 RGB に対して使っています。実際の見え方には個人差があり、あくまで目安です。色だけで区別させず、形・模様・文字のラベルを併用するのが基本です。'],
      },
    ],
    steps: ['配色をパレットに入れる', '「色覚」タブで各タイプの見え方を確認', '見分けにくい組み合わせを直す', '画像やグラフも読み込んで確認'],
    faq: [
      { q: '色覚多様性とは何ですか？', a: '色の感じ方には人によって違いがあり、日本では男性の約 20 人に 1 人、女性の約 500 人に 1 人が、赤と緑などを区別しにくい色覚をもつといわれます。「色覚異常」「色弱」と呼ばれてきましたが、多様性の一つとしてとらえる考え方が広まっています。' },
      { q: '画像はアップロードされますか？', a: 'されません。画像はブラウザの中で読み込み、端末の中だけで変換します。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'wairo',
    path: 'wairo/',
    kind: 'landing',
    name: '和色一覧（日本の伝統色）',
    tool: 'swatch',
    title: `和色一覧（日本の伝統色 ${WAIRO.length} 色）｜カラーコード・読み・RGB｜Iro`,
    description: `藍色・紅色・山吹色・萌黄・浅葱色など、日本の伝統色（和色）${WAIRO.length} 色の名前・読み・カラーコード（HEX）の一覧。色系統や読みで検索でき、クリックで RGB・CMYK への変換や配色づくりに使えます。値の出典と諸説も注記しています。`,
    h1: '和色一覧（日本の伝統色）',
    lead: `${WAIRO.length} 色の伝統色を、名前・読み・カラーコードで。押せばその色で変換・配色ができます。`,
    sections: [
      {
        h: '日本の伝統色を、カラーコードで',
        body: [
          '和色（日本の伝統色）は、藍・紅花・茜・紫根などの植物染料や、朱・群青などの顔料、自然の風景や動植物から名づけられた色です。このページでは、JIS Z 8102「物体色の色名」の慣用色名を中心に、よく使われる伝統色の名前・読み・HEX をまとめています。',
          '上の「色見本」タブでは、名前や読み（ひらがな）で検索したり、赤・青・緑などの系統で絞り込んだり、色相や明るさの順に並べ替えたりできます。色を押すと、その色を基準に変換・配色・コントラストのチェックができます。',
        ],
      },
      {
        h: '値（HEX）の出典と注意',
        body: [
          'JIS の慣用色名はマンセル値で定められていて、Web で使う HEX の値は規格にはありません。ここの HEX は、マンセル値から換算して一般に流通している近似値です。同じ色名でも、資料によって数値が異なることがあります。',
          '紅色・藍色のように染める回数で色が大きく変わるものや、萌黄（明るい黄緑）と萌葱色（濃い青緑）のように同じ読みで別の色があるものには注記をつけています。',
        ],
      },
    ],
    steps: ['「色見本」タブで和色を選ぶ', '名前・読みで検索、系統で絞り込み', '色を押していまの色にする', '変換・配色・書き出しに使う'],
    faq: [
      { q: '和色の値は正確ですか？', a: '伝統色はもともと染め物や顔料の色で、ひとつの決まった数値があるわけではありません。ここの値は一般に流通している近似値で、資料により異なります。印刷や製品の色の指定には、色見本帳などで実物の色を確認してください。' },
      { q: '和色をホームページで使うには？', a: '色を押すと「いまの色」になり、「変換」タブで HEX・RGB をコピーできます。CSS の color: #165e83; のように使えます。複数の色はパレットに入れて、CSS 変数としてまとめて書き出せます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'shikimihon',
    path: 'shikimihon/',
    kind: 'landing',
    name: '色見本・色名一覧',
    tool: 'swatch',
    title: '色見本・色名一覧｜和色・JIS 慣用色名・Web カラー名とカラーコード｜Iro',
    description:
      '和色（日本の伝統色）、JIS 慣用色名（ローズピンク・コバルトブルーなど）、Web 標準色名（CSS の 148 色）の色見本とカラーコードの一覧。名前・読み・HEX で検索、系統で絞り込み、明るさ・色相の順に並べ替え。無料・登録なし。',
    h1: '色見本・色名一覧',
    lead: '和色・JIS 慣用色名・Web の色名を、色見本とカラーコードで探せます。',
    sections: [
      {
        h: '3 つの色名の一覧を切り替えて',
        body: [
          '「色見本」タブでは、日本の伝統色（和色）、JIS Z 8102 の慣用色名（和名と、ローズピンク・コバルトブルーなどの外来語名）、Web 標準色名（CSS の named colors、148 色）を切り替えて表示します。',
          '「あお」「pink」「#16」のように、名前・読み・HEX の一部で検索できます。色の系統（赤・橙・黄・緑・青・紫・桃・白灰黒）で絞り込み、色相の順・明るい順・読みの順に並べ替えもできます。',
        ],
      },
      {
        h: '出典',
        body: ['和色と JIS 慣用色名の HEX は、規格（マンセル値）から換算して一般に流通している近似値で、資料により異なります。Web 標準色名の値は W3C の CSS Color Module Level 4 で定められた値です。'],
      },
    ],
    steps: ['「色見本」タブで一覧を選ぶ', '名前・読み・HEX で検索', '系統で絞り込み・並べ替え', '色を押して変換・配色に使う'],
    faq: [
      { q: 'JIS 慣用色名とは何ですか？', a: '日本産業規格 JIS Z 8102「物体色の色名」で定められた、昔から使われてきた色名です。「桜色」「藍色」などの和名と、「ローズピンク」「コバルトブルー」などの外来語名があり、それぞれマンセル値で色が定められています。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'web-iro',
    path: 'web-iro/',
    kind: 'landing',
    name: 'Web カラー名（CSS 色名）',
    tool: 'swatch',
    title: 'Web カラー名一覧（CSS の 148 色）｜カラーコード・RGB｜Iro',
    description:
      'CSS で使える色名（named colors）148 色の一覧。tomato・cornflowerblue・rebeccapurple などの名前と HEX を色見本つきで。検索・系統の絞り込み・並べ替えができ、押すと RGB・HSL への変換や配色に使えます。',
    h1: 'Web カラー名一覧（CSS の 148 色）',
    lead: 'CSS で名前のまま使える 148 色を、色見本とカラーコードで。',
    sections: [
      {
        h: 'CSS で名前のまま使える色',
        body: [
          'CSS では、color: tomato; のように色の名前をそのまま書けます。使える名前は W3C の CSS Color Module Level 4 で 148 個（gray と grey のような同じ値の別名を含む）定められています。',
          '「色見本」タブの「Web 標準色名（CSS）」で一覧を表示し、名前や HEX で検索できます。色を押すと、その色の RGB・HSL への変換、配色、コントラストのチェックができます。',
        ],
      },
    ],
    steps: ['「色見本」タブで「Web 標準色名（CSS）」を選ぶ', '名前で検索・系統で絞り込み', '色を押して値をコピー'],
    faq: [
      { q: '色名と HEX のどちらで書くのがよいですか？', a: 'どちらも同じ色になります。チームで管理するサイトでは、CSS 変数にまとめて HEX で書くことが多いです。「出力」タブでパレットを CSS 変数として書き出せます。' },
      { q: 'rebeccapurple とは？', a: 'CSS の仕様策定に関わったエリック・マイヤー氏の娘さんを悼んで追加された色名で、値は #663399 です。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'gazou-iro-chushutsu',
    path: 'gazou-iro-chushutsu/',
    kind: 'landing',
    name: '画像から色を抽出',
    tool: 'image',
    title: '画像から色を抽出｜写真の主要色でカラーパレットを作成｜Iro',
    description:
      '写真やイラストから主要な色（3〜10 色）を抽出してカラーパレットを作成。割合つきで表示し、画像を押せばその位置の色も拾えます。画像はアップロードせずブラウザ内で処理。CSS・Tailwind・PNG に書き出し可能。無料・登録なし。',
    h1: '画像から色を抽出（カラーパレット作成）',
    lead: '写真を読み込むだけで主要な色を取り出してパレットに。画像は外部に送りません。',
    sections: [
      {
        h: '写真の色から、パレットを作る',
        body: [
          '「画像から」タブで画像を選ぶ（ドラッグ＆ドロップ・貼り付けも可）と、画像の主要な色を 3〜10 色、多い順に割合つきで取り出します。気に入った色は「パレットに追加」でまとめて保存し、CSS 変数や Tailwind の設定、パレット画像（PNG）に書き出せます。',
          '画像の上を押すと、その位置の色（周りの平均）をいまの色にします。スポイトに対応していないスマホでも、写真から色を拾えます。',
        ],
      },
      {
        h: '画像は外部に送信しません',
        body: ['画像はブラウザの中で縮小して読み込み、色の計算も端末の中だけで行います。メディアンカット法で大まかに分けたあと、見た目の差に近い OKLab の色空間で k-means 法により仕上げ、似すぎた色はまとめています。'],
      },
    ],
    steps: ['「画像から」タブで画像を選ぶ', '取り出す色の数を決める', '色を押していまの色に、または画像を押して色を拾う', 'パレットに追加して書き出す'],
    faq: [
      { q: 'どんな画像に対応していますか？', a: 'JPEG・PNG・WebP・GIF など、ブラウザで表示できる画像に対応しています。透明な部分は数えません。' },
      { q: '抽出した色が思った色と違うときは？', a: '取り出す色の数を増やすと、面積の小さい色も出やすくなります。特定の色が欲しいときは、画像のその部分を押して直接拾ってください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'palette-export',
    path: 'palette-export/',
    kind: 'landing',
    name: 'CSS 変数・Tailwind に書き出し',
    tool: 'export',
    title: 'カラーパレットを CSS 変数・Tailwind・SCSS・JSON・PNG に書き出し｜Iro',
    description:
      '作ったカラーパレットや 50〜950 のカラースケールを、CSS 変数（:root）・Tailwind の設定（v3・v4）・SCSS 変数・JSON・パレット画像（PNG）に書き出し。パレットは名前をつけて端末に保存できます。無料・登録なし。',
    h1: 'パレットを CSS 変数・Tailwind に書き出す',
    lead: '色を並べて名前をつけるだけで、そのまま貼れるコードと画像に。',
    sections: [
      {
        h: 'コピーしてそのまま使えるコードに',
        body: [
          '「出力」タブでは、パレットの色、またはいまの色から作る 50〜950 のカラースケールを、CSS 変数・Tailwind CSS の設定（v3 の tailwind.config.js と v4 の @theme）・SCSS 変数とマップ・JSON に書き出します。変数名（例: brand）も自由に決められます。',
          'パレット画像（PNG）は、色見本と HEX を並べた画像です。デザインのレビューや資料、クライアントへの共有に使えます。',
        ],
      },
      {
        h: 'パレットの保存と共有',
        body: ['パレットは名前をつけて端末のブラウザに保存でき、あとから開き直せます。共有 URL を送ると、同じパレットをほかの人の端末でそのまま開けます。'],
      },
    ],
    steps: ['ほかのタブで色を「パレットに追加」', '「出力」タブで並べ替え・削除', '形式と変数名を選ぶ', 'コピー・ファイル保存・PNG で書き出す'],
    faq: [
      { q: 'Tailwind CSS v4 にも対応していますか？', a: '対応しています。「Tailwind（v4 の @theme）」を選ぶと、CSS ファイルに書く @theme { --color-brand-500: …; } の形で書き出します。v3 の tailwind.config.js の形式も選べます。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
];

// ---------- 和色の個別ページ ----------
function wairoPage(slug: string): Page {
  const w = wairoBySlug(slug)!;
  const f = FEATURED[slug];
  const rgb = hexToRgb(w.hex)!;
  const rgbText = formatColor(rgb, 'rgb');
  const comp = scheme(rgb, 'complement')[1];
  const compName = nearestNames(hexToRgb(comp)!, 1, ['wairo'])[0];
  const onWhite = ratioText(contrastRatio(rgb, { r: 255, g: 255, b: 255 }));
  return {
    id: `wairo-${slug}`,
    path: `wairo/${slug}/`,
    kind: 'wairo',
    name: `${w.name}（${w.kana}）`,
    tool: 'convert',
    color: w.hex,
    title: `${w.name}（${w.kana}）のカラーコード ${w.hex}｜RGB・CMYK・配色｜Iro`,
    description: `日本の伝統色「${w.name}（${w.kana}）」のカラーコードは ${w.hex}、${rgbText}。HSL・CMYK・OKLCH の値、色の由来、合う配色、似た和色、白い背景でのコントラスト比（${onWhite}）をまとめました。`,
    h1: `${w.name}（${w.kana}）のカラーコード`,
    lead: `${w.hex} ／ ${rgbText}`,
    sections: [
      { h: `${w.name}とは`, body: [f.desc, ...(w.note ? [`値について: ${w.note}`] : [])] },
      { h: `${w.name}の使い方`, body: [f.use, `白い背景に${w.name}の文字を載せたときのコントラスト比は ${onWhite} です（WCAG の通常の文字の基準は 4.5:1 以上）。`] },
    ],
    steps: [`上の「いまの色」が${w.name}（${w.hex}）になっています`, '「変換」タブで RGB・HSL・CMYK の値をコピー', '「配色」タブで合う色を探す', 'パレットに追加して CSS に書き出す'],
    faq: [
      { q: `${w.name}のカラーコードは？`, a: `${w.name}（${w.kana}）の HEX は ${w.hex}、RGB は ${rgbText}、HSL は ${formatColor(rgb, 'hsl')}、CMYK の近似値は ${formatColor(rgb, 'cmyk')} です。値は一般に流通している近似値で、資料により異なることがあります。` },
      { q: `${w.name}に合う色は？`, a: `補色（色相環の反対側）は ${comp}${compName ? `（近い和色は${compName.name}）` : ''}です。同じ色相で明るさを変えたモノクロマティックな配色や、類似色を合わせると落ち着いた印象になります。上の「配色」タブで 7 種類の配色を確かめられます。` },
      { q: '和色の値が資料によって違うのはなぜですか？', a: '伝統色は染め物や顔料の色で、もともと決まった数値はありません。JIS の慣用色名もマンセル値で定められていて、Web の HEX への換算のしかたや、もとにした資料によって値が変わります。' },
    ],
    priority: '0.6',
  };
}

export const WAIRO_PAGES: Page[] = Object.keys(FEATURED).map(wairoPage);

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS, ...WAIRO_PAGES];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力した色や画像はサーバーに送信せず、端末のブラウザ内でのみ処理します。`, priority: '0.3' },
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

/** パンくず [名前, パス] の並び（トップは含めない） */
export function crumbsOf(p: Page): [string, string][] {
  if (p.kind === 'top') return [];
  if (p.kind === 'wairo') return [['和色一覧', 'wairo/'], [p.name, p.path]];
  return [[p.name, p.path]];
}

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
    `<meta property="og:image:alt" content="${SITE_NAME} カラーコード変換・配色・コントラストチェック">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ];
  const p = o.page;
  if (p) {
    const ld: unknown[] = [];
    if (p.kind === 'top') {
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: SITE_NAME,
        url: o.siteUrl,
        description: p.description,
        applicationCategory: 'DesignApplication',
        operatingSystem: 'Web ブラウザ（iOS・Android・PC）',
        inLanguage: 'ja',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
      });
    } else {
      ld.push({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [[SITE_NAME, ''] as [string, string], ...crumbsOf(p)].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: o.siteUrl + path })),
      });
    }
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: `${p.kind === 'top' ? 'Iro' : p.kind === 'wairo' ? p.name : p.name}の使い方`,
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
  const cr = crumbsOf(p);
  const crumb = cr.length
    ? `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${SITE_NAME}</a></li>${cr
        .map(([name, path], i) => (i === cr.length - 1 ? `<li aria-current="page">${esc(name)}</li>` : `<li><a href="${base}${path}">${esc(name)}</a></li>`))
        .join('')}</ol></nav>`
    : '';
  const chip = p.color ? `<span class="hero-chip" style="background:${p.color}" aria-hidden="true"></span>` : '';
  return `${crumb}<div class="hero-row">${chip}<div><h1 id="hero-h">${esc(p.h1)}</h1>
        <p class="lead">${esc(p.lead)}</p></div></div>`;
}

const swatchCell = (hex: string) => `<span class="tbl-sw" style="background:${hex}"></span>`;

/** ページごとの追加の静的 HTML（和色・色名の一覧表、和色の値の表など） */
function extraHtml(p: Page, base: string): string {
  if (p.id === 'wairo') {
    const rows = WAIRO.map(
      (w) =>
        `<tr><td>${swatchCell(w.hex)}</td><th scope="row">${FEATURED[w.slug] ? `<a href="${base}wairo/${w.slug}/">${esc(w.name)}</a>` : esc(w.name)}</th><td>${esc(w.kana)}</td><td><code>${w.hex}</code></td><td>${esc(formatColor(hexToRgb(w.hex)!, 'rgb').replace(/^rgb\(|\)$/g, ''))}</td></tr>`,
    ).join('');
    return `<section class="seo-block wide" aria-labelledby="list-h"><h2 id="list-h">和色の一覧（${WAIRO.length} 色）</h2><p>色名のリンクから、主な色の詳しい説明・配色・似た色を見られます。値は一般に流通している近似値です。</p><div class="tbl-wrap" tabindex="0" role="region" aria-label="色の一覧表"><table class="color-tbl"><thead><tr><th scope="col"><span class="sr-only">色見本</span></th><th scope="col">色名</th><th scope="col">読み</th><th scope="col">HEX</th><th scope="col">RGB</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }
  if (p.id === 'web-iro') {
    const rows = CSS_COLORS.map(([n, h]) => `<tr><td>${swatchCell(h)}</td><th scope="row">${n}</th><td><code>${h}</code></td><td>${formatColor(hexToRgb(h)!, 'rgb').replace(/^rgb\(|\)$/g, '')}</td></tr>`).join('');
    return `<section class="seo-block wide" aria-labelledby="list-h"><h2 id="list-h">CSS の色名の一覧（148 色）</h2><div class="tbl-wrap" tabindex="0" role="region" aria-label="色の一覧表"><table class="color-tbl"><thead><tr><th scope="col"><span class="sr-only">色見本</span></th><th scope="col">色名</th><th scope="col">HEX</th><th scope="col">RGB</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }
  if (p.id === 'shikimihon') {
    const rows = JIS_FOREIGN.map(([n, h]) => `<tr><td>${swatchCell(h)}</td><th scope="row">${esc(n)}</th><td><code>${h}</code></td></tr>`).join('');
    return `<section class="seo-block wide" aria-labelledby="list-h"><h2 id="list-h">JIS 慣用色名（外来語名）の例</h2><p>和名の慣用色名は<a href="${base}wairo/">和色一覧</a>にあります。HEX は一般に流通している近似値です。</p><div class="tbl-wrap" tabindex="0" role="region" aria-label="色の一覧表"><table class="color-tbl"><thead><tr><th scope="col"><span class="sr-only">色見本</span></th><th scope="col">色名</th><th scope="col">HEX</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
  }
  if (p.kind === 'wairo') {
    const rgb = hexToRgb(p.color!)!;
    const vals = (['hex', 'rgb', 'hsl', 'hsv', 'cmyk', 'oklch'] as const).map((f) => `<tr><th scope="row">${f.toUpperCase()}${f === 'cmyk' ? '（近似）' : ''}</th><td><code>${esc(formatColor(rgb, f))}</code></td></tr>`).join('');
    const near = nearestNames(rgb, 7, ['wairo'])
      .filter((n) => n.hex !== p.color)
      .slice(0, 6)
      .map((n) => `<li>${swatchCell(n.hex)}${n.slug && FEATURED[n.slug] ? `<a href="${base}wairo/${n.slug}/">${esc(n.name)}</a>` : esc(n.name)}（${esc(n.kana ?? '')}）<code>${n.hex}</code></li>`)
      .join('');
    const sch = (['complement', 'analogous', 'triad'] as const)
      .map((k) => `<li><span class="sch-name">${{ complement: '補色', analogous: '類似色', triad: 'トライアド' }[k]}</span>${scheme(rgb, k).map((h) => `${swatchCell(h)}<code>${h}</code>`).join(' ')}</li>`)
      .join('');
    const tints = [0.2, 0.4, 0.6, 0.8].map((t) => rgbToHex({ r: rgb.r + (255 - rgb.r) * t, g: rgb.g + (255 - rgb.g) * t, b: rgb.b + (255 - rgb.b) * t }));
    return `<section class="seo-block" aria-labelledby="vals-h"><h2 id="vals-h">${esc(p.name)}の値</h2><table class="val-tbl"><tbody>${vals}</tbody></table></section>
<section class="seo-block" aria-labelledby="sch-h"><h2 id="sch-h">${esc(p.name.replace(/（.*$/, ''))}に合う配色</h2><ul class="sch-list">${sch}</ul><p>明るくした色: ${tints.map((h) => `${swatchCell(h)}<code>${h}</code>`).join(' ')}</p></section>
<section class="seo-block" aria-labelledby="near-h"><h2 id="near-h">似た和色</h2><ul class="near-static">${near}</ul><p><a href="${base}wairo/">和色一覧（${WAIRO.length} 色）を見る</a></p></section>`;
  }
  return '';
}

/** 説明・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = [TOP, ...LANDINGS]
    .filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.kind === 'top' ? '色のツール（トップ）' : x.name)}</a></li>`)
    .join('');
  const wairoLinks = WAIRO_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${swatchCell(x.color!)}${esc(x.name.replace(/（.*$/, ''))}</a></li>`)
    .join('');
  return `${sections}
${extraHtml(p, base)}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">入力した色と画像の扱い</h2>
  <p>色の変換・配色・コントラストの計算や、画像からの色の抽出は、すべてお使いの端末のブラウザの中で行います。入力した色・パレット・画像は運営者を含む第三者に送信しません。お気に入りやパレットは端末のブラウザ（localStorage）にだけ保存します。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別の使い方</h2>
  <ul>${links}</ul>
</nav>
<nav class="seo-block related related-wairo" aria-labelledby="related-wairo-h">
  <h2 id="related-wairo-h">よく調べられる和色</h2>
  <ul>${wairoLinks}</ul>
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
      <li><a href="${base}wairo/">和色一覧</a></li>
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
  return template
    .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: p.path, title: p.title, description: p.description, noindex: o.noindex, page: p }))
    .replace('<!--HERO-->', heroHtml(p, o.base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(p, o.base, o.appsRoot))
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-tool="${p.tool}"${p.color ? ` data-color="${p.color}"` : ''}`);
}
