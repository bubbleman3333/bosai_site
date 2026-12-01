/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Atena';
export const APP_NAME_JA = 'あてな';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/atena/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Atena';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };

export type Page = {
  id: string;
  path: string;
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  /** 最初に開くタブと、その中の初期設定（例: label:12・envelope:naga3・card・list:import） */
  init: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

// ---- よく出る質問 ----

const FAQ_PRIVACY: Faq = {
  q: '入力した住所や名前はどこかに送信されますか？',
  a: '送信しません。住所録の入力・CSV の読み込み・印刷用の紙面づくり・PDF 保存は、すべてお使いの端末のブラウザの中で行います。郵便番号から住所を調べるような外部への問い合わせもしません。住所録はこの端末のブラウザの中（localStorage）にだけ保存され、「すべて消す」でいつでも消せます。',
};
const FAQ_FREE: Faq = { q: '無料ですか？ 登録やインストールは必要ですか？', a: '無料で、登録もインストールもいりません。パソコンのブラウザで開いて、そのまま印刷できます。スマホでも住所録の入力・編集ができ、続きはパソコンで印刷する、という使い方もできます（JSON で書き出して読み込みます）。' };
const FAQ_PDF: Faq = {
  q: 'PDF で保存できますか？',
  a: 'できます。「印刷・PDF 保存」を押し、印刷の画面で送信先（プリンタ）を「PDF に保存」にしてください。用紙の大きさは自動で A4（封筒・はがきはその大きさ）になります。倍率は 100%（「実際のサイズ」）、余白は「なし」を選ぶと位置がずれません。',
};
const FAQ_ZURE: Faq = {
  q: '印刷すると少しずれます。直せますか？',
  a: 'プリンタごとのずれは「位置の補正」で 0.5mm 単位で直せます。まず普通紙に印刷してラベル用紙や封筒と重ね、ずれた方向と大きさを測って入れてください。右・下にずらすときはプラス、左・上はマイナスです。印刷の画面で倍率が 100% になっていないと全体が縮むので、「実際のサイズ」「拡大縮小なし」を選んでください。',
};
const FAQ_CSV: Faq = {
  q: 'Excel の住所録を使えますか？',
  a: 'Excel で「名前を付けて保存」から CSV（「CSV UTF-8」でも「CSV（コンマ区切り）」でも可）にして読み込んでください。文字コード（UTF-8・Shift_JIS）は自動で見分けます。列の並びは見出しから推定し、違っていれば画面で選び直せます。Excel の表をコピーして「貼り付け」欄に貼るだけでも読み込めます。',
};
const FAQ_SAVE: Faq = { q: '住所録は次に開いたときも残っていますか？', a: '同じ端末・同じブラウザで開けば残っています（自動で保存します）。ただしブラウザの履歴やサイトデータを消すと消えるので、「書き出し」から JSON か CSV で控えを保存しておくと安心です。JSON は「取り込み」でそのまま戻せます。' };
const FAQ_UNDO: Faq = { q: '間違えて消してしまいました。元に戻せますか？', a: '「元に戻す」（Ctrl + Z）で 1 つずつ戻せます（100 回まで）。「やり直す」（Ctrl + Y）で進められます。' };

const COMMON = [FAQ_PRIVACY, FAQ_PDF, FAQ_FREE];

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: '宛名ラベル・封筒・はがき・名刺の印刷',
  title: '宛名ラベル印刷・封筒・はがき・名刺を無料で作成｜Atena（あてな）',
  description:
    '住所録から宛名ラベル（A4 の 10・12・18・21・24・44 面）、長形3号・角形2号の封筒、はがきの縦書き宛名、名刺 10 面を印刷・PDF 保存。Excel の CSV 取り込み、連名・敬称、使いかけシートの開始位置にも対応。入力は外部に送信しない無料ツール。',
  h1: '宛名ラベル・封筒・はがき・名刺の印刷',
  lead: '住所録を入れるか CSV を読み込んで、ラベル・封筒・はがき・名刺を選んで印刷するだけ。縦書きの漢数字、連名、郵便番号枠の位置まで整えて、ブラウザから印刷・PDF 保存できます。',
  init: '',
  sections: [
    {
      h: 'できること',
      body: [
        '住所録: 手入力、CSV（Excel から書き出したもの・Shift_JIS も自動判定）や Excel からの貼り付けの取り込み、列の対応づけ、郵便番号の書式チェック、敬称（様・御中・殿・先生）、連名、会社名・部署・役職、グループ分け、印刷する人の選択。JSON・CSV への書き出し。',
        '宛名ラベル: A4 の 8・10・12・18・21・24・44 面など（余白と間隔は mm で編集可）、使いかけシートの開始位置、縦書き・横書き、長い住所の自動縮小、差出人ラベル。',
        '封筒・はがき: 長形3号・長形4号・角形2号・洋形2号・洋形4号・はがきの宛名面。縦書きでは番地を漢数字または縦中横に。郵便番号枠に合わせた配置、差出人面、プリンタのずれの補正とテスト印刷。',
        '名刺: 91×55mm を A4 10 面に。5 つのテンプレート、ロゴ画像（端末の中で縮小）、QR コード（連絡先・URL）、両面（裏面は英語表記・QR・メッセージ）。',
      ],
    },
    {
      h: '使いやすさのくふう',
      body: [
        'プレビューは実際の寸法どおり。拡大・縮小して細かいところまで確かめられます。ラベルの面をクリックすると、そこを開始位置にできます。',
        '元に戻す・やり直す、キーボード操作、ダークモード（画面だけ。印刷は常に白い紙）に対応。スマホでも住所録の入力・編集ができます。',
      ],
    },
  ],
  steps: ['「住所録」に宛先を入れる（CSV の取り込み・Excel からの貼り付けも可）', '「宛名ラベル」「封筒・はがき」「名刺」のどれかを選び、用紙と書き方を選ぶ', '「印刷・PDF 保存」を押し、倍率 100%・余白なしで印刷する'],
  faq: [FAQ_PRIVACY, FAQ_CSV, FAQ_ZURE, FAQ_PDF, FAQ_SAVE, FAQ_UNDO, FAQ_FREE],
  priority: '1.0',
};

type L = Omit<Page, 'path' | 'priority'> & { priority?: string };
const landing = (l: L): Page => ({ ...l, path: `${l.id}/`, priority: l.priority ?? '0.8' });

export const LANDINGS: Page[] = [
  landing({
    id: 'label',
    name: '宛名ラベルの印刷',
    init: 'label:12',
    title: '宛名ラベル印刷（A4 の 10・12・24 面ほか）を無料で｜Atena',
    description: '住所録から A4 の宛名ラベルを無料で印刷。8・10・12・18・21・24・44 面のプリセット、余白と間隔の mm 調整、使いかけシートの開始位置、縦書き・横書き、長い住所の自動縮小。登録不要で、入力は外部に送信しません。',
    h1: '宛名ラベルの印刷（A4 汎用ラベル）',
    lead: '市販の A4 ラベル用紙に、住所録の宛名をまとめて印刷します。面の数を選び、使いかけなら開始位置を選んで「印刷・PDF 保存」を押すだけです。',
    sections: [
      {
        h: '対応するラベル用紙',
        body: [
          'A4 の 8 面・10 面・12 面（余白あり・余白なし）・18 面・21 面・24 面（余白あり・余白なし）・44 面のプリセットがあります。お手元の用紙と寸法が違うときは、列・段・1 面の幅と高さ・上と左の余白・面の間隔を mm で直せます。',
          'ラベル用紙の袋や台紙に書いてある寸法（例: 86.4×42.3mm）と同じものを選んでください。メーカーの型番ではなく、面の数と寸法で選ぶ方式です。',
        ],
      },
      {
        h: '宛名をきれいに収めるくふう',
        body: [
          '住所が長いときは、面からはみ出さないように文字の大きさを自動で小さくします。最大の大きさは自分で決められます。',
          '会社宛ては「会社名＋部署＋御中」、担当者がいれば「会社名＋部署＋役職 氏名 様」の形にそろえます。連名は名の頭をそろえて並べます。',
        ],
      },
    ],
    steps: ['住所録に宛先を入れ、印刷する人にチェックを入れる', '「宛名ラベル」でラベル用紙（面の数）と縦書き・横書きを選ぶ', '使いかけの用紙なら開始位置を選び、「印刷・PDF 保存」で印刷する'],
    faq: [
      { q: '何面のラベルを選べばいいですか？', a: '年賀状や案内状の宛名なら 12 面（86.4×42.3mm）や 10 面が文字が大きく読みやすいです。24 面・21 面は小さめの封筒、44 面は返信用や差出人のラベルに向いています。' },
      { q: '使いかけのラベル用紙に印刷できますか？', a: 'できます。「開始位置」で何面目から印刷するかを選ぶか、プレビューのラベルの面をクリックしてください。それより前の面は空けて印刷します。2 枚目からは 1 面目から印刷します。' },
      FAQ_ZURE,
      ...COMMON,
    ],
    priority: '0.9',
  }),
  landing({
    id: 'label-12men',
    name: 'ラベル 12 面の印刷',
    init: 'label:12',
    title: 'ラベル 12面の宛名印刷（A4・86.4×42.3mm）無料｜Atena',
    description: 'A4 12 面（2 列×6 段・86.4×42.3mm）のラベル用紙に宛名を印刷。余白なしの 12 面（105×49.5mm）も選べます。開始位置の指定、連名・敬称、長い住所の自動縮小、プリンタのずれ補正。入力は外部に送信しない無料ツールです。',
    h1: 'ラベル 12 面の宛名印刷',
    lead: 'いちばんよく使われる A4 12 面のラベル用紙に、宛名をそのまま印刷します。寸法はプリセットで合わせてあり、違うときは mm で直せます。',
    sections: [
      {
        h: '12 面ラベルの寸法',
        body: [
          '余白ありの 12 面: 2 列×6 段、1 面 86.4×42.3mm、左右の間隔 2.5mm、上下の余白 約 21.6mm、左右の余白 約 17.4mm。余白なしの 12 面: 1 面 105×49.5mm で用紙いっぱいに並びます。',
          'お手元の用紙と違うときは「用紙の寸法を編集」で 1 面の大きさ・余白・間隔を入れてください。はみ出すときは警告が出ます。',
        ],
      },
      { h: '1 面に入る文字の量', body: ['86.4×42.3mm には、郵便番号・住所 2 行・会社名・氏名の 5〜6 行がゆったり入ります。住所が長いときは自動で文字を小さくします。'] },
    ],
    steps: ['住所録に宛先を入れる（CSV の取り込みも可）', '「宛名ラベル」で「12面（2列×6段・86.4×42.3mm）」を選ぶ', 'プレビューで確かめて「印刷・PDF 保存」を押す'],
    faq: [
      { q: '12 面のラベルに縦書きで印刷できますか？', a: 'できます。「縦書き」を選ぶと、番地を漢数字にして縦に並べます。1 面の幅が小さいので、住所が長いときは文字が小さくなります。読みやすさを優先するなら横書きがおすすめです。' },
      { q: '同じ宛名を何枚も印刷したい', a: '「1 人あたりの枚数」を増やすと、同じ宛名を続けて印刷します。返信用や差出人のラベルは「差出人ラベル」を使ってください。' },
      FAQ_ZURE,
      ...COMMON,
    ],
  }),
  landing({
    id: 'label-24men',
    name: 'ラベル 24 面の印刷',
    init: 'label:24',
    title: 'ラベル 24面の宛名印刷（A4・3列×8段）無料｜Atena',
    description: 'A4 24 面（3 列×8 段）のラベル用紙に宛名や差出人を印刷。余白あり（66×33.9mm）と余白なし（70×37.125mm）のプリセット、開始位置、自動縮小、ずれの補正。DM・会報の発送に。入力は外部に送信しません。',
    h1: 'ラベル 24 面の宛名印刷',
    lead: '1 枚で 24 件印刷できる A4 24 面のラベル用紙に。会報や DM の発送、町内会の回覧などの大量の宛名づくりに向いています。',
    sections: [
      {
        h: '24 面ラベルの寸法',
        body: ['余白ありの 24 面: 3 列×8 段、1 面 66×33.9mm、列の間隔 2mm。余白なしの 24 面: 1 面 70×37.125mm。1 面が小さいので、住所が長いと自動で文字を小さくします（最小 5pt）。'],
      },
      { h: '大量の宛名をまとめて', body: ['CSV で読み込んだ住所録から、グループで絞り込んで「表示中を全部選ぶ」を押せば、必要な宛先だけを 24 件ずつ印刷できます。100 件なら 5 枚です。'] },
    ],
    steps: ['住所録の CSV を読み込む', '「宛名ラベル」で「24面」を選ぶ', '印刷する枚数をプレビューで確かめて印刷する'],
    faq: [
      { q: '24 面だと文字が小さくなりませんか？', a: '郵便番号・住所 2 行・氏名なら 9pt 前後で入ります。会社名・部署まで入れると小さくなるので、読みやすさが気になるときは 12 面や 21 面にしてください。' },
      FAQ_CSV,
      ...COMMON,
    ],
  }),
  landing({
    id: 'label-44men',
    name: 'ラベル 44 面（小さなラベル）',
    init: 'label:44',
    title: 'ラベル 44面の印刷（A4・48.3×25.4mm）無料｜Atena',
    description: 'A4 44 面（4 列×11 段・48.3×25.4mm）の小さなラベルに差出人・宛名を印刷。差出人ラベルを 44 枚まとめて作ったり、使いかけシートの途中から印刷したり。文字の大きさは自動で調整。入力は外部に送信しない無料ツール。',
    h1: 'ラベル 44 面の印刷（差出人ラベルにも）',
    lead: '小さな 44 面ラベルは、返信用封筒や差出人のラベルにぴったり。自分の住所を 44 枚まとめて印刷できます。',
    sections: [
      { h: '44 面ラベルの使いどころ', body: ['4 列×11 段・1 面 48.3×25.4mm。返信用封筒の宛名（自分の住所）、差出人のシール、名前シールに向いています。「差出人ラベル」にすると、差出人の住所を指定した枚数だけ並べます。'] },
      { h: '小さな面に収めるくふう', body: ['面の内側の余白を小さくし、文字の大きさを自動で合わせます。郵便番号の「〒」をつけるかどうかも選べます。'] },
    ],
    steps: ['「差出人」タブに自分の住所を入れる', '「宛名ラベル」で 44 面を選び、内容を「差出人」にする', '枚数を選んで印刷する'],
    faq: [{ q: '宛名を 44 面に印刷できますか？', a: 'できますが、1 面が小さいので会社名や連名まで入れると文字がかなり小さくなります。個人宛ての短い住所に向いています。' }, ...COMMON],
  }),
  landing({
    id: 'fuutou',
    name: '封筒の宛名印刷',
    init: 'envelope:naga3',
    title: '封筒の宛名印刷を無料で｜長形3号・角形2号・洋形｜Atena',
    description: '封筒に宛名を直接印刷。長形3号・長形4号・角形2号・洋形2号・洋形4号に対応し、縦書き（漢数字・縦中横）と横書き、郵便番号枠の位置合わせ、差出人（裏面）の印刷、プリンタのずれ補正とテスト印刷も。入力は外部に送信しません。',
    h1: '封筒の宛名印刷',
    lead: '封筒の大きさを選んで、住所録の宛名を 1 通ずつ印刷します。郵便番号は封筒の枠に合わせて入り、裏面の差出人も印刷できます。',
    sections: [
      {
        h: '対応する封筒',
        body: ['長形3号（120×235mm・A4 三つ折り）、長形4号（90×205mm）、角形2号（240×332mm・A4 そのまま）、洋形2号（114×162mm）、洋形4号（105×235mm）、はがき（100×148mm）。用紙の大きさは自動で封筒のサイズになります。'],
      },
      {
        h: '封筒にきれいに印刷するには',
        body: [
          'プリンタの手差しトレイ（または封筒用のトレイ）に、印刷する面と向きを合わせて入れます。向きはプリンタの説明書のとおりに。印刷の画面で用紙のサイズが封筒の大きさになっているか確かめてください。',
          'はじめに「テスト印刷」で普通紙に印刷して封筒と重ね、郵便番号枠や中心からずれていれば「位置の補正」で mm 単位に直します。一度合わせれば保存されます。',
        ],
      },
    ],
    steps: ['住所録で印刷する宛先を選ぶ', '「封筒・はがき」で封筒の種類と縦書き・横書きを選ぶ', 'テスト印刷で位置を確かめてから「印刷・PDF 保存」を押す'],
    faq: [
      { q: '郵便番号が封筒の枠からずれます', a: '「郵便番号枠の補正」で枠だけを動かせます。全体がずれるときは「位置の補正」を使ってください。郵便番号枠の無い封筒には「郵便番号枠も印刷する」で枠ごと印刷できます。' },
      { q: '裏面に差出人を印刷できますか？', a: '「差出人」タブに住所を入れ、「封筒の裏（差出人）も印刷」をオンにすると、宛名のページの次に裏面のページが入ります。両面印刷ではなく、封筒を裏返して入れ直して印刷してください。' },
      FAQ_ZURE,
      ...COMMON,
    ],
    priority: '0.9',
  }),
  landing({
    id: 'nagagata3',
    name: '長形3号封筒の宛名印刷',
    init: 'envelope:naga3',
    title: '長形3号の封筒に宛名印刷（縦書き・無料）｜Atena',
    description: '長形3号（120×235mm）の封筒に縦書きの宛名を印刷。番地は漢数字か縦中横に、郵便番号は封筒の枠の位置に合わせて入ります。会社宛ての御中・役職、差出人の裏面、テスト印刷でのずれ補正も。入力は外部に送信しない無料ツールです。',
    h1: '長形3号の封筒に宛名を印刷',
    lead: 'A4 の書類を三つ折りで送る長形3号（長3）の封筒に、縦書きの宛名を印刷します。郵便番号枠・住所・会社名・氏名の位置を整えてあります。',
    sections: [
      {
        h: '長形3号の宛名の配置',
        body: [
          '郵便番号は右上の 7 つの枠に 1 桁ずつ。住所は右側に縦書きで、建物名は 1 行目より下げて 2 行目に。会社名・部署は住所と氏名のあいだに、氏名は封筒の中央に大きく書きます。',
          '番地の数字は漢数字（一二三）にするか、2 桁を横に並べる縦中横を選べます。「1-2-3」を「1丁目2番3号」に直す設定もあります。',
        ],
      },
      { h: '請求書・書類の送付に', body: ['会社宛てで担当者がいないときは「会社名＋部署＋御中」、担当者がいるときは「会社名＋部署＋役職 氏名 様」になります。左下に「請求書在中」などを手書きする余白も残ります。'] },
    ],
    steps: ['宛先を住所録に入れる（会社宛てなら会社名・部署も）', '「封筒・はがき」で「長形3号」と「縦書き」を選ぶ', 'テスト印刷で位置を確かめ、封筒を入れて印刷する'],
    faq: [
      { q: '長形3号の封筒はどの向きでプリンタに入れますか？', a: 'プリンタによって違います。多くのインクジェットプリンタは、封筒の宛名面を上（または下）にして、ふたの側を奥か右にして入れます。まず普通紙をテスト印刷して、紙の上下を確かめると失敗しません。' },
      { q: '横書きで印刷できますか？', a: 'できます。「横書き」を選ぶと、郵便番号を右上の枠に、住所と氏名を横書きで中央に並べます。' },
      ...COMMON,
    ],
  }),
  landing({
    id: 'nagagata4',
    name: '長形4号封筒の宛名印刷',
    init: 'envelope:naga4',
    title: '長形4号の封筒に宛名印刷（縦書き・無料）｜Atena',
    description: '長形4号（90×205mm）の封筒に縦書き・横書きの宛名を印刷。幅の細い封筒でも住所が長いと文字を自動で小さくして収めます。郵便番号枠の位置補正、差出人の裏面、テスト印刷にも対応。入力は外部に送信しません。',
    h1: '長形4号の封筒に宛名を印刷',
    lead: '月謝袋や B5 四つ折りに使う長形4号（長4）の封筒に、宛名を印刷します。幅が細いぶん、住所と氏名の大きさを自動で調整します。',
    sections: [
      { h: '長形4号の宛名の配置', body: ['郵便番号は右上の枠に。住所は右側、氏名は中央に縦書きで入れます。幅 90mm に収まるように、住所が長いときは文字を小さくします。'] },
      { h: '小さな封筒をきれいに', body: ['プリンタによっては長形4号を「ユーザー定義の用紙」として登録する必要があります。印刷の画面で用紙サイズ 90×205mm を選んでください。'] },
    ],
    steps: ['宛先を住所録に入れる', '「封筒・はがき」で「長形4号」を選ぶ', 'テスト印刷で位置を確かめてから印刷する'],
    faq: [FAQ_ZURE, ...COMMON],
  }),
  landing({
    id: 'kakugata2',
    name: '角形2号封筒の宛名印刷',
    init: 'envelope:kaku2',
    title: '角形2号の封筒に宛名印刷（A4 が入る封筒・無料）｜Atena',
    description: '角形2号（240×332mm）の封筒に宛名を大きく印刷。A4 の書類を折らずに送るときに。縦書き・横書き、郵便番号枠、会社宛ての御中・役職、差出人の裏面、プリンタのずれ補正。入力は外部に送信しない無料ツールです。',
    h1: '角形2号の封筒に宛名を印刷',
    lead: 'A4 の書類やパンフレットを折らずに送る角形2号（角2）の封筒に、大きな宛名を印刷します。',
    sections: [
      { h: '角形2号の宛名の配置', body: ['角形2号は大きいので、住所と氏名も大きく印刷します。郵便番号は右上の枠に合わせます。角形2号は定形外郵便です。'] },
      { h: 'プリンタに入らないとき', body: ['角形2号は A3 対応のプリンタでないと入らないことが多いです。入らないときは、宛名を「宛名ラベル」の 10 面や 12 面に印刷して貼るのが手軽です。'] },
    ],
    steps: ['宛先を住所録に入れる', '「封筒・はがき」で「角形2号」を選ぶ', 'プリンタの手差しトレイに封筒を入れて印刷する'],
    faq: [{ q: '角形2号の封筒にラベルを貼るなら何面がいいですか？', a: '10 面（86.4×50.8mm）や 8 面（99.1×67.7mm）だと文字が大きく読みやすくなります。' }, ...COMMON],
  }),
  landing({
    id: 'yougata',
    name: '洋形封筒の宛名印刷',
    init: 'envelope:you2',
    title: '洋形封筒（洋形2号・4号）の宛名印刷を無料で｜Atena',
    description: '洋形2号（114×162mm）・洋形4号（105×235mm）の封筒に宛名を印刷。招待状・案内状・カードの送付に。縦長に置いて縦書きか横書きで、郵便番号枠の位置合わせ、ずれ補正とテスト印刷にも対応。入力は外部に送信しません。',
    h1: '洋形封筒の宛名印刷（洋形2号・洋形4号）',
    lead: '結婚式の招待状や案内状のカードを入れる洋形封筒に、宛名を印刷します。縦長に置いて印刷します。',
    sections: [
      { h: '洋形封筒の向き', body: ['洋形封筒はふたが長い辺にあります。Atena では縦長に置いて、和封筒と同じく右上の郵便番号枠に合わせて印刷します。招待状は縦書き・毛筆風の明朝体が好まれます。'] },
      { h: '招待状の宛名のマナー', body: ['招待状の宛名は連名にすることも多く、夫婦なら「山田 太郎 様／花子 様」のように名の頭をそろえます。Atena の連名機能でそのまま印刷できます。'] },
    ],
    steps: ['宛先を住所録に入れる（夫婦などは連名に）', '「封筒・はがき」で洋形2号か洋形4号を選ぶ', 'テスト印刷で位置を確かめて印刷する'],
    faq: [{ q: '招待状の宛名に「御中」は使いますか？', a: '個人宛ては「様」です。会社や団体の部署宛ての案内状なら「御中」を使います。' }, ...COMMON],
  }),
  landing({
    id: 'hagaki-atena',
    name: 'はがきの宛名印刷',
    init: 'envelope:hagaki',
    title: 'はがきの宛名印刷（縦書き・年賀状にも）無料｜Atena',
    description: 'はがきの宛名面を縦書きで印刷。郵便番号枠に合わせた数字、番地の漢数字、連名の名前の頭そろえ、差出人と差出人の郵便番号枠まで。年賀状・喪中はがき・案内状に。入力は外部に送信しない無料ツールです。',
    h1: 'はがきの宛名印刷（縦書き）',
    lead: '年賀状や案内状のはがきの宛名面を、住所録からまとめて印刷します。郵便番号は枠に合わせ、差出人も左下に入ります。',
    sections: [
      {
        h: 'はがきの宛名の配置',
        body: [
          '郵便番号は右上の 7 つの枠に、住所は右側に縦書きで、氏名は中央に大きく。連名は名の頭をそろえ、敬称（様）の位置もそろえます。',
          '差出人は左下に小さめの縦書きで入り、差出人の郵便番号は左下の小さな枠に合わせます。差出人を入れないこともできます。',
        ],
      },
      { h: '年賀状の宛名づくり', body: ['住所録のグループ（親戚・友人・会社など）で絞り込めば、年賀状を出す相手だけを選んで印刷できます。喪中の方は印刷のチェックを外すだけです。'] },
    ],
    steps: ['住所録に宛先を入れ、「差出人」に自分の住所を入れる', '「封筒・はがき」で「はがき」を選ぶ', 'テスト印刷で枠の位置を確かめてから、はがきを入れて印刷する'],
    faq: [
      { q: '年賀状の文面も作れますか？', a: 'Atena は宛名面の印刷のツールです。文面の文例は姉妹ツールの「年賀状の文例と年末年始の便利帳（Nenga）」をお使いください。' },
      { q: 'はがきの郵便番号が枠に入りません', a: '「郵便番号枠の補正」で、枠の位置を上下左右に 0.5mm 単位で動かせます。プリンタのはがきのトレイによっては全体が 1〜2mm ずれるので、全体のずれは「位置の補正」で直してください。' },
      ...COMMON,
    ],
    priority: '0.9',
  }),
  landing({
    id: 'tategaki',
    name: '縦書きの宛名（漢数字・縦中横）',
    init: 'envelope:tate',
    title: '縦書きの宛名印刷｜番地の漢数字・縦中横に自動変換｜Atena',
    description: '宛名を縦書きで印刷。住所の番地「1-2-3」を漢数字（一ー二ー三）や縦中横に自動で変え、英字は全角にして立てます。「丁目・番・号」への書きかえも。はがき・封筒・ラベルで使えます。入力は外部に送信しない無料ツール。',
    h1: '縦書きの宛名（漢数字・縦中横）',
    lead: '縦書きの宛名で困るのが番地の数字です。漢数字にするか、2 桁を横に並べる縦中横にするかを選ぶだけで、住所録はそのままきれいな縦書きになります。',
    sections: [
      {
        h: '数字の書き方を選ぶ',
        body: [
          '漢数字（1 文字ずつ）: 12-3 → 一二ー三。いちばん一般的な書き方です。漢数字（位取り）: 12-3 → 十二ー三。縦中横: 12 を横に並べて 1 文字分に収めます（3 桁以上は 1 文字ずつ縦に）。',
          'ハイフンは縦書きで縦になる「ー」に、英字（A 棟・B-201 など）は全角にして立てます。「1-2-3」を「1丁目2番3号」にする設定もあります。',
        ],
      },
      { h: 'マンション名・部屋番号', body: ['住所 2（建物名・部屋番号）は 1 行目より下げて書き始めます。部屋番号も同じ規則で漢数字か縦中横になります。'] },
    ],
    steps: ['住所録に宛先を入れる（数字は半角でも全角でも OK）', '「封筒・はがき」で縦書きを選び、数字の書き方を選ぶ', 'プレビューで確かめて印刷する'],
    faq: [
      { q: '郵便番号も漢数字になりますか？', a: 'なりません。郵便番号は機械で読み取るので、枠の中に算用数字で入れます。' },
      { q: '住所録の数字を書きかえる必要はありますか？', a: 'ありません。住所録は「1-2-3」のままで、印刷するときだけ縦書き用に変えます。横書きのラベルではそのまま算用数字で印刷します。' },
      ...COMMON,
    ],
  }),
  landing({
    id: 'meishi',
    name: '名刺の作成と印刷',
    init: 'card',
    title: '名刺作成を無料で｜A4 10面に印刷・QR・ロゴ・両面｜Atena',
    description: '名刺（91×55mm）を無料で作成して A4 10 面の名刺用紙に印刷。5 つのテンプレート、ロゴ画像、QR コード（連絡先・URL）、裏面の英語表記、両面印刷の位置合わせ。画像も QR も端末の中で処理し、外部に送信しません。',
    h1: '名刺の作成と印刷（A4 10 面）',
    lead: '名前と連絡先を入れてテンプレートを選ぶだけ。市販の A4 10 面の名刺用紙に、そのまま印刷できる名刺を作ります。',
    sections: [
      {
        h: '名刺でできること',
        body: [
          'テンプレート: スタンダード・帯・ライン・センター・縦書きの 5 種類。色（アクセントカラー）と書体（ゴシック・明朝）を選べます。',
          'ロゴ画像（PNG・JPEG・SVG）は端末の中で縮小して保存し、外部には送りません。QR コードは連絡先（vCard）か URL を入れられ、読み取ったスマホに連絡先を登録できます。',
          '裏面: 英語表記（名前・肩書き・会社・住所）、大きな QR とひとこと、自由なメッセージ。両面印刷のときは、紙を裏返したときに位置が合うように左右を入れかえて並べます。',
        ],
      },
      { h: '名刺用紙について', body: ['A4 10 面（2 列×5 段・91×55mm・上の余白 11mm・左の余白 14mm）のミシン目入り名刺用紙に合わせています。使いかけの用紙は開始位置で途中から印刷できます。'] },
    ],
    steps: ['「名刺」で名前・会社・連絡先を入れ、テンプレートを選ぶ', 'ロゴや QR コード、裏面を必要なら設定する', '「印刷・PDF 保存」で名刺用紙に印刷する（両面は表→裏の順）'],
    faq: [
      { q: '両面印刷がずれます', a: '裏面は「裏面の位置の補正」で表面とは別に補正できます。両面印刷では、プリンタの設定の「長辺とじ」「短辺とじ」を Atena の設定と同じにしてください。手で裏返すときは、表を印刷した紙を裏返して入れ直します。' },
      { q: 'QR コードを読むと何が出ますか？', a: '「連絡先（vCard）」にすると、名前・会社・電話・メール・URL がスマホの連絡先に登録できる形で入ります。「URL」にすると、入れた URL（会社のサイトや SNS）が開きます。' },
      ...COMMON,
    ],
    priority: '0.9',
  }),
  landing({
    id: 'sashidashi',
    name: '差出人ラベル・差出人の印刷',
    init: 'label:sender',
    title: '差出人ラベル・返信用ラベルの印刷（無料）｜Atena',
    description: '自分の住所・名前を差出人ラベルとして A4 の 12・24・44 面などにまとめて印刷。封筒の裏面やはがきの差出人も同じ情報から印刷できます。返信用封筒の宛名にも。入力は外部に送信しない無料ツールです。',
    h1: '差出人ラベル・差出人の印刷',
    lead: '差出人（自分の住所・名前）を一度入れておけば、差出人ラベル、封筒の裏、はがきの左下にいつでも印刷できます。',
    sections: [
      { h: '差出人ラベル', body: ['「差出人」タブに住所・氏名（連名も）・電話番号を入れ、「宛名ラベル」で内容を「差出人」にすると、指定した枚数だけ同じラベルを並べます。44 面や 24 面の小さなラベルが向いています。'] },
      { h: '返信用封筒の宛名に', body: ['返信用封筒には、自分の住所を宛名として印刷します。敬称は「行」にして、受け取った人が「様」に直す習わしがあります。差出人ラベルは敬称なしで印刷します。'] },
    ],
    steps: ['「差出人」タブに自分の住所と名前を入れる', '「宛名ラベル」で内容を「差出人」にし、面の数と枚数を選ぶ', '印刷する'],
    faq: [{ q: '差出人を会社名で入れられますか？', a: '入れられます。会社名を入れると氏名の上に会社名を並べます。電話番号は差出人のときだけ印刷します。' }, ...COMMON],
  }),
  landing({
    id: 'csv',
    name: 'CSV から宛名印刷',
    init: 'list:import',
    title: 'CSV から宛名ラベル・封筒を印刷（差し込み印刷）｜Atena',
    description: 'CSV の住所録をブラウザで読み込んで、宛名ラベル・封筒・はがきに差し込み印刷。文字コード（UTF-8・Shift_JIS）の自動判定、列の対応づけ、郵便番号の書式チェック。Word の差し込み印刷なしで使えます。入力は外部に送信しません。',
    h1: 'CSV から宛名印刷（ブラウザで差し込み印刷）',
    lead: 'Word の差し込み印刷の設定に悩まなくても大丈夫。CSV をドロップして列を確かめるだけで、ラベルや封筒に宛名を流し込めます。',
    sections: [
      {
        h: 'CSV の読み込み',
        body: [
          '文字コードは UTF-8・BOM 付き UTF-8・Shift_JIS・EUC-JP・UTF-16 を自動で見分けます。区切り（カンマ・タブ）も自動です。',
          '列の対応づけ: 見出し（氏名・姓・名・郵便番号・住所・都道府県・市区町村・番地・建物名・会社名・部署・役職・敬称・連名など）から推定します。違うときは項目ごとに列を選び直せます。姓と名、都道府県・市区町村・番地のように分かれた列は自動でつなげます。',
        ],
      },
      { h: '取り込んだあと', body: ['郵便番号は 123-4567 の形にそろえ、桁数が違うものは一覧で知らせます。「追加」か「置き換え」を選べるので、何回かに分けて読み込むこともできます。'] },
    ],
    steps: ['「住所録」の「取り込み」で CSV を選ぶ（ドロップでも可）', '列の対応を確かめて「取り込む」を押す', 'ラベル・封筒・はがきを選んで印刷する'],
    faq: [
      FAQ_CSV,
      { q: 'はがき作成ソフトの住所録を使えますか？', a: '多くのソフトは住所録を CSV で書き出せます。書き出した CSV をそのまま読み込み、列の対応を確かめてください。' },
      { q: '文字化けした CSV は？', a: '自動判定で読めないときは、取り込みの画面で文字コードを選び直せます。CSV そのものの文字化けを直すなら、姉妹ツールの「CSV・表データの変換と整形（Hyou）」も便利です。' },
      ...COMMON,
    ],
    priority: '0.9',
  }),
  landing({
    id: 'excel',
    name: 'Excel の住所録からラベル印刷',
    init: 'list:import',
    title: 'エクセルの住所録からラベル・封筒を印刷（無料）｜Atena',
    description: 'Excel（エクセル）の住所録から宛名ラベル・封筒・はがきを印刷。CSV で保存して読み込むか、セルをコピーして貼り付けるだけ。Shift_JIS の CSV も文字化けせず、列の対応も自動。入力は外部に送信しない無料ツールです。',
    h1: 'Excel の住所録からラベル印刷',
    lead: 'エクセルで管理している住所録を、そのまま宛名ラベルや封筒に。差し込み印刷の設定はいりません。',
    sections: [
      {
        h: 'Excel から読み込む 2 つの方法',
        body: [
          'CSV で保存: Excel の「ファイル」→「名前を付けて保存」→ 種類を「CSV UTF-8（コンマ区切り）」か「CSV（コンマ区切り）」にして保存し、Atena で読み込みます。',
          'コピーして貼り付け: Excel で見出しを含めて範囲を選んでコピーし、Atena の「取り込み」の貼り付け欄に貼ります（タブ区切りとして読みます）。',
        ],
      },
      { h: 'うまく読めないとき', body: ['郵便番号の先頭の 0 が消えている（例: 0600042 → 600042）ときは、Excel でセルの書式を「文字列」にしてから保存し直してください。6 桁の郵便番号は一覧でお知らせします。'] },
    ],
    steps: ['Excel の住所録を CSV で保存する（またはセルをコピー）', '「住所録」の「取り込み」で読み込み、列の対応を確かめる', 'ラベルや封筒を選んで印刷する'],
    faq: [
      { q: '.xlsx のまま読み込めますか？', a: 'xlsx は読み込めません。CSV で保存するか、セルをコピーして貼り付けてください。' },
      { q: '取り込んだ住所録を Excel に戻せますか？', a: '「書き出し」の「CSV（Excel 用）」で、Excel でそのまま開ける CSV（BOM 付き UTF-8）を保存できます。' },
      ...COMMON,
    ],
  }),
  landing({
    id: 'jushoroku',
    name: '住所録の作成と管理',
    init: 'list',
    title: '住所録の作成と管理を無料で（ブラウザに保存・CSV 書き出し）｜Atena',
    description: 'ブラウザで使える無料の住所録。氏名・ふりがな・郵便番号・住所・会社名・部署・役職・敬称・連名・グループを登録し、検索・並べ替え・グループで絞り込み。CSV・JSON で書き出し。スマホでも編集でき、外部に送信しません。',
    h1: '住所録の作成と管理',
    lead: '年賀状・お中元・会報の発送先をまとめる住所録を、登録なしで。入れた住所録は端末のブラウザに保存され、宛名ラベルや封筒にすぐ使えます。',
    sections: [
      {
        h: '登録できる項目',
        body: ['氏名・ふりがな・敬称・連名（家族の名前）・会社名・部署・役職・郵便番号・住所 1（番地まで）・住所 2（建物名）・グループ・メモ。印刷するかどうかのチェックもあります。'],
      },
      {
        h: '探す・選ぶ・控えをとる',
        body: [
          'ふりがなで並べ替え、言葉で検索、グループで絞り込み。「表示中を全部選ぶ」で印刷する宛先をまとめて選べます。',
          '「書き出し」で JSON（Atena にそのまま戻せる控え）と CSV（Excel 用）を保存できます。スマホで入力して JSON を書き出し、パソコンで読み込んで印刷する使い方もできます。',
        ],
      },
    ],
    steps: ['「住所録」の「追加」で宛先を入れる（CSV の取り込みも可）', 'グループやチェックで印刷する宛先を選ぶ', '「書き出し」で控えを保存しておく'],
    faq: [FAQ_SAVE, FAQ_UNDO, { q: '郵便番号から住所を自動で入れられますか？', a: '入力した内容を外部に送らない方針のため、郵便番号から住所を調べる機能はありません。郵便番号の桁数などの書式はチェックします。' }, ...COMMON],
  }),
  landing({
    id: 'keishou',
    name: '宛名の敬称の使い分け',
    init: 'list:keishou',
    title: '宛名の敬称の使い分け（様・御中・殿・先生）と印刷｜Atena',
    description: '宛名の敬称「様」「御中」「殿」「先生」の使い分けを例で解説。会社宛て・部署宛て・担当者宛て・連名のときの書き方と、敬称の二重づけを防ぐチェックつきで宛名ラベル・封筒・はがきを無料で印刷できます。',
    h1: '宛名の敬称の使い分け（様・御中・殿・先生）',
    lead: '敬称は宛先ごとに選ぶだけ。「御中」と「様」の重ねづけや、氏名の欄に入れた「様」の二重づけは、印刷の前にお知らせします。',
    sections: [
      {
        h: '敬称の使い分け',
        body: [
          '様: 個人宛ての基本。会社の担当者にも使います（例: 株式会社みどり商事 営業部 部長 高橋 健 様）。',
          '御中: 会社・部署・団体など、個人名の無い宛先に（例: あおば工務店 総務課 御中）。担当者の名前を書くときは「御中」を使わず「様」だけにします。',
          '殿: 公的な文書や社内文書で目下の相手に使われてきた敬称です。社外の方には「様」が無難です。',
          '先生: 医師・教師・弁護士・議員など。「先生様」とはしません。',
        ],
      },
      { h: '連名の敬称', body: ['連名では一人ずつに敬称をつけます（例: 山田 太郎 様／花子 様）。子どもには「くん」「ちゃん」を使うこともあります。Atena では連名ごとに敬称を選べます。'] },
    ],
    steps: ['住所録で宛先ごとに敬称を選ぶ（会社だけの宛先は自動で御中）', '注意が出たら直す（御中と氏名の重ねづけなど）', 'ラベルや封筒を印刷する'],
    faq: [
      { q: '「各位」はどう入れますか？', a: '敬称の欄を空（なし）にして、氏名の欄に「関係者各位」のように入れてください。' },
      { q: '返信用封筒の「行」は？', a: '返信用封筒の自分の名前には「行」や「宛」をつけ、受け取った人が二重線で消して「様」「御中」に直します。差出人ラベルは敬称なしで印刷するので、必要なら手書きで「行」を書き足してください。' },
      ...COMMON,
    ],
  }),
  landing({
    id: 'rengo',
    name: '連名の宛名の書き方と印刷',
    init: 'list:rengo',
    title: '連名の宛名の書き方と印刷（夫婦・家族）｜Atena',
    description: '夫婦や家族の連名の宛名を、名の頭と敬称の位置をそろえて印刷。同じ姓は自動で省き、子どもには「くん」「ちゃん」など一人ずつ敬称を選べます。はがき・封筒・宛名ラベルに対応。入力は外部に送信しない無料ツールです。',
    h1: '連名の宛名の書き方と印刷',
    lead: '夫婦や家族に宛てるときの連名。2 人目からは姓を省いて名の頭をそろえる書き方を、自動で整えて印刷します。',
    sections: [
      {
        h: '連名の書き方',
        body: [
          '同じ姓の家族: 1 人目は姓と名、2 人目からは名だけを、1 人目の名の頭にそろえて書きます。敬称は一人ずつつけ、敬称の位置もそろえます。',
          '姓が違う 2 人: それぞれ姓と名を書きます（例: 山田 太郎 様／佐々木 恵 様）。',
          '家族全員に宛てるときは「山田 太郎 様／ご家族様」のようにまとめることもできます。',
        ],
      },
      { h: 'Atena での入れ方', body: ['住所録の「連名」に名前を入れます。CSV では「花子・一郎」のように「・」や「、」で区切れば複数の連名になります。「一郎 くん」のように名前のあとに敬称を書くと、その人の敬称になります。'] },
    ],
    steps: ['住所録の宛先を開き、「連名」に家族の名前を入れる', '一人ずつ敬称を選ぶ', 'はがき・封筒・ラベルで印刷する'],
    faq: [{ q: '連名は何人まで入れられますか？', a: '何人でも入れられますが、はがきや封筒では 3〜4 人までが読みやすい目安です。多いと文字が小さくなります。' }, ...COMMON],
  }),
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力した住所録はサーバーに送信せず、端末のブラウザの中だけで扱います。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} 宛名ラベル・封筒・はがき・名刺の印刷">`,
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
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web ブラウザ（Windows・Mac・iOS・Android）',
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
      name: `${p.id === 'top' ? '宛名ラベル・封筒・はがき・名刺の印刷' : p.name}の手順`,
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

/** 説明・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '宛名ラベル・封筒・はがき・名刺の印刷（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">住所録は外部に送信しません</h2>
  <p>住所録の入力・CSV の読み込み・印刷の紙面づくり・PDF 保存は、すべてお使いの端末のブラウザの中で行います。郵便番号から住所を調べるような外部への問い合わせもしません。住所録はこの端末のブラウザにだけ保存され、「すべて消す」でいつでも消せます。</p>
  <p>年賀状や喪中はがきの文面は<a href="${appsRoot}nenga/">年賀状の文例と年末年始の便利帳（Nenga）</a>、住所録の CSV の整理は<a href="${appsRoot}hyou/">CSV・表データの変換と整形（Hyou）</a>が便利です。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別の使い方</h2>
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
      <li><a href="${base}label/">宛名ラベル</a></li>
      <li><a href="${base}fuutou/">封筒の宛名</a></li>
      <li><a href="${base}hagaki-atena/">はがきの宛名</a></li>
      <li><a href="${base}meishi/">名刺</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">入力した住所録は外部に送信しません。大切な郵便物は、印刷する前にプレビューとテスト印刷でお確かめください。</p>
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
