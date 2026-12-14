/** 敵・難易度の定義。ゲーム本体と、ページの「敵」一覧の両方が読む。 */
export type EnemyKind = 'drone' | 'crawler' | 'gunner' | 'bomber' | 'sniper' | 'tank' | 'boss';

export type EnemyDef = {
  kind: EnemyKind;
  name: string;
  desc: string;
  /** 倒し方のコツ */
  tip: string;
  hp: number;
  speed: number;
  /** 体の当たり判定（足もとからの高さ bodyY に半径 bodyR の球） */
  bodyY: number;
  bodyR: number;
  /** 弱点（高さ critY、前へ critF、半径 critR の球） */
  critY: number;
  critF: number;
  critR: number;
  /** ほかの敵・壁との間隔に使う半径 */
  radius: number;
  score: number;
  /** ウェーブの編成で使う重さ */
  cost: number;
  /** 登場するウェーブ */
  fromWave: number;
  flying: boolean;
  /** 押されにくさ */
  mass: number;
  color: number;
};

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  drone: {
    kind: 'drone',
    name: 'ドローン',
    desc: 'まわりを飛びながら光弾を撃つ小型機。',
    tip: '弾はゆっくり。横に動けば当たらない。中央の目が弱点。',
    hp: 42,
    speed: 6.5,
    bodyY: 0,
    bodyR: 0.72,
    critY: 0,
    critF: 0.38,
    critR: 0.36,
    radius: 0.8,
    score: 100,
    cost: 1,
    fromWave: 1,
    flying: true,
    mass: 1,
    color: 0x45e0ff,
  },
  crawler: {
    kind: 'crawler',
    name: 'クローラー',
    desc: '地面を走って近づき、かみついてくる多脚機。距離があると飛びかかる。',
    tip: '近づかれる前に倒す。スキャッターで押し返すか、ダッシュで離れる。',
    hp: 68,
    speed: 6.4,
    bodyY: 0.62,
    bodyR: 0.72,
    critY: 0.78,
    critF: 0.52,
    critR: 0.34,
    radius: 0.75,
    score: 120,
    cost: 1,
    fromWave: 1,
    flying: false,
    mass: 1.2,
    color: 0xff7a45,
  },
  gunner: {
    kind: 'gunner',
    name: 'ガンナー',
    desc: '距離を保って 3 連射してくる二脚の兵士機。',
    tip: '撃つ前に銃口が光る。横へ動きつづけて、頭を狙う。',
    hp: 115,
    speed: 3.9,
    bodyY: 1.05,
    bodyR: 0.74,
    critY: 1.95,
    critF: 0.05,
    critR: 0.38,
    radius: 0.75,
    score: 180,
    cost: 2,
    fromWave: 2,
    flying: false,
    mass: 2,
    color: 0x9dff57,
  },
  bomber: {
    kind: 'bomber',
    name: 'ボマー',
    desc: 'まっすぐ飛んできて自爆する機雷。撃つとその場で爆発し、まわりの敵も巻きこむ。',
    tip: '「ピピピ」と鳴ったら爆発寸前。遠くで撃ち落とせば、敵の群れごと吹き飛ばせる。',
    hp: 30,
    speed: 8.2,
    bodyY: 0,
    bodyR: 0.66,
    critY: 0,
    critF: 0,
    critR: 0,
    radius: 0.7,
    score: 150,
    cost: 1.5,
    fromWave: 3,
    flying: true,
    mass: 0.8,
    color: 0xff3b5c,
  },
  sniper: {
    kind: 'sniper',
    name: 'スナイパー',
    desc: '遠くから赤い照準線を合わせ、強力な一撃を撃つ。',
    tip: '照準線が白く光ったら、すぐ横へダッシュ。柱の陰に入れば撃てない。',
    hp: 85,
    speed: 3.2,
    bodyY: 1.25,
    bodyR: 0.62,
    critY: 2.3,
    critF: 0.1,
    critR: 0.36,
    radius: 0.7,
    score: 260,
    cost: 3,
    fromWave: 4,
    flying: false,
    mass: 2,
    color: 0xff5fd2,
  },
  tank: {
    kind: 'tank',
    name: 'タンク',
    desc: '厚い装甲の大型機。ロケットの連射と、足もとの衝撃波を使う。',
    tip: '衝撃波はジャンプでよける。背の上の光る炉が弱点。レールガンが効く。',
    hp: 520,
    speed: 2.3,
    bodyY: 1.35,
    bodyR: 1.55,
    critY: 2.85,
    critF: -0.3,
    critR: 0.6,
    radius: 1.7,
    score: 520,
    cost: 6,
    fromWave: 6,
    flying: false,
    mass: 12,
    color: 0xffd447,
  },
  boss: {
    kind: 'boss',
    name: 'タイタン・コア',
    desc: '5 ウェーブごとに現れる巨大な中枢機。弾幕・回転レーザー・増援の呼び出しを使い分ける。',
    tip: '装甲が開いて中心が光っているあいだだけ、弱点をねらえる。床をはうレーザーと弾の輪はジャンプで越える。',
    hp: 3000,
    speed: 2.2,
    bodyY: 0,
    bodyR: 3.3,
    critY: 0,
    critF: 2.1,
    critR: 1.5,
    radius: 3.6,
    score: 5000,
    cost: 30,
    fromWave: 5,
    flying: true,
    mass: 60,
    color: 0xff3b5c,
  },
};

export const ENEMY_ORDER: EnemyKind[] = ['drone', 'crawler', 'gunner', 'bomber', 'sniper', 'tank', 'boss'];

export type Difficulty = 'easy' | 'normal' | 'hard';
export type DifficultyDef = { id: Difficulty; name: string; desc: string; enemyDamage: number; enemyHp: number; score: number };

export const DIFFICULTIES: Record<Difficulty, DifficultyDef> = {
  easy: { id: 'easy', name: 'やさしい', desc: '敵の攻撃が弱く、体力も少なめ。はじめての人に。', enemyDamage: 0.55, enemyHp: 0.8, score: 0.7 },
  normal: { id: 'normal', name: 'ふつう', desc: '標準のバランス。', enemyDamage: 1, enemyHp: 1, score: 1 },
  hard: { id: 'hard', name: 'むずかしい', desc: '敵の攻撃が強く、かたい。スコアは 1.5 倍。', enemyDamage: 1.45, enemyHp: 1.25, score: 1.5 },
};
export const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'normal', 'hard'];
