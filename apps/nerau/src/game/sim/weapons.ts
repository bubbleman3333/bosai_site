/** 武器の定義。ゲーム本体と、ページの「武器」一覧の両方が読む。 */
export type WeaponId = 'rifle' | 'scatter' | 'launcher' | 'rail';

export type WeaponDef = {
  id: WeaponId;
  name: string;
  /** 画面の小さな表示用（英字） */
  code: string;
  key: string;
  desc: string;
  /** 1 発（散弾は 1 粒）のダメージ */
  damage: number;
  pellets: number;
  /** 連射の間隔（秒） */
  interval: number;
  mag: number;
  reload: number;
  /** ばらつき（ラジアン）。撃つたびに bloom ずつ広がり bloomMax まで */
  spread: number;
  bloom: number;
  bloomMax: number;
  range: number;
  /** 距離による減衰（start から end にかけて min 倍まで下がる） */
  falloffStart: number;
  falloffEnd: number;
  falloffMin: number;
  /** 弱点に当てたときの倍率 */
  crit: number;
  /** 弾が飛ぶ武器（当たると爆発） */
  projectile?: { speed: number; radius: number; splash: number; splashDamage: number };
  pierce: boolean;
  /** 反動（視点の跳ね上がり。ラジアン） */
  kick: number;
  /** 敵を押す強さ */
  knock: number;
  /** このウェーブを越えると使える（0 は最初から） */
  unlockAfterWave: number;
  color: number;
};

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  rifle: {
    id: 'rifle',
    name: 'パルスライフル',
    code: 'PULSE',
    key: '1',
    desc: '連射できる主力の光弾銃。弱点（光る部分）を狙うとダメージ 1.8 倍。撃ち続けると少しずつばらつく。',
    damage: 14,
    pellets: 1,
    interval: 0.095,
    mag: 36,
    reload: 1.25,
    spread: 0.006,
    bloom: 0.0045,
    bloomMax: 0.034,
    range: 140,
    falloffStart: 45,
    falloffEnd: 90,
    falloffMin: 0.6,
    crit: 1.8,
    pierce: false,
    kick: 0.0065,
    knock: 0.7,
    unlockAfterWave: 0,
    color: 0x45e0ff,
  },
  scatter: {
    id: 'scatter',
    name: 'スキャッター',
    code: 'SCATTER',
    key: '2',
    desc: '9 発の散弾を一度に撃つ。近いほど強く、敵を大きく押し返す。群がる敵に。',
    damage: 10,
    pellets: 9,
    interval: 0.72,
    mag: 6,
    reload: 1.6,
    spread: 0.085,
    bloom: 0,
    bloomMax: 0,
    range: 60,
    falloffStart: 9,
    falloffEnd: 26,
    falloffMin: 0.3,
    crit: 1.5,
    pierce: false,
    kick: 0.045,
    knock: 5,
    unlockAfterWave: 1,
    color: 0xffb347,
  },
  launcher: {
    id: 'launcher',
    name: 'プラズマランチャー',
    code: 'PLASMA',
    key: '3',
    desc: '当たると爆発するプラズマ弾。まとめて倒せるが、近くで爆発すると自分も少しダメージを受ける。足もとに撃つと大ジャンプ。',
    damage: 60,
    pellets: 1,
    interval: 0.85,
    mag: 4,
    reload: 1.9,
    spread: 0.004,
    bloom: 0,
    bloomMax: 0,
    range: 200,
    falloffStart: 999,
    falloffEnd: 1000,
    falloffMin: 1,
    crit: 1,
    projectile: { speed: 44, radius: 0.25, splash: 5.2, splashDamage: 85 },
    pierce: false,
    kick: 0.035,
    knock: 9,
    unlockAfterWave: 2,
    color: 0xc77dff,
  },
  rail: {
    id: 'rail',
    name: 'レールガン',
    code: 'RAIL',
    key: '4',
    desc: '一直線の敵をまとめて貫く高威力の一撃。弱点に当てると 2 倍。連射はできない。',
    damage: 190,
    pellets: 1,
    interval: 1.35,
    mag: 3,
    reload: 2.1,
    spread: 0.0008,
    bloom: 0,
    bloomMax: 0,
    range: 220,
    falloffStart: 999,
    falloffEnd: 1000,
    falloffMin: 1,
    crit: 2,
    pierce: true,
    kick: 0.06,
    knock: 6,
    unlockAfterWave: 4,
    color: 0xff4d6d,
  },
};

export const WEAPON_ORDER: WeaponId[] = ['rifle', 'scatter', 'launcher', 'rail'];

/** 距離による減衰の倍率 */
export function falloff(def: WeaponDef, d: number): number {
  if (d <= def.falloffStart) return 1;
  if (d >= def.falloffEnd) return def.falloffMin;
  return 1 + ((d - def.falloffStart) / (def.falloffEnd - def.falloffStart)) * (def.falloffMin - 1);
}

/** 撃ち続けたときの 1 秒あたりのダメージ（リロードこみ。弱点なし・減衰なし） */
export function sustainedDps(def: WeaponDef): number {
  const perShot = def.damage * def.pellets + (def.projectile ? def.projectile.splashDamage : 0);
  const cycle = def.mag * def.interval + def.reload;
  return (perShot * def.mag) / cycle;
}
