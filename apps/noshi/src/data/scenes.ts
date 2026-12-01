/**
 * 場面ごとの金額の目安・表書き・水引・時期。すべて「一般的な目安」で、地域・宗教・家の考え方で変わる。
 * 金額は [下限, 上限]（円）。null はその組み合わせがあまりないため目安を出さない。
 */

export type SceneKind = 'iwai' | 'chouji' | 'mimai' | 'other';
export type Range = readonly [number, number];
export type Relation = { id: string; label: string; ranges: (Range | null)[] };
export type Musubi = 'chou' | 'musubikiri' | 'awaji';
export type MizuhikiColor = 'kouhaku' | 'kingin' | 'kokubyaku' | 'sougin' | 'kiiro';
/** 偶数の扱い: kekkon（結婚: 割り切れる）、chouji（弔事: 重なる）、none（あまり気にしない） */
export type EvenRule = 'kekkon' | 'chouji' | 'none';

export type Scene = {
  id: string;
  label: string;
  /** ボタンに出す短い名前 */
  short: string;
  kind: SceneKind;
  /** 2 つめの軸の名前（あなたの年代・子どもの学年など）。軸が 1 つだけのときは '' */
  axisLabel: string;
  axis: string[];
  relations: Relation[];
  even: EvenRule;
  /** お札: new（新札）／avoid（新札は避ける）／either（どちらでも） */
  satsu: 'new' | 'avoid' | 'either';
  /** 渡す時期 */
  timing: string;
  /** お返しの目安（なければ空） */
  okaeshi: string;
  /** この場面の注意（自動の注意とは別に、いつも出す） */
  notes: string[];
  musubi: Musubi;
  color: MizuhikiColor;
  /** のし（熨斗）をつけるか */
  noshi: boolean;
  /** 薄墨で書くか */
  usuzumi: boolean;
  /** 表書きの候補（弔事は宗教で変わるので omotegakiFor を使う） */
  omote: Omote[];
  /** のし紙・袋の種類の説明 */
  fukuro: string;
};

export type Omote = { text: string; note: string };

const AGE4 = ['20代', '30代', '40代', '50代以上'];
const ONE = [''];
const r = (a: number, b: number): Range => [a, b];
/** 4 つの年代で同じ目安 */
const all4 = (a: number, b: number) => [r(a, b), r(a, b), r(a, b), r(a, b)];

export const SCENES: Scene[] = [
  {
    id: 'goshugi',
    label: '結婚式のご祝儀（披露宴に出席）',
    short: 'ご祝儀',
    kind: 'iwai',
    axisLabel: 'あなたの年代',
    axis: AGE4,
    relations: [
      { id: 'tomodachi', label: '友人', ranges: [r(30000, 30000), r(30000, 30000), r(30000, 50000), r(30000, 50000)] },
      { id: 'douryou', label: '職場の同僚', ranges: all4(30000, 30000) },
      { id: 'buka', label: '部下（あなたが上司）', ranges: [r(30000, 30000), r(30000, 50000), r(30000, 50000), r(50000, 50000)] },
      { id: 'kyoudai', label: '兄弟姉妹', ranges: [r(30000, 50000), r(50000, 100000), r(50000, 100000), r(50000, 100000)] },
      { id: 'itoko', label: 'いとこ', ranges: [r(30000, 30000), r(30000, 50000), r(30000, 50000), r(50000, 50000)] },
      { id: 'oimei', label: '甥・姪', ranges: [r(30000, 50000), r(50000, 100000), r(50000, 100000), r(50000, 100000)] },
      { id: 'torihiki', label: '取引先', ranges: [r(30000, 30000), r(30000, 50000), r(30000, 50000), r(30000, 50000)] },
    ],
    even: 'kekkon',
    satsu: 'new',
    timing: '式の当日に受付で渡します。袱紗（ふくさ）に包んで持参し、受付で取り出して渡すのが丁寧です。',
    okaeshi: '引出物と料理がお返しにあたるため、別にお返しはしないのが一般的です。',
    notes: ['夫婦で出席するときは 2 人で 5 万円〜（3 万円 ×2 ではなく 5 万円）とすることが多いです。', '欠席の連絡を早めにした場合は、ご祝儀ではなく結婚祝い（1 万円前後や品物）を贈ることが多いです。'],
    musubi: 'musubikiri',
    color: 'kouhaku',
    noshi: true,
    usuzumi: false,
    omote: [
      { text: '寿', note: '結婚祝いでいちばん多い表書き。印刷済みの祝儀袋にもよく使われます' },
      { text: '御結婚御祝', note: '「御結婚御祝」は 5 文字。「結婚御祝」の 4 文字は「死」を連想するとして避ける人もいます' },
      { text: '御祝', note: 'どの場面にも使える表書き' },
    ],
    fukuro: '紅白または金銀の「結び切り」か「あわじ結び」で、のしつきの祝儀袋。3 万円以上なら水引が本物の豪華な袋、1 万円前後なら印刷の水引の袋が釣り合います。',
  },
  {
    id: 'kekkon',
    label: '結婚祝い（式に出ない・招待されていない）',
    short: '結婚祝い',
    kind: 'iwai',
    axisLabel: 'あなたの年代',
    axis: AGE4,
    relations: [
      { id: 'tomodachi', label: '友人', ranges: [r(5000, 10000), r(10000, 10000), r(10000, 30000), r(10000, 30000)] },
      { id: 'douryou', label: '職場の同僚', ranges: [r(5000, 10000), r(5000, 10000), r(10000, 10000), r(10000, 10000)] },
      { id: 'buka', label: '部下（あなたが上司）', ranges: [r(10000, 10000), r(10000, 10000), r(10000, 30000), r(10000, 30000)] },
      { id: 'shinzoku', label: '親族', ranges: [r(10000, 30000), r(10000, 50000), r(30000, 50000), r(30000, 50000)] },
    ],
    even: 'kekkon',
    satsu: 'new',
    timing: '結婚の報告を受けてから、式の 1〜2 か月前から 1 週間前まで（式がない場合は報告から 1 か月以内）に贈ります。',
    okaeshi: 'いただいた額の半分（半返し）程度の「結婚内祝い」を、挙式後 1 か月以内に贈るのが一般的です。',
    notes: ['現金のかわりに 5,000 円〜1 万円程度の品物（カタログギフトなど）を贈ることも多いです。'],
    musubi: 'musubikiri',
    color: 'kouhaku',
    noshi: true,
    usuzumi: false,
    omote: [
      { text: '寿', note: '結婚祝いでいちばん多い表書き' },
      { text: '御結婚御祝', note: '5 文字の正式な書き方' },
      { text: '御祝', note: 'どの場面にも使える表書き' },
    ],
    fukuro: '紅白の「結び切り」か「あわじ結び」、のしつき。蝶結び（何度あってもよい）は使いません。',
  },
  {
    id: 'shussan',
    label: '出産祝い',
    short: '出産祝い',
    kind: 'iwai',
    axisLabel: 'あなたの年代',
    axis: AGE4,
    relations: [
      { id: 'tomodachi', label: '友人', ranges: all4(5000, 10000) },
      { id: 'douryou', label: '職場の同僚・部下', ranges: [r(3000, 5000), r(5000, 10000), r(5000, 10000), r(5000, 10000)] },
      { id: 'kyoudai', label: '兄弟姉妹', ranges: [r(10000, 30000), r(10000, 30000), r(10000, 30000), r(10000, 50000)] },
      { id: 'shinseki', label: 'そのほかの親戚', ranges: [r(5000, 10000), r(5000, 10000), r(10000, 10000), r(10000, 30000)] },
      { id: 'mago', label: '子ども（孫が生まれた）', ranges: [null, null, r(30000, 100000), r(30000, 100000)] },
    ],
    even: 'none',
    satsu: 'new',
    timing: '生後 7 日（お七夜）から 1 か月頃（お宮参り）までに。母子の体調を考え、訪問は相手の都合を聞いてから。',
    okaeshi: 'いただいた額の半分〜3 分の 1 程度の「出産内祝い」を、生後 1 か月頃に赤ちゃんの名前で贈るのが一般的です。',
    notes: ['職場では数人で出し合って品物を贈ることも多いです（1 人 1,000〜3,000 円）。'],
    musubi: 'chou',
    color: 'kouhaku',
    noshi: true,
    usuzumi: false,
    omote: [
      { text: '御出産御祝', note: '正式な書き方' },
      { text: '祝御出産', note: '短く書くとき' },
      { text: '御祝', note: 'どの場面にも使える表書き' },
    ],
    fukuro: '紅白の「蝶結び」（何度あってもうれしいこと）、のしつき。',
  },
  {
    id: 'nyuugaku',
    label: '入学祝い',
    short: '入学祝い',
    kind: 'iwai',
    axisLabel: '入学する学校',
    axis: ['小学校', '中学校', '高校', '大学'],
    relations: [
      { id: 'mago', label: '孫', ranges: [r(10000, 30000), r(10000, 30000), r(10000, 50000), r(30000, 100000)] },
      { id: 'oimei', label: '甥・姪', ranges: [r(5000, 10000), r(10000, 10000), r(10000, 10000), r(10000, 30000)] },
      { id: 'chijin', label: '友人・知人の子ども', ranges: [r(3000, 5000), r(5000, 5000), r(5000, 10000), r(5000, 10000)] },
    ],
    even: 'none',
    satsu: 'new',
    timing: '入学が決まってから入学式の 1 週間前くらいまで（3 月中）に。',
    okaeshi: '子どもの入学祝いには、基本的にお返しは不要です。子ども本人からのお礼の言葉や手紙を。いただいた額が多いときは 3 分の 1〜半分程度の「内祝」を贈ることも。',
    notes: ['入学祝いは身内（親族）で贈ることが多く、友人・知人の子どもには贈らないことも一般的です。'],
    musubi: 'chou',
    color: 'kouhaku',
    noshi: true,
    usuzumi: false,
    omote: [
      { text: '御入学御祝', note: '正式な書き方' },
      { text: '祝御入学', note: '短く書くとき' },
      { text: '御祝', note: 'どの場面にも使える表書き' },
    ],
    fukuro: '紅白の「蝶結び」、のしつき。',
  },
  {
    id: 'shuushoku',
    label: '就職祝い',
    short: '就職祝い',
    kind: 'iwai',
    axisLabel: '',
    axis: ONE,
    relations: [
      { id: 'ko', label: '子ども', ranges: [r(30000, 100000)] },
      { id: 'mago', label: '孫', ranges: [r(10000, 50000)] },
      { id: 'oimei', label: '甥・姪', ranges: [r(10000, 30000)] },
      { id: 'tomodachi', label: '友人', ranges: [r(5000, 10000)] },
      { id: 'kouhai', label: '後輩・部下', ranges: [r(5000, 10000)] },
    ],
    even: 'none',
    satsu: 'new',
    timing: '就職が決まってから入社の 1 週間前くらいまでに。',
    okaeshi: '基本的にお返しは不要です。初任給で贈り物をしたり、お礼の手紙を送ったりするとよろこばれます。',
    notes: ['名刺入れ・ペンなど、仕事で使える品物を贈ることも多いです。'],
    musubi: 'chou',
    color: 'kouhaku',
    noshi: true,
    usuzumi: false,
    omote: [
      { text: '御就職御祝', note: '正式な書き方' },
      { text: '祝御就職', note: '短く書くとき' },
      { text: '御祝', note: 'どの場面にも使える表書き' },
    ],
    fukuro: '紅白の「蝶結び」、のしつき。',
  },
  {
    id: 'shichigosan',
    label: '七五三のお祝い',
    short: '七五三',
    kind: 'iwai',
    axisLabel: '',
    axis: ONE,
    relations: [
      { id: 'mago', label: '孫', ranges: [r(10000, 30000)] },
      { id: 'oimei', label: '甥・姪', ranges: [r(5000, 10000)] },
      { id: 'chijin', label: '友人・知人の子ども', ranges: [r(3000, 5000)] },
    ],
    even: 'none',
    satsu: 'new',
    timing: 'お参りの日（11 月 15 日前後）の 1 週間前くらいまでに。',
    okaeshi: '基本的にお返しは不要です。千歳飴や写真を添えてお礼を伝えます。',
    notes: ['七五三は家族のお祝いなので、親族以外は贈らないことも多いです。'],
    musubi: 'chou',
    color: 'kouhaku',
    noshi: true,
    usuzumi: false,
    omote: [
      { text: '祝七五三', note: 'もっとも一般的' },
      { text: '御祝', note: 'どの場面にも使える表書き' },
      { text: '祝御髪置', note: '3 歳（髪置きの儀）のとき。5 歳男の子は「祝御袴着」、7 歳女の子は「祝御帯解」' },
    ],
    fukuro: '紅白の「蝶結び」、のしつき。',
  },
  {
    id: 'chouju',
    label: '長寿のお祝い（還暦・古希・喜寿など）',
    short: '長寿祝い',
    kind: 'iwai',
    axisLabel: '',
    axis: ONE,
    relations: [
      { id: 'ryoushin', label: '両親', ranges: [r(10000, 50000)] },
      { id: 'sofubo', label: '祖父母', ranges: [r(10000, 30000)] },
      { id: 'shinseki', label: 'そのほかの親戚', ranges: [r(5000, 10000)] },
      { id: 'onshi', label: '恩師・上司', ranges: [r(5000, 10000)] },
    ],
    even: 'none',
    satsu: 'new',
    timing: '誕生日、または家族が集まる日（敬老の日・お正月など）に。',
    okaeshi: '基本的にお返しは不要です。お祝いの席を設けることがお返しにあたります。',
    notes: ['現金より、名前の入った品物や食事会を贈ることも多いです。'],
    musubi: 'chou',
    color: 'kouhaku',
    noshi: true,
    usuzumi: false,
    omote: [
      { text: '祝還暦', note: '60 歳（数え 61 歳）。古希（70 歳）・喜寿（77 歳）・傘寿（80 歳）・米寿（88 歳）・卒寿（90 歳）・白寿（99 歳）も「祝〇〇」' },
      { text: '寿', note: '長寿のお祝い全般に' },
      { text: '御祝', note: 'どの場面にも使える表書き' },
    ],
    fukuro: '紅白の「蝶結び」、のしつき。米寿などでは金銀の水引を使うことも。',
  },
  {
    id: 'shinchiku',
    label: '新築祝い・引っ越し祝い',
    short: '新築祝い',
    kind: 'iwai',
    axisLabel: 'あなたの年代',
    axis: AGE4,
    relations: [
      { id: 'ko', label: '子ども（親から）', ranges: [null, null, r(50000, 100000), r(50000, 100000)] },
      { id: 'kyoudai', label: '兄弟姉妹', ranges: [r(10000, 30000), r(10000, 30000), r(30000, 50000), r(30000, 50000)] },
      { id: 'shinseki', label: 'そのほかの親戚', ranges: [r(10000, 10000), r(10000, 30000), r(10000, 30000), r(10000, 30000)] },
      { id: 'tomodachi', label: '友人', ranges: [r(5000, 10000), r(10000, 10000), r(10000, 10000), r(10000, 10000)] },
      { id: 'shokuba', label: '職場の人', ranges: [r(5000, 10000), r(5000, 10000), r(10000, 10000), r(10000, 10000)] },
    ],
    even: 'none',
    satsu: 'new',
    timing: '新居に移ってから 2 か月以内に。お披露目に招かれたら当日持参します。',
    okaeshi: 'お披露目に招いてもてなすことがお返しにあたります。招かない人には半返し程度の「新築内祝」を 1 か月以内に。',
    notes: ['ライター・灰皿・赤いもの・キャンドルなど、火事を連想させる品物は避けるのが一般的です。', '賃貸への引っ越しは「御引越御祝」「御新居御祝」とし、「新築」は使いません。'],
    musubi: 'chou',
    color: 'kouhaku',
    noshi: true,
    usuzumi: false,
    omote: [
      { text: '御新築御祝', note: '一戸建てを新築したとき' },
      { text: '御新居御祝', note: 'マンションの購入・賃貸への引っ越しのとき' },
      { text: '御祝', note: 'どの場面にも使える表書き' },
    ],
    fukuro: '紅白の「蝶結び」、のしつき。',
  },
  {
    id: 'kaigyou',
    label: '開店・開業祝い',
    short: '開店祝い',
    kind: 'iwai',
    axisLabel: '',
    axis: ONE,
    relations: [
      { id: 'shinzoku', label: '親族', ranges: [r(10000, 50000)] },
      { id: 'tomodachi', label: '友人・知人', ranges: [r(10000, 30000)] },
      { id: 'torihiki', label: '取引先', ranges: [r(10000, 30000)] },
    ],
    even: 'none',
    satsu: 'new',
    timing: '開店・開業の日の 1 週間前から当日までに。花を贈る場合は前日か当日の朝に届くように。',
    okaeshi: '開店記念の品やお披露目に招くことがお返しにあたります。',
    notes: ['火を連想させる赤い品物・ライターなどは避けるのが一般的です。'],
    musubi: 'chou',
    color: 'kouhaku',
    noshi: true,
    usuzumi: false,
    omote: [
      { text: '御開店御祝', note: 'お店を開いたとき。会社なら「御開業御祝」、事務所なら「御開設御祝」' },
      { text: '祝御開業', note: '短く書くとき' },
      { text: '御祝', note: 'どの場面にも使える表書き' },
    ],
    fukuro: '紅白の「蝶結び」、のしつき。',
  },
  {
    id: 'otoshidama',
    label: 'お年玉',
    short: 'お年玉',
    kind: 'other',
    axisLabel: '子どもの年齢',
    axis: ['未就学児', '小学校低学年', '小学校高学年', '中学生', '高校生', '大学生'],
    relations: [
      { id: 'kazoku', label: '子ども・孫', ranges: [r(500, 1000), r(1000, 3000), r(3000, 5000), r(5000, 5000), r(5000, 10000), r(10000, 10000)] },
      { id: 'oimei', label: '甥・姪・親戚の子ども', ranges: [r(500, 1000), r(1000, 3000), r(3000, 5000), r(3000, 5000), r(5000, 10000), r(5000, 10000)] },
      { id: 'chijin', label: '友人・知人の子ども', ranges: [r(500, 1000), r(1000, 1000), r(1000, 3000), r(3000, 5000), r(3000, 5000), r(5000, 5000)] },
    ],
    even: 'none',
    satsu: 'new',
    timing: '元日から松の内（1 月 7 日、関西では 15 日）までに。',
    okaeshi: 'お返しは不要です。親どうしで同じくらいの額を渡し合うことが多いです。',
    notes: ['目安は「学年 ÷ 2 × 1,000 円」とする家庭もあります。きょうだいや親戚どうしで額をそろえておくと安心です。', '目上の人の子どもには「お年玉」ではなく「御年賀」「文具料」として渡すのがよいとされます。'],
    musubi: 'chou',
    color: 'kouhaku',
    noshi: false,
    usuzumi: false,
    omote: [
      { text: 'お年玉', note: 'ぽち袋の表に。裏に自分の名前を書くと、子どもの親が誰からか分かります' },
      { text: '御年賀', note: '目上の人の子どもに渡すとき' },
      { text: '文具料', note: '目上の人の子どもに、学用品代として渡すとき' },
    ],
    fukuro: 'ぽち袋（小さな祝儀袋）。お札は三つ折りにして、肖像が内側になるよう表を上に入れます。',
  },
  {
    id: 'senbetsu',
    label: '餞別（転勤・退職・引っ越し）',
    short: '餞別',
    kind: 'other',
    axisLabel: '',
    axis: ONE,
    relations: [
      { id: 'joushi', label: '上司', ranges: [r(5000, 10000)] },
      { id: 'douryou', label: '同僚', ranges: [r(3000, 5000)] },
      { id: 'buka', label: '部下・後輩', ranges: [r(5000, 10000)] },
      { id: 'tomodachi', label: '友人', ranges: [r(5000, 10000)] },
      { id: 'shinzoku', label: '親族', ranges: [r(10000, 30000)] },
      { id: 'kinjo', label: '近所の人', ranges: [r(3000, 5000)] },
    ],
    even: 'none',
    satsu: 'new',
    timing: '最後の出勤日や送別会の日、引っ越しの数日前までに。',
    okaeshi: '基本的にお返しは不要です。新しい場所に落ち着いたら、お礼の手紙や近況を送ります。',
    notes: ['職場では、部署でまとめて 1 人 1,000〜3,000 円ほどを出し合い、品物にすることが多いです。', '「餞別」は目下の人に贈る言葉とされ、目上の人には「御礼」「おはなむけ」とするのが無難です。'],
    musubi: 'chou',
    color: 'kouhaku',
    noshi: true,
    usuzumi: false,
    omote: [
      { text: '御餞別', note: '同僚・部下・友人に' },
      { text: '御礼', note: '目上の人に' },
      { text: '御祝', note: '栄転・定年退職のお祝いとして' },
    ],
    fukuro: '紅白の「蝶結び」、のしつき。結婚退職のときは「結び切り」にします。',
  },
  {
    id: 'omimai',
    label: 'お見舞い（病気・けが）',
    short: 'お見舞い',
    kind: 'mimai',
    axisLabel: 'あなたの年代',
    axis: AGE4,
    relations: [
      { id: 'shinzoku', label: '親族（両親・兄弟姉妹）', ranges: [r(10000, 30000), r(10000, 30000), r(10000, 30000), r(10000, 30000)] },
      { id: 'shinseki', label: 'そのほかの親戚', ranges: [r(5000, 10000), r(5000, 10000), r(5000, 10000), r(10000, 10000)] },
      { id: 'tomodachi', label: '友人・知人', ranges: [r(3000, 5000), r(3000, 5000), r(5000, 10000), r(5000, 10000)] },
      { id: 'shokuba', label: '職場の人', ranges: [r(3000, 5000), r(3000, 5000), r(5000, 5000), r(5000, 10000)] },
    ],
    even: 'none',
    satsu: 'either',
    timing: '入院して数日たち、容体が落ち着いてから。相手や家族の都合を先に聞きます。',
    okaeshi: '退院後 10 日〜1 か月ほどで、いただいた額の 3 分の 1〜半分程度の「快気祝い」を贈るのが一般的です。',
    notes: ['目上の人に現金を贈るのは失礼とされることがあります。品物（タオル・本など）にするか、「御伺」とします。', '鉢植え（根付く＝寝付く）、シクラメン・菊、香りの強い花は避けるのが一般的です。'],
    musubi: 'musubikiri',
    color: 'kouhaku',
    noshi: false,
    usuzumi: false,
    omote: [
      { text: '御見舞', note: 'もっとも一般的な表書き' },
      { text: '祈御全快', note: '回復を願う気持ちを込めて' },
      { text: '御伺', note: '目上の人へ' },
    ],
    fukuro: '紅白の「結び切り」で、のしはつけないのが一般的です。水引のない白い封筒（左側に赤い帯があるもの）も使います。',
  },
  {
    id: 'kouden',
    label: '香典（通夜・葬儀）',
    short: '香典',
    kind: 'chouji',
    axisLabel: 'あなたの年代',
    axis: AGE4,
    relations: [
      { id: 'ryoushin', label: '両親（配偶者の両親も）', ranges: [r(30000, 100000), r(50000, 100000), r(50000, 100000), r(100000, 100000)] },
      { id: 'kyoudai', label: '兄弟姉妹', ranges: [r(30000, 50000), r(30000, 50000), r(50000, 50000), r(50000, 50000)] },
      { id: 'sofubo', label: '祖父母', ranges: [r(10000, 10000), r(10000, 30000), r(30000, 50000), r(30000, 50000)] },
      { id: 'oji', label: 'おじ・おば', ranges: [r(10000, 10000), r(10000, 10000), r(10000, 30000), r(10000, 30000)] },
      { id: 'shinseki', label: 'そのほかの親戚', ranges: [r(5000, 10000), r(5000, 10000), r(10000, 10000), r(10000, 30000)] },
      { id: 'tomodachi', label: '友人・知人', ranges: [r(3000, 5000), r(5000, 10000), r(5000, 10000), r(5000, 10000)] },
      { id: 'shokuba', label: '職場の上司・同僚', ranges: [r(3000, 5000), r(5000, 10000), r(5000, 10000), r(10000, 10000)] },
      { id: 'shokuba-kazoku', label: '職場の人の家族', ranges: [r(3000, 5000), r(3000, 5000), r(3000, 10000), r(5000, 10000)] },
      { id: 'torihiki', label: '取引先', ranges: [r(5000, 10000), r(5000, 10000), r(10000, 10000), r(10000, 30000)] },
      { id: 'kinjo', label: '近所の人', ranges: all4(3000, 5000) },
    ],
    even: 'chouji',
    satsu: 'avoid',
    timing: '通夜か葬儀・告別式のどちらかで受付に渡します（両方に出るときは通夜で）。袱紗に包んで持参します。',
    okaeshi: '「香典返し」として、いただいた額の半分〜3 分の 1 程度の品物を、四十九日（忌明け）のあとに贈るのが一般的です。葬儀の当日に渡す「即日返し」も増えています。',
    notes: ['家族葬などで「香典辞退」とされているときは、無理に渡さないのがマナーです。', '高すぎる額は、遺族の香典返しの負担になります。目安の範囲に収めるのが無難です。'],
    musubi: 'musubikiri',
    color: 'kokubyaku',
    noshi: false,
    usuzumi: true,
    omote: [],
    fukuro: '黒白または双銀の「結び切り」（関西などでは黄白も）。のしはつけません。蓮の花の絵柄は仏式だけ、十字架・百合はキリスト教だけに使います。',
  },
  {
    id: 'houji',
    label: '法事・法要（四十九日・一周忌など）',
    short: '法事',
    kind: 'chouji',
    axisLabel: 'あなたの年代',
    axis: AGE4,
    relations: [
      { id: 'shinzoku', label: '親族', ranges: [r(10000, 30000), r(10000, 30000), r(10000, 50000), r(10000, 50000)] },
      { id: 'tomodachi', label: '友人・知人', ranges: [r(5000, 10000), r(5000, 10000), r(10000, 10000), r(10000, 30000)] },
    ],
    even: 'chouji',
    satsu: 'either',
    timing: '法要の当日、施主（遺族の代表）に「本日はお招きいただき…」と挨拶して渡します。',
    okaeshi: '施主から当日に「粗供養」「志」として引き物が渡されることが多いです。',
    notes: ['法要のあとの会食（お斎）に出るときは、1 人あたり 5,000〜1 万円ほど多めに包むことが多いです。夫婦で出るときは 2 人分を目安に。', '四十九日のあとは薄墨でなく、普通の濃い墨で書くのが一般的です。'],
    musubi: 'musubikiri',
    color: 'kokubyaku',
    noshi: false,
    usuzumi: false,
    omote: [],
    fukuro: '黒白・双銀・黄白（関西など）の「結び切り」。のしはつけません。',
  },
];

export const sceneById = (id: string | undefined) => SCENES.find((s) => s.id === id);
export const DEFAULT_SCENE = 'goshugi';

export const SCENE_GROUPS: { label: string; kinds: SceneKind[] }[] = [
  { label: 'お祝い', kinds: ['iwai'] },
  { label: 'お見舞い・弔事', kinds: ['mimai', 'chouji'] },
  { label: 'そのほか', kinds: ['other'] },
];

// ---- 宗教と表書き（弔事） ----
export type Religion = 'unknown' | 'bukkyou' | 'shinshuu' | 'shintou' | 'catholic' | 'protestant';
export const RELIGIONS: { v: Religion; label: string }[] = [
  { v: 'unknown', label: 'わからない' },
  { v: 'bukkyou', label: '仏式' },
  { v: 'shinshuu', label: '浄土真宗' },
  { v: 'shintou', label: '神式（神道）' },
  { v: 'catholic', label: 'キリスト教（カトリック）' },
  { v: 'protestant', label: 'キリスト教（プロテスタント）' },
];

const KOUDEN_OMOTE: Record<Religion, Omote[]> = {
  unknown: [
    { text: '御霊前', note: '宗教が分からないときに広く使えます。ただし浄土真宗とプロテスタントでは使わないとされます' },
    { text: '御香典', note: '仏式ならどの宗派でも使えます' },
  ],
  bukkyou: [
    { text: '御霊前', note: '四十九日より前（通夜・葬儀）に' },
    { text: '御香典', note: 'どの宗派でも使えます' },
    { text: '御香料', note: '御香典と同じ意味' },
  ],
  shinshuu: [
    { text: '御仏前', note: '浄土真宗では亡くなるとすぐ仏になると考えるため、通夜・葬儀でも「御仏前」' },
    { text: '御香典', note: 'どの宗派でも使えます' },
  ],
  shintou: [
    { text: '御玉串料', note: '神式でもっとも一般的' },
    { text: '御榊料', note: '御玉串料と同じ意味' },
    { text: '御霊前', note: '神式でも使えます' },
  ],
  catholic: [
    { text: '御花料', note: 'キリスト教で広く使えます' },
    { text: '御ミサ料', note: 'カトリックで使います' },
    { text: '御霊前', note: 'カトリックでは使えるとされます' },
  ],
  protestant: [
    { text: '御花料', note: 'キリスト教で広く使えます' },
    { text: '献花料', note: '献花のある式で' },
    { text: '忌慰料', note: 'プロテスタントで使うことがあります' },
  ],
};

const HOUJI_OMOTE: Record<Religion, Omote[]> = {
  unknown: [
    { text: '御仏前', note: '仏式の四十九日以降の法要に' },
    { text: '御供物料', note: 'お供え物のかわりに現金を包むとき' },
  ],
  bukkyou: [
    { text: '御仏前', note: '四十九日以降の法要に（四十九日の当日も「御仏前」が一般的）' },
    { text: '御供物料', note: 'お供え物のかわりに現金を包むとき' },
    { text: '御香料', note: '法要でも使えます' },
  ],
  shinshuu: [
    { text: '御仏前', note: '浄土真宗では通夜から法要までずっと「御仏前」' },
    { text: '御供物料', note: 'お供え物のかわりに' },
  ],
  shintou: [
    { text: '御玉串料', note: '五十日祭・一年祭などの霊祭に' },
    { text: '御神饌料', note: 'お供え物のかわりに' },
  ],
  catholic: [
    { text: '御花料', note: '追悼ミサに' },
    { text: '御ミサ料', note: 'カトリックで' },
  ],
  protestant: [
    { text: '御花料', note: '記念式（召天記念日）に' },
    { text: '献花料', note: '献花のある式で' },
  ],
};

/** 場面（と宗教）に合う表書きの候補。最初の 1 つがおすすめ */
export function omotegakiFor(sceneId: string, religion: Religion = 'unknown'): Omote[] {
  if (sceneId === 'kouden') return KOUDEN_OMOTE[religion];
  if (sceneId === 'houji') return HOUJI_OMOTE[religion];
  return sceneById(sceneId)?.omote ?? [];
}

/** 弔事の水引の色（宗教・地域で変わる） */
export function choujiColorNote(religion: Religion): string {
  if (religion === 'shintou') return '神式は双銀か黒白の結び切り。蓮の花の絵柄の袋は仏式用なので使いません。';
  if (religion === 'catholic' || religion === 'protestant') return 'キリスト教は水引のない白い封筒か、十字架・百合の絵柄の袋（「御花料」と印刷されたもの）を使います。';
  return '黒白か双銀の結び切りが一般的です。関西・北陸などでは、法要に黄白の水引を使うことも多いです。';
}

// ---- 水引 ----
export const MUSUBI: Record<Musubi, { label: string; reading: string; meaning: string; use: string }> = {
  chou: {
    label: '蝶結び',
    reading: 'ちょうむすび',
    meaning: '何度でも結び直せることから「何度あってもうれしいこと」に使います。花結びとも呼びます。',
    use: '出産・入学・就職・新築・長寿のお祝い、お中元・お歳暮、お礼、お年玉など',
  },
  musubikiri: {
    label: '結び切り',
    reading: 'むすびきり',
    meaning: 'ほどけない結び方で「一度きりであってほしいこと」に使います。',
    use: '結婚（紅白・金銀）、お見舞い・快気祝い（紅白）、香典・法要・香典返し（黒白・双銀・黄白）',
  },
  awaji: {
    label: 'あわじ結び',
    reading: 'あわじむすび（あわび結び）',
    meaning: '結び切りの一種で、両端を引くとさらに固く結ばれることから「末永いお付き合い」の意味もあります。',
    use: '結婚、弔事全般。関西では慶事全般に使うこともあります',
  },
};

export const COLORS: Record<MizuhikiColor, { label: string; dark: string; light: string; use: string }> = {
  kouhaku: { label: '紅白', dark: '#c5203a', light: '#ffffff', use: 'お祝い全般・お見舞い' },
  kingin: { label: '金銀', dark: '#b08a2e', light: '#b9bec4', use: '結婚・長寿など特に格の高いお祝い' },
  kokubyaku: { label: '黒白', dark: '#1d1d1d', light: '#ffffff', use: '香典・法要・香典返し' },
  sougin: { label: '双銀', dark: '#8d949b', light: '#c3c8cd', use: '香典（高額のとき・神式）' },
  kiiro: { label: '黄白', dark: '#c49a1a', light: '#ffffff', use: '関西・北陸などの法要・香典返し' },
};

// ---- のし紙のプリセット（印刷タブ） ----
export type NoshiPreset = { id: string; label: string; omote: string; musubi: Musubi; color: MizuhikiColor; noshi: boolean; group: string };

export const NOSHI_PRESETS: NoshiPreset[] = [
  { id: 'oiwai', label: '御祝（お祝い全般）', omote: '御祝', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'お祝い' },
  { id: 'kotobuki', label: '寿（結婚祝い）', omote: '寿', musubi: 'musubikiri', color: 'kouhaku', noshi: true, group: 'お祝い' },
  { id: 'shussan', label: '御出産御祝', omote: '御出産御祝', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'お祝い' },
  { id: 'nyuugaku', label: '御入学御祝', omote: '御入学御祝', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'お祝い' },
  { id: 'shinchiku', label: '御新築御祝', omote: '御新築御祝', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'お祝い' },
  { id: 'kanreki', label: '祝還暦', omote: '祝還暦', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'お祝い' },
  { id: 'uchiiwai', label: '内祝（出産・新築などのお返し）', omote: '内祝', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'お返し' },
  { id: 'kekkon-uchiiwai', label: '内祝（結婚のお返し）', omote: '内祝', musubi: 'musubikiri', color: 'kouhaku', noshi: true, group: 'お返し' },
  { id: 'kaiki', label: '快気祝（お見舞いのお返し）', omote: '快気祝', musubi: 'musubikiri', color: 'kouhaku', noshi: true, group: 'お返し' },
  { id: 'kokorozashi', label: '志（香典返し）', omote: '志', musubi: 'musubikiri', color: 'kokubyaku', noshi: false, group: 'お返し' },
  { id: 'manchuuin', label: '満中陰志（香典返し・関西）', omote: '満中陰志', musubi: 'musubikiri', color: 'kiiro', noshi: false, group: 'お返し' },
  { id: 'sokuyou', label: '粗供養（法要の引き物・関西）', omote: '粗供養', musubi: 'musubikiri', color: 'kiiro', noshi: false, group: 'お返し' },
  { id: 'okyou', label: '御供（法要のお供え）', omote: '御供', musubi: 'musubikiri', color: 'kokubyaku', noshi: false, group: '弔事' },
  { id: 'omimai', label: '御見舞', omote: '御見舞', musubi: 'musubikiri', color: 'kouhaku', noshi: false, group: 'お見舞い' },
  { id: 'orei', label: '御礼', omote: '御礼', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'そのほか' },
  { id: 'ochuugen', label: '御中元', omote: '御中元', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'そのほか' },
  { id: 'oseibo', label: '御歳暮', omote: '御歳暮', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'そのほか' },
  { id: 'onenga', label: '御年賀', omote: '御年賀', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'そのほか' },
  { id: 'senbetsu', label: '御餞別', omote: '御餞別', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'そのほか' },
  { id: 'sohin', label: '粗品', omote: '粗品', musubi: 'chou', color: 'kouhaku', noshi: true, group: 'そのほか' },
];
export const presetById = (id: string | undefined) => NOSHI_PRESETS.find((p) => p.id === id);

/** 場面からのし紙のプリセットを選ぶ（書き方タブ → のし紙タブ） */
export function presetForScene(sceneId: string): NoshiPreset {
  const map: Record<string, string> = {
    goshugi: 'kotobuki', kekkon: 'kotobuki', shussan: 'shussan', nyuugaku: 'nyuugaku', shinchiku: 'shinchiku', chouju: 'kanreki',
    omimai: 'omimai', houji: 'okyou', kouden: 'okyou', senbetsu: 'senbetsu', otoshidama: 'onenga',
  };
  return presetById(map[sceneId]) ?? NOSHI_PRESETS[0];
}

/** 範囲の表示（3,000〜5,000円・3万円） */
export function rangeText(rg: Range | null): string {
  if (!rg) return '—';
  const f = (n: number) => (n >= 10000 && n % 10000 === 0 ? `${n / 10000}万` : n.toLocaleString('ja-JP'));
  return rg[0] === rg[1] ? `${f(rg[0])}円` : `${f(rg[0])}〜${f(rg[1])}円`;
}
