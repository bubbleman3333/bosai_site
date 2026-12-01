/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { formatJa } from './core/duration.ts';
import { PRESETS, segLabel, segments } from './core/interval.ts';
import { CITIES, diffLabel, offsetMinutes } from './core/zones.ts';
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Tokei';
export const APP_NAME_JA = 'とけい';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/tokei/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Tokei';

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
  /** 最初の画面の状態（共有 URL と同じ形。? なし） */
  init: string;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  tables: QuickTable[];
  priority: string;
};

// ---- よく出る質問 ----

const FAQ_BG: Faq = {
  q: '別のタブやアプリを見ていても正確ですか？',
  a: '正確です。残り時間は「スタートした時刻との差」で毎回計算するので、ブラウザが裏のタブの処理を間引いても時間はずれません。終了の音も、スタートした時点でブラウザの音声の時計に予約しています。ただしスマホで画面を消したりブラウザを閉じたりすると音が鳴らないことがあるので、大切な場面では画面をつけたまま（設定の「画面を消さない」）お使いください。',
};
const FAQ_SOUND: Faq = { q: '音が鳴りません', a: 'ブラウザの決まりで、ページを開いてから一度も画面に触れていないと音を出せません。スタートボタンを押せば鳴るようになります。端末のマナーモード・音量・Bluetooth の接続先も確かめてください。「設定」の「音を試す」で確認できます。' };
const FAQ_FREE: Faq = { q: '無料ですか？ 登録は必要ですか？', a: '無料で、登録もいりません。設定や記録はこの端末のブラウザにだけ保存し、外部には送信しません。電波のない場所でも、一度開いたあとはオフラインで使えます。' };
const FAQ_MULTI: Faq = { q: '複数のタイマーを同時に使えますか？', a: '使えます。ワンタップのボタンを続けて押すと、それぞれ別のタイマーとして同時に数えます（最大 12 個）。名前をつけておくと、どれが終わったかすぐわかります。' };
const FAQ_SHARE: Faq = { q: '設定を人に送れますか？', a: '各タイマーの「共有」で URL をコピーできます。たとえば末尾が「?t=3m」なら 3 分、「?t=1h30m&n=会議」なら 1 時間 30 分の「会議」タイマーが開きます。' };
const FAQ_KEY: Faq = { q: 'キーボードで操作できますか？', a: 'できます。スペースで開始・一時停止、R でリセット、F で全画面、L でラップ（ストップウォッチ）、1〜6 で画面の切り替え、? で一覧を表示します。' };

const COMMON_TIMER_FAQ = [FAQ_BG, FAQ_SOUND, FAQ_MULTI, FAQ_FREE];

// ---- 早見表 ----

const tabataRows = (): string[][] => {
  const p = PRESETS.tabata.plan;
  return segments(p).map((s) => [segLabel(s.kind, false) + (s.round ? ` ${s.round}` : ''), formatJa(s.start), formatJa(s.dur)]);
};
const pomoRows = (): string[][] =>
  segments(PRESETS.pomodoro.plan).map((s) => {
    const h = Math.floor(s.start / 3600000);
    const m = Math.floor((s.start % 3600000) / 60000);
    return [segLabel(s.kind, true) + (s.kind === 'work' ? ` ${s.round}` : ''), `${h}:${String(m).padStart(2, '0')} から`, formatJa(s.dur)];
  });
/** 日本との時差（1 月・7 月の 15 日正午 UTC で計算） */
const worldRows = (): string[][] => {
  const jan = Date.UTC(2027, 0, 15, 12);
  const jul = Date.UTC(2027, 6, 15, 12);
  return CITIES.filter((c) => c.id !== 'tokyo' && c.id !== 'utc').map((c) => {
    const a = offsetMinutes(c.tz, jan) - 540;
    const b = offsetMinutes(c.tz, jul) - 540;
    return [c.name, diffLabel(a), a === b ? '同じ' : diffLabel(b)];
  });
};
const timerUses = (rows: [string, string][]): QuickTable => ({ caption: 'この時間でできること（目安）', head: ['使い方', 'ひとこと'], rows: rows.map(([a, b]) => [a, b]) });

// ---- ページ ----

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'タイマー・ストップウォッチ・時計',
  title: 'タイマー｜無料のオンラインタイマー・ストップウォッチ・時計｜Tokei（とけい）',
  description: 'ワンタップで始まる無料のタイマー。3分・5分・10分、複数同時・名前つき・終了音・通知、ストップウォッチ（ラップ・CSV）、インターバル（タバタ式）、ポモドーロ、プレゼン用の全画面、世界時計・時報まで。登録不要・オフライン対応。',
  h1: 'タイマー・ストップウォッチ・時計',
  lead: 'ワンタップでスタート。複数のタイマーを同時に、別のタブを見ていても正確に数えます。授業・会議・料理・筋トレ・勉強に。',
  init: '',
  sections: [
    {
      h: 'できること',
      body: [
        'タイマー: 1 分・3 分・5 分・10 分などをワンタップで。名前つきで何個でも同時に動かせて、終わると音・振動・通知（許可したときだけ）でお知らせします。決まった時刻まで（例: 10:45 まで）のカウントダウンもできます。',
        'ストップウォッチ: 1/100 秒まで。ラップとスプリット（通算）を記録し、最速・最遅に印をつけます。記録は保存して CSV に書き出せます。',
        'インターバル: タバタ式（20 秒運動・10 秒休憩 × 8）や HIIT、ポモドーロ（25 分集中・5 分休憩）を、合図の音つきで。',
        'プレゼン・授業: 大きな全画面表示。残り時間で黄色→赤に変わり、時間を過ぎると超過時間を数えます。黒板・プロジェクター向けの配色も。',
        '時計: 大きなデジタル時計、世界時計（時差・日付の違い・夏時間）、時報（毎正時・30 分ごとなど）。',
      ],
    },
    {
      h: '時間がずれないしくみ',
      body: [
        '1 秒ごとに数字を減らす方式だと、ブラウザが裏のタブの処理を間引いたときに遅れていきます。Tokei は「スタートした時刻」を覚えておき、表示のたびに「いまの時刻との差」を計算するので、何分裏にあってもずれが積み重なりません。再読み込みしても、続きから数えます。',
      ],
    },
  ],
  steps: ['「3分」などのボタンを押すとすぐにタイマーが始まる', '時間になると音が鳴る。「止める」で音を止める', '「全画面」で大きく表示。スペースキーで開始・一時停止もできる'],
  faq: [...COMMON_TIMER_FAQ, FAQ_SHARE, FAQ_KEY],
  tables: [],
  priority: '1.0',
};

const minuteTimer = (o: { id: string; min: number; read: string; uses: [string, string][]; extraFaq?: Faq[]; priority?: string }): Page => {
  const label = o.min >= 60 ? `${o.min / 60}時間` : `${o.min}分`;
  return {
    id: o.id,
    path: `${o.id}/`,
    name: `${label}タイマー`,
    init: `t=${o.min >= 60 ? `${o.min / 60}h` : `${o.min}m`}`,
    title: `${label}タイマー｜ワンタップですぐスタート・音でお知らせ（無料）｜Tokei`,
    description: `${label}（${o.read}）のタイマー。開いてスタートを押すだけ。終了音・通知・全画面表示、複数同時も。${o.uses.map((u) => u[0]).slice(0, 3).join('・')}に。登録不要・オフラインでも使えます。`,
    h1: `${label}タイマー`,
    lead: `下の「スタート」を押すと${label}を数えます。スペースキーでも開始できます。`,
    sections: [
      {
        h: `${label}タイマーの使い方`,
        body: [
          `このページを開くと、${label}のタイマーが用意されています。「スタート」を押すとすぐに数え始め、${label}たつと音でお知らせします。「+1分」で延長、「一時停止」で止めておけます。`,
          `ほかの時間も、上の「ワンタップでスタート」から同時に動かせます。${label}を毎日使うなら「☆ よく使う設定に保存」か、このページをブックマークしておくと便利です。`,
        ],
      },
    ],
    steps: ['「スタート」を押す（スペースキーでも可）', `${label}たつと音が鳴り、画面に「時間です」と出る`, '「止める」で音を止める。「もう一度」で同じ時間をくり返す'],
    faq: [{ q: `${label}タイマーはすぐ使えますか？`, a: `使えます。このページを開いて「スタート」を押すだけです。アプリのインストールや登録はいりません。` }, ...(o.extraFaq ?? []), ...COMMON_TIMER_FAQ],
    tables: [timerUses(o.uses)],
    priority: o.priority ?? '0.9',
  };
};

export const LANDINGS: Page[] = [
  {
    id: 'timer',
    path: 'timer/',
    name: 'オンラインタイマー',
    init: 'v=timer',
    title: 'オンラインタイマー｜複数同時・名前つき・終了音と通知（無料・登録不要）｜Tokei',
    description: 'ブラウザで使える無料のタイマー。ワンタップのプリセット、時・分・秒の指定、時刻までのカウントダウン、複数同時、名前つき、5 種類の終了音、通知、全画面表示。裏のタブでもずれません。',
    h1: 'オンラインタイマー',
    lead: '時間を選んでワンタップ。いくつでも同時に動かせます。',
    sections: [
      { h: '時間の決め方は 3 通り', body: ['1. ワンタップ: 1 分・3 分・5 分・10 分・15 分・30 分・1 時間のボタンを押すと、すぐに始まります。', '2. 時・分・秒を入れる: 「時間を決めてタイマーを作る」で 1 秒単位で決められます。名前と終了音も選べます。', '3. 時刻まで: 「10:45」のように終わる時刻を入れると、その時刻までを数えます。授業や会議の終わりに合わせるときに便利です。'] },
      { h: '終わったときのお知らせ', body: ['終了音は電子音・ベル・チャイム・目覚まし・やさしい音の 5 種類。鳴らす長さ（1 回〜60 秒）と音量は「設定」で変えられます。スマホは振動も（対応端末）。通知を許可すると、別のアプリを見ていても知らせます。'] },
    ],
    steps: ['プリセットを押すか、時間を入れて「スタート」', '名前をタップすると名前を変えられる', '終わったら「止める」。「+1分」で延長'],
    faq: [...COMMON_TIMER_FAQ, FAQ_SHARE, FAQ_KEY],
    tables: [],
    priority: '0.9',
  },
  minuteTimer({ id: '1pun', min: 1, read: '60 秒', uses: [['歯みがき・うがい', '1 分ずつ場所を変えて'], ['スピーチの練習', '1 分で話す量の確認に'], ['プランク', '体幹トレーニングの定番'], ['ドリップの蒸らし', '30 秒〜1 分の目安に']] }),
  minuteTimer({ id: '3pun', min: 3, read: '180 秒', uses: [['カップ麺', '多くは 3 分（表示を確認）'], ['紅茶を蒸らす', 'リーフティーは 2〜3 分が目安'], ['半熟の温泉卵の余熱', 'レシピに合わせて'], ['3 分間スピーチ', '朝礼・授業の発表に']], extraFaq: [{ q: 'カップ麺に使えますか？', a: '使えます。お湯を注いだら「スタート」。5 分のものは「5分」のボタンを押してください。複数作るときは、それぞれ名前をつけて同時に数えられます。' }], priority: '0.95' }),
  minuteTimer({ id: '5fun', min: 5, read: '300 秒', uses: [['5 分休憩', '勉強・作業の合間に'], ['太めのカップ麺・パスタ', '表示の時間に合わせて'], ['小テスト', '授業の確認テストに'], ['ストレッチ', '5 分だけ体を動かす']] }),
  minuteTimer({ id: '10pun', min: 10, read: '600 秒', uses: [['10 分の休憩・仮眠', '短い仮眠は 10〜20 分が目安'], ['グループワーク', '授業・研修の話し合いに'], ['掃除', '1 か所 10 分と決めて'], ['ゆで卵（固ゆで）', '沸騰してから 10〜12 分が目安']] }),
  minuteTimer({ id: '30pun', min: 30, read: '1800 秒', uses: [['勉強・作業の集中', '30 分ごとに区切る'], ['ゲーム・動画の時間', '子どもとの約束に'], ['煮込み料理', '火にかけたまま忘れないように'], ['会議', '30 分で終わらせる']] }),
  {
    id: 'kitchen',
    path: 'kitchen/',
    name: 'キッチンタイマー',
    init: 'v=timer',
    title: 'キッチンタイマー｜パスタ・ゆで卵・煮込みを同時に（無料・音と全画面）｜Tokei',
    description: '料理に使えるキッチンタイマー。パスタ・ゆで卵・煮物など複数を名前つきで同時に。+1分の延長、大きな表示、手がふさがっていても見やすい全画面。ゆで時間の目安表つき。',
    h1: 'キッチンタイマー',
    lead: 'パスタは 9 分、卵は 7 分——複数の料理を名前つきで同時に数えます。',
    sections: [
      { h: '料理での使い方', body: ['「時間を決めてタイマーを作る」で、名前（例: パスタ）と時間を入れて「スタート」。続けて別の料理も追加できます。終わったものは音と「時間です」の表示でわかります。', '濡れた手でも押しやすいよう、ボタンは大きくしています。「全画面」にすると離れた場所からも残り時間が見えます。計測中は画面が消えないようにできます（対応ブラウザ）。'] },
    ],
    steps: ['名前（例: パスタ）と時間を入れて「スタート」', 'ほかの料理も同じように追加する', '鳴ったら「止める」。もう少し、なら「+1分」'],
    faq: [{ q: 'ゆで時間の目安は？', a: '下の表は一般的な目安です。麺や卵の大きさ、火の強さ、袋の表示で変わるので、表示の時間を優先してください。' }, ...COMMON_TIMER_FAQ],
    tables: [
      {
        caption: 'ゆで時間の目安（一般的な例）',
        head: ['食材', '時間の目安', 'メモ'],
        rows: [
          ['スパゲッティ（1.6 mm）', '7〜9 分', '袋の表示どおりが基本'],
          ['半熟卵', '6〜7 分', '沸騰したお湯に入れてから'],
          ['固ゆで卵', '10〜12 分', '沸騰したお湯に入れてから'],
          ['そうめん', '1〜2 分', ''],
          ['冷凍うどん', '1〜2 分', ''],
          ['そば（乾麺）', '4〜6 分', ''],
          ['ブロッコリー', '1〜2 分', '小房に分けて'],
          ['ほうれん草', '30 秒〜1 分', ''],
        ],
        note: '目安です。食材・量・火加減で変わります。',
      },
    ],
    priority: '0.9',
  },
  {
    id: 'countdown',
    path: 'countdown/',
    name: 'カウントダウンタイマー',
    init: 'v=timer',
    title: 'カウントダウンタイマー｜残り時間・指定の時刻までを大きく表示（無料）｜Tokei',
    description: '残り時間を数えるカウントダウンタイマー。時・分・秒の指定や「15:00 まで」の時刻指定、全画面の大きな表示、終了音。イベント・授業・試験・休み時間に。',
    h1: 'カウントダウンタイマー',
    lead: '「あと何分」をはっきり見せる。時刻を入れれば、その時刻までを数えます。',
    sections: [
      { h: '時刻まで数える', body: ['「決まった時刻まで（カウントダウン）」に終わる時刻を入れて「この時刻まで数える」を押すと、いまからその時刻までの残りを数えます。休み時間の終わりや、イベントの開始までに。', '共有 URL の末尾を「?at=15:00」にすると、開いた人の画面でも 15:00 までのカウントダウンが始まります。'] },
    ],
    steps: ['時間を入れて「スタート」、または終わる時刻を入れて「この時刻まで数える」', '「全画面」で大きく表示する', '0 になると音でお知らせ。過ぎた時間も数える'],
    faq: [{ q: '0 になったあとはどうなりますか？', a: '音が鳴り、「+00:12」のように過ぎた時間を数え続けます。「止める」を押すと元に戻ります。' }, ...COMMON_TIMER_FAQ, FAQ_SHARE],
    tables: [],
    priority: '0.8',
  },
  {
    id: 'stopwatch',
    path: 'stopwatch/',
    name: 'ストップウォッチ',
    init: 'v=sw',
    title: 'ストップウォッチ｜1/100秒・ラップとスプリット・記録の保存とCSV（無料）｜Tokei',
    description: 'ブラウザで使える無料のストップウォッチ。1/100 秒表示、ラップ・スプリット（通算）、最速・最遅の表示、記録の保存と CSV 書き出し、全画面表示、キーボード操作（スペース・L）。',
    h1: 'ストップウォッチ',
    lead: 'スタート・ラップ・ストップ。ラップは最速と最遅に印がつきます。',
    sections: [
      { h: 'ラップとスプリット', body: ['ラップは「その 1 周にかかった時間」、スプリットは「スタートからの通算」です。ランニングや水泳の 1 周ごと、作業の工程ごとの時間をはかるのに使います。', '止めたあと「いまの記録を保存」で名前をつけて保存でき、「CSV で保存」で Excel などに読み込めます（最大 50 件、この端末だけに保存）。'] },
    ],
    steps: ['「スタート」（スペースキー）で計測開始', '「ラップ」（L キー）で区切る', '「ストップ」で止め、必要なら名前をつけて保存'],
    faq: [
      { q: '画面を閉じても計測は続きますか？', a: 'このページを再び開くと、続きから表示します。スタートした時刻を覚えていて、その差で計算しているためです（同じ端末・同じブラウザのとき）。' },
      { q: 'どのくらい正確ですか？', a: '端末の時計で 1/1000 秒単位まで記録し、1/100 秒で表示します。表示の更新や画面のタップのわずかな遅れはあるので、公式の競技記録には専用の計時器をお使いください。' },
      FAQ_KEY,
      FAQ_FREE,
    ],
    tables: [],
    priority: '0.9',
  },
  {
    id: 'interval',
    path: 'interval/',
    name: 'インターバルタイマー（タバタ式・HIIT）',
    init: 'v=iv&preset=tabata',
    title: 'インターバルタイマー｜タバタ式 20秒×8・HIIT・回数と休憩を自由に（無料）｜Tokei',
    description: '筋トレ・HIIT・タバタ式トレーニング用のインターバルタイマー。運動と休憩の時間・回数・準備・長い休憩・クールダウンを設定、3・2・1 の合図と切り替えの音、全画面表示。',
    h1: 'インターバルタイマー（タバタ式・HIIT）',
    lead: '最初からタバタ式（準備 10 秒・運動 20 秒・休憩 10 秒 × 8 回）が入っています。',
    sections: [
      { h: 'タバタ式とは', body: ['20 秒の全力運動と 10 秒の休憩を 8 回くり返す、合計 4 分のトレーニングです。短い時間で心肺に強い負荷をかけるので、体調に合わせて無理のない範囲で行ってください。', '運動の始まりの 3 秒前から「ポッ・ポッ・ポッ」と合図が鳴り、運動と休憩で音が変わるので、画面を見なくても切り替わりがわかります。'] },
      { h: '自分のメニューを作る', body: ['運動・休憩の時間、回数、最初の準備、何回ごとの長い休憩、最後のクールダウンを自由に決められます。「共有」でメニューを URL にして送れます。'] },
    ],
    steps: ['メニューを選ぶか、運動・休憩・回数を入れる', '「スタート」を押す（準備のカウントダウンから）', '音の合図にあわせて運動と休憩をくり返す'],
    faq: [
      { q: 'タバタ式の合計時間は？', a: '運動 20 秒 × 8 回と休憩 10 秒 × 7 回で 3 分 50 秒、最初の準備 10 秒を入れてちょうど 4 分です（最後の休憩は入れていません）。' },
      { q: '途中で区間を飛ばせますか？', a: '「次へ」で次の区間に進めます。一時停止して、あとから再開することもできます。' },
      FAQ_BG,
      FAQ_SOUND,
    ],
    tables: [{ caption: 'タバタ式の流れ', head: ['区間', '開始', '長さ'], rows: tabataRows() }],
    priority: '0.9',
  },
  {
    id: 'pomodoro',
    path: 'pomodoro/',
    name: 'ポモドーロタイマー',
    init: 'v=pomo',
    title: 'ポモドーロタイマー｜25分集中＋5分休憩・4回ごとに長い休憩（無料）｜Tokei',
    description: '勉強・仕事に使えるポモドーロタイマー。25 分集中と 5 分休憩をくり返し、4 回目のあとに 15 分の長い休憩。時間の変更、50 分集中モード、音と通知、残り時間をタブに表示。',
    h1: 'ポモドーロタイマー',
    lead: '25 分集中して 5 分休む。4 回で 1 セット、最後に 15 分の長い休憩です。',
    sections: [
      { h: 'ポモドーロ・テクニック', body: ['作業を 25 分ごとに区切り、間に短い休憩をはさむ時間の使い方です。区切りがあることで始めやすく、疲れる前に休めます。', '集中 50 分・休憩 10 分のメニューも選べます。時間は自由に変えられ、タブの名前に残り時間が出るので、別のタブで作業していても確認できます。'] },
    ],
    steps: ['「スタート」で 25 分の集中が始まる', '音が鳴ったら 5 分休憩（自動で切り替わる）', '4 回目のあとは 15 分の長い休憩'],
    faq: [
      { q: '休憩のあと自動で次の集中が始まりますか？', a: '始まります。止めたいときは「一時停止」を押してください。' },
      { q: '別のタブで作業していても使えますか？', a: '使えます。タブの名前に残り時間が出て、切り替えの音も鳴ります。通知を許可すると、休憩の終わりも通知でお知らせします（タイマーの終了時）。' },
      FAQ_BG,
      FAQ_FREE,
    ],
    tables: [{ caption: 'ポモドーロの 1 セット（4 回）', head: ['区間', '開始', '長さ'], rows: pomoRows() }],
    priority: '0.85',
  },
  {
    id: 'presentation',
    path: 'presentation/',
    name: 'プレゼンタイマー',
    init: 'v=pres&t=10m&y=3m&rd=1m',
    title: 'プレゼンタイマー｜残り時間で黄→赤、時間超過も表示・ベルつき（無料）｜Tokei',
    description: '発表・プレゼン・会議用のタイマー。全画面の大きな表示、残り時間で黄色→赤に変わる、時間超過を数える、予鈴・残り 1 分・終了のベル。プロジェクター・黒板向けの配色も。',
    h1: 'プレゼンタイマー',
    lead: '持ち時間 10 分・残り 3 分で黄色・残り 1 分で赤。全画面にして発表者に見せられます。',
    sections: [
      { h: '色とベル', body: ['残り時間が設定した時間を下回ると黄色、さらに少なくなると赤に変わり、0 を過ぎると「+00:30」のように超過時間を数えます。学会や研究発表のベル（予鈴 1 回・終了 2 回）にならって、黄色になったとき 1 回、終了で 2 回鳴らします。残り 1 分の合図も鳴らせます。', '配色は標準・黒板（緑地に白）・プロジェクター（黒地）・ホワイトボード（白地）から選べます。'] },
    ],
    steps: ['持ち時間と、黄色・赤にする残り時間を決める', '「全画面」を押して画面を発表者に向ける', '「スタート」（スペースキー）で開始'],
    faq: [
      { q: '全画面で広告は出ますか？', a: '出ません。全画面の表示には時間とボタンだけを出します。' },
      { q: '時間超過のときはどうなりますか？', a: '赤い表示のまま「+01:23」のように超過時間を数え続けます。' },
      FAQ_KEY,
      FAQ_SOUND,
    ],
    tables: [],
    priority: '0.85',
  },
  {
    id: 'jikan-gire',
    path: 'jikan-gire/',
    name: '授業・試験の残り時間表示',
    init: 'v=pres&t=50m&y=10m&rd=5m&s=board',
    title: '授業・試験の残り時間表示｜黒板・プロジェクターに大きく、時間切れを色と音で（無料）｜Tokei',
    description: '授業・試験・会議の時間切れを知らせるタイマー。教室のプロジェクターや電子黒板に大きく表示、残り 10 分で黄・5 分で赤、時間切れで音と超過表示。黒板向けの配色つき。',
    h1: '授業・試験の残り時間表示',
    lead: '50 分の授業・試験向け。残り 10 分で黄色、5 分で赤、時間切れで音が鳴ります。',
    sections: [
      { h: '教室での使い方', body: ['パソコンをプロジェクターや電子黒板につなぎ、「全画面」を押すと、教室の後ろからでも読める大きさで残り時間を表示します。配色は黒板（緑地に白）が初期設定です。', '試験時間・小テスト・グループワーク・休み時間など、時間は自由に変えられます。終わる時刻に合わせたいときは「タイマー」の「決まった時刻まで」も使えます。'] },
    ],
    steps: ['持ち時間（例: 50 分）を決める', '「全画面」でプロジェクターに大きく映す', '「スタート」。時間切れで音が鳴り、超過も数える'],
    faq: [
      { q: 'パソコンがスリープしませんか？', a: '計測中と全画面のときは、対応するブラウザ（Chrome・Edge など）で画面を消さないようにしています。念のためパソコンの省電力の設定も確かめてください。' },
      { q: '時計（いまの時刻）も出せますか？', a: '「時計」の画面の「全画面の時計」で、大きなデジタル時計を表示できます。' },
      FAQ_BG,
      FAQ_FREE,
    ],
    tables: [],
    priority: '0.8',
  },
  {
    id: 'clock',
    path: 'clock/',
    name: 'デジタル時計（全画面）',
    init: 'v=clock',
    title: 'デジタル時計｜秒まで大きく全画面表示・日本時間（無料）｜Tokei',
    description: '秒まで表示する大きなデジタル時計。全画面で教室・会議室・受付に。12 時間制・24 時間制、日付と曜日。この端末の時計にもとづく日本標準時（JST）。',
    h1: 'デジタル時計（全画面）',
    lead: 'いまの時刻を秒まで大きく。「全画面の時計」で画面いっぱいに表示します。',
    sections: [
      { h: '日本標準時と端末の時計', body: ['日本標準時（JST）は協定世界時（UTC）より 9 時間進んだ時刻で、情報通信研究機構（NICT）が決めています。この時計はインターネットで時刻を問い合わせず、表示している端末の時計をもとにしています。', 'スマホやパソコンの「日付と時刻を自動で設定」がオンなら、ふつうは 1 秒以内の誤差です。秒単位で合わせたいときは、端末の自動設定を確かめてください。'] },
    ],
    steps: ['このページを開くと、いまの時刻が出る', '「全画面の時計」で画面いっぱいに表示', '12 時間制（午前・午後）にも切り替えられる'],
    faq: [
      { q: '表示されている時刻は正確ですか？', a: 'この端末の時計と同じです。端末が自動で時刻を合わせていれば、ほぼ正確です。' },
      { q: '画面が消えないようにできますか？', a: '全画面のときは、対応するブラウザで画面を消さないようにしています。' },
      FAQ_FREE,
    ],
    tables: [],
    priority: '0.7',
  },
  {
    id: 'world-clock',
    path: 'world-clock/',
    name: '世界時計（時差）',
    init: 'v=world',
    title: '世界時計｜日本との時差・現地の日付とサマータイムを一覧（無料）｜Tokei',
    description: 'ニューヨーク・ロンドン・パリ・シドニーなど世界の都市の現在時刻と日本との時差、前日・翌日の違い、サマータイムを一覧表示。都市の追加・並べ替え、URL で共有。',
    h1: '世界時計（時差）',
    lead: '世界の都市のいまの時刻と、日本との時差・日付の違いがひと目でわかります。',
    sections: [
      { h: '時差とサマータイム', body: ['時差は「いまこの瞬間」のもので、アメリカ・ヨーロッパ・オーストラリアなどのサマータイム（夏時間）も自動で含みます。たとえばニューヨークは冬は日本より 14 時間遅れ、夏は 13 時間遅れです。', '都市は 40 以上から追加でき、↑で並べ替えられます。海外の取引先との会議や、家族・友人への連絡の時間合わせに。'] },
    ],
    steps: ['「都市を追加」で都市を選ぶ', 'それぞれの現在時刻・時差・日付（前日・翌日）を確認', '「共有」で同じ一覧の URL を送れる'],
    faq: [
      { q: '日本とニューヨークの時差は？', a: '冬（標準時）は日本が 14 時間進んでいて、3 月中旬〜11 月上旬のサマータイムの間は 13 時間です。' },
      { q: '日本とロンドンの時差は？', a: '冬は 9 時間、3 月末〜10 月末のサマータイムの間は 8 時間、日本が進んでいます。' },
      FAQ_FREE,
    ],
    tables: [{ caption: '日本との時差（日本より進んでいれば +）', head: ['都市', '1 月ごろ', '7 月ごろ'], rows: worldRows(), note: '各国の夏時間の制度にもとづく目安です。切り替えの時期は国によって違います。' }],
    priority: '0.8',
  },
  {
    id: 'jihou',
    path: 'jihou/',
    name: '時報',
    init: 'v=jihou',
    title: '時報｜毎正時・30分ごとに「ポッ・ポッ・ポッ・ポーン」（無料）｜Tokei',
    description: '指定した間隔（1 時間・30 分・15 分・10 分・5 分・1 分）で時報を鳴らす。ポッ・ポッ・ポッ・ポーンの音、次の時報の時刻と読み上げ文の表示。日本標準時と端末の時計についての注意つき。',
    h1: '時報',
    lead: '間隔を選ぶと、その時刻ちょうどに「ポッ・ポッ・ポッ・ポーン」と鳴らします。',
    sections: [
      { h: '時報のしくみと注意', body: ['ちょうどの時刻の 3 秒前から 1 秒ごとに短い音、ちょうどに長い音を鳴らします。電話の時報（117）などと同じ形です。', '時刻はこの端末の時計がもとです。端末の時計がずれていると、時報もずれます。時報はこのページを開いている間だけ鳴ります。'] },
    ],
    steps: ['「鳴らす間隔」を選ぶ（毎正時・30 分ごとなど）', '「音を試す」で音量を確かめる', 'ページを開いたままにしておく'],
    faq: [
      { q: '正確な日本標準時ですか？', a: 'この端末の時計にもとづきます。日本標準時は NICT が決めていて、多くの端末は自動で合わせています。端末の時刻の自動設定がオンか確かめてください。' },
      { q: '画面を消しても鳴りますか？', a: 'スマホでは画面を消すとブラウザが止まり、鳴らないことがあります。計測中に画面を消さない設定を使うか、パソコンでお使いください。' },
      FAQ_SOUND,
    ],
    tables: [],
    priority: '0.7',
  },
];

export const ALL_PAGES: Page[] = [TOP, ...LANDINGS];

export const LEGAL_PAGES = [
  { path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}の利用規約です。`, priority: '0.3' },
  { path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}のプライバシーポリシーです。入力内容はサーバーに送信せず、端末のブラウザ内にのみ保存します。`, priority: '0.3' },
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
    `<meta property="og:image:alt" content="${SITE_NAME} タイマー・ストップウォッチ・時計">`,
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
      name: `${p.id === 'top' ? 'タイマー' : p.name}の使い方`,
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
  const rows = t.rows
    .filter((r) => r.length)
    .map((r) => `<tr>${r.map((c, j) => (j === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`)
    .join('');
  return `<div class="quick-wrap" role="region" aria-labelledby="qt-${i}" tabindex="0"><table class="quick"><caption id="qt-${i}">${esc(t.caption)}</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>${t.note ? `<p class="quick-note">${esc(t.note)}</p>` : ''}`;
}

/** 説明・表・使い方・FAQ・用途別リンク（JS なしでも読める静的 HTML） */
export function seoBodyHtml(p: Page, base: string, appsRoot: string = DEFAULT_APPS_ROOT): string {
  const sections = p.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n');
  const tables = p.tables.length ? `<section class="seo-block" aria-labelledby="quick-h"><h2 id="quick-h">早見表</h2>${p.tables.map(tableHtml).join('')}</section>` : '';
  const steps = p.steps.map((s) => `<li>${esc(s)}</li>`).join('');
  const faq = p.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  const links = ALL_PAGES.filter((x) => x.id !== p.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'タイマー（トップ）' : x.name)}</a></li>`)
    .join('');
  return `${sections}
${tables}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="note-h">
  <h2 id="note-h">ご注意（端末の時計・入力内容は送信しません）</h2>
  <p>時刻と時間はこの端末の時計をもとに計算しています。スマホで画面を消したりブラウザを閉じたりすると、音や通知が届かないことがあります。試験・調理・服薬など大切な場面では、画面をつけたまま使い、ほかの方法でも時間を確かめてください。</p>
  <p>計算はブラウザの中だけで行い、入力した時間・名前・記録は外部に送信しません。設定や記録は端末のブラウザ（localStorage）にだけ保存されます。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">用途別のタイマー・時計</h2>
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
      <li><a href="${base}3pun/">3分タイマー</a></li>
      <li><a href="${base}stopwatch/">ストップウォッチ</a></li>
      <li><a href="${base}presentation/">プレゼンタイマー</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="disclaimer">時刻はこの端末の時計がもとです。入力した内容は外部に送信しません。</p>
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
