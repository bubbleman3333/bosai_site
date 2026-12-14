/** ウェーブの合間に 3 枚から 1 枚選ぶ強化カード。 */
import type { Rng } from './math.ts';

export type Mods = {
  damage: number;
  fireRate: number;
  reload: number;
  mag: number;
  /** 弱点倍率への加算 */
  crit: number;
  speed: number;
  maxHp: number;
  maxShield: number;
  shieldRegen: number;
  dashCharges: number;
  airJumps: number;
  /** 1 体倒すごとの回復 */
  lifesteal: number;
  splash: number;
  /** ライフルの弾が近くの敵へ跳ねる回数 */
  ricochet: number;
  /** 弱点に当てたときの電撃が飛ぶ数 */
  chain: number;
  odCharge: number;
  odDuration: number;
  orbRate: number;
  /** 高いところから着地したときの衝撃波のダメージ */
  slam: number;
  homing: number;
  magnet: number;
};

export const baseMods = (): Mods => ({
  damage: 1,
  fireRate: 1,
  reload: 1,
  mag: 1,
  crit: 0,
  speed: 1,
  maxHp: 100,
  maxShield: 50,
  shieldRegen: 1,
  dashCharges: 1,
  airJumps: 1,
  lifesteal: 0,
  splash: 1,
  ricochet: 0,
  chain: 0,
  odCharge: 1,
  odDuration: 5,
  orbRate: 1,
  slam: 0,
  homing: 0,
  magnet: 1,
});

export type Rarity = 'common' | 'rare' | 'epic';
export type UpgradeDef = {
  id: string;
  name: string;
  desc: string;
  rarity: Rarity;
  /** 重ねられる回数 */
  max: number;
  apply: (m: Mods) => void;
  /** 選んだ瞬間の回復量（体力） */
  heal?: number;
};

export const UPGRADES: UpgradeDef[] = [
  { id: 'damage', name: '出力増幅', desc: 'すべての武器のダメージ +15%', rarity: 'common', max: 8, apply: (m) => (m.damage += 0.15) },
  { id: 'firerate', name: '高速機構', desc: '連射の速さ +12%', rarity: 'common', max: 6, apply: (m) => (m.fireRate += 0.12) },
  { id: 'reload', name: '自動装填', desc: 'リロードが 20% 速くなる', rarity: 'common', max: 4, apply: (m) => (m.reload *= 0.8) },
  { id: 'mag', name: '拡張マガジン', desc: '弾数 +30%', rarity: 'common', max: 4, apply: (m) => (m.mag += 0.3) },
  { id: 'hp', name: '装甲強化', desc: '体力の上限 +25、体力を 40 回復', rarity: 'common', max: 6, apply: (m) => (m.maxHp += 25), heal: 40 },
  { id: 'shield', name: 'シールド増設', desc: 'シールドの上限 +25、回復が 25% 速くなる', rarity: 'common', max: 5, apply: (m) => ((m.maxShield += 25), (m.shieldRegen += 0.25)) },
  { id: 'speed', name: '脚部ブースター', desc: '移動の速さ +8%', rarity: 'common', max: 4, apply: (m) => (m.speed += 0.08) },
  { id: 'crit', name: '精密照準', desc: '弱点に当てたときの倍率 +0.35', rarity: 'rare', max: 5, apply: (m) => (m.crit += 0.35) },
  { id: 'dash', name: '多段ダッシュ', desc: 'ダッシュを続けて使える回数 +1', rarity: 'rare', max: 2, apply: (m) => (m.dashCharges += 1) },
  { id: 'airjump', name: '空中機動', desc: '空中でジャンプできる回数 +1', rarity: 'rare', max: 2, apply: (m) => (m.airJumps += 1) },
  { id: 'lifesteal', name: 'エネルギー吸収', desc: '敵を 1 体倒すごとに体力を 3 回復', rarity: 'rare', max: 3, apply: (m) => (m.lifesteal += 3) },
  { id: 'splash', name: '炸裂強化', desc: '爆発の範囲とダメージ +20%', rarity: 'rare', max: 4, apply: (m) => (m.splash += 0.2) },
  { id: 'orbs', name: '回収装置', desc: '回復オーブが出やすくなり、遠くからも集まる', rarity: 'common', max: 3, apply: (m) => ((m.orbRate += 0.4), (m.magnet += 0.5)) },
  { id: 'od', name: 'オーバードライブ炉', desc: 'ゲージのたまりが 30% 速くなり、持続 +1.5 秒', rarity: 'rare', max: 3, apply: (m) => ((m.odCharge += 0.3), (m.odDuration += 1.5)) },
  { id: 'ricochet', name: '跳弾', desc: 'ライフルの弾が、近くの敵 1 体へ跳ねる（半分のダメージ）', rarity: 'epic', max: 2, apply: (m) => (m.ricochet += 1) },
  { id: 'chain', name: '連鎖電撃', desc: '弱点に当てると、まわりの敵 2 体に電撃が飛ぶ', rarity: 'epic', max: 2, apply: (m) => (m.chain += 2) },
  { id: 'slam', name: '着地衝撃波', desc: '高いところから着地すると、まわりに衝撃波（ジャンプ台と相性がいい）', rarity: 'epic', max: 3, apply: (m) => (m.slam += 70) },
  { id: 'homing', name: '誘導プラズマ', desc: 'プラズマ弾が敵を追いかける', rarity: 'epic', max: 1, apply: (m) => (m.homing += 1) },
];

export const upgradeById = (id: string) => UPGRADES.find((u) => u.id === id);

const WEIGHT: Record<Rarity, number> = { common: 10, rare: 5, epic: 2 };

/** まだ重ねられるカードから、重みつきで 3 枚（重複なし）選ぶ。後半ほど珍しいカードが出やすい */
export function offerUpgrades(taken: Record<string, number>, wave: number, rng: Rng, count = 3): UpgradeDef[] {
  const pool = UPGRADES.filter((u) => (taken[u.id] ?? 0) < u.max);
  const out: UpgradeDef[] = [];
  const bonus = Math.min(wave, 12) * 0.25;
  while (out.length < count && pool.length) {
    const weights = pool.map((u) => WEIGHT[u.rarity] + (u.rarity === 'common' ? 0 : bonus));
    let r = rng.next() * weights.reduce((a, b) => a + b, 0);
    let idx = 0;
    for (; idx < pool.length - 1; idx++) {
      r -= weights[idx];
      if (r <= 0) break;
    }
    out.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return out;
}
