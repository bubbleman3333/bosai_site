/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Nerau';
export const APP_NAME_JA = 'ねらう';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/nerau/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Nerau';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
/** ページを開いたときに選んでおく、図鑑のタブ */
export type Tab = 'how' | 'weapons' | 'enemies' | 'upgrades' | 'records';
/** 遊び方のタブで、最初に見せる操作の種類 */
export type Device = 'mouse' | 'gamepad' | 'touch';

export type Page = {
  id: string;
  path: string;
  /** パンくず・関連リンクでの名前 */
  name: string;
  title: string;
  description: string;
  h1: string;
  lead: string;
  tab: Tab;
  device?: Device;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const FAQ_FREE: Faq = {
  q: '無料で遊べますか？ 登録やインストールは必要ですか？',
  a: '無料で遊べます。会員登録・ログイン・アプリのインストールは不要で、ブラウザでページを開いて「プレイする」を押すだけです。ゲーム内の課金もありません。',
};
const FAQ_DEVICE: Faq = {
  q: 'どんな端末で遊べますか？',
  a: 'パソコン（Windows・Mac・Chromebook）の Chrome・Edge・Firefox・Safari と、スマートフォン・タブレットのブラウザで遊べます。3D の表示に WebGL 2 を使うため、数年以内の端末と最新のブラウザをおすすめします。パソコンではキーボードとマウス、またはゲームパッドが使えます。',
};
const FAQ_HEAVY: Faq = {
  q: '動きが重い・カクカクするときは？',
  a: '設定の「画質」を「軽い」にしてください。影と光のにじみを省いて軽くなります。どの画質でも、コマ数が落ちてくると描画の解像度を自動で下げます。ほかのタブやアプリを閉じる、ブラウザのハードウェアアクセラレーションをオンにする、ノートパソコンは電源につなぐ、も効果があります。',
};
const FAQ_SOUND: Faq = {
  q: '音が出ません。',
  a: '端末の音量と消音（マナーモード）、ブラウザのタブの消音、ゲーム内の設定の音量を確かめてください。ブラウザのきまりで、音は「プレイする」などのボタンを押したあとに鳴り始めます。',
};
const FAQ_DATA: Faq = {
  q: '記録や設定はどこに保存されますか？ 通信はしますか？',
  a: '自己ベスト・設定は、お使いの端末のブラウザ（localStorage）にだけ保存します。操作の内容やスコアを運営者のサーバーへ送ることはありません。オンラインのランキングや対戦もありません。',
};
const FAQ_FLASH: Faq = {
  q: '光の点滅や画面の揺れが苦手です。',
  a: '設定の「光と揺れをひかえる」をオンにすると、爆発の白い光・画面の揺れ・オーバードライブの演出を弱くします。画面全体が白く光る演出は、短い間隔で続けて起きないようにしています。気分が悪くなったときは、すぐに中断して休んでください。',
};
const FAQ_LOCK: Faq = {
  q: 'マウスのカーソルが消えました。元に戻すには？',
  a: 'ゲーム中は、視点を動かすためにマウスを画面に固定しています。Esc キーを押すと固定が外れてポーズになり、カーソルが戻ります。「つづける」を押すと再開します。',
};
const COMMON_FAQ: Faq[] = [FAQ_FREE, FAQ_DEVICE, FAQ_DATA];

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  tab: 'how',
  title: '無料のブラウザ FPS ゲーム｜インストール不要の 3D シューティング｜Nerau',
  description:
    'インストールも登録もいらない、ブラウザで遊べる無料の 3D FPS「Nerau（ねらう）」。押し寄せる敵の波を倒し、強化カードを選んで戦い方を作るウェーブ制のシューティングです。4 種類の武器、7 種類の敵、5 ウェーブごとのボス、場面に合わせて盛り上がる壮大な音楽。キーボードとマウス・ゲームパッド・スマホのタッチ操作に対応。',
  h1: 'ねらって、よけて、生きのびろ。',
  lead: 'インストールなしで、いますぐ遊べる 3D FPS。敵の波を倒し、強化を選んで、どこまで行けるか。',
  sections: [
    {
      h: 'ブラウザだけで遊べる、本格 3D の FPS',
      body: [
        'Nerau（ねらう）は、ページを開いてボタンを押すだけで始まる一人称視点のシューティングゲーム（FPS）です。舞台は、星雲に浮かぶ軌道砦のアリーナ。四方から現れる機械の敵を倒しきると 1 ウェーブが終わり、3 枚の強化カードから 1 枚を選んで次のウェーブへ進みます。倒されるまでに、どこまで到達できるかを競います。',
        '光と影、金属の反射、爆発のきらめき、星雲の空まで、すべてをブラウザの中でリアルタイムに描いています。画像や 3D モデルのファイルは使わず、形も模様もプログラムで作っているので、読みこみが軽く、すぐに始まります。',
      ],
    },
    {
      h: '動いて、ねらって、流れを作る',
      body: [
        '移動・2 段ジャンプ・無敵時間のあるダッシュ・ジャンプ台を使って、弾をよけながら戦います。敵の光っている部分は弱点で、当てると大きなダメージ。攻撃の前には必ず光や音の予告があるので、よく見ればよけられます。',
        '武器は、連射のパルスライフル、近距離のスキャッター、爆発するプラズマランチャー、貫通するレールガンの 4 種類。続けて倒すとコンボでスコアの倍率が上がり、ゲージがたまると、時間の流れを遅くする「オーバードライブ」が使えます。',
      ],
    },
    {
      h: '戦いに合わせて変わる、壮大な音楽',
      body: [
        '弦の刻み、ホルンの主題、合唱、太鼓。オーケストラ風の音楽が、静かなタイトル画面から、進軍、総力戦、ボス戦へと、戦いの激しさに合わせて切れ目なく編成を変えていきます。音楽も効果音も、音声ファイルを使わずにブラウザの中で音を合成しています。',
      ],
    },
  ],
  steps: [
    '「プレイする」を押す（音が出ます）',
    '難しさを選んで「出撃する」を押す',
    'W A S D で移動し、マウスでねらって左クリックで撃つ（スマホは画面のスティックとボタン）',
    '敵を倒しきったら、強化カードを 1 枚選ぶ',
    '5 ウェーブごとのボスを倒して、自己ベストを伸ばす',
  ],
  faq: [FAQ_FREE, FAQ_DEVICE, FAQ_HEAVY, FAQ_SOUND, FAQ_DATA, FAQ_FLASH, FAQ_LOCK, { q: '対戦やオンラインの協力プレイはできますか？', a: 'できません。Nerau は 1 人で遊ぶゲームで、ほかのプレイヤーとの通信は行いません。そのぶん、回線の速さに左右されず、待ち時間なしで遊べます。' }],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'asobikata',
    path: 'asobikata/',
    name: '遊び方と操作方法',
    tab: 'how',
    device: 'mouse',
    title: 'ブラウザ FPS の遊び方と操作方法｜キーボードとマウスの基本｜Nerau',
    description:
      '無料のブラウザ FPS「Nerau」の遊び方と操作方法。W A S D の移動、マウスの照準、ジャンプ・ダッシュ・リロード・武器の切り替え、オーバードライブまで、キーボードとマウスの操作を一覧で説明します。はじめて FPS を遊ぶ人向け。',
    h1: '遊び方と操作方法',
    lead: '移動は左手、ねらいは右手。まずはこの 2 つだけ覚えれば戦えます。',
    sections: [
      {
        h: '基本の操作（キーボードとマウス）',
        body: [
          '左手の W・A・S・D で前後左右に動き、右手のマウスで視点を動かして、左クリックで撃ちます。Space でジャンプ（空中でもう 1 回）、Shift でダッシュ、R でリロード、1〜4 またはマウスホイールで武器を切り替えます。右クリックのあいだは「のぞきこみ」になり、弾がまとまって遠くの敵をねらいやすくなります。',
          '画面の右上はレーダーで、自分を中心に敵の位置が点で出ます。左下は体力（緑）とシールド（青）、右下は弾の残り、中央下はオーバードライブのゲージです。',
        ],
      },
      {
        h: 'ゲームの流れ',
        body: [
          '「出撃する」を押すと 3 秒のカウントダウンのあとに敵が現れます。そのウェーブの敵をすべて倒すとクリアで、スコアのボーナスが入り、3 枚の強化カードから 1 枚を選べます。選ぶとシールドと弾が全回復して、次のウェーブが始まります。体力は自動では回復しないので、敵が落とす緑のオーブを拾います。',
          '5・10・15… と 5 ウェーブごとに、ボスの「タイタン・コア」が登場します。体力が 0 になるとゲームオーバーで、到達ウェーブとスコアが自己ベストとして端末に残ります。',
        ],
      },
    ],
    steps: ['「プレイする」→「出撃する」の順に押す', 'W A S D で動き、マウスで照準を敵に合わせる', '左クリックで撃つ。弾が切れたら自動でリロード（R でも）', '攻撃されそうなときは Shift のダッシュでよける', 'Esc でポーズ。設定で感度や画質を変えられる'],
    faq: [
      { q: 'FPS がはじめてでも遊べますか？', a: 'はい。難しさ「やさしい」は敵の攻撃が弱く、最初のウェーブは敵の数も少なめです。まずは動きながら撃つことだけ意識してください。はじめての 1 戦では、画面の下に操作の案内が順番に出ます。' },
      { q: 'マウスの感度（視点の動く速さ）は変えられますか？', a: 'タイトル画面かポーズ画面の「設定」で、感度を 0.2〜3.0 の範囲で変えられます。上下の視点操作を逆にする設定もあります。' },
      FAQ_LOCK,
      ...COMMON_FAQ,
    ],
    priority: '0.9',
  },
  {
    id: 'buki',
    path: 'buki/',
    name: '武器の一覧と使い分け',
    tab: 'weapons',
    title: '武器の一覧と使い分け｜ライフル・散弾・ランチャー・レールガン｜Nerau',
    description:
      'ブラウザ FPS「Nerau」の武器 4 種類の性能と使い分け。連射のパルスライフル、近距離のスキャッター、爆発のプラズマランチャー、貫通のレールガン。ダメージ・弾数・リロード時間・使えるようになるウェーブと、相手ごとのおすすめを紹介します。',
    h1: '武器の一覧と使い分け',
    lead: '4 つの武器には、はっきりした役割があります。相手に合わせて持ち替えるのが上達の近道です。',
    sections: [
      {
        h: '4 種類の武器と、使えるようになる順番',
        body: [
          '最初から使えるのはパルスライフルです。連射ができて弾数も多く、弱点に当てるとダメージが 1.8 倍になります。ウェーブ 1 をクリアするとスキャッター（散弾）、ウェーブ 2 でプラズマランチャー、ウェーブ 4 でレールガンが加わります。',
          'スキャッターは 9 発を一度に撃ち、近いほど強く、敵を押し返します。プラズマランチャーは当たった場所で爆発して、まわりの敵をまとめて巻きこみます。レールガンは一直線上の敵をすべて貫き、弱点なら 2 倍。1 発が重いかわりに連射はできません。',
        ],
      },
      {
        h: '持ち替えのコツ',
        body: [
          'しまっている武器は、3.5 秒たつと自動的に装填されます。弾が切れたらリロードを待たずに別の武器へ持ち替えると、攻撃の手が止まりません。たとえば、遠くの敵をライフルで削り、近づいてきたクローラーをスキャッターで押し返し、固まった群れにプラズマ、という流れです。',
          'プラズマは自分の近くで爆発すると自分も少しダメージを受けます。かわりに足もとへ撃つと、爆風で大きく跳び上がれます。',
        ],
      },
    ],
    steps: ['数字キーの 1〜4、またはマウスホイールで武器を切り替える', '遠くの敵・飛んでいる敵はパルスライフルで弱点をねらう', '近づいてきた敵はスキャッターで押し返す', '群れにはプラズマランチャー、かたい敵とボスにはレールガン'],
    faq: [
      { q: 'いちばん強い武器はどれですか？', a: '場面によります。1 発の重さはレールガン、群れの処理はプラズマランチャー、近距離はスキャッター、安定して使えるのはパルスライフルです。弾が切れた武器から持ち替えていくと、どれも無駄になりません。' },
      { q: '弾はなくなりますか？', a: '予備の弾に上限はなく、リロードすれば何度でも撃てます。リロードのあいだは撃てないので、敵が近いときは別の武器に持ち替えるほうが安全です。' },
      { q: '「のぞきこみ」（右クリック）の効果は？', a: '弾のばらつきが小さくなり、画面が拡大されます。レールガンは 3 倍まで拡大でき、遠くのスナイパーをねらいやすくなります。かわりに移動は少し遅くなります。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'teki',
    path: 'teki/',
    name: '敵の種類と倒し方',
    tab: 'enemies',
    title: '敵の種類と倒し方｜7 種類の敵の弱点とよけ方｜Nerau',
    description:
      'ブラウザ FPS「Nerau」に登場する 7 種類の敵の特徴・弱点・攻撃のよけ方。ドローン、クローラー、ガンナー、ボマー、スナイパー、タンク、ボスのタイタン・コア。攻撃の前に出る光や音の予告と、有効な武器をまとめました。',
    h1: '敵の種類と倒し方',
    lead: 'どの敵も、攻撃の前に光や音で予告します。見分け方を知っていれば、ほとんどの攻撃はよけられます。',
    sections: [
      {
        h: '序盤の敵（ウェーブ 1〜3）',
        body: [
          'ドローンはまわりを飛びながら光弾を撃つ小型機で、弾はゆっくりなので横に動けば当たりません。クローラーは地面を走ってきてかみつく多脚機。近づかれる前に倒すか、スキャッターで押し返します。ウェーブ 2 からのガンナーは 3 連射の前に銃口が光ります。',
          'ウェーブ 3 からのボマーは、まっすぐ飛んできて自爆する機雷です。撃つとその場で爆発してまわりの敵も巻きこむので、敵の群れの近くにいるうちに撃ち落とすと一掃できます。',
        ],
      },
      {
        h: '中盤からの敵（ウェーブ 4〜）',
        body: [
          'スナイパーは遠くから赤い照準線を合わせてきます。線が白く光ったら発射の合図なので、すぐ横へダッシュするか、柱の陰に入ります。ウェーブ 6 からのタンクは厚い装甲の大型機で、ロケットの連射と足もとの衝撃波を使います。衝撃波はジャンプでよけ、背の上の光る炉をねらいます。',
          '敵の体力と攻撃力は、ウェーブが進むほど少しずつ上がります。レーダーで白く光る点は、攻撃の準備に入った敵です。',
        ],
      },
    ],
    steps: ['レーダーで敵の位置と数を確かめる', '自爆するボマーと、遠くから撃つスナイパーを先に倒す', '光っている部分（弱点）をねらう', '予告の光や音が出たら、横に動くかダッシュでよける'],
    faq: [
      { q: '弱点はどこですか？', a: '敵ごとに、明るく光っている部分が弱点です。ドローンは中央の目、ガンナーは頭、タンクは背の上の炉、ボスは装甲が開いたときの中心です。照準を合わせると、敵の名前と体力が表示されます。' },
      { q: '囲まれてしまいます。', a: '同じ場所に立ち止まらず、アリーナの外側を回るように動きつづけると、敵が一方向にまとまります。ジャンプ台で高台へ上がって仕切りなおすのも有効です。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'boss',
    path: 'boss/',
    name: 'ボス「タイタン・コア」の倒し方',
    tab: 'enemies',
    title: 'ボス「タイタン・コア」の倒し方｜4 つの攻撃とよけ方｜Nerau',
    description:
      'ブラウザ FPS「Nerau」で 5 ウェーブごとに現れるボス「タイタン・コア」の攻略。輪になって広がる弾、ねらい撃ちの連射、床をはう回転レーザー、増援の呼び出しの見分け方とよけ方、弱点をねらえる好機、後半の暴走への備えを説明します。',
    h1: 'ボス「タイタン・コア」の倒し方',
    lead: '装甲が開いて中心が光っているあいだが好機。4 つの攻撃を見分ければ、落ち着いて戦えます。',
    sections: [
      {
        h: '4 つの攻撃と、よけ方',
        body: [
          'タイタン・コアは、アリーナの上空をゆっくり回る巨大な中枢機です。床をはって輪になって広がる弾は、輪の切れ目（2 か所）を抜けるか、ジャンプで越えます。ねらい撃ちの連射は、横へ走りつづければ当たりません。',
          'いちばん危険なのが、床をはう回転レーザーです。発射の前に床へ予告の線が出るので、線が通りすぎる瞬間にジャンプで越えるか、ジャンプ台で高台へ上がります。増援として呼び出されるのはドローンとボマーです。近づいてくるボマーを先に撃ち落とします。',
        ],
      },
      {
        h: 'ダメージを与える好機',
        body: [
          '輪の弾・回転レーザー・増援の呼び出しのあいだは装甲が開き、中心の核が光ります。弱点をねらえるのはこのあいだだけで、レールガンなら 2 倍、パルスライフルなら 1.8 倍のダメージになります。ためておいたオーバードライブをここで使うと一気に削れます。',
          '体力が半分を切ると暴走が始まり、弾の数が増えて、攻撃の間隔も短くなります。回復オーブを残しておき、シールドが戻るまで柱の陰でやりすごす時間を作ると安定します。倒すと大きなスコアと、オーバードライブのゲージが手に入ります。',
        ],
      },
    ],
    steps: ['ボスのウェーブの前に、強化カードで体力やシールドを整える', '輪の弾はすき間かジャンプで、連射は横移動でよける', '床の予告線が出たら、回転レーザーをジャンプで越える', '装甲が開いたら、弱点の核にレールガンを撃ちこむ', '増援のボマーは、近づかれる前に撃ち落とす'],
    faq: [
      { q: 'ボスは何ウェーブ目に出ますか？', a: 'ウェーブ 5・10・15… と、5 ウェーブごとに出ます。出るたびに体力と攻撃力が上がります。' },
      { q: '回転レーザーがよけられません。', a: 'レーザーは床の近くをはうので、通りすぎる瞬間にジャンプすれば越えられます。空中でもう 1 回跳べるので、早めに跳んでしまっても間に合います。高台の上にいれば当たりません。' },
      { q: 'ボスにおすすめの強化は？', a: '弱点の倍率が上がる「精密照準」、レーザーを越えやすくなる「空中機動」、立てなおしやすい「シールド増設」が安定します。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'kyouka',
    path: 'kyouka/',
    name: '強化カードの一覧と選び方',
    tab: 'upgrades',
    title: '強化カードの一覧と選び方｜18 種類の効果と組み合わせ｜Nerau',
    description:
      'ブラウザ FPS「Nerau」の強化カード 18 種類の効果と、選び方の考え方。ダメージ・連射・装甲・シールドの基本から、跳弾・連鎖電撃・着地衝撃波・誘導プラズマなどの特別な強化まで。相性のいい組み合わせも紹介します。',
    h1: '強化カードの一覧と選び方',
    lead: 'ウェーブをクリアするたびに、3 枚から 1 枚。重ねるほど、自分だけの戦い方になっていきます。',
    sections: [
      {
        h: '強化のしくみ',
        body: [
          'ウェーブをクリアすると、18 種類の中から 3 枚の強化カードが並びます。カードにはノーマル・レア・エピックの 3 段階があり、同じカードは決まった回数まで重ねて取れます。選んだ瞬間にシールドと弾が全回復するので、ひと息つくタイミングにもなります。',
          'ノーマルは「出力増幅（ダメージ +15%）」「高速機構（連射 +12%）」「装甲強化（体力の上限 +25 と回復）」など、いつ取っても役に立つ基本の強化です。',
        ],
      },
      {
        h: '相性のいい組み合わせ',
        body: [
          '弱点をねらうのが得意なら「精密照準」と「連鎖電撃」。弱点に当てるたびに、まわりの敵へ電撃が飛びます。動きまわるのが好きなら「空中機動」「多段ダッシュ」に「着地衝撃波」を合わせると、ジャンプ台から飛びこむだけで群れを吹き飛ばせます。',
          '爆発で戦うなら「炸裂強化」と「誘導プラズマ」。長く生き残りたいなら「エネルギー吸収」「回収装置」「シールド増設」で回復の手段を増やします。',
        ],
      },
    ],
    steps: ['ウェーブをクリアすると、強化カードが 3 枚出る', 'クリック、または 1〜3 のキーで 1 枚選ぶ', '体力が減っているときは、回復つきの「装甲強化」を優先する', '同じ方向の強化を重ねて、戦い方をはっきりさせる'],
    faq: [
      { q: 'カードは選びなおせますか？', a: '選びなおしや引きなおしはできません。3 枚のうち、いまの体力と持っている強化に合うものを選んでください。' },
      { q: '同じカードは何回まで取れますか？', a: 'カードごとに上限があります（たとえば「出力増幅」は 8 回、「誘導プラズマ」は 1 回）。上限まで取ったカードは、それ以降は出てきません。ページ内の「強化」の一覧で確かめられます。' },
      { q: '迷ったらどれを選べばいいですか？', a: '序盤は「出力増幅」か「高速機構」で敵を倒す速さを上げ、ボスの前（ウェーブ 4・9…）に「装甲強化」や「シールド増設」を取ると安定します。' },
      ...COMMON_FAQ,
    ],
    priority: '0.7',
  },
  {
    id: 'kouryaku',
    path: 'kouryaku/',
    name: '初心者向けの攻略のコツ',
    tab: 'how',
    device: 'mouse',
    title: 'FPS 初心者向けの攻略のコツ 7 つ｜立ち回りと照準の練習｜Nerau',
    description:
      'FPS がはじめての人に向けた、ブラウザ FPS「Nerau」の攻略のコツ。止まらずに動く、弱点をねらう、ダッシュの無敵でよける、ボマーを利用する、武器を持ち替える、高台を使う、オーバードライブの使いどころ。無料で照準と立ち回りの練習ができます。',
    h1: '初心者向けの攻略のコツ',
    lead: '止まらない、弱点をねらう、危ないときはダッシュ。この 3 つで、最初のボスまで届きます。',
    sections: [
      {
        h: 'まず身につけたい 3 つの基本',
        body: [
          '1 つめは、止まらないこと。敵の弾の多くは、撃った瞬間の位置へ飛んできます。横へ動きつづけるだけで、ほとんど当たらなくなります。2 つめは、光っている弱点をねらうこと。同じ弾数で倒せる数が大きく変わります。',
          '3 つめは、ダッシュの無敵時間です。Shift のダッシュ中は攻撃を受けません。スナイパーの一撃、タンクのロケット、ボスの弾幕など、よけにくい攻撃はダッシュで抜けます。ダッシュは 2 秒弱で再び使えます。',
        ],
      },
      {
        h: 'スコアを伸ばす立ち回り',
        body: [
          '敵を続けて倒すとコンボになり、スコアの倍率が最大 4 倍まで上がります。4.5 秒以内に次の敵を倒せばつながるので、体力の少ない敵を残しておくと切れにくくなります。ウェーブを無傷でクリアすると、ボーナスが 1.5 倍になります。',
          'ボマーは味方につけましょう。敵の群れの近くで撃ち落とすと、爆発でまとめて倒せます。オーバードライブは、敵が多いときとボスの装甲が開いたときにとっておくと効果的です。発動中はまわりの時間だけが遅くなり、自分はふだんどおりに動けます。',
        ],
      },
    ],
    steps: ['難しさ「やさしい」で、動きながら撃つことに慣れる', '敵の光っている部分（弱点）に照準を合わせる', '予告の光や音が出たら、Shift のダッシュでよける', '体力が減ったら、緑の回復オーブを拾いに行く', 'ゲージがたまったら F でオーバードライブ'],
    faq: [
      { q: 'すぐにやられてしまいます。', a: 'まず難しさを「やさしい」にしてください。シールド（青いバー）は、3〜4 秒攻撃を受けなければ自動で回復します。危ないと思ったら柱の陰に入って、シールドが戻るのを待つのが基本です。' },
      { q: '照準を合わせるのが苦手です。', a: '設定で感度を少し下げると、ねらいが安定します。照準を敵に合わせにいくのではなく、照準の位置に敵が来るように自分が横へ動く、と考えると当てやすくなります。右クリックの「のぞきこみ」も助けになります。' },
      { q: '一度だけ、やられたはずなのに生き残りました。', a: '体力に余裕があるときに大きな一撃を受けた場合は、体力 1 で踏みとどまるようにしています。画面に「危険！」と出たら、すぐに離れて回復オーブを探してください。' },
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'sumaho',
    path: 'sumaho/',
    name: 'スマホ・タブレットで遊ぶ',
    tab: 'how',
    device: 'touch',
    title: 'スマホで遊べる無料の FPS｜アプリ不要・タッチ操作に対応｜Nerau',
    description:
      'アプリのインストールなしで、スマホ・タブレットのブラウザで遊べる無料の 3D FPS「Nerau」。左側をなぞって移動、右側をなぞって照準、FIRE ボタンで射撃。横向きの全画面表示、画質の調整、動きが重いときの対処を説明します。',
    h1: 'スマホ・タブレットで遊ぶ',
    lead: 'アプリを入れずに、ブラウザのまま。画面の左で動き、右でねらいます。',
    sections: [
      {
        h: 'タッチ操作',
        body: [
          '画面の左側は移動です。指を置いた場所がスティックの中心になり、そこからなぞった向きへ進みます。右側をなぞると視点が動きます。右下の FIRE ボタンは、押したままなぞると、撃ちながらねらえます。',
          'JUMP でジャンプ（空中でもう 1 回）、DASH でダッシュ、R でリロード、「武器」で次の武器へ切り替え、ZOOM でのぞきこみのオン・オフ、OD はゲージがたまると光り、オーバードライブを発動します。照準が敵に重なると視点の動きが少しゆっくりになり、ねらいやすくなっています。',
        ],
      },
      {
        h: '快適に遊ぶために',
        body: [
          '端末を横向きにすると、視野が広くなって遊びやすくなります。タイトル画面の「全画面」を押すと、ブラウザのバーを隠して画面を広く使えます（iPhone では、共有メニューの「ホーム画面に追加」から開くと、ブラウザのバーなしで表示できます）。',
          '画質は端末に合わせて自動で選びます。動きが重いときは、設定で「軽い」を選んでください。発熱や電池の減りが気になるときも「軽い」がおすすめです。',
        ],
      },
    ],
    steps: ['スマホのブラウザでこのページを開き、端末を横向きにする', '「プレイする」→「出撃する」の順に押す', '左側をなぞって移動し、右側をなぞって敵に照準を合わせる', 'FIRE を押して撃つ。押したままなぞるとねらいを直せる', '右上寄りの Ⅱ ボタンでポーズ・設定'],
    faq: [
      { q: 'iPhone・Android のどちらでも遊べますか？', a: 'はい。iPhone・iPad の Safari、Android の Chrome などで遊べます。3D の表示に WebGL 2 を使うため、OS とブラウザは最新にしておくことをおすすめします。' },
      { q: 'アプリのインストールは必要ですか？', a: '不要です。ブラウザでそのまま遊べます。ホーム画面に追加しておくと、アプリのようにアイコンから開けます。' },
      { q: '通信量はどのくらいですか？', a: '最初にプログラムを読みこむだけで、遊んでいるあいだの通信はありません。画像・音声・3D モデルのファイルを使っていないため、読みこむ量は小さく、合わせて 1 MB 未満です。' },
      FAQ_HEAVY,
      FAQ_SOUND,
      ...COMMON_FAQ,
    ],
    priority: '0.8',
  },
  {
    id: 'gamepad',
    path: 'gamepad/',
    name: 'コントローラーで遊ぶ',
    tab: 'how',
    device: 'gamepad',
    title: 'コントローラーで遊べるブラウザ FPS｜ゲームパッドの操作一覧｜Nerau',
    description:
      'ゲームパッド（コントローラー）で遊べる無料のブラウザ FPS「Nerau」。左スティックで移動、右スティックで照準、RT で射撃。ボタンの割り当て一覧、メニューの操作、つながらないときの確かめ方を説明します。',
    h1: 'コントローラーで遊ぶ',
    lead: 'パソコンにつないだゲームパッドで、そのまま遊べます。メニューもスティックとボタンで操作できます。',
    sections: [
      {
        h: 'ボタンの割り当て',
        body: [
          '左スティックで移動、右スティックで視点。RT（右トリガー）で撃ち、LT（左トリガー）でのぞきこみます。A でジャンプ、B または左スティックの押しこみでダッシュ、X でリロード、Y でオーバードライブ、LB・RB で武器の切り替え、スタートボタンでポーズです。',
          'メニューは、十字キーか左スティックの上下で項目を選び、A で決定、B でもどります。設定のスライダーは左右で値を変えられます。',
        ],
      },
      {
        h: 'ねらいやすくする工夫',
        body: [
          'スティックは、倒しはじめがゆるやかになるように調整しています。照準が敵に重なったときは視点の動きが少し遅くなるので、細かいねらいを付けやすくなっています。視点が速すぎる・遅すぎるときは、設定の感度で合わせてください。',
        ],
      },
    ],
    steps: ['ゲームパッドをパソコンにつなぐ（USB または Bluetooth）', 'ボタンをどれか 1 回押して、ブラウザに認識させる', '「プレイする」を押し、A で「出撃する」を選ぶ', '左スティックで移動、右スティックで照準、RT で撃つ'],
    faq: [
      { q: 'どのコントローラーが使えますか？', a: 'ブラウザが「標準の配置」として認識するゲームパッドが使えます。家庭用ゲーム機向けの一般的なコントローラーの多くが当てはまります。ボタンの名前は機種によって違うので、位置で読みかえてください（A は下、B は右、X は左、Y は上のボタンです）。' },
      { q: 'コントローラーが反応しません。', a: 'ブラウザは、ボタンが押されるまでコントローラーを認識しません。つないだあとにボタンを 1 回押してください。それでも反応しないときは、つなぎなおす、ブラウザを再起動する、別のブラウザで試す、を確かめてください。' },
      { q: 'キーボード・マウスと同時に使えますか？', a: '使えます。最後に操作したほうに合わせて、画面の案内が切り替わります。' },
      ...COMMON_FAQ,
    ],
    priority: '0.6',
  },
  {
    id: 'settei',
    path: 'settei/',
    name: '設定と、重いときの対処',
    tab: 'how',
    device: 'mouse',
    title: 'ブラウザ FPS が重いときの対処と設定｜画質・感度・視野の調整｜Nerau',
    description:
      'ブラウザ FPS「Nerau」の設定の説明と、動きが重い・カクつくときの対処。画質（自動・軽い・標準・高い・最高）の違い、マウス感度、視野の広さ、音量、光と揺れをひかえる設定。低スペックのパソコンやスマホで軽く動かす方法をまとめました。',
    h1: '設定と、重いときの対処',
    lead: '画質を「軽い」にすれば、少し前のパソコンやスマホでも動きます。感度と視野は自分に合わせて。',
    sections: [
      {
        h: '画質の 4 段階と「自動」',
        body: [
          '画質は「軽い」「標準」「高い」「最高」の 4 段階です。「軽い」は影と光のにじみを省き、描画の解像度も下げます。「標準」は影と光のにじみあり。「高い」「最高」は、解像度と影の細かさが上がり、輪郭がなめらかになります。',
          '最初は「自動」になっていて、パソコンは「高い」、スマホ・タブレットは「標準」で始めます。どの画質でも、コマ数が落ちてくると描画の解像度を自動で下げ、余裕が出ると元に戻します。',
        ],
      },
      {
        h: '操作と見え方の設定',
        body: [
          '感度は、マウスやスティックで視点が動く速さです。ねらいが行きすぎるなら下げ、振り向きが間に合わないなら上げます。視野の広さは 55〜95 度で、広くすると周りが見えやすく、狭くすると遠くの敵が大きく見えます。',
          '「光と揺れをひかえる」は、爆発の光・画面の揺れ・オーバードライブの演出を弱くします。「ダメージの数字を出す」をオフにすると、画面がすっきりします。音量は、全体・音楽・効果音を別々に変えられます。設定は端末に保存され、次に開いたときも同じです。',
        ],
      },
    ],
    steps: ['タイトル画面か、Esc のポーズ画面で「設定」を開く', '重いときは「画質」を「軽い」にする', '「感度」を、ねらいやすい速さに合わせる', '「視野の広さ」と音量を好みに調整する'],
    faq: [
      FAQ_HEAVY,
      { q: '「この端末・ブラウザでは 3D 表示が使えません」と出ます。', a: 'ブラウザで WebGL 2 が使えない状態です。ブラウザを最新版にする、設定でハードウェアアクセラレーションをオンにする、別のブラウザで開く、を試してください。仮想デスクトップや一部の古い端末では動かないことがあります。' },
      { q: '全画面で遊べますか？', a: 'タイトル画面かポーズ画面の「全画面」を押すと、全画面になります。Esc で元に戻ります。' },
      FAQ_FLASH,
      ...COMMON_FAQ,
    ],
    priority: '0.6',
  },
  {
    id: 'ongaku',
    path: 'ongaku/',
    name: '音楽と効果音のしくみ',
    tab: 'how',
    title: 'ゲーム音楽をブラウザで自動演奏｜戦いに合わせて変わるオーケストラ｜Nerau',
    description:
      'ブラウザ FPS「Nerau」の音楽と効果音のしくみ。弦・ホルン・合唱・太鼓のオーケストラ風の曲を、音声ファイルなしで Web Audio によって合成し、タイトル・進軍・総力戦・ボス戦と、戦いの激しさに合わせて編成を切り替えています。',
    h1: '音楽と効果音のしくみ',
    lead: '音声ファイルは 1 つもありません。すべての音を、その場で計算して鳴らしています。',
    sections: [
      {
        h: '戦いの激しさで変わる 4 つの編成',
        body: [
          '曲はニ短調のオリジナルで、4 つの編成を行き来します。タイトルや強化を選ぶ場面は、弦の長い和音とハープ、遠くのホルン。カウントダウンが始まると、太鼓と弦の刻みが加わる「進軍」に変わります。',
          '敵が増えると、ホルンが主題を吹き、合唱と打楽器が重なる「総力戦」へ。ボスのウェーブではテンポが上がり、低い金管と合唱の強い打ちこみが入るボス戦の曲になります。切り替えは小節の区切りで行うので、曲の流れが途切れません。',
        ],
      },
      {
        h: 'ブラウザの中で音を作る',
        body: [
          '弦は少しずつ高さをずらしたノコギリ波の重ね合わせ、金管は明るさが時間で変わる波形、合唱は人の声の響き（母音）を作るフィルター、太鼓は高さが下がる低い波と雑音、というように、楽器ごとに音の作り方を変えています。ホールの残響も計算で作っています。',
          '効果音も同じしくみです。敵の位置に合わせて左右の音量と大きさを変えているので、音で方向がわかります。オーバードライブ中は音がこもって低くなり、体力が少ないと鼓動が聞こえます。ウェーブ開始・クリア・武器の解放には、短い合図の音が鳴ります。',
        ],
      },
    ],
    steps: ['「プレイする」を押すと、音が鳴りはじめる', '設定で、全体・音楽・効果音の音量を別々に調整する', 'ヘッドホンやイヤホンを使うと、敵の方向が音でわかりやすい', '音を消したいときは、音量を 0% にする'],
    faq: [
      FAQ_SOUND,
      { q: '音楽だけ消して、効果音は残せますか？', a: 'できます。設定の「音楽」を 0% にしてください。効果音だけを小さくすることもできます。' },
      { q: '曲は毎回同じですか？', a: '主題と和音の進行は同じですが、戦いの流れに合わせて編成が切り替わるので、展開は遊ぶたびに変わります。' },
      ...COMMON_FAQ,
    ],
    priority: '0.5',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。記録と設定はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
  // 実際のゲーム画面を使うので、写真向きの JPEG にしている
  const og = `${o.siteUrl}og.jpg`;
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
    `<meta property="og:image:alt" content="${SITE_NAME} 無料のブラウザ FPS">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ];
  const p = o.page;
  if (p) {
    const ld: unknown[] = [];
    if (p.id === 'top') {
      ld.push({
        '@context': 'https://schema.org',
        '@type': ['VideoGame', 'WebApplication'],
        name: SITE_NAME,
        url: o.siteUrl,
        description: p.description,
        image: og,
        applicationCategory: 'GameApplication',
        genre: ['シューティング', 'FPS'],
        gamePlatform: 'Web ブラウザ',
        playMode: 'SinglePlayer',
        operatingSystem: 'Web ブラウザ（Windows・Mac・Chromebook・Android・iOS）',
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
      name: p.id === 'top' ? `${SITE_NAME}の遊び方` : `${p.name}（${APP_NAME}）`,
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
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '無料のブラウザ FPS（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">${p.id === 'top' ? '遊び方' : '手順'}</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">記録と通信について</h2>
  <p>ゲームの計算・描画・音の合成は、すべてお使いの端末の中で行います。自己ベストと設定は端末のブラウザ（localStorage）にだけ保存し、操作の内容やスコアを運営者を含む第三者へ送信しません。画像・音声・3D モデルなどのファイルを外部から読みこむこともありません。</p>
  <p>強い光の点滅や、画面の速い動きが含まれます。体調がすぐれないときは遊ぶのを控え、遊んでいて気分が悪くなったときは、すぐに中断して休んでください。長い時間続けて遊ぶときは、ときどき休憩をとりましょう。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">Nerau のガイド</h2>
  <ul>${links}</ul>
</nav>
${otherToolsSectionHtml(appsRoot)}`;
}

export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return withOtherTools(`<footer class="site-footer">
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
  return template
    .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: p.path, title: p.title, description: p.description, noindex: o.noindex, page: p }))
    .replace('<!--HERO-->', heroHtml(p, o.base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(p, o.base, o.appsRoot))
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-tab="${p.tab}"${p.device ? ` data-device="${p.device}"` : ''}`);
}
