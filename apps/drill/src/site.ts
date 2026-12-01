/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Drill';
export const APP_NAME_JA = 'どりる';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/drill/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Drill';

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
  /** 開いたときの単元・レベル・ならべ方・学年 */
  topic: string;
  level?: string;
  layout?: 'expr' | 'hissan';
  grade?: number;
  sections: Section[];
  steps: string[];
  faq: Faq[];
  priority: string;
};

const F = {
  free: { q: '無料で使えますか？ 登録は必要ですか？', a: '無料で使えます。会員登録・ログイン・アプリのインストールは不要です。パソコン・スマホ・タブレットのブラウザで開くだけで、何枚でもプリントを作って印刷できます。' },
  print: { q: '印刷や PDF にするには？', a: '「印刷・PDF」ボタンを押すと、ブラウザの印刷画面が開きます。プリンターで印刷するか、送信先で「PDF に保存」を選ぶと PDF になります。紙面は A4・B5 の実寸（mm）で作っているので、倍率は「100%」のままで印刷してください。' },
  answer: { q: '答えのページはつきますか？', a: '「答えのページをつける」をオンにすると、問題のページのあとに、同じ並びで答えを赤字で入れたページが続きます。丸つけがすぐにできます。' },
  seed: { q: '同じプリントをもう一度作れますか？', a: '作れます。プリントの下に小さく印刷される「シード」を入力すると、同じ設定なら同じ問題が作られます。共有 URL やお気に入りの設定にもシードが入ります。「新しい問題」を押すと別の問題になります。' },
  privacy: { q: '入力した内容はどこかに送信されますか？', a: '送信されません。問題はお使いの端末のブラウザの中で作り、設定・記録・お気に入りは端末のブラウザ（localStorage）にだけ保存します。名前の欄は紙に手で書く欄で、画面で入力することはありません。' },
  grade: { q: '学年の目安は何をもとにしていますか？', a: '文部科学省「小学校学習指導要領（平成29年告示）」算数の学年ごとの内容を参考に、レベルに「1年」「2年」などの目安をつけています。教科書や学校によって習う順番が違うことがあるので、お子さんの進み具合に合わせて選んでください。' },
  screen: { q: 'スマホやタブレットで解けますか？', a: '「画面で解く」を押すと、画面で答えを入力して自動で答え合わせができます。タイム・連続日数・苦手な問題が記録され、まちがえた問題だけをもう一度練習できます。' },
  daily: { q: '毎日ちがう問題にできますか？', a: '「今日の問題」を押すと、その日の日付から問題を作ります。毎日ちがう問題になり、同じ日なら別の端末でも同じ問題になるので、きょうだいや教室で同じプリントを使えます。' },
};
const COMMON: Faq[] = [F.free, F.print, F.answer, F.seed, F.privacy];

const PRIVACY_STEP = '印刷・PDF で紙にするか、「画面で解く」で答え合わせ';

export const TOP: Page = {
  id: 'top',
  path: '',
  name: 'トップ',
  topic: 'add',
  title: '計算プリント無料作成｜たし算・ひき算・九九・わり算・分数・時計・お金・漢字マス｜Drill',
  description:
    '小学生の計算プリント・学習プリントを無料で作成して印刷。たし算・ひき算（くり上がり指定）、九九、わり算（あまり）、筆算、小数・分数、□の式、文章題、時計の読み方、お金の計算、単位の換算、漢字・ひらがなのマス目練習。答えのページつき、画面で解いて自動採点も。登録不要。',
  h1: '計算ドリル・学習プリントを、無料でつくって印刷。',
  lead: 'たし算から分数、時計・お金・漢字のマス目まで。学年の目安から選んで、答えつきで A4・B5 に印刷。画面で解けば自動で丸つけ。',
  sections: [
    {
      h: '14 種類のプリントを、学年に合わせて',
      body: [
        'Drill（どりる）は、小学生の計算ドリル・学習プリントを作る無料のツールです。たし算・ひき算・九九・かけ算・わり算・小数・分数・□を使った式・文章題・時計の読み方・お金の計算・数の大小・単位の換算・漢字やひらがなのマス目練習を、問題数・難しさ・紙の大きさを選んで何枚でも作れます。',
        'くり上がり・くり下がりのあり／なし、九九の段、わり算のあまり、筆算にするかどうかなど、つまずきやすいところだけを集中して練習できます。レベルには、文部科学省の学習指導要領を参考にした学年の目安がついています。',
      ],
    },
    {
      h: '印刷しても、画面で解いても',
      body: [
        '紙面は A4・B5 の実寸で作り、名前・日付・点数の欄と、答えのページをつけられます。ブラウザの印刷から PDF にも保存できます。',
        '「画面で解く」では、スマホ・タブレット・パソコンで答えを入力すると自動で答え合わせ。タイム・連続日数・苦手な問題が記録され、まちがえた問題だけをもう一度練習できます。「今日の問題」で毎日ちがうプリントにすれば、毎日の習慣づくりにも。',
      ],
    },
  ],
  steps: ['上のタブでプリントの種類（たし算・九九・時計など）を選ぶ', 'レベル（学年の目安）と問題数・紙の大きさを決める', 'プレビューを確かめて「印刷・PDF」', PRIVACY_STEP],
  faq: [...COMMON, F.grade, F.screen, F.daily],
  priority: '1.0',
};

type L = Omit<Page, 'priority'> & { priority?: string };

const LANDINGS_RAW: L[] = [
  {
    id: 'tashizan',
    path: 'tashizan/',
    name: 'たし算プリント',
    topic: 'add',
    level: 'add-1b',
    title: 'たし算プリント無料｜くり上がりあり・なしを選べる・答えつき｜Drill',
    description: '1年生の 1 けたのたし算から、2 けた・3 けた・4 けたのたし算まで、くり上がりのあり／なしを選んで無料でプリントを作成・印刷。筆算にもでき、答えのページつき。画面で解いて自動採点もできます。',
    h1: 'たし算プリント（くり上がりあり・なし）',
    lead: '「くり上がりなし」「くり上がりあり」を選んで、苦手なところだけを集中して。筆算にも、答えのページにも対応。',
    sections: [
      { h: 'くり上がりを選べるから、つまずきに合わせられる', body: ['たし算でつまずきやすいのは「くり上がり」です。Drill では、どの位でも繰り上がらない問題だけ、必ずどこかの位で繰り上がる問題だけ、両方まぜた問題を選べます。たされる数・たす数のけた数も 1〜4 けたで自由に決められます。', '1 年生の「1 けた＋1 けた（くり上がりなし）」から始めて、「くり上がりあり」、2 年生の 2 けたの筆算、3 年生の 3 けた・4 けたへと進められます。'] },
      { h: '筆算のプリントにもできる', body: ['「ひっ算」を選ぶと、位をそろえたマス目つきの筆算の形で印刷します。答えのページも筆算の形で、答えの数字が赤で入ります。'] },
    ],
    steps: ['レベル（1けた＋1けた など）を選ぶ', 'くり上がりの「あり／なし」とけた数を決める', '問題数と紙を選んで印刷', '答えのページで丸つけ（または画面で解く）'],
    faq: [{ q: '「くり上がりなし」は本当にくり上がりませんか？', a: 'はい。一の位・十の位…のどの位でも、たした数が 10 以上にならない問題だけを作ります。自動テストで、たくさんの乱数のシードについて条件を満たすことを確かめています。' }, ...COMMON],
  },
  {
    id: 'hikizan',
    path: 'hikizan/',
    name: 'ひき算プリント',
    topic: 'sub',
    level: 'sub-1b',
    title: 'ひき算プリント無料｜くり下がりあり・なし・十いくつ−1けた・筆算｜Drill',
    description: '1年生の十いくつ−1けた（くり下がり）から、2けた・3けた・4けたのひき算まで、くり下がりのあり／なしを選んで無料で作成・印刷。答えは 0 以上、答えのページつき。筆算・画面で解く自動採点にも対応。',
    h1: 'ひき算プリント（くり下がりあり・なし）',
    lead: '十いくつ − 1 けたの「くり下がり」から、4 けたの筆算まで。答えがマイナスになる問題は出ません。',
    sections: [
      { h: '1 年生の「くり下がり」を集中して', body: ['ひき算の最初の山場は、13 − 8 のような「十いくつ − 1 けた」のくり下がりです。このレベルでは、一の位どうしでは引けない問題だけを作ります。「まぜて」を選ぶと、くり下がりのある問題とない問題がまざります。', '2 年生以降は、ひかれる数・ひく数のけた数と、くり下がりのあり／なしを自由に組み合わせられます。'] },
    ],
    steps: ['レベル（十いくつ − 1けた など）を選ぶ', 'くり下がりの「あり／なし」とけた数を決める', '問題数と紙を選んで印刷', '答えのページで丸つけ'],
    faq: [{ q: '答えがマイナスになる問題は出ますか？', a: '出ません。ひかれる数がひく数より大きい（または等しい）問題だけを作ります。' }, ...COMMON],
  },
  {
    id: 'kuku',
    path: 'kuku/',
    name: '九九プリント',
    topic: 'kuku',
    level: 'kuku-all',
    title: '九九プリント無料｜段を選んで・ばらばら／じゅんばん・答えつき｜Drill',
    description: '九九の練習プリントを無料で作成・印刷。1〜9 の段を自由に選び、ばらばら（ランダム）・じゅんばん・ぎゃく順で出題。答えのページつき。画面で解いてタイムを計れば、苦手な段もわかります。',
    h1: '九九プリント（段を選べる）',
    lead: '覚えたい段だけ、ばらばらに。タイムを計って、苦手な段を見つけられます。',
    sections: [
      { h: '覚えた段から、少しずつ', body: ['2 年生で習う九九は、段ごとに覚えていくのが基本です。Drill では、練習したい段だけにチェックを入れて、じゅんばん（2×1, 2×2…）、ぎゃく（2×9, 2×8…）、ばらばらのどれかで出題できます。', '全部の段を覚えたら「ぜんぶのだん（ばらばら）」で仕上げ。「画面で解く」で答え合わせをすると、段ごとの正答率が記録され、苦手な段がひと目でわかります。'] },
    ],
    steps: ['練習する段を選ぶ（2・5 の段 など）', 'ならび（ばらばら／じゅんばん／ぎゃく）を選ぶ', '印刷するか「画面で解く」でタイムを計る', '苦手な段を記録で確かめて、もう一度'],
    faq: [{ q: '同じ問題ばかり出ませんか？', a: '1 枚のプリントの中では、できるだけ同じ問題が重ならないように作ります。段が少なく問題数が多いときは、全部の組み合わせを出したあとで同じ問題がもう一度出ます。' }, F.screen, ...COMMON],
  },
  {
    id: 'kakezan',
    path: 'kakezan/',
    name: 'かけ算プリント',
    topic: 'mul',
    level: 'mul-21',
    layout: 'hissan',
    title: 'かけ算プリント無料｜2けた×1けた・3けた×2けたの筆算｜Drill',
    description: '2けた×1けた、3けた×1けた、2けた×2けた、3けた×2けたのかけ算プリントを無料で作成・印刷。筆算のマス目つきで、答えのページは部分積（途中の計算）まで表示。横の式にも切り替えられます。',
    h1: 'かけ算プリント（2けた以上・筆算）',
    lead: '3 年生の 2 けた × 1 けたから、2 けたをかける筆算まで。答えのページは途中の計算も入ります。',
    sections: [
      { h: '筆算の途中の計算まで答えに', body: ['2 けたをかける筆算では、一の位をかけた答えと十の位をかけた答え（部分積）を書いてからたします。答えのページでは、この途中の計算も赤字で入るので、どこで間違えたかがわかります。', '九九の練習は「九九」のタブで、段を選んで作れます。'] },
    ],
    steps: ['レベル（2けた×1けた など）を選ぶ', '「ひっ算」か「横の式」を選ぶ', '問題数と紙を選んで印刷', '答えのページで途中の計算も確かめる'],
    faq: [...COMMON],
  },
  {
    id: 'warizan',
    path: 'warizan/',
    name: 'わり算プリント',
    topic: 'div',
    level: 'div-k1',
    title: 'わり算プリント無料｜あまりあり・なし・筆算・答えつき｜Drill',
    description: 'わり算のプリントを無料で作成・印刷。九九でとけるわり算、あまりのあるわり算、2けた÷1けた・3けた÷2けたの筆算まで。「わり切れる」「あまりあり」「まぜて」を選べます。答えのページつき。',
    h1: 'わり算プリント（あまりあり・なし）',
    lead: '「わり切れる」だけ、「あまりあり」だけ、まぜて。九九の範囲から、わり算の筆算まで。',
    sections: [
      { h: 'あまりの「あり・なし」を選べる', body: ['「わり切れる」を選ぶと、答えがぴったり整数になる問題だけを作ります。「あまりあり」は必ずあまりが出る問題で、あまりはわる数より小さくなります。「まぜて」では、あまりの欄に 0 と書く（何も書かない）問題もまざります。', '3 年生の「九九でとけるわり算」から、4 年生の「3けた÷2けた」の筆算まで、けた数を自由に決められます。'] },
    ],
    steps: ['レベル（あまりのあるわり算 など）を選ぶ', 'あまりの「わり切れる／あまりあり／まぜて」を決める', '「ひっ算」にするかを選んで印刷', '答えのページで丸つけ'],
    faq: [{ q: '「わり切れる」を選ぶと、必ずわり切れますか？', a: 'はい。答え（商）を先に決めて、わる数とかけた数をわられる数にしているので、必ずわり切れます。自動テストで、たくさんの乱数のシードについて確かめています。' }, ...COMMON],
  },
  {
    id: 'hissan',
    path: 'hissan/',
    name: '筆算プリント',
    topic: 'add',
    level: 'add-2c',
    layout: 'hissan',
    title: '筆算プリント無料｜たし算・ひき算・かけ算・わり算・小数の筆算｜Drill',
    description: '筆算の練習プリントを無料で作成・印刷。位をそろえたマス目つきで、たし算・ひき算（くり上がり・くり下がり指定）、かけ算（部分積つきの答え）、わり算、小数のたし算・ひき算（小数点をそろえる）に対応。',
    h1: '筆算プリント（マス目つき）',
    lead: '位をそろえたマス目で、たし算・ひき算・かけ算・わり算・小数の筆算。答えのページも筆算の形です。',
    sections: [
      { h: '位がずれないマス目つき', body: ['筆算のまちがいで多いのは、位がずれることです。Drill の筆算は 1 けたを 1 マスにして、一の位を右にそろえて並べます。小数のたし算・ひき算では小数点の位置をそろえます。', 'たし算・ひき算・かけ算・わり算・小数のタブで「ひっ算」を選ぶと、筆算のプリントになります。'] },
    ],
    steps: ['たし算・ひき算・かけ算・わり算・小数のどれかを選ぶ', '「ならべ方」で「ひっ算」を選ぶ', 'レベルと問題数を決めて印刷', '答えのページで丸つけ'],
    faq: [{ q: 'わり算の筆算もできますか？', a: 'できます。わる数・わられる数を「）」の形で並べ、答えのページでは商を上に、あまりを下に入れます。' }, ...COMMON],
  },
  {
    id: 'bunsuu',
    path: 'bunsuu/',
    name: '分数プリント',
    topic: 'frac',
    level: 'frac-5c',
    title: '分数プリント無料｜約分・通分・分数のたし算ひき算かけ算わり算｜Drill',
    description: '分数の計算プリントを無料で作成・印刷。同じ分母のたし算・ひき算（帯分数も）、約分、通分、ちがう分母のたし算・ひき算、分数のかけ算・わり算。答えは約分済みで答えのページつき。',
    h1: '分数プリント（約分・通分・四則計算）',
    lead: '3 年生の同じ分母のたし算から、6 年生の分数のわり算まで。答えはいつも約分した形です。',
    sections: [
      { h: '約分・通分の練習から', body: ['5 年生の分数のたし算・ひき算は「通分」と「約分」ができることが前提です。Drill では、約分だけ・通分だけのプリントも作れます。通分の答えは、2 つの分母の最小公倍数にそろえた形です。', '分数は分子・分母を上下に並べた形で印刷します。帯分数を使う設定にすると、問題と答えが帯分数で表されます。'] },
      { h: '画面で解くときの入力', body: ['「画面で解く」では「3/4」のように分子/分母で、帯分数は「1と2/3」のように入力します。約分していない答え（2/4 など）は不正解になります。'] },
    ],
    steps: ['レベル（約分・通分・ちがう分母のたし算 など）を選ぶ', '帯分数で表すかを決める', '印刷するか、画面で解く', '答えのページで丸つけ'],
    faq: [{ q: '答えは約分されていますか？', a: 'はい。答えのページの答えはすべて約分した形です。1 より大きいときは、設定に合わせて帯分数か仮分数で表します。' }, ...COMMON],
  },
  {
    id: 'shousuu',
    path: 'shousuu/',
    name: '小数プリント',
    topic: 'dec',
    level: 'dec-3a',
    title: '小数プリント無料｜小数のたし算・ひき算・かけ算・わり算・筆算｜Drill',
    description: '小数の計算プリントを無料で作成・印刷。3年生の小数のたし算・ひき算（1/10の位）、4年生の1/100の位・小数×整数・小数÷整数、5年生の小数×小数・小数÷小数。筆算は小数点をそろえて表示。',
    h1: '小数プリント（たし算・ひき算・かけ算・わり算）',
    lead: '小数点をそろえる筆算から、小数 × 小数まで。計算は整数で行うので、答えに誤差は出ません。',
    sections: [
      { h: '小数点の位置をそろえて', body: ['2.5 + 1.25 のように小数点以下のけた数がちがう問題もまぜて、小数点の位置をそろえる練習ができます。筆算では、小数点の位置をそろえてマスに並べます。', 'わり算は、わり切れる問題だけを作ります。'] },
    ],
    steps: ['レベル（小数のたし算 など）を選ぶ', '小数点以下のけた数と、横の式／筆算を選ぶ', '問題数を決めて印刷', '答えのページで丸つけ'],
    faq: [{ q: '答えの「3.50」は「3.5」と書けばいいですか？', a: '答えのページは「3.5」のように最後の 0 を消した形です。画面で解くときは「3.50」と入力しても正解になります。' }, ...COMMON],
  },
  {
    id: 'tokei',
    path: 'tokei/',
    name: '時計の読み方プリント',
    topic: 'clock',
    level: 'clock-1b',
    title: '時計の読み方プリント無料｜なん時・なん時半・5分・1分きざみ｜Drill',
    description: 'アナログ時計の読み方プリントを無料で作成・印刷。なん時・なん時半（1年生）、5分きざみ・1分きざみ（2年生）、○分後の時刻（3年生）。時計の絵は毎回ちがう時刻で、答えのページつき。',
    h1: '時計の読み方プリント',
    lead: 'なん時・なん時半から 1 分きざみまで。時計の針の絵は、時刻から正確な角度で描きます。',
    sections: [
      { h: '短い針の位置まで正確に', body: ['時計の読み方でまちがえやすいのは、短い針（時針）の位置です。2 時 50 分なら、短い針はほとんど 3 のところにあります。Drill の時計は、分に合わせて短い針も少しずつ進んだ正確な角度で描くので、本物の時計と同じように読む練習ができます。', '3 年生向けの「○分後の時こく」では、時計の時刻から 20 分後・1 時間 30 分後などの時刻を答えます。'] },
    ],
    steps: ['レベル（なん時半・5分きざみ など）を選ぶ', '「時計を読む」か「○分後の時こく」を選ぶ', '問題数を決めて印刷', '答えのページで丸つけ'],
    faq: [{ q: '時計の絵は印刷してもきれいですか？', a: '時計は図形（SVG）で描いているので、拡大しても線がぼやけません。プリンターの白黒印刷でも読みやすいよう、長い針と短い針は太さと長さを変えています。' }, ...COMMON],
  },
  {
    id: 'okane',
    path: 'okane/',
    name: 'お金の計算プリント',
    topic: 'money',
    level: 'money-2a',
    title: 'お金の計算プリント無料｜硬貨・お札を数える・おつり｜Drill',
    description: 'お金の計算プリントを無料で作成・印刷。1円〜500円玉の硬貨、1000円・5000円・10000円札の絵を数えて合計を答える問題と、おつりの問題。お金の絵は本物とは別の簡単な図です。答えのページつき。',
    h1: 'お金の計算プリント（いくら？・おつり）',
    lead: '硬貨とお札の絵を数えて「ぜんぶでいくら？」。おつりの問題も。',
    sections: [
      { h: '身近な「数」の練習に', body: ['お金を数えることは、10 や 100 のまとまりで数える練習になります。Drill では、1・5・10・50 円玉だけの 100 円までの問題から、500 円玉・お札をまぜた問題まで選べます。', 'お金の絵は、大きさ・色・数字で見分けられる簡単な図です。本物の硬貨・紙幣のデザインは使っていません。'] },
    ],
    steps: ['お金の種類（1〜50円玉・こうかぜんぶ・おさつも）を選ぶ', '「いくら？」か「おつり」を選ぶ', '問題数を決めて印刷', '答えのページで丸つけ'],
    faq: [{ q: '学年の目安は？', a: 'お金の計算は学習指導要領の独立した単元ではないため、数の計算の活用として、100 円までは 1 年生、1000 円までとおつりは 2 年生、お札をまぜた問題は 3 年生ごろを目安にしています。' }, ...COMMON],
  },
  {
    id: 'kanji-masu',
    path: 'kanji-masu/',
    name: '漢字練習プリント（マス目）',
    topic: 'masu',
    title: '漢字練習プリント無料｜マス目・なぞり書き・十字の補助線｜Drill',
    description: '漢字・ひらがな・カタカナの練習用マス目プリントを無料で作成・印刷。入力した文字をお手本と薄いなぞり書きで表示。マスの大きさ（12〜30mm）、縦書き・横書き、十字の補助線を選べます。',
    h1: '漢字・ひらがな練習プリント（マス目）',
    lead: '練習したい字を入れるだけ。お手本・なぞり書き・空きマスが並んだ練習プリントになります。',
    sections: [
      { h: '練習したい字だけで作る', body: ['お手本にしたい漢字・ひらがな・カタカナを入力すると、1 文字ごとに、最初のマスにお手本、続くマスに薄い字（なぞり書き）、残りのマスは空きマスとして並べます。テストでまちがえた字や、今週の新出漢字だけを練習できます。', 'マスの大きさは 12〜30mm、十字の補助線（点線）のあり／なし、縦書き・横書きを選べます。お手本の字は、お使いの端末の教科書体などのフォントで表示します。'] },
    ],
    steps: ['練習したい文字を入力する', 'マスの大きさ・なぞり書きの数・向きを決める', 'プレビューを確かめて印刷', '学校で習った字形と見くらべながら練習'],
    faq: [{ q: '学年別の漢字の一覧は入っていますか？', a: '入っていません。教科書の配当表をそのまま使うことはせず、練習したい字を入力して使う形にしています。漢字の学年配当は、学習指導要領の「学年別漢字配当表」をご確認ください。' }, { q: 'お手本の字の形は教科書と同じですか？', a: 'お使いの端末に入っているフォントで表示します。教科書体のフォントがある端末では教科書に近い形になりますが、とめ・はねなどが教科書と違うことがあります。' }, F.free, F.print, F.privacy],
  },
  {
    id: 'bunshoudai',
    path: 'bunshoudai/',
    name: '文章題プリント',
    topic: 'word',
    level: 'word-2a',
    title: '算数の文章題プリント無料｜たし算・ひき算・かけ算・わり算｜Drill',
    description: '算数の文章題プリントを無料で作成・印刷。たし算・ひき算（あわせて・のこり・ちがい）、かけ算、わり算（等分・包含）、あまりのあるわり算の短い文章題。「しき」と「こたえ」の欄つきで答えのページつき。',
    h1: '算数の文章題プリント',
    lead: '短い文章から式を立てる練習。「しき」と「こたえ」の欄つきです。',
    sections: [
      { h: '式を立てる練習に', body: ['文章題は、場面から「たし算かな？ひき算かな？」を考えることが大切です。Drill の文章題は、あわせて・ふえると・のこり・ちがい・同じ数ずつ・分けるなど、計算の意味ごとの短い文で作ります。', '文章は Drill のオリジナルです。数は毎回変わるので、何枚でも練習できます。'] },
    ],
    steps: ['レベル（たし算・ひき算、かけ算 など）を選ぶ', '数の大きさを決める', '印刷して「しき」と「こたえ」を書く', '答えのページで式も確かめる'],
    faq: [{ q: '答えのページに式も入りますか？', a: '入ります。「しき」の欄に式、「こたえ」の欄に答えと単位を赤字で入れます。' }, ...COMMON],
  },
];

const GRADE_TEXT: Record<number, { lead: string; body: string; level: string; topic: string; items: string }> = {
  1: { topic: 'add', level: 'add-1b', items: 'たし算・ひき算（くり上がり・くり下がり）、時計（なん時・なん時半）、数の大小、お金、ひらがなのマス目', lead: 'くり上がりのたし算、十いくつ − 1 けたのひき算、時計の読み方、ひらがなの練習まで。', body: '1 年生では、10 までの数の合成・分解をもとに、1 けたどうしのたし算・ひき算と、くり上がり・くり下がりのある計算を学びます。時計は「なん時」「なん時半」を読む練習から始めます。' },
  2: { topic: 'kuku', level: 'kuku-all', items: '九九、2 けたのたし算・ひき算の筆算、時計（5分・1分きざみ）、長さ・かさの単位、1000・10000 までの数', lead: '九九、2 けたの筆算、時計、長さ・かさの単位を、まとめて練習。', body: '2 年生では、かけ算九九、2 けたのたし算・ひき算の筆算、長さ（mm・cm・m）やかさ（mL・dL・L）の単位、時刻と時間を学びます。' },
  3: { topic: 'div', level: 'div-k1', items: 'わり算（あまり）、2・3 けたのかけ算の筆算、3・4 けたのたし算・ひき算、小数・分数のはじめ、□を使った式、重さ・時間の単位', lead: 'あまりのあるわり算、かけ算の筆算、小数・分数のはじめ、□を使った式。', body: '3 年生では、わり算（あまりのあるわり算を含む）、2 けた・3 けたのかけ算、小数（1/10 の位）や分数の意味とたし算・ひき算、□を使った式、重さ（g・kg・t）や時間（秒）を学びます。' },
  4: { topic: 'div', level: 'div-31', items: 'わり算の筆算（÷1けた・÷2けた）、小数のたし算・ひき算（1/100の位）、小数×÷整数、帯分数のたし算・ひき算、大きな数', lead: 'わり算の筆算、小数のかけ算・わり算、帯分数のたし算・ひき算。', body: '4 年生では、2 けた・3 けたをわるわり算の筆算、1/100 の位までの小数のたし算・ひき算、小数×整数・小数÷整数、同じ分母の分数（帯分数を含む）のたし算・ひき算、億・兆の大きな数を学びます。' },
  5: { topic: 'frac', level: 'frac-5c', items: '約分・通分、ちがう分母の分数のたし算・ひき算、小数×小数、小数÷小数、分数の大小', lead: '約分・通分と、ちがう分母の分数のたし算・ひき算、小数×小数・小数÷小数。', body: '5 年生では、小数×小数・小数÷小数、約分・通分と、分母のちがう分数のたし算・ひき算を学びます。' },
  6: { topic: 'frac', level: 'frac-6a', items: '分数のかけ算・わり算、分数と小数のまとめ', lead: '分数のかけ算・わり算と、これまでの計算の総まとめ。', body: '6 年生では、分数×分数・分数÷分数を学び、小学校の計算のしあげをします。これまでの学年のレベルを使った復習プリントもおすすめです。' },
};

const gradePages: L[] = [1, 2, 3, 4, 5, 6].map((g) => {
  const t = GRADE_TEXT[g];
  return {
    id: `${g}nensei`,
    path: `${g}nensei/`,
    name: `${g}年生の計算プリント`,
    topic: t.topic,
    level: t.level,
    grade: g,
    title: `${g}年生の計算プリント無料｜${t.items.split('、').slice(0, 3).join('・')}｜Drill`,
    description: `小学${g}年生向けの計算プリント・学習プリントを無料で作成・印刷。${t.items}。学習指導要領を参考にした学年の目安からワンタップで選べて、答えのページつき。画面で解いて自動採点も。`,
    h1: `${g}年生の計算プリント`,
    lead: t.lead,
    sections: [
      { h: `${g}年生で学ぶ計算`, body: [t.body, `このページでは「${g}年生のおすすめ」に、${g} 年生の目安にあたるレベルをまとめています。押すとすぐにそのプリントになります。`] },
      { h: '学年の目安について', body: ['学年の目安は、文部科学省「小学校学習指導要領（平成29年告示）」算数の学年ごとの内容を参考にしています。教科書や学校によって習う時期が違うことがあるので、前の学年の復習や、少し先の予習にも使ってください。'] },
    ],
    steps: [`「${g}年生のおすすめ」からプリントを選ぶ`, '問題数・紙の大きさ・答えのページを決める', '印刷・PDF にする', '「画面で解く」でタイムと苦手を記録'],
    faq: [F.grade, ...COMMON, F.daily],
    priority: '0.8',
  };
});

export const LANDINGS: Page[] = [...LANDINGS_RAW, ...gradePages].map((p) => ({ priority: '0.9', ...p }) as Page);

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
    `<meta property="og:image:alt" content="${SITE_NAME} 計算ドリル・学習プリントの無料作成">`,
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
        applicationCategory: 'EducationalApplication',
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
      name: `${p.id === 'top' ? '計算プリント' : p.name}の作り方`,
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
  const link = (x: Page) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? '計算プリント作成（トップ）' : x.name)}</a></li>`;
  const others = ALL_PAGES.filter((x) => x.id !== p.id);
  const kinds = others.filter((x) => !x.grade).map(link).join('');
  const grades = others.filter((x) => x.grade).map(link).join('');
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="safe-h">
  <h2 id="safe-h">問題の作り方と、入力内容の扱い</h2>
  <p>問題は、シード（短い文字列）から作る乱数で、お使いの端末の中で作ります。同じシード・同じ設定なら、いつでも同じ問題になります。新しいシードはブラウザの暗号用の乱数（crypto.getRandomValues）から偏りなく作ります。設定・記録・お気に入りは端末のブラウザ（localStorage）にだけ保存し、運営者を含む第三者には送信しません。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">プリントの種類</h2>
  <ul>${kinds}</ul>
  <h3>学年から選ぶ</h3>
  <ul>${grades}</ul>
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
  const attrs = [`data-page="${p.id}"`, `data-topic="${p.topic}"`, p.level ? `data-level="${p.level}"` : '', p.layout ? `data-layout="${p.layout}"` : '', p.grade ? `data-grade="${p.grade}"` : ''].filter(Boolean).join(' ');
  return template
    .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: p.path, title: p.title, description: p.description, noindex: o.noindex, page: p }))
    .replace('<!--HERO-->', heroHtml(p, o.base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(p, o.base, o.appsRoot))
    .replace(/data-page="[^"]*"/, attrs);
}
