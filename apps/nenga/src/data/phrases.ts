/**
 * 年賀状の文例の部品（すべてオリジナルの文）。
 * 年賀状の慣習に合わせ、句読点（、。）は使わず、区切りは全角の空白にしている。
 * 「去年」や忌み言葉（去る・終わる・失う・倒れる・別れる など）も使わない（tests/bunrei.test.ts で確かめる）。
 */

export type Recipient = 'joushi' | 'torihiki' | 'yuujin' | 'shinseki' | 'sensei' | 'hisashiburi';
export type Relation = 'ue' | 'onaji' | 'shita';
export type News = 'none' | 'kekkon' | 'shussan' | 'tenshoku' | 'hikkoshi';
export type Tone = 'polite' | 'casual';

export const RECIPIENTS: { id: Recipient; label: string; relation: Relation; business?: boolean; formalOnly?: boolean }[] = [
  { id: 'joushi', label: '上司', relation: 'ue', formalOnly: true },
  { id: 'torihiki', label: '取引先', relation: 'ue', business: true, formalOnly: true },
  { id: 'yuujin', label: '友人', relation: 'onaji' },
  { id: 'shinseki', label: '親戚', relation: 'ue' },
  { id: 'sensei', label: '先生・恩師', relation: 'ue', formalOnly: true },
  { id: 'hisashiburi', label: '久しぶりの人', relation: 'onaji' },
];

export const RELATIONS: { id: Relation; label: string }[] = [
  { id: 'ue', label: '目上' },
  { id: 'onaji', label: '同年代・対等' },
  { id: 'shita', label: '年下・目下' },
];

export const NEWS: { id: News; label: string }[] = [
  { id: 'none', label: '特になし' },
  { id: 'kekkon', label: '結婚' },
  { id: 'shussan', label: '出産' },
  { id: 'tenshoku', label: '転職' },
  { id: 'hikkoshi', label: '引っ越し' },
];

export const TONES: { id: Tone; label: string }[] = [
  { id: 'polite', label: '丁寧' },
  { id: 'casual', label: 'カジュアル' },
];

export type Gashi = { text: string; kind: 'formal' | 'sentence' | 'short' | 'casual'; note: string };

/** 賀詞（新年を祝う言葉）。short は 1〜2 文字の略式で、目上の人には使わない */
export const GASHI: Gashi[] = [
  { text: '謹賀新年', kind: 'formal', note: '「謹んで新年を祝う」という敬意をこめた 4 文字の賀詞。目上・取引先にも使えます' },
  { text: '恭賀新年', kind: 'formal', note: '「うやうやしく新年を祝う」。謹賀新年と同じく目上に使えます' },
  { text: '謹んで新春のお慶びを申し上げます', kind: 'sentence', note: '文章の賀詞。もっとも丁寧で、ビジネスにも向きます' },
  { text: '謹んで新年のご祝詞を申し上げます', kind: 'sentence', note: '文章の賀詞。改まった相手に' },
  { text: '新春のお慶びを申し上げます', kind: 'sentence', note: '丁寧な文章の賀詞' },
  { text: 'あけましておめでとうございます', kind: 'sentence', note: '親しみのある丁寧な賀詞。目上にも使えます' },
  { text: '新年おめでとうございます', kind: 'sentence', note: 'すっきりした丁寧な賀詞' },
  { text: '賀正', kind: 'short', note: '1〜2 文字の賀詞は略式。友人や目下の相手に' },
  { text: '迎春', kind: 'short', note: '略式の賀詞。友人や目下の相手に' },
  { text: '初春', kind: 'short', note: '略式の賀詞。友人や目下の相手に' },
  { text: '寿', kind: 'short', note: '略式の賀詞。友人や目下の相手に' },
  { text: 'あけましておめでとう', kind: 'casual', note: '親しい相手向けのくだけた賀詞' },
  { text: 'Happy New Year', kind: 'casual', note: '親しい相手向け。英語の賀詞' },
];

/** 1〜2 文字の略式の賀詞（目上には避ける） */
export const SHORT_GASHI = ['賀正', '迎春', '初春', '寿', '賀春', '新春', '慶春', '頌春'];

type Parts = { thanks: string[]; wish: string[]; close: string[] };
export type Group = 'business' | 'work' | 'teacher' | 'family' | 'friend' | 'longtime';

export const GROUP_OF: Record<Recipient, Group> = {
  joushi: 'work',
  torihiki: 'business',
  yuujin: 'friend',
  shinseki: 'family',
  sensei: 'teacher',
  hisashiburi: 'longtime',
};

export const BODY: Record<Group, { polite: Parts; casual?: Parts }> = {
  business: {
    polite: {
      thanks: ['旧年中は格別のお引き立てを賜り　厚く御礼申し上げます', '昨年はひとかたならぬご愛顧を賜り　誠にありがとうございました', '旧年中は多大なるご支援をいただき　心より感謝申し上げます'],
      wish: ['本年も変わらぬご愛顧のほど　よろしくお願い申し上げます', '本年もより一層ご満足いただけるよう努めてまいります　何卒よろしくお願い申し上げます', '本年も倍旧のお引き立てを賜りますよう　お願い申し上げます'],
      close: ['貴社のますますのご発展を心よりお祈り申し上げます', '皆様のご健勝と貴社のご繁栄をお祈り申し上げます'],
    },
  },
  work: {
    polite: {
      thanks: ['昨年は大変お世話になりました', '旧年中は温かいご指導をいただき　誠にありがとうございました', '昨年は至らない点も多い中　丁寧にご指導くださり　ありがとうございました'],
      wish: ['本年もご指導ご鞭撻のほど　よろしくお願い申し上げます', '本年はより一層お役に立てるよう努めてまいります　引き続きよろしくお願いいたします', '本年も精一杯取り組んでまいります　どうぞよろしくお願いいたします'],
      close: ['皆様のご健康とご多幸をお祈り申し上げます', '実り多き一年となりますよう　心よりお祈り申し上げます'],
    },
  },
  teacher: {
    polite: {
      thanks: ['先生にはいつも温かく見守っていただき　感謝しております', '在学中に教えていただいたことを　今も大切にしております', '昨年は何かとお心にかけていただき　ありがとうございました'],
      wish: ['本年もどうぞよろしくお願い申し上げます', 'これからもご指導のほど　よろしくお願いいたします'],
      close: ['先生のご健康とご活躍を心よりお祈りいたします', '寒さ厳しき折　どうぞご自愛ください'],
    },
  },
  family: {
    polite: {
      thanks: ['昨年は何かとお世話になり　ありがとうございました', '旧年中はいろいろとお心遣いをいただき　ありがとうございました'],
      wish: ['本年もどうぞよろしくお願いいたします', '今年もまたお会いできるのを楽しみにしております'],
      close: ['皆様のご健康とご多幸をお祈りいたします', '寒い日が続きますので　どうぞお体を大切になさってください'],
    },
    casual: {
      thanks: ['昨年はいろいろとありがとう', '昨年もたくさんお世話になりました'],
      wish: ['今年もよろしくね', 'またみんなで集まれるのを楽しみにしています'],
      close: ['元気で過ごしてね', 'みんなにとって笑顔の多い一年になりますように'],
    },
  },
  friend: {
    polite: {
      thanks: ['昨年はいろいろとありがとうございました', '昨年は楽しい時間をありがとうございました'],
      wish: ['今年もどうぞよろしくお願いします', '今年もたくさんお話しできたらうれしいです'],
      close: ['素敵な一年になりますように', 'ご家族の皆様もお元気でお過ごしください'],
    },
    casual: {
      thanks: ['昨年はたくさん遊んでくれてありがとう', '昨年もいろいろ助けてくれてありがとう', '昨年も楽しい思い出をありがとう'],
      wish: ['今年もよろしくね', '今年はもっと会えたらうれしいな'],
      close: ['お互いにいい一年にしようね', '体に気をつけて元気でね'],
    },
  },
  longtime: {
    polite: {
      thanks: ['ご無沙汰しておりますが　お元気でお過ごしでしょうか', 'なかなかお会いできませんが　いかがお過ごしでしょうか'],
      wish: ['本年もどうぞよろしくお願いいたします', '近いうちにお会いできるとうれしいです'],
      close: ['皆様にとって幸多き一年となりますように', 'お体に気をつけて　健やかにお過ごしください'],
    },
    casual: {
      thanks: ['ずいぶん会っていないけど元気にしてる？', 'ご無沙汰しちゃってるけど　変わりなく過ごしてるかな'],
      wish: ['今年こそゆっくり会おうね', '今年もよろしくね'],
      close: ['素敵な一年になりますように', '風邪などひかないようにね'],
    },
  },
};

/** 近況の一文（仕事の相手向け／個人向け × 丁寧／カジュアル） */
export const NEWS_LINES: Record<Exclude<News, 'none'>, { work: string[]; polite: string[]; casual: string[] }> = {
  kekkon: {
    work: ['私事で恐縮ですが　昨年結婚いたしました　今後とも変わらぬご指導をお願い申し上げます'],
    polite: ['昨年結婚いたしました　未熟な二人ですが　今後ともよろしくお願いいたします', '昨年　新しい家族として歩み始めました　温かく見守っていただけるとうれしいです'],
    casual: ['昨年結婚しました！これからは二人で仲良くやっていきます', '昨年結婚しました　新居にもぜひ遊びに来てね'],
  },
  shussan: {
    work: ['私事ですが　昨年第一子が誕生いたしました　家族のためにも一層励んでまいります'],
    polite: ['昨年　家族が一人増えました　にぎやかな毎日を過ごしております', '昨年　長男（長女）が誕生しました　健やかに育つよう見守ってまいります'],
    casual: ['家族が一人増えて　毎日にぎやかです', '赤ちゃんが生まれました！今度会いに来てね'],
  },
  tenshoku: {
    work: ['昨年　新しい職場に移りました　これまでのご縁を大切に　新たな場所でも精進してまいります'],
    polite: ['昨年より新しい職場で働いております　心機一転努めてまいります', '昨年　新しい仕事を始めました　まだ慣れないことも多いですが元気にしております'],
    casual: ['昨年転職して新しい仕事を始めました　慣れないなりにがんばってるよ', '新しい職場にも少しずつなじんできました'],
  },
  hikkoshi: {
    work: ['昨年　下記の住所に転居いたしました　お近くにお越しの際はお立ち寄りください'],
    polite: ['昨年　下記の住所に転居いたしました　お近くにお越しの際はお気軽にお立ち寄りください', '昨年　住まいを新しくしました　落ち着いた暮らしを楽しんでおります'],
    casual: ['昨年引っ越しました！近くに来たら遊びに来てね', '新しい家にも慣れてきました　住所は下に書いておくね'],
  },
};

/** 添え書き（手書きで添える一言）。相手ごと */
export const SOEGAKI: Record<Group, { polite: string[]; casual?: string[] }> = {
  business: {
    polite: ['本年もお力添えのほどよろしくお願いいたします', '今年もご一緒できることを楽しみにしております', '本年も変わらぬお付き合いをお願いいたします', '昨年は大変お世話になりました　今年もよろしくお願いします'],
  },
  work: {
    polite: ['今年も一層精進いたします', 'ご家族の皆様にもよろしくお伝えください', '今年は新しい仕事にも挑戦したいと考えております', '昨年のご指導を糧に　今年もがんばります'],
  },
  teacher: {
    polite: ['先生の教えを胸に頑張っております', 'いつかまたお話を伺えたらうれしいです', 'お変わりなくお過ごしのことと存じます', '先生の授業を今でもよく思い出します'],
  },
  family: {
    polite: ['またみんなでお食事しましょう', 'お正月はゆっくり過ごせましたか', '子どもたちもすっかり大きくなりました', '今年もお会いできるのを楽しみにしています'],
    casual: ['またみんなでご飯食べようね', '今年も遊びに行くね', 'いつもありがとう'],
  },
  friend: {
    polite: ['またお茶でもしましょう', '近いうちにゆっくりお話ししたいです', 'お互い健康に気をつけて過ごしましょう'],
    casual: ['今年こそ一緒に旅行に行こうね', 'またご飯行こうね', '落ち着いたら連絡するね', 'お互い健康第一で！'],
  },
  longtime: {
    polite: ['いつかまたゆっくりお話ししたいです', 'お近くに来られる際はぜひご連絡ください', 'いつも年賀状で近況を知れるのがうれしいです'],
    casual: ['なかなか会えないけど元気にしてるかな', '近くに来ることがあったら連絡してね', '今年こそ会おうね'],
  },
};

/** 一言（添え書き）集。カテゴリ別 */
export const HITOKOTO: { id: string; label: string; items: string[] }[] = [
  { id: 'work', label: '上司・職場の人に', items: [...SOEGAKI.work.polite, '昨年は何かとご迷惑をおかけしました　今年もよろしくお願いいたします', 'ご一緒できる一年を楽しみにしております'] },
  { id: 'business', label: '取引先に', items: [...SOEGAKI.business.polite, '新しい年も末永いお付き合いをお願いいたします'] },
  { id: 'teacher', label: '先生・恩師に', items: [...SOEGAKI.teacher.polite, '寒い日が続きますのでどうぞご自愛ください'] },
  { id: 'family', label: '親戚に', items: [...SOEGAKI.family.polite, ...(SOEGAKI.family.casual ?? [])] },
  { id: 'friend', label: '友人に', items: [...SOEGAKI.friend.polite, ...(SOEGAKI.friend.casual ?? [])] },
  { id: 'longtime', label: '久しぶりの人に', items: [...SOEGAKI.longtime.polite, ...(SOEGAKI.longtime.casual ?? [])] },
  {
    id: 'news',
    label: '近況の報告に',
    items: ['昨年結婚しました　これからもよろしくお願いします', '家族が一人増えました　にぎやかな毎日です', '新しい職場で元気に働いています', '昨年引っ越しました　お近くにお越しの際はぜひ', '子どもが今年から小学生になります'],
  },
  {
    id: 'health',
    label: '健康を気づかう',
    items: ['寒い日が続きますのでお体を大切に', '健やかな一年になりますように', '笑顔あふれる一年になりますように', '無理をせず元気にお過ごしください'],
  },
];

/** 日付の行の書き方 */
export const DATE_STYLES = [
  { id: 'reiwa-gantan', label: '令和◯年　元旦' },
  { id: 'seireki-gantan', label: '二〇二七年　元旦' },
  { id: 'reiwa-ganjitsu', label: '令和◯年　元日' },
  { id: 'none', label: '日付を入れない' },
] as const;
export type DateStyle = (typeof DATE_STYLES)[number]['id'];
