/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）から使う。DOM に触れない純粋なデータと関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';

export const APP_NAME = 'Genba';
export const APP_NAME_JA = 'げんば';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/genba/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Genba';

export type Faq = { q: string; a: string };
export type Section = { h: string; body: string[] };
export type Source = { label: string; url: string };
/** ページを開いたときに選んでおく、説明のタブ */
export type Tab = 'how' | 'level' | 'jobs' | 'records';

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
  sections: Section[];
  steps: string[];
  faq: Faq[];
  sources?: Source[];
  priority: string;
};

const FAQ_FREE: Faq = { q: '無料で遊べますか？ 登録やインストールは必要ですか？', a: '無料です。会員登録もインストールも不要で、パソコンとスマートフォンのブラウザで遊べます。ゲーム内の課金もありません。' };
const FAQ_REAL: Faq = { q: '登場する会社や金額は実在しますか？', a: 'いいえ。会社・人物・単価・給与・ログ・コードはすべて架空で、このゲームのために作ったものです。実際の条件は、会社・契約・地域・経験によって大きく変わります。' };
const FAQ_DATA: Faq = { q: '入力した内容はどこかに送られますか？', a: '送りません。ゲームの途中経過と記録は、お使いの端末のブラウザ（localStorage）にだけ保存します。ゲームの中の「AI」も、あらかじめ用意した文章を表示しているだけで、外部の AI とは通信しません。' };
const FAQ_TIME: Faq = { q: '1 回にどのくらい時間がかかりますか？', a: '1 日ぶんで 10〜20 分ほどが目安です。途中でやめても、次に開いたときにつづきから遊べます。文章をゆっくり読みたいときは、時計を「じっくり」にすると、行動したときだけ時間が進みます。' };
const FAQ_KNOW: Faq = { q: 'プログラミングを知らなくても遊べますか？', a: '遊べます。「1 年目」を選ぶと、期待する結果やヒントが多めに出ます。コードやログを読む仕事もありますが、先輩に相談しながら進められ、最後に答え合わせがあります。' };
const COMMON_FAQ: Faq[] = [FAQ_FREE, FAQ_REAL, FAQ_DATA];

const SRC_GARTNER: Source = { label: 'IT Leaders「ガートナー、国内のソフトウェア開発における AI の利用状況」（2025 年 7 月調査・開発従事者 400 人）', url: 'https://it.impress.co.jp/articles/-/28487' };
const SRC_OJT: Source = { label: '@IT「新人エンジニアの生成 AI 利用常態化」（ジョブサポート調査・2026 年 4 月発表・指導担当者 1,004 人）', url: 'https://atmarkit.itmedia.co.jp/ait/articles/2606/10/news052.html' };
const SRC_SO: Source = { label: 'Stack Overflow「2025 Developer Survey」の結果紹介（英語）', url: 'https://stackoverflow.blog/2025/12/29/developers-remain-willing-but-reluctant-to-use-ai-the-2025-developer-survey-results-are-here/' };
const SRC_LINE: Source = { label: '共同通信 PR ワイヤー「生成 AI 利用の線引き実態」（キッカケクリエイション・20〜39 歳の IT エンジニア 330 人・2026 年）', url: 'https://kyodonewsprwire.jp/release/202610067405' };
const SRC_MHLW: Source = { label: '厚生労働省「労働者派遣事業と請負により行われる事業との区分に関する基準（37 号告示）関係疑義応答集」', url: 'https://www.mhlw.go.jp/bunya/koyou/gigi_outou01.html' };

export const TOP: Page = {
  id: 'top', path: '', name: 'トップ', tab: 'how',
  title: 'SES の裏側を体験する 3D ゲーム｜エンジニアの 1 年｜Genba',
  description: 'SES エンジニアになって 1 年を生きのびる、無料の 3D ストーリーゲーム。経歴書の水増し、一人現場、多重下請け、見えない単価、急な契約終了。選んだセリフで運命が変わり、業界の裏側と身の守り方が見えてきます。10 分ほどで遊べます。',
  h1: '今日も、客先に出社する。',
  lead: '経歴書の水増し、一人現場、見えない単価。SES エンジニアの 1 年を、10 分で駆けぬける 3D ストーリーゲームです。',
  sections: [
    { h: '選ぶだけで、1 年が動く', body: ['入社して 1 週間。営業が「経歴書、作っておきました。開発経験 2 年です」と紙を差し出します。直してもらうか、うなずくか。セリフを 1 つ選ぶと、すぐに結果が出て、次の場面へ進みます。', 'あのときのうそは、7 か月目の会議室で返ってきます。声をあげた人にだけ出てくる選択肢や、払われるお金もあります。結末は 6 通りです。'] },
    { h: '業界の裏側を、しくみごと見る', body: ['偽装請負、多重下請け、ただ働きの帰社日、待機と給料の引き下げ、辞めさせない脅し。場面を通るたびに「裏側ノート」が 1 枚増え、何が問題なのかと、身を守る方法を短く読めます。', 'だれか 1 人が悪いのではなく、困った人が次の人を困らせていくしくみを描いています。すべての SES の会社がこうだということではありません。'] },
    { h: '払われた 80 万円は、どこへ消えた？', body: ['毎月の給与明細では、客先が払った額は「？？？」のまま。商流と単価を知ると、間の会社・自社・自分の取り分が見えてきます。金額はすべて架空の例です。'] },
  ],
  steps: ['「入社する」を押す', '相手の話を読み、返すセリフを選ぶ', 'ログやコードの仕事では、おかしい行を 1 つ選ぶ', '月末の給与明細を見て、次の月へ', '1 年の結末と、集めた裏側ノートを読む'],
  faq: [FAQ_TIME, FAQ_KNOW, ...COMMON_FAQ],
  priority: '1.0',
};

export const LANDINGS: Page[] = [
  {
    id: 'asobikata', path: 'asobikata/', name: '遊び方', tab: 'how',
    title: '遊び方｜SES 仕事体験ゲームの画面の見方と進め方｜Genba',
    description: 'SES エンジニアの仕事体験ゲーム「Genba」の遊び方。体力・気力・客先の信頼・自社の評価の見方、時計の進み方、チャットの返事の期限、チケットの提出と差し戻し、相談の使い方、退勤までの流れをまとめました。',
    h1: '遊び方', lead: 'ストーリーは、セリフを選ぶだけ。「1 日をじっくり」では、オフィスを歩いて働けます。',
    sections: [
      { h: 'ストーリーの進め方', body: ['セリフを選ぶと結果が出て、「次へ」で進みます。数字キーでも選べます。上に細い線が出ている場面には時間の限りがあり、過ぎると「言えなかった」ことになります。時間の制限は、メニューでオフにできます。', '心と体が 0 になると、その時点で 1 年は終わりです。進み具合は自動で保存されます。以下は、メニューから選べる「1 日をじっくり」の説明です。'] },
      { h: '歩く・見る・使う', body: ['PC では、W A S D で歩き、マウスで見まわします。画面をクリックするとマウスが固定され、Esc で放せます。Shift で早歩き、E で目の前のものを使います。矢印キーだけでも、向きを変えて歩けます。スマホでは、左のスティックで歩き、画面をなぞって見まわします。', '席に座ると PC の画面が開き、「席を立つ」でまた歩けます。朝会は会議室、昼休みはラウンジへ。赤い「！」が出ている人には、直接話しかけて返事ができます。歩くのが大変なときは「近道」で、目印の前まで移れます。3D で酔いやすい人は、はじめの画面で、文字と絵だけの表示を選べます。'] },
      { h: '4 つの数字', body: ['体力と気力は、働くと減ります。どちらかが 0 になると、早退するかどうかを選ぶことになります。少なくなると作業も遅くなるので、減りきる前に休憩を。客先の信頼は契約の更新に、自社の評価は昇給に関わります。'] },
      { h: 'チャットとチケット', body: ['チャットの返事には期限があります。過ぎてから返しても信頼は上がりません。仕事はチケットを開いて進め、提出します。直すところが多いと 1 回だけ差し戻され、もう一度提出できます。途中で別のチケットに移ると、思い出すための時間がかかります。'] },
      { h: '時計の速さ', body: ['「じっくり」は、行動したときだけ時計が進みます。落ち着いて読みたい人向けです。「ふつう」は 1 秒で 1 分、「いそがしい」は 1 秒で 2 分。場面の選択肢が出ているあいだは、どの速さでも時計は止まります。'] },
    ],
    steps: ['メニューから「オフィスを歩いて、1 日をじっくり遊ぶ」を選ぶ', '黄色い目印をたどって、自席まで歩く', 'チャットを開き、期限の近い連絡から返事をする', 'チケットを開き、依頼の文を最後まで読む', '迷ったら 15 分悩む前に相談する', '提出する前に、選んだ内容を見直す', '18 時になったら、残りの状況を伝えて帰る'],
    faq: [{ q: '仕事が終わらないまま 18 時になりました。', a: '残った仕事の状況を伝えて帰れます。残業もできますが、自社の了承を取るかどうかで評価が変わります。21 時になると自動で退勤します。' }, FAQ_TIME, FAQ_KNOW, FAQ_DATA], priority: '0.8',
  },
  {
    id: 'ses', path: 'ses/', name: 'SES とは', tab: 'how',
    title: 'SES とは？客先常駐の働き方と契約のしくみをゲームで知る｜Genba',
    description: 'SES（システムエンジニアリングサービス）の働き方をやさしく解説。準委任契約と派遣の違い、指示を出すのは誰か、偽装請負と呼ばれる状態、勤怠を 2 か所に出す理由、精算幅の考え方を、体験ゲームの場面とあわせて説明します。',
    h1: 'SES とは', lead: '所属は自社、働く場所は客先。この少しややこしい立場が、SES の仕事の特徴です。',
    sections: [
      { h: '所属する会社と、働く場所が違う', body: ['SES は、エンジニアの技術や作業を、多くは準委任契約で客先に提供する働き方です。給料を払うのは所属する会社（自社）で、毎日顔を合わせるのは客先の人たち。ゲームに「客先の信頼」と「自社の評価」の 2 つがあるのは、このためです。'] },
      { h: '指示を出すのは誰か', body: ['準委任や請負の契約では、働く人への指揮命令は自社が行うのが前提です。客先が直接、始業時刻や残業を指示するような実態があると、契約の名前にかかわらず労働者派遣にあたると判断されることがあり、「偽装請負」と呼ばれます。判断は契約書の題名ではなく、実際の働き方で行われます。', 'ゲームにも「明日から 8 時に来られますか」と頼まれる場面があります。自分で引き受けず、自社の責任者に渡すのが適切な動きです。実際に困ったときは、自社の責任者や、都道府県の労働局に相談できます。'] },
      { h: '勤怠が 2 つある', body: ['客先に出す作業報告書は、契約どおりに働いた時間を示すもの。自社の勤怠は、給与の計算や労働時間の管理に使うものです。書く単位や締め日が違うことも多く、ゲームの退勤時にも両方を書きます。', '契約では「月 140〜180 時間」のような精算幅を決め、その中なら単価は変わらないとする例がよく見られます。'] },
    ],
    steps: ['自分に指示を出す人（自社の責任者）を確かめる', '勤怠の遅れや休みは、客先と自社の両方に連絡する', '働く時間の相談を客先から受けたら、自社につなぐ', '契約の範囲がわからない作業は、始める前に聞く'],
    faq: [
      { q: 'SES と派遣は何が違いますか？', a: '大きな違いは、誰が指示を出すかです。派遣では派遣先が直接指示を出せますが、準委任や請負では自社が指示を出します。' },
      { q: '客先の人と話してはいけないのですか？', a: 'いいえ。厚生労働省の疑義応答集でも、業務に関係のない日常的な会話は指揮命令にあたらないとされています。困るのは、働き方への直接の指示です。' },
      ...COMMON_FAQ,
    ],
    sources: [SRC_MHLW], priority: '0.8',
  },
  {
    id: 'ichinichi', path: 'ichinichi/', name: 'SES エンジニアの 1 日', tab: 'how',
    title: 'SES エンジニアの 1 日の流れ｜出社の日・テレワークの日｜Genba',
    description: 'SES エンジニアの 1 日を、出社の日とテレワークの日に分けて紹介。朝の遅延連絡、朝会での報告、割り込みへの返し方、昼休み、定時の判断、日報の書き方まで。ゲームの中の場面をもとに、適切な動き方を説明します。',
    h1: 'SES エンジニアの 1 日', lead: 'アラームから日報まで。出社の日と在宅の日では、気をつけることが違います。',
    sections: [
      { h: '出社の日', body: ['電車が遅れたら、着いてからではなく、わかった時点で客先と自社の両方に見こみの時刻を伝えます。客先のビルでは、入館証や持ち込みのきまりも仕事のうち。電車の中で客先の資料を開くのは避けましょう。'] },
      { h: 'テレワークの日', body: ['通勤がないぶん体は楽ですが、黙っていると「いない」のと同じに見えます。つながらない、席を外す、少し遅れる。短い一文を先に送るだけで、ほとんどの誤解は防げます。'] },
      { h: '朝会と日報', body: ['遅れているときの報告は、「どれだけ遅れているか・理由・次にどうするか」の 3 点で足ります。「おおむね順調です」と言ってしまうと、午後に「見せてください」が来るかもしれません。日報も同じで、終わったこと・残り・次の動きを短く書きます。'] },
    ],
    steps: ['朝、今日やることを 3 つ書き出す', '朝会では、遅れと次の手を先に言う', '割り込みは「何分なら・何時なら」で返す', '昼休みはしっかり休む', '終わらなかったことを伝えてから帰る'],
    faq: [
      { q: '「今ちょっといい？」には、毎回対応するべきですか？', a: '断る必要はありませんが、時間を区切るのがおすすめです。「5 分なら今、長くなるなら 15 時に」と返すと、自分の作業も相手との関係も守れます。' },
      { q: 'まわりが残っていると帰りにくいです。', a: '終わっているなら帰って問題ありません。終わっていないなら、状況と明日の予定を伝えてから。ゲームでも、付き合いで残ると評価は上がりません。' },
      ...COMMON_FAQ,
    ], priority: '0.8',
  },
  {
    id: 'ai', path: 'ai/', name: 'AI で仕事はどう変わったか', tab: 'jobs',
    title: 'AI でエンジニアの仕事はどう変わった？調査とゲームの場面｜Genba',
    description: '生成 AI で IT エンジニアの仕事はどう変わったのか。開発での利用率、「ほぼ正しいが少し違う」という悩み、新人の指導とレビューの負担、入力してよい情報の線引きを、調査の出典つきで紹介。ゲームにどう取り入れたかも説明します。',
    h1: 'AI で仕事はどう変わったか', lead: '書く時間は減り、読んで確かめる時間が増えた。調査から見える変化を、ゲームの場面にしました。',
    sections: [
      { h: '使うのは当たり前になりつつある', body: ['ガートナージャパンが 2025 年 7 月に国内の開発従事者 400 人に聞いた調査では、AI を「使用中」の割合はコード生成・補完が 49.0%、コードレビューが 40.0%、要件定義が 39.8% でした。前年はどの工程も 12.8〜21.2% だったので、1 年で大きく伸びています。'] },
      { h: '「ほぼ正しい」が、いちばん困る', body: ['Stack Overflow の 2025 年の調査では、開発者の 66% が「ほぼ正しいが、少し違う答え」を不満に挙げ、約 45% が AI の書いたコードの修正に余計な時間がかかると答えました。ゲームの AI も、いつももっともらしく、どこかが違います。'] },
      { h: '教える人の負担', body: ['新人・若手の指導担当者 1,004 人への調査（ジョブサポート、2026 年 4 月発表）では、指導やレビューの時間が「大幅に増加」が 26.1%、「やや増加」が 51.8%。困りごとの最多は「本人が仕組みや根拠を理解していない」の 61.4% でした。リーダーで遊ぶと、「AI が書いたので理由がわからない」という後輩の相談が届きます。'] },
      { h: '現場ごとに違うルール', body: ['20〜39 歳の IT エンジニア 330 人への調査（キッカケクリエイション、2026 年）では、利用のルールが個人の判断にまかされている職場が 21.6%、安全を優先して AI の利用を諦めたことのある人が 39.0% いました。ゲームでは、AI が禁止の現場、社内 AI だけ使える現場、AI エージェントに任せる現場の 3 つを用意しています。', '「金融は禁止、Web 系は自由」というゲームの設定は演出です。業種別の割合を示す調査は見つけられませんでした。実際のルールは、必ずその現場で確かめてください。'] },
    ],
    steps: ['その現場で使ってよい AI と、入れてよい情報を確かめる', '個人情報や取引先の名前は、意味が残る形で置きかえる', '答えは、仕様の文や実際の動きと見くらべる', '自分の言葉で説明できる分だけ提出する'],
    faq: [
      { q: 'ゲームの中の AI は本物ですか？', a: 'いいえ。あらかじめ用意した文章を表示しています。外部の AI とは通信しません。' },
      { q: 'ゲームで AI を使うと損をしますか？', a: '許された現場で、情報を伏せ、答えを確かめるなら損はしません。そのまま信じて提出したり、禁止の現場で使ったりすると、信頼が大きく下がります。' },
      { q: '調査の数字は、どこまで信じてよいですか？', a: '対象や聞き方がそれぞれ違うため、一般的な目安として見てください。民間企業の調査には、その会社の事業に関わるテーマのものも含まれます。詳しくは出典をご覧ください。' },
      ...COMMON_FAQ,
    ],
    sources: [SRC_GARTNER, SRC_SO, SRC_OJT, SRC_LINE], priority: '0.9',
  },
  {
    id: 'level', path: 'level/', name: 'レベルと成長のしくみ', tab: 'level',
    title: 'レベルと成長のしくみ｜新人からリーダーまで変わる仕事｜Genba',
    description: 'SES 仕事体験ゲーム「Genba」のレベルと成長のしくみ。1 年目・4 年目・10 年目の 3 人の違い、6 つの力と 5 つの行動の軸、現場が求める力との差、レベルが上がると仕事の深さがどう変わるかを説明します。',
    h1: 'レベルと成長のしくみ', lead: '「できること」と「求められること」は別のもの。その差が、毎日の忙しさになります。',
    sections: [
      { h: '3 人の主人公', body: ['1 年目は、聞ける先輩がいて、期待する結果も示されます。4 年目は、現場に一人。あいまいな依頼を自分で確かめます。10 年目は、レビュー・見積もり・後輩のフォローに加え、「AI で半分にできるよね」という期待にも答えます。'] },
      { h: '6 つの力と、現場との差', body: ['調べる力・コードを読む力・確かめる力・見積もる力・伝える力・AI を使う力の 6 つがあり、仕事をすると伸びます。現場にはそれぞれ求める力があり、足りないと同じ作業でも時間がかかります。余裕があれば早く終わります。'] },
      { h: '5 つの行動の軸', body: ['報連相・守る・自走・見立て・体調管理。知識だけでなく、場面に合った動きができたかを、この 5 つで見ます。技術で高い点を取っても、情報の扱いで線を越えると、その日の評価は大きく下がります。'] },
    ],
    steps: ['はじめは「1 年目 × 振込システムの保守」で流れをつかむ', '1 日の終わりに、△ の行動の理由を読む', '同じ現場で続けて、4 種類の仕事をひと回りする', 'Lv.10 になったら、別の現場を試す'],
    faq: [
      { q: 'レベルはどう上がりますか？', a: '1 日を終えるごとに経験値が入ります。仕事の出来と行動がよいほど多く、うまくいかない日でも少しは入ります。' },
      { q: '1 年目で難しい現場を選ぶとどうなりますか？', a: '選べます。作業の時間が長くなり、経歴について聞かれる場面も出ます。正直に伝えて助けを求めるのが、いちばんの近道です。' },
      ...COMMON_FAQ,
    ], priority: '0.8',
  },
  {
    id: 'kyuryo', path: 'kyuryo/', name: 'SES の給料が上がりにくい理由', tab: 'level',
    title: 'SES の給料はなぜ上がりにくい？単価と給与の差のしくみ｜Genba',
    description: 'SES で「単価は上がったのに給料が上がらない」と感じるのはなぜか。客先が払う単価と給与の間にあるもの、等級で決まる給与と単価連動の違い、昇給の相談の進め方、転職や独立で変わることを、体験ゲームの設定とあわせて説明します。',
    h1: 'SES の給料が上がりにくい理由', lead: '客先が払う「単価」と、自分が受け取る「給与」。その間に何があるかを知ると、動き方が見えてきます。',
    sections: [
      { h: '単価と給与のあいだ', body: ['客先が会社に払う単価から、会社負担の社会保険、有給や待機のあいだの給与、営業や管理の費用、教育、会社の利益などが引かれ、残りが給与の原資になります。差額のすべてが会社の利益ではありません。ただ、間に入る会社が多いほど、途中で引かれる回数も増えます。'] },
      { h: '単価が上がっても、給与が動かない', body: ['給与が社内の等級で決まる会社では、現場での評価が上がって単価が増えても、等級が変わるまで給与はほとんど動きません。働く場所が客先なので、自社の評価者に仕事ぶりが見えにくいという事情もあります。ゲームの最初の会社もこの形で、自分の単価は「？？？」から始まります。'] },
      { h: 'できる動き', body: ['単価や評価の基準を聞く、やったことを形にして相談する、力の伸びる現場へ移る、単価に連動する会社へ移る、独立する。どれにも良い面と引きかえになるものがあります。単価に連動する会社では待機で収入が下がることがあり、独立すれば保険も休みも自分持ちです。ゲームでは、毎月ひとつずつ試せます。'] },
    ],
    steps: ['自分の単価と、給与の決まり方を聞く', 'この 3 か月でやったことを紙 1 枚にまとめる', '「何ができたら上がるか」の基準を確かめる', '基準がはっきりしないなら、別の選択肢と比べる'],
    faq: [
      { q: '自分の単価は教えてもらえるものですか？', a: '会社によります。公開している会社もあれば、聞いても答えない会社もあります。金額が無理でも、評価や昇給の基準は聞いてよいことです。' },
      { q: 'ゲームの単価や給与は、実際の相場ですか？', a: 'いいえ、架空の設定です。実際の金額は、地域・技術・経験・商流で大きく変わります。税金や社会保険も、ゲームではざっくりした割合で計算しています。' },
      { q: 'フリーランスになれば得ですか？', a: '一概には言えません。売上は増えやすい一方、保険・年金・税金・休み・契約が切れた期間は自分で備える必要があります。ゲームでも、信頼が下がって契約が終わると収入が減ります。' },
      ...COMMON_FAQ,
    ], priority: '0.9',
  },
  {
    id: 'shigoto', path: 'shigoto/', name: '仕事の種類と解き方', tab: 'jobs',
    title: '仕事の種類と解き方｜ログ調査・レビュー・テスト・見積もり｜Genba',
    description: 'SES 仕事体験ゲーム「Genba」に出てくる 5 種類の仕事と考え方。ログの調査、コードと手順書のレビュー、画面のテストと証跡、SQL でのデータ抽出、見積もりのコツを紹介。実際の現場でも役に立つ見方をまとめました。',
    h1: '仕事の種類と解き方', lead: '答えを当てるより、「どこを見るか」を身につけるほうが近道です。',
    sections: [
      { h: '調査', body: ['エラーが何行も続くときは、最後ではなく最初の異常を探します。成功した行と失敗した行を比べ、違いを 1 つずつ書き出す。設定や本番への反映など、「何が変わったか」を時刻で追うのも有効です。'] },
      { h: 'レビューとテスト', body: ['見る場所は、境目の値・失敗したとき・同時に動いたときの 3 つ。「以上」と「より大きい」の違いは、ちょうどの値で現れます。テストでは、期待する結果を仕様から先に求め、実行した証跡を残します。自動テストがすべて成功していても、テスト自体が仕様と違うことがあります。'] },
      { h: 'データ抽出と見積もり', body: ['「有効な」「先月の」のような言葉は、人によって意味が違います。作る前に依頼した人へ確認を。見積もりは、入力・保存・表示・確認の順にたどると抜けが減ります。余裕を足すときは、理由もいっしょに書きます。'] },
    ],
    steps: ['依頼の文から、あいまいな言葉を探す', '必要なら依頼した人に確認する', '自分で動かす・比べるなどして確かめる', '結論と根拠をそろえて提出する'],
    faq: [
      { q: '差し戻されました。どうすればよいですか？', a: '差し戻しの理由がチケットの上に出ます。もう一度だけ提出でき、2 回目の内容で確定します。相談すると手がかりが増えます。' },
      { q: '相談すると評価は下がりますか？', a: '早めの相談は、適切な行動として評価されます。一人前以上で同じ仕事を 3 回相談すると、客先の信頼が少しだけ下がります。' },
      FAQ_KNOW, ...COMMON_FAQ,
    ], priority: '0.8',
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
    `<meta property="og:image:alt" content="${SITE_NAME} SES エンジニアの仕事体験ゲーム">`,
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
        genre: ['シミュレーション', '職業体験'],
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
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? 'IT エンジニア・SES の仕事体験ゲーム（トップ）' : x.name)}</a></li>`)
    .join('');
  const sources = p.sources ? `<section class="seo-block" aria-labelledby="src-h"><h2 id="src-h">出典</h2><ul class="sources">${p.sources.map((s) => `<li><a href="${esc(s.url)}" rel="noopener">${esc(s.label)}</a></li>`).join('')}</ul></section>\n` : '';
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">${p.id === 'top' ? '遊び方' : '手順'}</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="privacy-h">
  <h2 id="privacy-h">記録と通信について</h2>
  <p>途中経過と記録は、お使いの端末のブラウザ（localStorage）にだけ保存し、選んだ内容や点数を運営者を含む第三者へ送信しません。ゲームの中の「AI」は用意した文章を表示しているだけで、外部の AI とは通信しません。登場する会社・人物・金額・データはすべて架空です。</p>
  <p>契約や労働時間についての説明は一般的な目安です。実際のことは、所属する会社や、都道府県の労働局などの窓口で確かめてください。</p>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>
${sources}<nav class="seo-block related" aria-labelledby="related-h">
  <h2 id="related-h">Genba のガイド</h2>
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
    .replace(/data-page="[^"]*"/, `data-page="${p.id}" data-tab="${p.tab}"`);
}
