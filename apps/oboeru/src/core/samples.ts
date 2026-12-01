/**
 * 最初から使えるサンプルデッキ。内容はすべてこのアプリのために書いた短い説明（事実の一覧と自作の文）。
 * 行の形: 表 \t 裏 \t メモ
 */
import { newSrs } from './srs.ts';
import { uid } from './store.ts';
import type { Card, Data, Deck } from './types.ts';

export type Sample = { id: string; name: string; desc: string; tags: string[]; rows: string };

const EITANGO = `apple	りんご	I eat an apple every morning.
book	本	This book is easy to read.
friend	友だち	She is my best friend.
school	学校	We walk to school together.
family	家族	My family has five people.
water	水	Please give me some water.
morning	朝	I get up early in the morning.
weather	天気	The weather is nice today.
library	図書館	I study in the library after school.
station	駅	The station is near my house.
answer	答え；答える	Answer the question, please.
begin	始める；始まる	The game begins at three.
borrow	借りる	May I borrow your pen?
build	建てる	They will build a new bridge.
choose	選ぶ	Choose one color you like.
decide	決める	I decided to join the club.
explain	説明する	Can you explain this word?
forget	忘れる	Don't forget your umbrella.
remember	覚えている；思い出す	I remember his name.
practice	練習する	We practice soccer on Sundays.
important	大切な；重要な	Sleep is important for health.
different	ちがう；異なる	Your idea is different from mine.
famous	有名な	Kyoto is famous for its temples.
interesting	おもしろい；興味深い	This story is very interesting.
popular	人気のある	This song is popular among students.
quiet	静かな	Please be quiet in the library.
easy	簡単な	The test was easy.
difficult	難しい	This problem is difficult.
always	いつも	He always smiles.
sometimes	ときどき	I sometimes cook dinner.
already	もう；すでに	I have already finished my homework.
together	いっしょに	Let's sing together.
tomorrow	明日	See you tomorrow.
yesterday	昨日	It rained yesterday.
because	なぜなら；〜なので	I stayed home because I was sick.
before	〜の前に	Wash your hands before lunch.
during	〜の間に	Don't talk during the test.
without	〜なしで	I can't live without music.
through	〜を通って	The train goes through the tunnel.
understand	理解する；わかる	I understand your feelings.`;

const TODOUFUKEN = `北海道	札幌市	道庁所在地
青森県	青森市
岩手県	盛岡市	県名と県庁所在地の名前がちがう
宮城県	仙台市	県名と県庁所在地の名前がちがう
秋田県	秋田市
山形県	山形市
福島県	福島市
茨城県	水戸市	県名と県庁所在地の名前がちがう
栃木県	宇都宮市	県名と県庁所在地の名前がちがう
群馬県	前橋市	県名と県庁所在地の名前がちがう
埼玉県	さいたま市	ひらがなの市名
千葉県	千葉市
東京都	新宿区	都庁は新宿区にある（東京都の都庁所在地）
神奈川県	横浜市	県名と県庁所在地の名前がちがう
新潟県	新潟市
富山県	富山市
石川県	金沢市	県名と県庁所在地の名前がちがう
福井県	福井市
山梨県	甲府市	県名と県庁所在地の名前がちがう
長野県	長野市
岐阜県	岐阜市
静岡県	静岡市
愛知県	名古屋市	県名と県庁所在地の名前がちがう
三重県	津市	ひらがな 1 文字の読み「つ」
滋賀県	大津市	県名と県庁所在地の名前がちがう
京都府	京都市
大阪府	大阪市
兵庫県	神戸市	県名と県庁所在地の名前がちがう
奈良県	奈良市
和歌山県	和歌山市
鳥取県	鳥取市
島根県	松江市	県名と県庁所在地の名前がちがう
岡山県	岡山市
広島県	広島市
山口県	山口市
徳島県	徳島市
香川県	高松市	県名と県庁所在地の名前がちがう
愛媛県	松山市	県名と県庁所在地の名前がちがう
高知県	高知市
福岡県	福岡市
佐賀県	佐賀市
長崎県	長崎市
熊本県	熊本市
大分県	大分市
宮崎県	宮崎市
鹿児島県	鹿児島市
沖縄県	那覇市	県名と県庁所在地の名前がちがう`;

const GENSO = `H	水素	原子番号 1。いちばん軽い元素
He	ヘリウム	原子番号 2。風船に使われる気体
Li	リチウム	原子番号 3。電池の材料
Be	ベリリウム	原子番号 4
B	ホウ素	原子番号 5
C	炭素	原子番号 6。ダイヤモンドも炭素でできている
N	窒素	原子番号 7。空気の約 8 割
O	酸素	原子番号 8。空気の約 2 割
F	フッ素	原子番号 9
Ne	ネオン	原子番号 10。看板の光で知られる
Na	ナトリウム	原子番号 11。食塩（NaCl）にふくまれる
Mg	マグネシウム	原子番号 12
Al	アルミニウム	原子番号 13。1 円玉の材料
Si	ケイ素	原子番号 14。半導体の材料
P	リン	原子番号 15
S	硫黄	原子番号 16
Cl	塩素	原子番号 17
Ar	アルゴン	原子番号 18
K	カリウム	原子番号 19
Ca	カルシウム	原子番号 20。骨や歯にふくまれる
Fe	鉄	原子番号 26
Cu	銅	原子番号 29。10 円玉の主な材料
Zn	亜鉛	原子番号 30
Ag	銀	原子番号 47
Au	金	原子番号 79
Hg	水銀	原子番号 80。常温で液体の金属
Pb	鉛	原子番号 82
I	ヨウ素	原子番号 53
Sn	スズ	原子番号 50
Ni	ニッケル	原子番号 28`;

const KOTOWAZA = `急《いそ》がば回《まわ》れ	急ぐときほど、遠回りでも確実な方法をとるほうが結局は早い
猿《さる》も木《き》から落《お》ちる	得意な人でも、ときには失敗することがある
石《いし》の上《うえ》にも三年《さんねん》	つらくてもがまんして続ければ、いつかは報われる
塵《ちり》も積《つ》もれば山《やま》となる	小さなものでも、積み重なれば大きなものになる
百聞《ひゃくぶん》は一見《いっけん》にしかず	何度も話を聞くより、一度自分の目で見るほうがよくわかる
継続《けいぞく》は力《ちから》なり	続けることそのものが、大きな力になる
早起《はやお》きは三文《さんもん》の徳《とく》	朝早く起きると、何かしら良いことがある
花《はな》より団子《だんご》	見た目の美しさより、実際に役立つもののほうを選ぶこと
転《ころ》ばぬ先《さき》の杖《つえ》	失敗しないよう、前もって用心しておくこと
二兎《にと》を追《お》う者《もの》は一兎《いっと》をも得《え》ず	二つのことを同時にねらうと、どちらもうまくいかない
覆水《ふくすい》盆《ぼん》に返《かえ》らず	一度してしまったことは、取り返しがつかない
良薬《りょうやく》は口《くち》に苦《にが》し	ためになる忠告ほど、聞くのがつらいものだ
三人《さんにん》寄《よ》れば文殊《もんじゅ》の知恵《ちえ》	ふつうの人でも、三人集まって相談すれば良い考えが出る
雨《あめ》降《ふ》って地《じ》固《かた》まる	もめごとのあとは、かえって前より関係が良くなる
井《い》の中《なか》の蛙《かわず》大海《たいかい》を知《し》らず	せまい世界にいて、広い世界を知らないこと
犬《いぬ》も歩《ある》けば棒《ぼう》に当《あ》たる	行動すると、思いがけない出来事（幸運や災難）に出会う
馬《うま》の耳《みみ》に念仏《ねんぶつ》	いくら言い聞かせても、効き目がないこと
猫《ねこ》に小判《こばん》	価値のわからない人に、価値のあるものを与えてもむだ
光陰《こういん》矢《や》のごとし	月日がたつのは、とても早い
備《そな》えあれば憂《うれ》いなし	ふだんから準備をしておけば、何が起きても心配ない
時《とき》は金《かね》なり	時間はお金と同じように大切なもの
七転《ななころ》び八起《やお》き	何度失敗しても、そのたびに立ち上がること
案《あん》ずるより産《う》むが易《やす》し	心配していたより、やってみると簡単なことが多い
善《ぜん》は急《いそ》げ	良いと思ったことは、迷わずすぐにやるのがよい
聞《き》くは一時《いっとき》の恥《はじ》、聞《き》かぬは一生《いっしょう》の恥《はじ》	知らないことは、恥ずかしがらずに聞くほうがよい`;

const AKASHEET = `水は 1 気圧で {{100}}℃ で沸騰する		0℃ でこおる
植物が光で養分をつくるはたらきを {{光合成}} という		葉の緑の粒（葉緑体）で行われる
日本でいちばん長い川は {{信濃川}}		長野県・新潟県を流れる
日本でいちばん高い山は {{富士山}}（{{3776}}m）
三角形の内角の和は {{180}} 度
水の化学式は {{H_2O}}		水素 2 つと酸素 1 つ
円の面積 = {{半径}} × {{半径}} × 円周率
1 年は {{365}} 日、うるう年は {{366}} 日
地球のまわりを回る天体は {{月}}
日本の国会は {{衆議院}} と {{参議院}} の二院制
光の速さは秒速およそ {{30 万::けた}} km
x^2 = 9 のとき、x = {{±3}}
音が伝わる速さは空気中でおよそ秒速 {{340}} m		気温で少し変わる
体の中で血液を送り出すのは {{心臓}}
日本の標準時の子午線は東経 {{135}} 度		兵庫県明石市を通る`;

export const SAMPLES: Sample[] = [
  { id: 'eitango', name: '中学英単語（一部）', desc: 'よく使う英単語 40 語と、自作の短い例文', tags: ['英語'], rows: EITANGO },
  { id: 'todoufuken', name: '都道府県と県庁所在地', desc: '47 都道府県の県庁所在地', tags: ['社会'], rows: TODOUFUKEN },
  { id: 'genso', name: '元素記号', desc: '元素記号 30 種と原子番号', tags: ['理科'], rows: GENSO },
  { id: 'kotowaza', name: 'ことわざ', desc: 'ことわざ 25 個（ふりがな・意味は自作の説明）', tags: ['国語'], rows: KOTOWAZA },
  { id: 'akasheet', name: '赤シートの例（理科・社会・数学）', desc: '{{ }} で隠した穴埋めの文 15 問', tags: ['穴埋め'], rows: AKASHEET },
];

export const sampleById = (id: string) => SAMPLES.find((s) => s.id === id);

/** サンプルのカード（表・裏・メモ） */
export const sampleRows = (s: Sample) =>
  s.rows.split('\n').map((l) => {
    const [front = '', back = '', note = ''] = l.split('\t');
    return { front, back, note };
  });

/** サンプルデッキを追加（すでにあればそのデッキの id を返す） */
export function addSample(d: Data, id: string, now = Date.now()): { data: Data; deckId: string } {
  const s = sampleById(id);
  const had = d.decks.find((x) => x.sample === id);
  if (!s || had) return { data: d, deckId: had?.id ?? '' };
  const deck: Deck = { id: uid('d'), name: s.name, created: now, sample: id };
  const cards: Card[] = sampleRows(s).map((r, i) => ({ id: uid(), deck: deck.id, front: r.front, back: r.back, note: r.note, tags: s.tags, created: now + i, srs: newSrs(), seen: 0, ok: 0 }));
  return { data: { ...d, decks: [...d.decks, deck], cards: [...d.cards, ...cards] }, deckId: deck.id };
}
