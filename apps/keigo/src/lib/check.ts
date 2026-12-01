/**
 * 文章チェック（規則ベース）。二重敬語・敬語の誤用・バイト敬語・ら抜き言葉・意味の誤用・重ね言葉・
 * 失礼になりやすい言い方・くだけた言い方を正規表現で見つけ、言い換えの候補を出す。
 * 文脈は読まないので、誤検出・見落としがありうる（画面にもそう書く）。すべて端末の中で動く。
 */
export type Kind = 'nijuu' | 'goyou' | 'baito' | 'ranuki' | 'imi' | 'kasane' | 'shitsurei' | 'kudake';
export type Level = 'warn' | 'info';

export const KIND_LABEL: Record<Kind, string> = {
  nijuu: '二重敬語',
  goyou: '敬語の誤用',
  baito: 'バイト敬語',
  ranuki: 'ら抜き言葉',
  imi: '意味の誤用',
  kasane: '重ね言葉',
  shitsurei: '失礼になりやすい',
  kudake: 'くだけた言い方',
};

export type Rule = {
  id: string;
  kind: Kind;
  /** warn: 誤りとされることが多い／info: 場面や相手によっては言い換えたほうがよい */
  level: Level;
  re: RegExp;
  note: string;
  /** 一致した部分の言い換え候補（置き換えに使う） */
  fix: (m: RegExpExecArray) => string[];
  /** 候補を「置き換え」に使えない（文の組み立てごと変える必要がある）とき false */
  replaceable?: boolean;
};

export type Finding = {
  rule: string;
  kind: Kind;
  level: Level;
  start: number;
  end: number;
  text: string;
  note: string;
  fixes: string[];
  replaceable: boolean;
};

const pick = <T extends string>(map: Record<string, T>, k: string | undefined, def: T): T => (k !== undefined && k in map ? map[k] : def);

/** 「られる」を取ったときの語尾（られる→る、られます→ります …） */
const NARU: Record<string, string> = { る: 'る', ます: 'ります', ました: 'りました', た: 'った', て: 'って', '': 'る' };
const OSSHARU: Record<string, string> = { る: 'る', ます: 'います', ました: 'いました', た: 'った', て: 'って', '': 'る' };
const MESHIAGARU: Record<string, string> = { る: 'る', ます: 'ります', ました: 'りました', た: 'った', て: 'って', '': 'る' };
const IRASSHARU: Record<string, string> = { る: 'いらっしゃる', ます: 'いらっしゃいます', ました: 'いらっしゃいました', た: 'いらっしゃった', て: 'いらっしゃって', '': 'いらっしゃる' };
const GORAN: Record<string, string> = { る: 'ご覧になる', ます: 'ご覧になります', ました: 'ご覧になりました', た: 'ご覧になった', て: 'ご覧になって', '': 'ご覧になる' };
const HAI: Record<string, [string, string]> = {
  きます: ['します', 'いたします'],
  きました: ['しました', 'いたしました'],
  きたい: ['したい', 'いたしたい'],
  き: ['し', 'いたし'],
};
const RYOUKAI: Record<string, string> = { しました: '承知しました', いたしました: '承知いたしました', です: '承知しました' };
const KOSOADO: Record<string, string> = { こっち: 'こちら', そっち: 'そちら', あっち: 'あちら', どっち: 'どちら' };
const DAYS: Record<string, string[]> = { あした: ['明日（みょうにち）'], きのう: ['昨日（さくじつ）'], あさって: ['明後日（みょうごにち）'], おととい: ['一昨日（いっさくじつ）'] };
const SLANG: Record<string, string[]> = {
  マジで: ['本当に'],
  まじで: ['本当に'],
  マジ: ['本当'],
  やばい: ['大変だ', 'すばらしい'],
  ヤバい: ['大変だ', 'すばらしい'],
  めっちゃ: ['とても', '大変'],
  ぶっちゃけ: ['率直に申し上げると'],
  とりあえず: ['まずは', 'ひとまず'],
  すごく: ['大変', '非常に'],
};

/** ら抜きを見つける一段動詞の語幹（語幹＋れる が別の動詞にならないものだけ） */
const RANUKI_1 = '見|来|出|寝|着|居';
const RANUKI_2 =
  '起き|生き|借り|降り|浴び|信じ|感じ|閉じ|決め|食べ|考え|答え|教え|覚え|変え|伝え|受け|続け|助け|投げ|逃げ|止め|辞め|調べ|比べ|並べ|始め|集め|認め|確かめ|任せ|見せ|乗せ|載せ|知らせ|合わせ|避け|分け|付け|上げ|下げ|開け|届け|出かけ|見つけ|片付け|迎え|整え|超え|越え|耐え|増え|与え|抑え|加え|捉え';
const ENDINGS = 'る|ます|ません|ない|なかった|た|て|ず';
const RARE_ENDS = 'ます|ました|る|た|て';

/** お〜になる・ご〜になる の「〜」になれる語（「お客様になられる」のような普通の言い方を拾わないように限る） */
/** 助詞（に・を・は・で・の・と・も）と「お」「ご」を除いたひらがな（「お客様にお話しになられる」を広くつかまないように） */
const HM = 'あいうえかきくけこさしすせそたちつてなぬねひふへほまみむめやゆよらりるれろわっゃゅょがぎぐげざじずぜぞだぢづどばびぶべぼぱぴぷぺぽ';
const GO_NOUNS = '覧|出席|到着|出発|退席|来社|来場|来店|利用|参加|確認|検討|帰宅|就任|退任|結婚|入院|退院|来訪|乗車|宿泊|心配|説明|理解';

export const RULES: Rule[] = [
  // ---- 二重敬語 ----
  {
    id: 'ossharareru',
    kind: 'nijuu',
    level: 'warn',
    re: new RegExp(`おっしゃられ(${RARE_ENDS})?`, 'g'),
    note: '「おっしゃる」はそれだけで尊敬語です。「られる」を重ねると二重敬語になります。',
    fix: (m) => [`おっしゃ${pick(OSSHARU, m[1] ?? '', 'る')}`],
  },
  {
    id: 'o-ninarareru',
    kind: 'nijuu',
    level: 'warn',
    re: new RegExp(`(お[一-龥][一-龥${HM}]{0,4}?[${HM}]|ご(?:${GO_NOUNS}))になられ(${RARE_ENDS})?`, 'g'),
    note: '「お〜になる」「ご〜になる」と尊敬の「れる・られる」は、どちらか一つで尊敬語になります。重ねると二重敬語です。',
    fix: (m) => [`${m[1]}にな${pick(NARU, m[2] ?? '', 'る')}`],
  },
  {
    id: 'meshiagarareru',
    kind: 'nijuu',
    level: 'warn',
    re: new RegExp(`召し上がられ(${RARE_ENDS})?`, 'g'),
    note: '「召し上がる」は「食べる・飲む」の尊敬語です。「られる」は不要です。',
    fix: (m) => [`召し上が${pick(MESHIAGARU, m[1] ?? '', 'る')}`],
  },
  {
    id: 'hai-sasete',
    kind: 'nijuu',
    level: 'warn',
    re: /(拝見|拝読|拝聴|拝借|拝受)させていただ(きます|きました|きたい|き)/g,
    note: '「拝見」「拝読」などはそれだけで謙譲語です。「させていただく」を重ねると回りくどくなります。',
    fix: (m) => {
      const [a, b] = HAI[m[2]] ?? HAI['き'];
      return [`${m[1]}${a}`, `${m[1]}${b}`];
    },
  },
  {
    id: 'oukagai-sasete',
    kind: 'nijuu',
    level: 'warn',
    re: /お伺いさせていただ(きます|きました|きたい|き)/g,
    note: '「伺う」「お〜する」「させていただく」と謙譲が三つ重なっています。',
    fix: (m) => {
      const t: Record<string, string[]> = { きます: ['伺います'], きました: ['伺いました'], きたい: ['伺いたい'], き: ['伺い'] };
      return t[m[1]] ?? ['伺います'];
    },
  },
  {
    id: 'yakushoku-sama',
    kind: 'nijuu',
    level: 'warn',
    re: /(社長|副社長|部長|課長|係長|専務|常務|会長|店長|支店長|院長|所長|校長)様/g,
    note: '役職名には敬意が含まれるので「様」を重ねません（敬称の重複）。宛名では「代表取締役 〇〇様」のように書きます。',
    fix: (m) => [m[1], `〇〇${m[1]}`],
  },
  {
    id: 'kakui-sama',
    kind: 'nijuu',
    level: 'warn',
    re: /各位(様|殿)/g,
    note: '「各位」は「皆様」という意味の敬称です。「様」「殿」はつけません（敬称の重複）。',
    fix: () => ['各位'],
  },
  {
    id: 'onchu-sama',
    kind: 'nijuu',
    level: 'warn',
    re: /御中[ \t　]*\n?[ \t　]*([一-龥ぁ-んァ-ヶー]{1,8})様/g,
    note: '「御中」は会社や部署あての敬称です。担当者の名前を書くときは「御中」を外して「様」だけにします。',
    fix: (m) => [`${m[1]}様`],
  },

  // ---- 敬語の誤用 ----
  {
    id: 'mousareru',
    kind: 'goyou',
    level: 'warn',
    re: new RegExp(`申され(${RARE_ENDS})?`, 'g'),
    note: '「申す」は自分側の謙譲語です。相手が言うときは「おっしゃる」を使います。',
    fix: (m) => [`おっしゃ${pick(OSSHARU, m[1] ?? '', 'る')}`],
  },
  {
    id: 'mairareru',
    kind: 'goyou',
    level: 'info',
    re: new RegExp(`参られ(${RARE_ENDS})?`, 'g'),
    note: '「参る」は自分の動作をへりくだる言葉です。相手の動作なら「いらっしゃる」「お越しになる」が合います。',
    fix: (m) => [pick(IRASSHARU, m[1] ?? '', 'いらっしゃる')],
  },
  {
    id: 'haiken-kudasai',
    kind: 'goyou',
    level: 'warn',
    re: /拝見(して|し)(ください|下さい)/g,
    note: '「拝見」は自分が見るときの謙譲語です。相手に見てほしいときは「ご覧ください」。',
    fix: () => ['ご覧ください'],
  },
  {
    id: 'haiken-sareru',
    kind: 'goyou',
    level: 'warn',
    re: new RegExp(`拝見され(${RARE_ENDS})?`, 'g'),
    note: '「拝見」は謙譲語なので、相手の動作には「ご覧になる」を使います。',
    fix: (m) => [pick(GORAN, m[1] ?? '', 'ご覧になる')],
  },
  {
    id: 'ukagatte-kudasai',
    kind: 'goyou',
    level: 'warn',
    re: /お?伺って(ください|下さい)/g,
    note: '「伺う」は謙譲語なので、相手への依頼には使いません。',
    fix: () => ['お尋ねください', 'お問い合わせください'],
  },
  {
    id: 'go-shite-kudasai',
    kind: 'goyou',
    level: 'warn',
    re: /ご([一-龥]{2})(して|し)(ください|下さい)/g,
    note: '「ご〜する」は謙譲語の形です。相手への依頼は「ご〜ください」にします。',
    fix: (m) => [`ご${m[1]}ください`, `ご${m[1]}いただけますか`],
  },
  {
    id: 'o-shite-kudasai',
    kind: 'goyou',
    level: 'warn',
    re: /お([一-龥][ぁ-ん]{1,2})して(ください|下さい)/g,
    note: '「お〜する」は謙譲語の形です。相手への依頼は「お〜ください」にします。',
    fix: (m) => [`お${m[1]}ください`],
  },
  {
    id: 'go-dekiru',
    kind: 'goyou',
    level: 'warn',
    re: /ご(利用|使用|購入|参加|応募|入場|予約|乗車|注文|来場)(でき|出来)(ます|ません|る|ない)/g,
    note: '「ご〜する」は謙譲語なので、その可能の形「ご〜できる」はお客様の行動に合いません。自分の行動について言う場合は問題ありません。',
    fix: (m) => {
      const t: Record<string, [string, string]> = { ます: ['ます', 'ます'], ません: ['ません', 'ません'], る: ['る', 'る'], ない: ['ない', 'ない'] };
      const [a, b] = t[m[3]];
      return [`ご${m[1]}になれ${a}`, `ご${m[1]}いただけ${b}`];
    },
  },
  {
    id: 'omotomeyasui',
    kind: 'goyou',
    level: 'warn',
    re: /お求めやす(い|く)/g,
    note: '「お求めになる」に「やすい」をつけるなら「お求めになりやすい」です。',
    fix: (m) => [`お求めになりやす${m[1]}`, `お買い求めいただきやす${m[1]}`],
  },
  {
    id: 'zonjite-orareru',
    kind: 'goyou',
    level: 'warn',
    re: /存じて(おられ|いらっしゃ)/g,
    note: '「存じる」は謙譲語です。相手が知っているか尋ねるときは「ご存じですか」「ご存じでいらっしゃいますか」。',
    fix: () => ['ご存じですか'],
    replaceable: false,
  },
  {
    id: 'sama-orimasuka',
    kind: 'goyou',
    level: 'warn',
    re: /(様|さん)は(おります|おりません)か/g,
    note: '「おる」は自分側をへりくだる言葉です。相手側の人の在否は「いらっしゃいますか」で尋ねます。',
    fix: (m) => [`${m[1]}はいらっしゃいますか`],
  },
  {
    id: 'miuchi-keishou',
    kind: 'goyou',
    level: 'info',
    re: /(弊社|当社|私ども|わたくしども)の([一-龥]{1,4})(様|さん)/g,
    note: '社外の人に対して、自分の会社の人に「様」「さん」はつけません（「弊社の田中」「部長の田中」）。',
    fix: (m) => [`${m[1]}の${m[2]}`],
  },

  // ---- バイト敬語 ----
  {
    id: 'yoroshikatta',
    kind: 'baito',
    level: 'warn',
    re: /よろしかった(でしょうか|ですか)/g,
    note: '今のことを確かめるなら「よろしいでしょうか」。過去の約束を確かめる場合は誤りではありません。',
    fix: () => ['よろしいでしょうか'],
  },
  {
    id: 'enkara',
    kind: 'baito',
    level: 'warn',
    re: /(円|万円)から(お預かり|預かり)/g,
    note: '「から」は不要です。受け取った金額をそのまま伝えます。',
    fix: (m) => [`${m[1]}お預かり`],
  },
  {
    id: 'ninarimasu',
    kind: 'baito',
    level: 'info',
    re: /(こちら|そちら|これ|それ)(が|は)([^。、\n]{1,20}?)になります/g,
    note: '物を差し出したり説明したりするときは「でございます」「です」が合います。何かが変わる・決まるという意味なら問題ありません。',
    fix: (m) => [`${m[1]}${m[2]}${m[3]}でございます`, `${m[1]}${m[2]}${m[3]}です`],
  },
  {
    id: 'nohou',
    kind: 'baito',
    level: 'info',
    re: /([一-龥ァ-ヶー]{1,10})のほう(を|は|お)/g,
    note: '方向や比較を表さない「のほう」は、ぼかした言い方になります。「AよりBのほうが」のような比較なら問題ありません。',
    fix: (m) => [`${m[1]}${m[2] === 'お' ? 'を' : m[2]}`],
  },
  {
    id: 'daijoubu',
    kind: 'baito',
    level: 'info',
    re: /大丈夫(でしょうか|ですか)/g,
    note: '「大丈夫」は話し言葉です。確認や都合を尋ねるときは「よろしいでしょうか」「ご都合はいかがでしょうか」。',
    fix: () => ['よろしいでしょうか'],
  },
  {
    id: 'katachi',
    kind: 'baito',
    level: 'info',
    re: /という形(で|に|になります)/g,
    note: '「という形」をはさむと遠回しになります。そのまま言い切るとすっきりします。',
    fix: (m) => [m[1] === 'になります' ? 'となります' : m[1]],
  },
  {
    id: 'onamaesama',
    kind: 'baito',
    level: 'warn',
    re: /お名前様/g,
    note: '「お名前」で十分に丁寧です。「様」は人につける敬称です。',
    fix: () => ['お名前'],
  },
  {
    id: 'ssu',
    kind: 'kudake',
    level: 'warn',
    re: /っす(ね|か|よ)?(?=[。！!？?、\s」』]|$)/g,
    note: '「です」を縮めた話し言葉です。仕事の文章では使いません。',
    fix: (m) => [`です${m[1] ?? ''}`],
  },

  // ---- ら抜き言葉 ----
  {
    id: 'ranuki',
    kind: 'ranuki',
    level: 'warn',
    re: new RegExp(`(${RANUKI_2}|${RANUKI_1})れ(${ENDINGS})`, 'g'),
    note: '「〜える・〜いる」で終わる動詞と「来る」「見る」などの可能の形は「られる」です。話し言葉では広まっていますが、文章では「ら」を入れるのが無難です。',
    fix: (m) => [`${m[1]}られ${m[2]}`],
  },

  // ---- 意味の誤用 ----
  {
    id: 'yakubusoku',
    kind: 'imi',
    level: 'warn',
    re: /役不足(ですが|ではありますが|ではございますが|ながら|で恐縮)/g,
    note: '「役不足」は、力に対して役目が軽すぎるという意味です。自分を謙遜するなら「力不足」。',
    fix: (m) => [`力不足${m[1]}`],
  },
  {
    id: 'omei-bankai',
    kind: 'imi',
    level: 'warn',
    re: /汚名挽回/g,
    note: '「汚名返上」または「名誉挽回」が本来の言い方です。',
    fix: () => ['汚名返上', '名誉挽回'],
  },
  {
    id: 'mato-eru',
    kind: 'imi',
    level: 'warn',
    re: /的を得(る|た|て|ない)/g,
    note: '「的を射る」が本来の言い方です（「当を得る」と混ざった形）。',
    fix: (m) => [`的を射${m[1]}`],
  },
  {
    id: 'toritsuku',
    kind: 'imi',
    level: 'warn',
    re: /取り付く(暇|ひま)/g,
    note: '「取り付く島もない」が本来の言い方です。',
    fix: () => ['取り付く島'],
  },
  {
    id: 'oshimo',
    kind: 'imi',
    level: 'warn',
    re: /押しも押されぬ/g,
    note: '「押しも押されもせぬ」が本来の言い方です。',
    fix: () => ['押しも押されもせぬ'],
  },

  // ---- 重ね言葉 ----
  {
    id: 'karada-jiai',
    kind: 'kasane',
    level: 'warn',
    re: /(お体|お身体|おからだ)(を|に)?(ご自愛|御自愛)/g,
    note: '「自愛」は自分の体を大切にするという意味なので、「お体」と重ねません。',
    fix: () => ['ご自愛'],
  },
  {
    id: 'kasane',
    kind: 'kasane',
    level: 'info',
    re: /(まず最初に|一番最初|後で後悔|あとで後悔|今の現状|違和感を感じ|被害を被|過半数を超え|頭痛が痛)/g,
    note: '同じ意味の言葉が重なっています（重ね言葉）。どちらか一つにするとすっきりします。',
    fix: (m) => {
      const t: Record<string, string[]> = {
        まず最初に: ['最初に', 'まず'],
        一番最初: ['最初'],
        後で後悔: ['後悔'],
        あとで後悔: ['後悔'],
        今の現状: ['現状'],
        違和感を感じ: ['違和感を覚え'],
        被害を被: ['被害を受け'],
        過半数を超え: ['過半数を占め', '半数を超え'],
        頭痛が痛: ['頭が痛'],
      };
      return t[m[1]] ?? [];
    },
  },

  // ---- 失礼になりやすい言い方 ----
  {
    id: 'ryoukai',
    kind: 'shitsurei',
    level: 'info',
    re: /了解(いたしました|しました|です)/g,
    note: '「了解」は誤りではありませんが、目上の人や社外の人には「承知しました」「かしこまりました」が無難です。',
    fix: (m) => [pick(RYOUKAI, m[1], '承知しました'), 'かしこまりました'],
  },
  {
    id: 'gokurou',
    kind: 'shitsurei',
    level: 'info',
    re: /ご苦労(様|さま)/g,
    note: '「ご苦労様」は目下の人へのねぎらいと受け取られやすい言葉です。上司や社外の人には「お疲れ様」を使います。',
    fix: () => ['お疲れ様'],
  },
  {
    id: 'naruhodo',
    kind: 'shitsurei',
    level: 'info',
    re: /なるほど(ですね|です)?/g,
    note: '相づちの「なるほど」は、目上の人には評価しているように聞こえることがあります。',
    fix: () => ['おっしゃるとおりです', 'さようでございますか'],
  },
  {
    id: 'sankou',
    kind: 'shitsurei',
    level: 'info',
    re: /参考になりました/g,
    note: '目上の人の話には「勉強になりました」のほうが敬意が伝わります。',
    fix: () => ['大変勉強になりました'],
  },
  {
    id: 'sumimasen',
    kind: 'shitsurei',
    level: 'info',
    re: /す(み|い)ません/g,
    note: 'お詫びなら「申し訳ございません」、お願いの前置きなら「恐れ入りますが」にすると改まった印象になります。',
    fix: () => ['申し訳ございません', '恐れ入ります'],
  },
  {
    id: 'osewasama',
    kind: 'shitsurei',
    level: 'info',
    re: /お世話様(です|でした)?/g,
    note: '「お世話様」は軽い言い方と受け取られることがあります。',
    fix: () => ['お世話になっております'],
  },
  {
    id: 'wakarimashita',
    kind: 'shitsurei',
    level: 'info',
    re: /(わかりました|分かりました)/g,
    note: 'メールでは「承知しました」「かしこまりました」にすると改まった印象になります。',
    fix: () => ['承知しました', 'かしこまりました'],
  },
  {
    id: 'dekimasen',
    kind: 'shitsurei',
    level: 'info',
    re: /(できません|出来ません)/g,
    note: 'お断りは「いたしかねます」「難しい状況です」にすると柔らかく伝わります。',
    fix: () => ['いたしかねます'],
  },
  {
    id: 'iidesuka',
    kind: 'shitsurei',
    level: 'info',
    re: /(?<![わらよろしゆ])いい(ですか|でしょうか)/g,
    note: '許可や都合を尋ねるときは「よろしいでしょうか」が丁寧です。',
    fix: () => ['よろしいでしょうか'],
  },
  {
    id: 'doudesuka',
    kind: 'shitsurei',
    level: 'info',
    re: /どう(ですか|でしょうか)/g,
    note: '相手の意向を尋ねるときは「いかがでしょうか」が丁寧です。',
    fix: () => ['いかがでしょうか'],
  },
  {
    id: 'oyasumi-itadaku',
    kind: 'shitsurei',
    level: 'info',
    re: /お休みをいただいて/g,
    note: '広く使われていますが、社外に向けて「いただく」が気になる人もいます。「休暇を取って」が無難です。',
    fix: () => ['休暇を取って'],
  },

  // ---- くだけた言い方 ----
  {
    id: 'chotto',
    kind: 'kudake',
    level: 'info',
    re: /ちょっと/g,
    note: '話し言葉です。文章では「少々」「少し」にします。',
    fix: () => ['少々', '少し'],
  },
  {
    id: 'atode',
    kind: 'kudake',
    level: 'info',
    re: /あとで(?!後悔)/g,
    note: '改まった場面では「後ほど」にします。',
    fix: () => ['後ほど'],
  },
  {
    id: 'sakki',
    kind: 'kudake',
    level: 'info',
    re: /さっき/g,
    note: '改まった場面では「先ほど」にします。',
    fix: () => ['先ほど'],
  },
  {
    id: 'kocchi',
    kind: 'kudake',
    level: 'info',
    re: /(こっち|そっち|あっち|どっち)/g,
    note: '「こちら」「そちら」「どちら」が丁寧な形です。',
    fix: (m) => [KOSOADO[m[1]]],
  },
  {
    id: 'hiduke',
    kind: 'kudake',
    level: 'info',
    re: /(あした|きのう|あさって|おととい)/g,
    note: '改まった場面では日付の言葉を改まった読み方にします。',
    fix: (m) => DAYS[m[1]] ?? [],
  },
  {
    id: 'slang',
    kind: 'kudake',
    level: 'info',
    re: /(マジで|まじで|マジ|ヤバい|やばい|めっちゃ|ぶっちゃけ|とりあえず|すごく)/g,
    note: '話し言葉・くだけた言い方です。仕事の文章では言い換えます。',
    fix: (m) => SLANG[m[1]] ?? [],
  },
  {
    id: 'ja',
    kind: 'kudake',
    level: 'info',
    re: /じゃ(ないですか|ありませんか|ありません|ない)/g,
    note: '「じゃ」は「では」の話し言葉です。',
    fix: (m) => [`では${m[1]}`],
  },
  {
    id: 'inuki',
    kind: 'kudake',
    level: 'info',
    re: /(って|んで|いて|いで|きて|して|ちて|みて|りて|えて|けて|せて|ねて|べて|めて|れて|げて|じて|びて|見て|来て|出て|寝て|着て)(る|ます|ました|ません|た)(?![ぁ-ん])/g,
    note: '「〜ている」の「い」が抜けた話し言葉（い抜き言葉）です。文章では「〜ています」にします。',
    fix: (m) => [`${m[1]}い${m[2]}`],
  },
];

const RULE_MAP = new Map(RULES.map((r) => [r.id, r]));
export const ruleById = (id: string) => RULE_MAP.get(id);

/** 「させていただく」をこの回数以上使ったら、3 回目から多用として知らせる */
export const SASETE_LIMIT = 3;

/** 文を調べて、見つかったものを位置の順に返す（重なったものは warn・長いほうを優先） */
export function checkText(text: string): Finding[] {
  const all: Finding[] = [];
  for (const r of RULES) {
    const re = new RegExp(r.re.source, r.re.flags.includes('g') ? r.re.flags : r.re.flags + 'g');
    let mm: RegExpExecArray | null;
    while ((mm = re.exec(text))) {
      if (mm[0] === '') {
        re.lastIndex++;
        continue;
      }
      all.push({
        rule: r.id,
        kind: r.kind,
        level: r.level,
        start: mm.index,
        end: mm.index + mm[0].length,
        text: mm[0],
        note: r.note,
        fixes: r.fix(mm).filter((f) => f && f !== mm![0]),
        replaceable: r.replaceable !== false,
      });
    }
  }
  // させていただく の多用
  const sasete = [...text.matchAll(/させていただ/g)];
  if (sasete.length >= SASETE_LIMIT) {
    for (const s of sasete.slice(SASETE_LIMIT - 1)) {
      all.push({
        rule: 'sasete-tayou',
        kind: 'shitsurei',
        level: 'info',
        start: s.index!,
        end: s.index! + s[0].length,
        text: s[0],
        note: `「させていただく」が ${sasete.length} 回あります。多いと回りくどく感じられるので、「いたします」「します」に言い換えられるところを探してみてください。`,
        fixes: [],
        replaceable: false,
      });
    }
  }
  const rank = (f: Finding) => (f.level === 'warn' ? 0 : 1);
  all.sort((a, b) => a.start - b.start || rank(a) - rank(b) || b.end - b.start - (a.end - a.start));
  const out: Finding[] = [];
  for (const f of all) {
    const clash = out.findIndex((o) => f.start < o.end && o.start < f.end);
    if (clash < 0) {
      out.push(f);
      continue;
    }
    const o = out[clash];
    // 重なったら warn を優先、同じなら長いほう
    if (rank(f) < rank(o) || (rank(f) === rank(o) && f.end - f.start > o.end - o.start)) out[clash] = f;
  }
  return out.sort((a, b) => a.start - b.start);
}

/** 1 か所を置き換える */
export function applyFix(text: string, f: Pick<Finding, 'start' | 'end' | 'text'>, replacement: string): string {
  if (text.slice(f.start, f.end) !== f.text) return text;
  return text.slice(0, f.start) + replacement + text.slice(f.end);
}

/** 置き換えられるものを、後ろから順にすべて最初の候補で置き換える（warn だけ、または全部） */
export function applyAll(text: string, onlyWarn = true): { text: string; count: number } {
  const fs = checkText(text).filter((f) => f.replaceable && f.fixes.length && (!onlyWarn || f.level === 'warn'));
  let t = text;
  for (const f of [...fs].reverse()) t = applyFix(t, f, f.fixes[0]);
  return { text: t, count: fs.length };
}

export type Segment = { text: string; finding?: Finding; index?: number };

/** ハイライト表示用に分割する */
export function segments(text: string, findings: Finding[]): Segment[] {
  const out: Segment[] = [];
  let pos = 0;
  findings.forEach((f, i) => {
    if (f.start > pos) out.push({ text: text.slice(pos, f.start) });
    out.push({ text: text.slice(f.start, f.end), finding: f, index: i });
    pos = f.end;
  });
  if (pos < text.length) out.push({ text: text.slice(pos) });
  return out;
}

/** 文字数（改行を除く）・空白を除いた文字数・行数 */
export function countText(text: string): { chars: number; noSpace: number; lines: number } {
  const chars = [...text.replace(/\r?\n/g, '')].length;
  const noSpace = [...text.replace(/[\s　]/g, '')].length;
  const lines = text === '' ? 0 : text.split(/\r?\n/).length;
  return { chars, noSpace, lines };
}

export const SAMPLE_TEXT = `お世話様です。営業部の山田です。
先日はお忙しいところ、資料のほうを拝見させていただき、ありがとうございました。
部長がおっしゃられていたとおり、来週の会議には出れないかもしれません。
お手数ですが、添付の内容をご確認してください。
了解しました。役不足ですが、精いっぱい頑張ります。`;
