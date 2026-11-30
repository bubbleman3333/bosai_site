import type { ElementKey } from './elements';

export type TypeId = `${ElementKey}-${ElementKey}`;

export interface ShindanType {
  id: TypeId;
  main: ElementKey;
  sub: ElementKey;
  name: string;
  emoji: string;
  /** Twemoji のファイル名（コードポイント） */
  twemoji: string;
  catch: string;
  description: string;
  aruaru: [string, string, string];
  strength: string;
  caution: string;
  advice: string;
  best: TypeId;
  spark: TypeId;
  sparkReason: string;
  affiliate: [string, string, string];
}

/** best（最高の相棒）の共通理由文 */
export const BEST_REASON =
  '得意が入れ替わった関係。あなたのサブが相手のメインなので、いっしょにいると推し活の幅が広がります。';

export const TYPES: ShindanType[] = [
  {
    id: 'go-say', main: 'go', sub: 'say', name: '実況インコ', emoji: '🦜', twemoji: '1f99c',
    catch: '現場の熱を、そのまま届ける',
    description: '現場に行き、見たものをすぐ言葉にして届ける人。あなたのレポを読んで「行けなかったけど行った気がする」と救われている人が、じつはたくさんいます。帰りの電車で打つ長文が、いちばん筆が乗る。',
    aruaru: ['終演後 5 分で感想を投稿している', 'メモアプリに「今日のレポ」が溜まっている', '行けなかった人から感謝される'],
    strength: '記憶力と速報力。熱が冷める前に言葉にできる',
    caution: '投稿に集中しすぎて、余韻にひたる時間を忘れがち',
    advice: '帰り道の 10 分だけは、スマホをしまって余韻を味わってみて。',
    best: 'say-go', spark: 'dig-say', sparkReason: 'あなたのレポを材料に、考察を何倍にも広げてくれる。',
    affiliate: ['モバイルバッテリー', '双眼鏡', '旅行用ポーチ'],
  },
  {
    id: 'go-dig', main: 'go', sub: 'dig', name: '巡礼ラクダ', emoji: '🐫', twemoji: '1f42b',
    catch: '遠くても行く。行ったら全部見る',
    description: '聖地にも現場にも足を運び、その場でしか分からない細部を確かめる人。地図アプリのピンは年々増える一方。ただ行くのではなく「ここがあの場面か」と答えを拾いに行く旅をしています。',
    aruaru: ['同じ角度で写真を撮る', '現地の案内板を最後まで読む', '旅のしおりを自作する'],
    strength: '行動力と観察力。現地でしか得られない発見を持ち帰る',
    caution: '予定を詰めこみすぎて、帰るころには体力がゼロ',
    advice: '旅程に「何もしない 1 時間」を入れると、発見がもう 1 つ増えます。',
    best: 'dig-go', spark: 'buy-go', sparkReason: '手ぶらで行きがちなあなたに、現場を飾る楽しさを教えてくれる。',
    affiliate: ['歩きやすいスニーカー', 'トラベルノート', '軽量リュック'],
  },
  {
    id: 'go-buy', main: 'go', sub: 'buy', name: '物販ダッシュリス', emoji: '🐿️', twemoji: '1f43f',
    catch: '現場に行く。そして両手いっぱいで帰る',
    description: '現場に行くなら、会場限定は逃さない人。開場前の物販列も「これもイベントのうち」と楽しめます。帰りのカバンはいつもパンパン。頬ぶくろに詰めるリスのように、思い出を形にして持ち帰ります。',
    aruaru: ['物販の列で友達ができる', '会場限定という言葉に弱い', '帰りの荷物が行きの 2 倍'],
    strength: '段取り力。開場から終演まで、動きに無駄がない',
    caution: '遠征費とグッズ代が重なり、月末にお財布が静かになる',
    advice: '行く前に「今日の上限」を決めておくと、帰り道も笑顔でいられます。',
    best: 'buy-go', spark: 'say-buy', sparkReason: '買ったものを人に分ける楽しさを見せてくれる。',
    affiliate: ['大容量トートバッグ', '硬質カードケース', '折りたたみキャリー'],
  },
  {
    id: 'say-go', main: 'say', sub: 'go', name: '連れ出しイルカ', emoji: '🐬', twemoji: '1f42c',
    catch: '「一回来て」で、人生を変える',
    description: '語るだけでなく、友達を現場まで連れていく人。あなたに手を引かれて沼に落ちた人は 1 人や 2 人ではないはず。初めての人のとなりで、その反応を見るのがいちばんの楽しみです。',
    aruaru: ['チケットを 2 枚取りがち', '初参加の友達より自分が緊張する', '帰り道の「どうだった？」が早い'],
    strength: '巻きこむ力。人の「初めて」を楽しい思い出にできる',
    caution: '相手のペースより、自分の熱が先に走ることがある',
    advice: '感想を聞く前に、ひと呼吸。相手の言葉が出てくるのを待ってみて。',
    best: 'go-say', spark: 'dig-go', sparkReason: '現場の「なぜ良かったか」を言葉にしてくれて、布教に説得力が出る。',
    affiliate: ['ペンライト収納ケース', '連番用おそろいグッズ', '交通系ギフト'],
  },
  {
    id: 'say-dig', main: 'say', sub: 'dig', name: 'プレゼンフクロウ', emoji: '🦉', twemoji: '1f989',
    catch: '語りに、根拠と資料がついてくる',
    description: '熱く語るうえに、話の筋道が通っている人。布教スライドを作らせたら右に出る者はいません。「どこから見ればいい？」と聞かれた瞬間、目が輝きます。あなたの解説で推しを好きになった人は多いはず。',
    aruaru: ['布教用のスライドがすでにある', '「3 つだけ言わせて」が 3 つで終わらない', '初心者向けの順番を真剣に考える'],
    strength: '伝える力。好きを、相手に届く形へ整えられる',
    caution: '情報を盛りすぎて、相手がお腹いっぱいになることも',
    advice: '最初の 1 回は「いちばん好きな 1 つ」だけ渡すのがコツ。',
    best: 'dig-say', spark: 'buy-dig', sparkReason: 'あなたの語りを、実物と展示で見せる方法を知っている。',
    affiliate: ['タブレットスタンド', 'ふせん・ノート', 'ワイヤレスイヤホン'],
  },
  {
    id: 'say-buy', main: 'say', sub: 'buy', name: 'おすそわけペンギン', emoji: '🐧', twemoji: '1f427',
    catch: '保存用、観賞用、そして布教用',
    description: '自分のぶんに加えて「人に渡すぶん」も買う人。好きなものは分け合うほど増えると知っています。交換や譲渡のやりとりも丁寧で、界隈のあたたかさはあなたのような人が作っています。',
    aruaru: ['同じものを 3 つ持っている', '交換のお礼にお菓子を添える', '「これ余ってるからあげる」が口ぐせ'],
    strength: '気前のよさと気配り。人と人をつなぐ',
    caution: '人のぶんを優先して、自分の欲しいものを後回しにしがち',
    advice: 'たまには「自分のためだけの 1 つ」を買ってあげて。',
    best: 'buy-say', spark: 'go-buy', sparkReason: '現場でしか買えないものの価値を、身をもって教えてくれる。',
    affiliate: ['ラッピング袋・OPP 袋', 'トレカスリーブ', 'ミニレターセット'],
  },
  {
    id: 'dig-go', main: 'dig', sub: 'go', name: '答え合わせキツネ', emoji: '🦊', twemoji: '1f98a',
    catch: '考えて、確かめに行く',
    description: 'じっくり考察したうえで、現場へ「答え合わせ」に行く人。予習ずみだからこそ、ほかの人が見逃す一瞬に気づけます。終演後の「やっぱりそうだった」のひと言に、深い満足がにじみます。',
    aruaru: ['予想メモを現場に持っていく', '見る場所が人とちがう', '予想が当たると静かにガッツポーズ'],
    strength: '準備と集中。一度の体験から受け取る量が多い',
    caution: '予想が外れると、少しだけ引きずる',
    advice: '外れた予想こそ、次の考察のいちばんの材料です。',
    best: 'go-dig', spark: 'say-go', sparkReason: 'ひとりで味わいがちなあなたを、にぎやかな場に連れ出してくれる。',
    affiliate: ['防振双眼鏡', '小さめメモ帳', '円盤（映像ソフト）'],
  },
  {
    id: 'dig-say', main: 'dig', sub: 'say', name: '深夜の考察コウモリ', emoji: '🦇', twemoji: '1f987',
    catch: '午前 2 時、長文が飛び立つ',
    description: '夜が深まるほど考えが冴えてくる人。気づいたことを長文にまとめて投稿し、朝には「天才」「その発想はなかった」と反応が集まっています。あなたの考察を読むために起きている人も、きっといます。',
    aruaru: ['「以下、個人の解釈です」から始まる', '投稿が連なって長い', '寝る前の「あと 1 つだけ」が終わらない'],
    strength: '洞察力と文章力。作品の見え方を変える力がある',
    caution: '考えが止まらず、睡眠時間がけずられがち',
    advice: '思いついたら下書きに置いて、朝に読み返してから投稿するのもおすすめ。',
    best: 'say-dig', spark: 'go-say', sparkReason: '現場の一次情報を届けてくれて、考察の材料が尽きない。',
    affiliate: ['ブルーライトカット眼鏡', 'デスクライト', 'ホットアイマスク'],
  },
  {
    id: 'dig-buy', main: 'dig', sub: 'buy', name: '書庫番アナグマ', emoji: '🦡', twemoji: '1f9a1',
    catch: '資料は、あればあるほどいい',
    description: '雑誌、資料集、パンフレット。推しに関する「紙」を集めて、巣穴に大切にしまう人。集めるだけでなく、ちゃんと読みこんでいます。「あの発言、何年の何月号だっけ」に即答できる、頼れる書庫番です。',
    aruaru: ['本棚が推しの年表になっている', '切り抜きをファイルで管理', '古本屋で宝探しをする'],
    strength: '記録と整理。界隈の「生き字引」になれる',
    caution: '置き場所が、静かに限界を迎えつつある',
    advice: '年に一度の「棚おろしの日」を作ると、忘れていた宝物に再会できます。',
    best: 'buy-dig', spark: 'say-dig', sparkReason: '眠っている資料を、人に伝わる形で世に出してくれる。',
    affiliate: ['本棚・ブックスタンド', 'クリアファイル・バインダー', '中性紙の保存袋'],
  },
  {
    id: 'buy-go', main: 'buy', sub: 'go', name: '完全武装クジャク', emoji: '🦚', twemoji: '1f99a',
    catch: '好きを全部まとって、現場へ',
    description: 'グッズを集めるだけでなく、身につけて現場に立つ人。カバンも服も小物も、今日のために組んだ一式。その姿は、言葉よりはっきり「この人が好きです」と伝えています。会場で写真を頼まれることも。',
    aruaru: ['前日に「装備」を並べて写真を撮る', '推し色の服が増えた', '缶バッジの並べ方に 1 時間かける'],
    strength: '表現力。好きを見た目で語れる',
    caution: '荷物が重く、帰り道に肩がこる',
    advice: '当日は「いちばん見せたい 1 点」を主役に。軽くなって楽しさが増えます。',
    best: 'go-buy', spark: 'go-dig', sparkReason: '着飾るだけでなく、現地の細部を味わう楽しさを教えてくれる。',
    affiliate: ['痛バッグ・デコ用品', '缶バッジカバー', '推し色の小物'],
  },
  {
    id: 'buy-say', main: 'buy', sub: 'say', name: '見せたがりラッコ', emoji: '🦦', twemoji: '1f9a6',
    catch: 'お気に入りは、まず見せる',
    description: '手に入れた宝物を、だれかに見せたくてたまらない人。開封報告も、並べた写真も、あなたの投稿はいつも楽しそう。見た人の「かわいい」「それいいな」が、次の推し活の元気になっています。',
    aruaru: ['届いたら開ける前に 1 枚撮る', '撮影用の背景布を持っている', '「見て」から会話が始まる'],
    strength: '魅せる力。あなたの写真で欲しくなる人が続出する',
    caution: '人の「いいな」を見て、予定外の買い物が増えることも',
    advice: '欲しいものリストに「なぜ欲しいか」をひと言そえると、後悔が減ります。',
    best: 'say-buy', spark: 'dig-buy', sparkReason: '1 つ 1 つの品の背景を教えてくれて、宝物がもっと好きになる。',
    affiliate: ['撮影用背景ボード', 'アクスタケース', 'ミニ撮影ライト'],
  },
  {
    id: 'buy-dig', main: 'buy', sub: 'dig', name: '祭壇ビーバー', emoji: '🦫', twemoji: '1f9ab',
    catch: '集めて、考えて、建てる',
    description: '集めたものを、意味のある並びで飾る人。どの段に何を置くか、時系列か色か。あなたの棚には設計図があります。ただの収納ではなく、推しの歩みを表す小さな展示。見た人が思わず黙るできばえです。',
    aruaru: ['棚の配置を定期的に組み替える', '収納用品の寸法を暗記している', '100 円ショップで「これ使える」とひらめく'],
    strength: '構成力。集めたものに物語を与えられる',
    caution: '理想の配置を求めて、模様替えが夜中までかかる',
    advice: '完成したら写真を残して。未来の自分への、いちばんの記録になります。',
    best: 'dig-buy', spark: 'buy-say', sparkReason: 'せっかくの祭壇を、たくさんの人に見せる後押しをしてくれる。',
    affiliate: ['コレクションケース', 'ひな壇・アクリル台', 'LED テープライト'],
  },
];

export const TYPE_MAP: Record<string, ShindanType> = Object.fromEntries(TYPES.map((t) => [t.id, t]));

export function getType(id: string): ShindanType | undefined {
  return Object.prototype.hasOwnProperty.call(TYPE_MAP, id) ? TYPE_MAP[id] : undefined;
}
